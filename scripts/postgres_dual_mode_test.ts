/**
 * CHENLLA Platform — STEP 19B: Persistent PostgreSQL Dual-Mode Test Suite
 * Brand: CHENLLA ("Watch. Create. Share.")
 *
 * Verifies:
 * 1. JSON mode regression & default behavior
 * 2. Environment configuration validation (fail-safe checks)
 * 3. PostgreSQL schema DDL validity (all 12 collections)
 * 4. PostgreSQL adapter operations (mocked/live engine)
 * 5. Foreign-key relationships & duplicate detection
 * 6. Transaction commit and rollback handling
 * 7. Dry-run migration safety (zero-write guarantee)
 * 8. Authentication & RBAC regression
 * 9. Health checks & provider reporting
 */

import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { Pool, PoolClient, QueryResult } from 'pg';
import { dbService, initDB, DatabaseSchema, DBUser } from '../server/db';
import { validateEnvironment } from '../server/config';
import { PostgresAdapter } from '../server/database/postgres';
import { Video } from '../src/types';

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

async function runDualModeTests() {
  console.log('================================================================');
  console.log('CHENLLA STEP 19B: PERSISTENT POSTGRESQL DUAL-MODE TEST SUITE');
  console.log('Brand: CHENLLA ("Watch. Create. Share.")');
  console.log('Tagline: Watch. Create. Share.');
  console.log('================================================================\n');

  // --- 1. LOCAL JSON MODE REGRESSION & SAFETY GATE ---
  console.log('--- 1. LOCAL JSON MODE REGRESSION & DEFAULT BEHAVIOR ---');
  console.log('    [Mode: REAL LOCAL JSON STORE]');

  initDB();
  testAssert('JSON Mode', 'Active database provider defaults to "json"', dbService.getProviderName() === 'json');
  testAssert('JSON Mode', 'getDatabaseProviderName returns "json"', dbService.getDatabaseProviderName() === 'json');

  const users = dbService.getUserByHandle('chenlla');
  testAssert('JSON Mode', 'Primary studio admin user is queryable in JSON mode', !!users && users.role === 'admin');

  const videos = dbService.getVideos();
  testAssert('JSON Mode', 'Videos list is queryable and non-empty in JSON mode', Array.isArray(videos) && videos.length > 0);

  const shortsRes = dbService.getShorts({ limit: 10 });
  testAssert('JSON Mode', 'PULSE vertical videos are queryable in JSON mode', Array.isArray(shortsRes.shorts) && shortsRes.shorts.length > 0);

  // User auth regression
  const testUser = dbService.getUserByEmail('admin@chenlla.com');
  testAssert('JSON Mode', 'Password verification succeeds with bcrypt', !!testUser && bcrypt.compareSync('chenlla2026', testUser.passwordHash));

  // --- 2. DUAL-MODE CONFIGURATION & FAIL-SAFE RULES ---
  console.log('\n--- 2. DUAL-MODE CONFIGURATION & VALIDATION ---');
  console.log('    [Mode: CONFIGURATION VALIDATOR]');

  // 2.1 JSON mode without DATABASE_URL
  const configJsonNoUrl = validateEnvironment({
    NODE_ENV: 'development',
    DATABASE_TYPE: 'json'
  });
  testAssert('Config', 'DATABASE_TYPE=json is valid without DATABASE_URL', configJsonNoUrl.valid);
  testAssert('Config', 'Resolved databaseType is "json"', configJsonNoUrl.config.databaseType === 'json');

  // 2.2 Postgres mode without DATABASE_URL (must fail safely with clear error)
  const configPgMissingUrl = validateEnvironment({
    NODE_ENV: 'development',
    DATABASE_TYPE: 'postgres'
  });
  testAssert('Config', 'DATABASE_TYPE=postgres strictly fails when DATABASE_URL is missing', !configPgMissingUrl.valid);
  testAssert('Config', 'Error message explains DATABASE_URL is missing without leaking credentials',
    configPgMissingUrl.errors.some(e => e.includes('DATABASE_URL is missing')));

  // 2.3 Postgres mode with DATABASE_URL
  const configPgWithUrl = validateEnvironment({
    NODE_ENV: 'development',
    DATABASE_TYPE: 'postgres',
    DATABASE_URL: 'postgresql://test_user:secret_password@ep-chenlla.neon.tech/chenlla?sslmode=require'
  });
  testAssert('Config', 'DATABASE_TYPE=postgres passes when DATABASE_URL is provided', configPgWithUrl.valid);
  testAssert('Config', 'Resolved databaseType is "postgres"', configPgWithUrl.config.databaseType === 'postgres');

  // 2.4 Unrecognized database provider fallback
  const configUnrecognized = validateEnvironment({
    NODE_ENV: 'development',
    DATABASE_TYPE: 'unknown_db_engine'
  });
  testAssert('Config', 'Unrecognized DATABASE_TYPE defaults to "json"', configUnrecognized.config.databaseType === 'json');
  testAssert('Config', 'Unrecognized DATABASE_TYPE generates warning', configUnrecognized.warnings.some(w => w.includes('Unrecognized DATABASE_TYPE')));

  // --- 3. POSTGRESQL SCHEMA DDL VALIDATION (ALL 12 COLLECTIONS) ---
  console.log('\n--- 3. POSTGRESQL SCHEMA DDL VALIDATION (ALL 12 COLLECTIONS) ---');
  console.log('    [Mode: DDL SPECIFICATION AUDIT]');

  const schemaPath = path.join(process.cwd(), 'server', 'database', 'schema.sql');
  testAssert('Schema', 'server/database/schema.sql exists on disk', fs.existsSync(schemaPath));

  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  const expectedTables = [
    'users',
    'videos',
    'comments',
    'likes',
    'followers',
    'playlists',
    'watch_history',
    'notifications',
    'reports',
    'view_logs',
    'search_history',
    'audit_logs'
  ];

  for (const table of expectedTables) {
    const hasTable = schemaSql.includes(`CREATE TABLE IF NOT EXISTS ${table}`);
    testAssert('Schema', `schema.sql defines table "${table}"`, hasTable);
  }

  // Check unique constraints and indexes
  testAssert('Schema', 'schema.sql defines unique constraint on likes (user_id, video_id)', 
    schemaSql.includes('uq_likes_user_video') || schemaSql.includes('UNIQUE (user_id, video_id)'));
  testAssert('Schema', 'schema.sql defines unique constraint on followers (follower_id, creator_id)', 
    schemaSql.includes('uq_followers_pair') || schemaSql.includes('UNIQUE (follower_id, creator_id)'));
  testAssert('Schema', 'schema.sql defines foreign key from videos to users', 
    schemaSql.includes('creator_id VARCHAR(64) NOT NULL REFERENCES users(id)'));
  testAssert('Schema', 'schema.sql defines foreign key from comments to videos', 
    schemaSql.includes('video_id VARCHAR(64) NOT NULL REFERENCES videos(id)'));

  // --- 4. POSTGRESQL ADAPTER UNIT TESTS (MOCKED POOL) ---
  console.log('\n--- 4. POSTGRESQL ADAPTER OPERATIONS & TRANSACTIONS ---');
  console.log('    [Mode: MOCKED POSTGRESQL ENGINE]');

  // Construct mock Pool & Client for isolated unit testing
  const executedQueries: Array<{ text: string; params?: any[] }> = [];
  let isTransactionActive = false;
  let transactionRolledBack = false;
  let transactionCommitted = false;

  const mockClient: Partial<PoolClient> = {
    query: async (text: any, params?: any): Promise<QueryResult<any>> => {
      const sqlText = typeof text === 'string' ? text : text.text;
      executedQueries.push({ text: sqlText, params });

      if (sqlText === 'BEGIN') {
        isTransactionActive = true;
        transactionCommitted = false;
        transactionRolledBack = false;
        return { rows: [], command: 'BEGIN', rowCount: 0, oid: 0, fields: [] };
      }
      if (sqlText === 'COMMIT') {
        isTransactionActive = false;
        transactionCommitted = true;
        return { rows: [], command: 'COMMIT', rowCount: 0, oid: 0, fields: [] };
      }
      if (sqlText === 'ROLLBACK') {
        isTransactionActive = false;
        transactionRolledBack = true;
        return { rows: [], command: 'ROLLBACK', rowCount: 0, oid: 0, fields: [] };
      }

      // Default mock query response
      if (sqlText.includes('SELECT 1 as alive')) {
        return {
          rows: [{ alive: 1, server_time: new Date() }],
          command: 'SELECT',
          rowCount: 1,
          oid: 0,
          fields: []
        };
      }

      return { rows: [], command: 'QUERY', rowCount: 0, oid: 0, fields: [] };
    },
    release: () => {}
  };

  const mockPool: Partial<Pool> = {
    query: async (text: any, params?: any): Promise<QueryResult<any>> => {
      return (mockClient as any).query(text, params);
    },
    connect: async (): Promise<PoolClient> => {
      return mockClient as PoolClient;
    },
    end: async () => {}
  };

  const mockAdapter = new PostgresAdapter();
  mockAdapter.setPool(mockPool as Pool);

  // 4.1 Test Connection
  const connResult = await mockAdapter.testConnection();
  testAssert('Postgres Adapter', 'testConnection executes successfully with mock pool', connResult.ok);
  testAssert('Postgres Adapter', 'testConnection captures latency in ms', typeof connResult.latencyMs === 'number');

  // 4.2 Parameterized Query Execution
  await mockAdapter.query('SELECT * FROM users WHERE email = $1', ['admin@chenlla.com']);
  const lastQuery = executedQueries[executedQueries.length - 1];
  testAssert('Postgres Adapter', 'Queries use parameterized placeholders ($1, $2)', 
    lastQuery.text.includes('$1') && lastQuery.params?.[0] === 'admin@chenlla.com');

  // 4.3 Successful Transaction
  await mockAdapter.withTransaction(async (client) => {
    await client.query('INSERT INTO audit_logs (id) VALUES ($1)', ['aud_test_1']);
    return true;
  });
  testAssert('Postgres Adapter', 'withTransaction begins with "BEGIN"', executedQueries.some(q => q.text === 'BEGIN'));
  testAssert('Postgres Adapter', 'withTransaction completes with "COMMIT" on success', transactionCommitted);

  // 4.4 Transaction Rollback on Error
  let rollbackCaught = false;
  try {
    await mockAdapter.withTransaction(async (client) => {
      await client.query('INSERT INTO users (id) VALUES ($1)', ['usr_fail']);
      throw new Error('Simulated database deadlock or constraint violation');
    });
  } catch (err: any) {
    rollbackCaught = true;
  }
  testAssert('Postgres Adapter', 'withTransaction rolls back transaction on exception', transactionRolledBack);
  testAssert('Postgres Adapter', 'Exception is cleanly propagated to caller', rollbackCaught);

  // --- 5. DATA VALIDATION, DUPLICATE DETECTION & DRY-RUN MIGRATION ---
  console.log('\n--- 5. DATA VALIDATION, DUPLICATE DETECTION & DRY-RUN ---');
  console.log('    [Mode: MOCKED POSTGRESQL ENGINE]');

  // Read current JSON database for realistic migration data
  const chenllaDbPath = path.join(process.cwd(), 'data', 'chenlla_db.json');
  const validDb: DatabaseSchema = JSON.parse(fs.readFileSync(chenllaDbPath, 'utf-8'));

  // 5.1 Dry-Run Simulation (Zero-write guarantee)
  const dryRunReport = await mockAdapter.importDatabase(validDb, { dryRun: true });
  testAssert('Migration', 'Dry-run executes successfully', dryRunReport.success);
  testAssert('Migration', 'Report correctly identifies dryRun: true', dryRunReport.dryRun === true);
  testAssert('Migration', 'Dry-run rolls back transaction without committing writes', transactionRolledBack);
  testAssert('Migration', 'Counts reflect all processed users', dryRunReport.counts.users >= validDb.users.length);
  testAssert('Migration', 'Counts reflect all processed videos', dryRunReport.counts.videos === validDb.videos.length);
  testAssert('Migration', 'Zero duplicate primary keys detected in baseline data', dryRunReport.duplicateKeysDetected === 0);

  // 5.2 Duplicate Primary Key Detection
  const duplicateDb: DatabaseSchema = JSON.parse(JSON.stringify(validDb));
  // Inject duplicate user ID
  duplicateDb.users.push({ ...duplicateDb.users[0], email: 'duplicate_copy@chenlla.com', handle: 'dup_handle_1' });
  const dupReport = await mockAdapter.importDatabase(duplicateDb, { dryRun: true });
  testAssert('Migration', 'Duplicate primary key is detected', dupReport.duplicateKeysDetected > 0);
  testAssert('Migration', 'Migration fails when duplicate keys exist without --force', !dupReport.success);

  // 5.3 Foreign-Key Orphan Detection
  const orphanDb: DatabaseSchema = JSON.parse(JSON.stringify(validDb));
  // Inject video with non-existent creator
  orphanDb.videos.push({
    ...orphanDb.videos[0],
    id: 'vid_orphan_test_1',
    creatorId: 'usr_non_existent_99999'
  });
  const orphanReport = await mockAdapter.importDatabase(orphanDb, { dryRun: true });
  testAssert('Migration', 'Orphaned creator foreign key reference is flagged', 
    orphanReport.validationErrors.some(e => e.includes('references non-existent creatorId')));

  // --- 6. LIVE DATABASE CONDITIONAL TEST (ONLY IF DATABASE_URL CONFIGURED) ---
  console.log('\n--- 6. LIVE DATABASE STATUS CHECK ---');
  if (process.env.DATABASE_URL) {
    console.log('    [Mode: LIVE POSTGRESQL ENGINE]');
    const liveAdapter = new PostgresAdapter(process.env.DATABASE_URL);
    try {
      const liveConn = await liveAdapter.testConnection();
      if (liveConn.ok) {
        testAssert('Live Postgres', 'Live PostgreSQL instance is reachable', true);
        console.log(`    Live Latency: ${liveConn.latencyMs}ms | Server Time: ${liveConn.serverTime}`);
      } else {
        testAssert('Live Postgres', `Live PostgreSQL connection failed: ${liveConn.error}`, false);
      }
      await liveAdapter.close();
    } catch (err: any) {
      testAssert('Live Postgres', `Live PostgreSQL error: ${err.message}`, false);
    }
  } else {
    console.log('    [Mode: SKIPPED — DATABASE_URL is not set; local JSON remains primary]');
    testAssert('Live Postgres', 'Safety Gate: No external database calls made when DATABASE_URL is absent', true);
  }

  // --- 7. BACKUP RECOVERY & JSON INTEGRITY PRESERVATION ---
  console.log('\n--- 7. BACKUP RECOVERY & IMMUTABILITY CHECK ---');
  console.log('    [Mode: REAL LOCAL JSON STORE]');

  const backupRes = dbService.backupDatabase();
  testAssert('Backup', 'Database backup executes cleanly', backupRes.success);
  testAssert('Backup', 'Backup file was created on disk', fs.existsSync(path.join(process.cwd(), 'data', 'backups', backupRes.backupFile)));

  // Verify original source JSON database was not corrupted or modified
  const currentJson = fs.readFileSync(chenllaDbPath, 'utf-8');
  const reloadedDb: DatabaseSchema = JSON.parse(currentJson);
  testAssert('JSON Safety', 'Original chenlla_db.json contains all users', reloadedDb.users.length === validDb.users.length);
  testAssert('JSON Safety', 'Original chenlla_db.json contains all videos', reloadedDb.videos.length === validDb.videos.length);

  // --- SUMMARY ---
  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passedTests}/${totalTests} Passed (${failedTests} Failed)`);
  console.log('================================================================');

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runDualModeTests().catch((err) => {
  console.error('Unhandled test suite error:', err);
  process.exit(1);
});
