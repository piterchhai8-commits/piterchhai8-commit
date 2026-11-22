/**
 * CHENLLA Platform — STEP 19D: Granular Async Database & Reverse Sync Test Suite
 * Brand: CHENLLA ("Watch. Create. Share.")
 *
 * Verifies:
 * Phase A & B: Granular async write operations, error propagation (no fire-and-forget),
 * Phase C: Direct PostgreSQL reads (SQL SELECT execution),
 * Phase D: Reverse export and rollback tool safety (--force, backup, schema integrity),
 * Phase E: TLS security hardening (CA verification default, PG_SSL_ALLOW_SELFSIGNED, PG_SSL_CA),
 * Phase F: Foreign key cascade safety (ON DELETE SET NULL for legal & catalog preservation),
 * Phase G: Two-instance read/write consistency & 100% JSON mode backward compatibility.
 */

import fs from 'fs';
import path from 'path';
import { Pool, QueryResult } from 'pg';
import { PostgresAdapter } from '../server/database/postgres';
import { dbService, initDB } from '../server/db';
import { validateEnvironment } from '../server/config';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function testAssert(category: string, description: string, condition: boolean) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [PASS] ${description}`);
  } else {
    failedTests++;
    console.error(`  [FAIL] [${category}] ${description}`);
  }
}

async function runGranularAsyncTests() {
  console.log('================================================================');
  console.log('CHENLLA STEP 19D: GRANULAR ASYNC DATABASE TEST SUITE');
  console.log('Brand: CHENLLA ("Watch. Create. Share.")');
  console.log('Tagline: Watch. Create. Share.');
  console.log('================================================================\n');

  // ============================================================================
  // 1. PHASE F: FOREIGN KEY CASCADE AUDIT & SAFE DATA RETENTION
  // ============================================================================
  console.log('--- 1. PHASE F: FOREIGN KEY CASCADE SAFETY & DDL AUDIT ---');
  const schemaPath = path.join(process.cwd(), 'server', 'database', 'schema.sql');
  testAssert('Schema', 'server/database/schema.sql exists on disk', fs.existsSync(schemaPath));

  const schemaContent = fs.readFileSync(schemaPath, 'utf-8');

  // Check reports.reporter_id ON DELETE SET NULL
  const reportsNullRegex = /reporter_id\s+VARCHAR\(64\)\s+REFERENCES\s+users\(id\)\s+ON\s+DELETE\s+SET\s+NULL/i;
  testAssert('Schema', 'reports.reporter_id uses ON DELETE SET NULL to preserve audit trail', reportsNullRegex.test(schemaContent));

  // Check comments.user_id ON DELETE SET NULL
  const commentsNullRegex = /user_id\s+VARCHAR\(64\)\s+REFERENCES\s+users\(id\)\s+ON\s+DELETE\s+SET\s+NULL/i;
  testAssert('Schema', 'comments.user_id uses ON DELETE SET NULL to preserve conversation history', commentsNullRegex.test(schemaContent));

  // Check videos.creator_id ON DELETE SET NULL
  const videosNullRegex = /creator_id\s+VARCHAR\(64\)\s+REFERENCES\s+users\(id\)\s+ON\s+DELETE\s+SET\s+NULL/i;
  testAssert('Schema', 'videos.creator_id uses ON DELETE SET NULL to prevent catastrophic catalog wipeout', videosNullRegex.test(schemaContent));

  // ============================================================================
  // 2. PHASE E: TLS SECURITY HARDENING & CA VERIFICATION
  // ============================================================================
  console.log('\n--- 2. PHASE E: TLS SECURITY HARDENING AUDIT ---');
  const postgresSrcPath = path.join(process.cwd(), 'server', 'database', 'postgres.ts');
  const postgresSrc = fs.readFileSync(postgresSrcPath, 'utf-8');

  testAssert('TLS', 'PostgresAdapter does not contain unconditional rejectUnauthorized: false',
    !postgresSrc.includes('rejectUnauthorized: false,') && !postgresSrc.includes('rejectUnauthorized: false\n'));

  testAssert('TLS', 'PostgresAdapter supports PG_SSL_ALLOW_SELFSIGNED environment flag',
    postgresSrc.includes('PG_SSL_ALLOW_SELFSIGNED') || postgresSrc.includes('allowSelfSigned'));

  testAssert('TLS', 'PostgresAdapter supports custom CA certificate via PG_SSL_CA',
    postgresSrc.includes('PG_SSL_CA') || postgresSrc.includes('caCert'));

  // Test SSL configuration logic directly
  const adapterDefaultTls = new PostgresAdapter({
    connectionString: 'postgresql://postgres:secret@localhost:5432/chenlla?sslmode=require'
  });
  testAssert('TLS', 'Default adapter instance enforces CA verification (rejectUnauthorized: true)',
    (adapterDefaultTls as any).lastSslConfig.rejectUnauthorized === true);

  const prevEnv = process.env.PG_SSL_ALLOW_SELFSIGNED;
  process.env.PG_SSL_ALLOW_SELFSIGNED = 'true';
  const adapterSelfSigned = new PostgresAdapter({
    connectionString: 'postgresql://postgres:secret@localhost:5432/chenlla?sslmode=require'
  });
  testAssert('TLS', 'Adapter honors PG_SSL_ALLOW_SELFSIGNED="true" for self-signed certificates',
    (adapterSelfSigned as any).lastSslConfig.rejectUnauthorized === false);
  if (prevEnv !== undefined) {
    process.env.PG_SSL_ALLOW_SELFSIGNED = prevEnv;
  } else {
    delete process.env.PG_SSL_ALLOW_SELFSIGNED;
  }

  // ============================================================================
  // 3. PHASE A: ASYNC ERROR PROPAGATION (NO FIRE-AND-FORGET)
  // ============================================================================
  console.log('\n--- 3. PHASE A: ASYNC ERROR PROPAGATION (NO FIRE-AND-FORGET) ---');

  // Create an adapter whose pool rejects all queries
  const failingPool: any = {
    query: async () => {
      throw new Error('PostgreSQL connection error: simulated network partition');
    },
    connect: async () => {
      throw new Error('PostgreSQL connection error: simulated network partition');
    },
    end: async () => {}
  };

  const failingAdapter = new PostgresAdapter({
    connectionString: 'postgresql://mock:mock@localhost:5432/chenlla',
    mockPool: failingPool as unknown as Pool
  });

  // Verify write errors propagate and throw
  let userErrorThrown = false;
  try {
    await failingAdapter.insertUser({
      id: 'err_user',
      name: 'Error User',
      handle: 'err_user',
      email: 'err@chenlla.com',
      avatarUrl: '',
      bannerUrl: '',
      bio: '',
      subscribersCount: 0,
      verified: false,
      role: 'user',
      createdAt: new Date().toISOString(),
      passwordHash: 'hash',
      status: 'active',
      restrictions: {}
    } as any);
  } catch (err: any) {
    userErrorThrown = true;
    testAssert('Async Error Propagation', 'insertUser error is thrown and not swallowed', err.message.includes('simulated network partition'));
  }
  testAssert('Async Error Propagation', 'insertUser threw exception', userErrorThrown);

  let videoErrorThrown = false;
  try {
    await failingAdapter.insertVideo({
      id: 'err_vid',
      title: 'Err Vid',
      description: 'Err',
      videoUrl: 'https://cdn.chenlla.com/test.mp4',
      thumbnailUrl: 'https://cdn.chenlla.com/test.jpg',
      creator: { id: 'err_user', name: 'Error User', handle: 'err_user', avatarUrl: '', verified: false },
      views: 0,
      likes: 0,
      createdAt: new Date().toISOString(),
      duration: 60,
      category: 'General',
      tags: [],
      visibility: 'public',
      status: 'ready'
    } as any);
  } catch (err: any) {
    videoErrorThrown = true;
    testAssert('Async Error Propagation', 'insertVideo error is thrown and not swallowed', err.message.includes('simulated network partition'));
  }
  testAssert('Async Error Propagation', 'insertVideo threw exception', videoErrorThrown);

  let commentErrorThrown = false;
  try {
    await failingAdapter.insertComment({
      id: 'c_err',
      videoId: 'v1',
      userId: 'u1',
      user: { id: 'u1', name: 'User', handle: 'user', avatarUrl: '', verified: false },
      content: 'Hello',
      likes: 0,
      createdAt: new Date().toISOString()
    } as any);
  } catch (err: any) {
    commentErrorThrown = true;
    testAssert('Async Error Propagation', 'insertComment error is thrown and not swallowed', err.message.includes('simulated network partition'));
  }
  testAssert('Async Error Propagation', 'insertComment threw exception', commentErrorThrown);

  let reportErrorThrown = false;
  try {
    await failingAdapter.insertReport({
      id: 'rep_err',
      reporterId: 'u1',
      reporterName: 'Reporter',
      targetType: 'video',
      targetId: 'v1',
      reason: 'spam',
      details: 'Spam video',
      status: 'pending',
      createdAt: new Date().toISOString()
    } as any);
  } catch (err: any) {
    reportErrorThrown = true;
    testAssert('Async Error Propagation', 'insertReport error is thrown and not swallowed', err.message.includes('simulated network partition'));
  }
  testAssert('Async Error Propagation', 'insertReport threw exception', reportErrorThrown);

  // ============================================================================
  // 4. PHASE B & C: GRANULAR SQL QUERIES & DIRECT READS
  // ============================================================================
  console.log('\n--- 4. PHASE B & C: GRANULAR SQL QUERIES & DIRECT READS ---');

  // In-memory relational store to mock PostgreSQL tables
  const mockDbStore: Record<string, any[]> = {
    users: [],
    videos: [],
    comments: [],
    likes: [],
    followers: [],
    playlists: [],
    watch_history: [],
    notifications: [],
    reports: [],
    view_logs: [],
    search_history: [],
    audit_logs: []
  };

  const executedQueries: string[] = [];

  const handleQuery = async (text: string, params?: any[]): Promise<QueryResult<any>> => {
    executedQueries.push(text.trim());
    const lower = text.toLowerCase().trim();

    // 1. USERS
    if (lower.startsWith('insert into users')) {
      const userRow = {
        id: params![0],
        name: params![1],
        email: params![2],
        password_hash: params![3],
        handle: params![4],
        avatar: params![5],
        cover_image: params![6],
        banner: params![7],
        bio: params![8],
        role: params![9],
        verified: params![10],
        status: params![11],
        created_at: new Date().toISOString()
      };
      const existingIdx = mockDbStore.users.findIndex(u => u.id === userRow.id);
      if (existingIdx >= 0) mockDbStore.users[existingIdx] = userRow;
      else mockDbStore.users.push(userRow);
      return { rows: [userRow], command: 'INSERT', rowCount: 1, oid: 0, fields: [] };
    }

    if (lower.startsWith('select * from users where id = $1')) {
      const row = mockDbStore.users.find(u => u.id === params![0]);
      return { rows: row ? [row] : [], command: 'SELECT', rowCount: row ? 1 : 0, oid: 0, fields: [] };
    }

    if (lower.startsWith('select * from users where handle = $1') || lower.startsWith('select * from users where lower(handle) = lower($1)')) {
      const row = mockDbStore.users.find(u => u.handle.toLowerCase() === params![0].toLowerCase());
      return { rows: row ? [row] : [], command: 'SELECT', rowCount: row ? 1 : 0, oid: 0, fields: [] };
    }

    if (lower.startsWith('update users set')) {
      const id = params![params!.length - 1];
      const user = mockDbStore.users.find(u => u.id === id);
      if (user) {
        user.name = params![0] || user.name;
      }
      return { rows: user ? [user] : [], command: 'UPDATE', rowCount: user ? 1 : 0, oid: 0, fields: [] };
    }

    if (lower.startsWith('delete from users where id = $1')) {
      const initialLen = mockDbStore.users.length;
      mockDbStore.users = mockDbStore.users.filter(u => u.id !== params![0]);
      return { rows: [], command: 'DELETE', rowCount: initialLen - mockDbStore.users.length, oid: 0, fields: [] };
    }

    // 2. VIDEOS
    if (lower.startsWith('insert into videos')) {
      const vidRow = {
        id: params![0],
        creator_id: params![1],
        title: params![2],
        description: params![3],
        category: params![4],
        tags: typeof params![5] === 'string' ? JSON.parse(params![5]) : params![5],
        duration: params![6],
        duration_sec: params![7],
        views: params![8],
        upload_date: params![9],
        likes: params![10],
        dislikes: params![11],
        video_url: params![12],
        thumbnail: params![13],
        thumbnail_url: params![14],
        creator_snapshot: typeof params![15] === 'string' ? JSON.parse(params![15]) : params![15],
        visibility: params![16],
        status: params![17],
        created_at: new Date().toISOString()
      };
      const existingIdx = mockDbStore.videos.findIndex(v => v.id === vidRow.id);
      if (existingIdx >= 0) mockDbStore.videos[existingIdx] = vidRow;
      else mockDbStore.videos.push(vidRow);
      return { rows: [vidRow], command: 'INSERT', rowCount: 1, oid: 0, fields: [] };
    }

    if (lower.startsWith('select * from videos where id = $1')) {
      const row = mockDbStore.videos.find(v => v.id === params![0]);
      return { rows: row ? [row] : [], command: 'SELECT', rowCount: row ? 1 : 0, oid: 0, fields: [] };
    }

    if (lower.startsWith('select * from videos') && !lower.includes('where id =')) {
      return { rows: [...mockDbStore.videos], command: 'SELECT', rowCount: mockDbStore.videos.length, oid: 0, fields: [] };
    }

    // 3. COMMENTS
    if (lower.startsWith('insert into comments')) {
      const commentRow = {
        id: params![0],
        video_id: params![1],
        user_id: params![2],
        user_snapshot: typeof params![3] === 'string' ? JSON.parse(params![3]) : params![3],
        content: params![4],
        timestamp: params![5],
        likes: params![6],
        is_liked_by_user: params![7],
        parent_comment_id: params![8],
        replies: typeof params![9] === 'string' ? JSON.parse(params![9]) : params![9],
        is_hidden: params![10],
        hidden_reason: params![11],
        original_content: params![12],
        created_at: new Date().toISOString()
      };
      mockDbStore.comments.push(commentRow);
      return { rows: [commentRow], command: 'INSERT', rowCount: 1, oid: 0, fields: [] };
    }

    if (lower.startsWith('select * from comments where video_id = $1')) {
      const rows = mockDbStore.comments.filter(c => c.video_id === params![0]);
      return { rows, command: 'SELECT', rowCount: rows.length, oid: 0, fields: [] };
    }

    // Fallback generic
    return { rows: [], command: 'OK', rowCount: 0, oid: 0, fields: [] };
  };

  const createMockPool = () => {
    return {
      query: handleQuery,
      connect: async () => ({
        query: handleQuery,
        release: () => {}
      }),
      end: async () => {}
    };
  };

  const granularAdapter = new PostgresAdapter({
    connectionString: 'postgresql://mock:mock@localhost:5432/chenlla',
    mockPool: createMockPool() as unknown as Pool
  });

  // Granular Insert User
  executedQueries.length = 0;
  const testUser = {
    id: 'user_granular_1',
    name: 'Granular User',
    handle: 'granular_user',
    email: 'granular@chenlla.com',
    avatarUrl: 'https://cdn.chenlla.com/avatars/g.jpg',
    bannerUrl: '',
    bio: 'Granular async test bio',
    subscribersCount: 10,
    verified: true,
    role: 'creator' as const,
    createdAt: new Date().toISOString(),
    passwordHash: 'hash123',
    status: 'active' as const,
    restrictions: {}
  };

  await granularAdapter.insertUser(testUser as any);
  testAssert('Granular SQL', 'insertUser executes targeted INSERT query without full table scan',
    executedQueries.some(q => q.toLowerCase().startsWith('insert into users')));
  testAssert('Granular SQL', 'No bulk importDatabase or saveDB full table rewrite triggered',
    !executedQueries.some(q => q.toLowerCase().includes('delete from users') && q.toLowerCase().includes('delete from videos')));

  // Direct Read User
  executedQueries.length = 0;
  const fetchedUser = await granularAdapter.getUserById('user_granular_1');
  testAssert('Direct Read', 'getUserById runs targeted SELECT query directly on pool',
    executedQueries.some(q => q.toLowerCase().startsWith('select * from users where id = $1')));
  testAssert('Direct Read', 'getUserById maps row correctly and preserves attributes',
    fetchedUser !== null && fetchedUser.id === 'user_granular_1' && fetchedUser.handle === 'granular_user');

  // Granular Insert Video
  executedQueries.length = 0;
  const testVideo = {
    id: 'vid_granular_1',
    title: 'Granular Video Title',
    description: 'Video testing direct SQL operations',
    videoUrl: 'https://cdn.chenlla.com/v.mp4',
    thumbnailUrl: 'https://cdn.chenlla.com/t.jpg',
    creator: { id: testUser.id, name: testUser.name, handle: testUser.handle, avatarUrl: testUser.avatarUrl, verified: testUser.verified },
    views: 42,
    likes: 7,
    createdAt: new Date().toISOString(),
    duration: 120,
    category: 'Technology',
    tags: ['chenlla', 'async', 'sql'],
    visibility: 'public' as const,
    status: 'ready' as const
  };

  await granularAdapter.insertVideo(testVideo as any);
  testAssert('Granular SQL', 'insertVideo executes targeted single-row INSERT query',
    executedQueries.some(q => q.toLowerCase().startsWith('insert into videos')));

  // Direct Read Video
  executedQueries.length = 0;
  const fetchedVideo = await granularAdapter.getVideoById('vid_granular_1');
  testAssert('Direct Read', 'getVideoById runs targeted SELECT * FROM videos WHERE id = $1',
    executedQueries.some(q => q.toLowerCase().startsWith('select * from videos where id = $1')));
  testAssert('Direct Read', 'getVideoById returns exact video with creator details',
    fetchedVideo !== null && fetchedVideo.title === 'Granular Video Title' && fetchedVideo.creator.handle === 'granular_user');

  // ============================================================================
  // 5. TWO-INSTANCE CONCURRENCY & ZERO STALE IN-MEMORY STATE
  // ============================================================================
  console.log('\n--- 5. TWO-INSTANCE CONCURRENCY & ZERO STALE STATE ---');

  // Adapter A and Adapter B share the same mockDbStore pool
  const sharedPool = createMockPool();
  const adapterA = new PostgresAdapter({ connectionString: 'mock://url', mockPool: sharedPool as unknown as Pool });
  const adapterB = new PostgresAdapter({ connectionString: 'mock://url', mockPool: sharedPool as unknown as Pool });

  // Instance A writes a new user
  const concurrentUser = {
    id: 'user_instance_a',
    name: 'Instance A Creator',
    handle: 'creator_a',
    email: 'creator_a@chenlla.com',
    avatarUrl: '',
    bannerUrl: '',
    bio: '',
    subscribersCount: 0,
    verified: false,
    role: 'creator' as const,
    createdAt: new Date().toISOString(),
    passwordHash: 'secret',
    status: 'active' as const,
    restrictions: {}
  };
  await adapterA.insertUser(concurrentUser as any);

  // Instance B immediately queries for that user
  const userReadByB = await adapterB.getUserById('user_instance_a');
  testAssert('Multi-Instance Consistency', 'Instance B immediately reads User inserted by Instance A',
    userReadByB !== null && userReadByB.handle === 'creator_a');

  // Instance A writes a comment
  await adapterA.insertComment({
    id: 'c_concurrent_1',
    videoId: 'vid_granular_1',
    userId: 'user_instance_a',
    user: { id: 'user_instance_a', name: 'Instance A Creator', handle: 'creator_a', avatarUrl: '', verified: false },
    content: 'Real-time multi-instance comment test',
    likes: 0,
    createdAt: new Date().toISOString()
  } as any);

  // Instance B reads comments for that video
  const commentsReadByB = await adapterB.getCommentsForVideo('vid_granular_1');
  testAssert('Multi-Instance Consistency', 'Instance B immediately reads comments written by Instance A',
    commentsReadByB.some(c => c.id === 'c_concurrent_1' && c.content.includes('multi-instance')));

  // ============================================================================
  // 6. PHASE D: REVERSE EXPORT & ROLLBACK TOOLING AUDIT
  // ============================================================================
  console.log('\n--- 6. PHASE D: REVERSE EXPORT & ROLLBACK TOOLING AUDIT ---');

  const exportScriptPath = path.join(process.cwd(), 'scripts', 'export_postgres_to_json.ts');
  testAssert('Export Tool', 'scripts/export_postgres_to_json.ts exists on disk', fs.existsSync(exportScriptPath));

  const exportScriptContent = fs.readFileSync(exportScriptPath, 'utf-8');

  testAssert('Export Tool', 'Reverse sync script strictly enforces --force confirmation parameter',
    exportScriptContent.includes('--force'));

  testAssert('Export Tool', 'Reverse sync script creates timestamped backup before touching local JSON',
    exportScriptContent.includes('backups') && exportScriptContent.includes('chenlla_backup_pre_export_rollback_'));

  testAssert('Export Tool', 'Reverse sync script performs atomic rename replacement via temp file',
    exportScriptContent.includes('.tmp_') && exportScriptContent.includes('fs.renameSync'));

  testAssert('Export Tool', 'Reverse sync script validates presence of all 12 collections before writing',
    exportScriptContent.includes('REQUIRED_COLLECTIONS') &&
    exportScriptContent.includes('watchHistory') &&
    exportScriptContent.includes('auditLogs'));

  const packageJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'));
  testAssert('Export Tool', 'package.json contains db:export-json script',
    typeof packageJson.scripts['db:export-json'] === 'string');

  // ============================================================================
  // 7. DEFAULT LOCAL JSON MODE: 100% RETENTION & BACKWARD COMPATIBILITY
  // ============================================================================
  console.log('\n--- 7. DEFAULT LOCAL JSON MODE: 100% RETENTION & ZERO REGRESSION ---');

  initDB();
  testAssert('JSON Store', 'Active provider is json', dbService.getProviderName() === 'json');

  const localUser = dbService.getUserByHandle('chenlla');
  testAssert('JSON Store', 'Admin user chenlla exists in JSON database', localUser !== null && localUser.role === 'admin');

  const localVideos = dbService.getVideos();
  testAssert('JSON Store', 'Local videos collection has existing records', Array.isArray(localVideos) && localVideos.length > 0);

  const localPlaylists = dbService.getUserPlaylists(localUser!.id);
  testAssert('JSON Store', 'Local playlists collection queryable in JSON mode', Array.isArray(localPlaylists));

  const localHistory = dbService.getUserWatchHistory(localUser!.id);
  testAssert('JSON Store', 'Local watch history collection queryable in JSON mode', Array.isArray(localHistory));

  const localNotifications = dbService.getUserNotifications(localUser!.id);
  testAssert('JSON Store', 'Local notifications queryable in JSON mode', Array.isArray(localNotifications));

  // Verify saveDB does NOT invoke importDatabase
  const dbServiceSrc = fs.readFileSync(path.join(process.cwd(), 'server', 'db.ts'), 'utf-8');
  testAssert('Architecture Safety', 'saveDB() does NOT execute bulk postgresAdapter.importDatabase in background',
    !dbServiceSrc.includes('postgresAdapter.importDatabase(db, { force: true })'));

  // Summary
  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passedTests} / ${totalTests} Passed (${failedTests} Failed)`);
  console.log('================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runGranularAsyncTests().catch((err) => {
  console.error('Fatal test runner exception:', err);
  process.exit(1);
});
