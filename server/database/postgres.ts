/**
 * CHENLLA Platform PostgreSQL Dual-Mode Adapter
 * Brand: CHENLLA ("Watch. Create. Share.")
 * STEP 19B: Persistent PostgreSQL Dual-Mode Integration
 *
 * Implements connection pooling, parameterized queries, schema initialization,
 * transactional imports, exports, and health checks for all 12 collections.
 */

import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import fs from 'fs';
import path from 'path';
import { logger } from '../logger';
import { 
  DatabaseSchema, 
  DBUser, 
  DBLike, 
  DBFollower, 
  DBPlaylist, 
  DBWatchHistory, 
  DBReport, 
  DBAuditLog, 
  DBViewLog, 
  DBSearchHistory 
} from '../db';
import { Video, Comment, NotificationItem } from '../../src/types';

export interface PostgresConfig {
  connectionString: string;
  maxConnections?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
  ssl?: boolean | { rejectUnauthorized: boolean };
}

export interface MigrationReport {
  success: boolean;
  dryRun: boolean;
  timestamp: string;
  durationMs: number;
  counts: {
    users: number;
    videos: number;
    comments: number;
    likes: number;
    followers: number;
    playlists: number;
    watchHistory: number;
    notifications: number;
    reports: number;
    viewLogs: number;
    searchHistory: number;
    auditLogs: number;
    total: number;
  };
  validationErrors: string[];
  duplicateKeysDetected: number;
  orphanedRecordsCleaned: number;
}

// ============================================================================
// ROW MAPPERS: PostgreSQL snake_case to CHENLLA camelCase contracts
// ============================================================================

export function mapUserRow(r: any): DBUser {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    passwordHash: r.password_hash,
    handle: r.handle,
    avatar: r.avatar,
    coverImage: r.cover_image || undefined,
    banner: r.banner || undefined,
    bio: r.bio || undefined,
    role: r.role,
    verified: !!r.verified,
    status: r.status,
    suspensionReason: r.suspension_reason || undefined,
    publishingSuspended: !!r.publishing_suspended,
    restrictions: r.restrictions || undefined,
    strikes: Number(r.strikes) || 0,
    strikeHistory: r.strike_history || [],
    subscribersCount: Number(r.subscribers_count) || 0,
    followingCount: Number(r.following_count) || 0,
    savedVideoIds: r.saved_video_ids || [],
    watchLaterVideoIds: r.watch_later_video_ids || [],
    preferences: r.preferences || undefined,
    category: r.category || undefined,
    location: r.location || undefined,
    website: r.website || undefined,
    socialLinks: r.social_links || undefined,
    channelVisibility: r.channel_visibility || 'public',
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined
  };
}

export function mapVideoRow(r: any): Video {
  return {
    id: r.id,
    creatorId: r.creator_id,
    title: r.title,
    description: r.description || '',
    category: r.category || 'General',
    tags: Array.isArray(r.tags) ? r.tags : [],
    duration: r.duration || '0:00',
    durationSec: Number(r.duration_sec) || 0,
    views: Number(r.views) || 0,
    uploadDate: r.upload_date || '',
    likes: Number(r.likes) || 0,
    dislikes: Number(r.dislikes) || 0,
    videoUrl: r.video_url,
    thumbnail: r.thumbnail || '',
    thumbnailUrl: r.thumbnail_url || r.thumbnail || '',
    creator: r.creator_snapshot || {},
    visibility: r.visibility || 'public',
    status: r.status || 'published',
    moderationStatus: r.moderation_status || 'active',
    moderationReason: r.moderation_reason || undefined,
    isFeatured: !!r.is_featured,
    isTrending: !!r.is_trending,
    isShort: !!r.is_short,
    aspectRatio: r.aspect_ratio || '16:9',
    commentsCount: Number(r.comments_count) || 0,
    renditions: r.renditions || undefined,
    hlsMasterUrl: r.hls_master_url || undefined,
    hlsStatus: r.hls_status || undefined,
    hlsError: r.hls_error || undefined,
    scheduledPublishAt: r.scheduled_publish_at ? new Date(r.scheduled_publish_at).toISOString() : undefined,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

export function mapCommentRow(r: any): Comment {
  return {
    id: r.id,
    videoId: r.video_id,
    userId: r.user_id,
    user: r.user_snapshot || {},
    content: r.content,
    timestamp: r.timestamp || 'Just now',
    likes: Number(r.likes) || 0,
    isLikedByUser: !!r.is_liked_by_user,
    parentCommentId: r.parent_comment_id || undefined,
    replies: r.replies || [],
    isHidden: !!r.is_hidden,
    hiddenReason: r.hidden_reason || undefined,
    originalContent: r.original_content || undefined
  };
}

export function mapPlaylistRow(r: any): DBPlaylist {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    description: r.description || '',
    isPrivate: !!r.is_private,
    visibility: r.visibility || 'public',
    thumbnailUrl: r.thumbnail_url || '',
    videoIds: Array.isArray(r.video_ids) ? r.video_ids : [],
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

export function mapWatchHistoryRow(r: any): DBWatchHistory {
  return {
    id: r.id,
    userId: r.user_id,
    videoId: r.video_id,
    progressPercent: Number(r.progress_percent) || 0,
    lastPositionSec: Number(r.last_position_sec) || 0,
    durationSec: Number(r.duration_sec) || 0,
    completed: !!r.completed,
    lastWatchedAt: r.last_watched_at ? new Date(r.last_watched_at).toISOString() : new Date().toISOString()
  };
}

export function mapNotificationRow(r: any): NotificationItem {
  return {
    id: r.id,
    userId: r.user_id,
    type: r.type,
    title: r.title,
    message: r.message,
    link: r.link || '',
    read: !!r.read,
    actor: r.actor || undefined,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
  };
}

export function mapReportRow(r: any): DBReport {
  return {
    id: r.id,
    reporterId: r.reporter_id || '',
    reporterName: r.reporter_name || undefined,
    videoId: r.video_id || undefined,
    channelId: r.channel_id || undefined,
    commentId: r.comment_id || undefined,
    playlistId: r.playlist_id || undefined,
    targetType: r.target_type || undefined,
    targetTitle: r.target_title || undefined,
    reason: r.reason,
    details: r.details,
    status: r.status,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    resolvedAt: r.resolved_at ? new Date(r.resolved_at).toISOString() : undefined,
    resolvedBy: r.resolved_by || undefined,
    actionTaken: r.action_taken || undefined,
    copyrightInfo: r.copyright_info || undefined
  };
}

export function mapAuditLogRow(r: any): DBAuditLog {
  return {
    id: r.id,
    adminId: r.admin_id,
    adminEmail: r.admin_email,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    targetTitle: r.target_title || undefined,
    details: r.details || undefined,
    reason: r.reason || undefined,
    ip: r.ip || undefined,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
  };
}

export class PostgresAdapter {
  private pool: Pool | null = null;
  private connectionString: string | null = null;
  private initialized = false;
  public lastSslConfig: any = null;

  constructor(optionsOrString?: string | { connectionString?: string; mockPool?: Pool }) {
    if (typeof optionsOrString === 'string') {
      this.initPool(optionsOrString);
    } else if (optionsOrString && typeof optionsOrString === 'object') {
      if (optionsOrString.mockPool) {
        this.setPool(optionsOrString.mockPool);
      }
      if (optionsOrString.connectionString) {
        this.initPool(optionsOrString.connectionString, optionsOrString.mockPool);
      }
    }
  }

  /**
   * Initializes or reconfigures connection pool with safe SSL parameters.
   */
  public initPool(connectionString: string, existingPool?: Pool): void {
    if (this.pool && !existingPool) {
      try {
        this.pool.end();
      } catch {}
    }

    this.connectionString = connectionString;
    const isNeonOrCloud = connectionString.includes('neon.tech') || 
                          connectionString.includes('supabase.co') || 
                          connectionString.includes('amazonaws.com') ||
                          connectionString.includes('google') ||
                          connectionString.includes('sslmode=require');

    // Secure TLS configuration: enforce trusted certificate authority validation by default.
    // Self-signed certificates without CA verification are only allowed if explicitly set via PG_SSL_ALLOW_SELFSIGNED="true".
    let sslConfig: boolean | { rejectUnauthorized: boolean; ca?: string } | undefined = undefined;
    if (isNeonOrCloud || process.env.PGSSLMODE === 'require') {
      const allowSelfSigned = process.env.PG_SSL_ALLOW_SELFSIGNED === 'true';
      sslConfig = {
        rejectUnauthorized: !allowSelfSigned
      };
      if (process.env.PG_SSL_CA) {
        sslConfig.ca = process.env.PG_SSL_CA;
      }
    }

    this.lastSslConfig = sslConfig;

    if (!existingPool) {
      this.pool = new Pool({
        connectionString,
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 8000,
        ssl: sslConfig
      });

      this.pool.on('error', (err) => {
        logger.error('[PostgreSQL] Unexpected client pool error', { error: err.message });
      });
    }
  }

  /**
   * Directly inject an existing or mock pool (useful for test suites).
   */
  public setPool(pool: Pool): void {
    this.pool = pool;
  }

  public getPool(): Pool | null {
    return this.pool;
  }

  /**
   * Verifies connectivity to the PostgreSQL instance without exposing secrets.
   */
  public async testConnection(): Promise<{ ok: boolean; latencyMs?: number; serverTime?: string; error?: string }> {
    if (!this.pool) {
      return { ok: false, error: 'PostgreSQL pool is not initialized. Check DATABASE_URL.' };
    }

    const start = Date.now();
    try {
      const res = await this.pool.query('SELECT 1 as alive, NOW() as server_time;');
      const latencyMs = Date.now() - start;
      const serverTime = res.rows[0]?.server_time?.toISOString?.() || String(res.rows[0]?.server_time || '');
      return { ok: true, latencyMs, serverTime };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      return { 
        ok: false, 
        latencyMs, 
        error: `Database connection failed: ${err.message || 'unknown error'}` 
      };
    }
  }

  /**
   * Execute a single parameterized query safely.
   */
  public async query<T extends QueryResultRow = any>(text: string, params: any[] = []): Promise<QueryResult<T>> {
    if (!this.pool) {
      throw new Error('PostgreSQL adapter is not connected to a database pool.');
    }
    return this.pool.query<T>(text, params);
  }

  /**
   * Executes callback within an isolated transaction with automatic rollback on error.
   */
  public async withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    if (!this.pool) {
      throw new Error('PostgreSQL adapter is not connected to a database pool.');
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {}
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Applies schema.sql to the database idempotently.
   */
  public async initSchema(schemaPath?: string): Promise<void> {
    const targetPath = schemaPath || path.join(__dirname, 'schema.sql');
    if (!fs.existsSync(targetPath)) {
      throw new Error(`Schema file not found at: ${targetPath}`);
    }

    const sql = fs.readFileSync(targetPath, 'utf-8');
    await this.withTransaction(async (client) => {
      await client.query(sql);
    });
    this.initialized = true;
    logger.info('[PostgreSQL] Database schema verified and initialized.');
  }

  // --------------------------------------------------------------------------
  // COLLECTION EXPORT: PostgreSQL -> DatabaseSchema JSON
  // --------------------------------------------------------------------------

  public async exportDatabase(): Promise<DatabaseSchema> {
    if (!this.pool) {
      throw new Error('Cannot export: PostgreSQL adapter is not connected.');
    }

    const [
      usersRes,
      videosRes,
      commentsRes,
      likesRes,
      followersRes,
      playlistsRes,
      historyRes,
      notifsRes,
      reportsRes,
      viewsRes,
      searchRes,
      auditRes
    ] = await Promise.all([
      this.pool.query('SELECT * FROM users ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM videos ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM comments ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM likes ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM followers ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM playlists ORDER BY created_at ASC'),
      this.pool.query('SELECT * FROM watch_history ORDER BY last_watched_at DESC'),
      this.pool.query('SELECT * FROM notifications ORDER BY created_at DESC'),
      this.pool.query('SELECT * FROM reports ORDER BY created_at DESC'),
      this.pool.query('SELECT * FROM view_logs ORDER BY timestamp DESC'),
      this.pool.query('SELECT * FROM search_history ORDER BY created_at DESC'),
      this.pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC')
    ]);

    // Map PostgreSQL snake_case to CHENLLA camelCase entity contracts
    const users: DBUser[] = usersRes.rows.map(r => ({
      id: r.id,
      name: r.name,
      email: r.email,
      passwordHash: r.password_hash,
      handle: r.handle,
      avatar: r.avatar,
      coverImage: r.cover_image || undefined,
      banner: r.banner || undefined,
      bio: r.bio || undefined,
      role: r.role,
      verified: r.verified,
      status: r.status,
      suspensionReason: r.suspension_reason || undefined,
      publishingSuspended: r.publishing_suspended,
      restrictions: r.restrictions || undefined,
      strikes: r.strikes,
      strikeHistory: r.strike_history || [],
      subscribersCount: r.subscribers_count,
      followingCount: r.following_count,
      savedVideoIds: r.saved_video_ids || [],
      watchLaterVideoIds: r.watch_later_video_ids || [],
      preferences: r.preferences || undefined,
      category: r.category || undefined,
      location: r.location || undefined,
      website: r.website || undefined,
      socialLinks: r.social_links || undefined,
      channelVisibility: r.channel_visibility || 'public',
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined
    }));

    const videos: Video[] = videosRes.rows.map(r => ({
      id: r.id,
      creatorId: r.creator_id,
      title: r.title,
      description: r.description || '',
      category: r.category || 'General',
      tags: Array.isArray(r.tags) ? r.tags : [],
      duration: r.duration || '0:00',
      durationSec: r.duration_sec || 0,
      views: r.views || 0,
      uploadDate: r.upload_date || '',
      likes: r.likes || 0,
      dislikes: r.dislikes || 0,
      videoUrl: r.video_url,
      thumbnail: r.thumbnail || '',
      thumbnailUrl: r.thumbnail_url || r.thumbnail || '',
      creator: r.creator_snapshot || {},
      visibility: r.visibility || 'public',
      status: r.status || 'published',
      moderationStatus: r.moderation_status || 'active',
      moderationReason: r.moderation_reason || undefined,
      isFeatured: !!r.is_featured,
      isTrending: !!r.is_trending,
      isShort: !!r.is_short,
      aspectRatio: r.aspect_ratio || '16:9',
      commentsCount: r.comments_count || 0,
      renditions: r.renditions || undefined,
      hlsMasterUrl: r.hls_master_url || undefined,
      hlsStatus: r.hls_status || undefined,
      hlsError: r.hls_error || undefined,
      scheduledPublishAt: r.scheduled_publish_at ? new Date(r.scheduled_publish_at).toISOString() : undefined,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
    }));

    const comments: Comment[] = commentsRes.rows.map(r => ({
      id: r.id,
      videoId: r.video_id,
      userId: r.user_id,
      user: r.user_snapshot || {},
      content: r.content,
      timestamp: r.timestamp || 'Just now',
      likes: r.likes || 0,
      isLikedByUser: !!r.is_liked_by_user,
      parentCommentId: r.parent_comment_id || undefined,
      replies: r.replies || [],
      isHidden: !!r.is_hidden,
      hiddenReason: r.hidden_reason || undefined,
      originalContent: r.original_content || undefined
    }));

    const likes: DBLike[] = likesRes.rows.map(r => ({
      id: r.id,
      userId: r.user_id,
      videoId: r.video_id,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
    }));

    const followers: DBFollower[] = followersRes.rows.map(r => ({
      id: r.id,
      followerId: r.follower_id,
      creatorId: r.creator_id,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
    }));

    const playlists: DBPlaylist[] = playlistsRes.rows.map(r => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      description: r.description || '',
      isPrivate: !!r.is_private,
      visibility: r.visibility || 'public',
      thumbnailUrl: r.thumbnail_url || '',
      videoIds: Array.isArray(r.video_ids) ? r.video_ids : [],
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
    }));

    const watchHistory: DBWatchHistory[] = historyRes.rows.map(r => ({
      id: r.id,
      userId: r.user_id,
      videoId: r.video_id,
      progressPercent: Number(r.progress_percent) || 0,
      lastPositionSec: r.last_position_sec || 0,
      durationSec: r.duration_sec || 0,
      completed: !!r.completed,
      lastWatchedAt: r.last_watched_at ? new Date(r.last_watched_at).toISOString() : new Date().toISOString()
    }));

    const notifications: NotificationItem[] = notifsRes.rows.map(r => ({
      id: r.id,
      userId: r.user_id,
      type: r.type,
      title: r.title,
      message: r.message,
      link: r.link || '',
      read: !!r.read,
      actor: r.actor || undefined,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : 'Just now'
    }));

    const reports: DBReport[] = reportsRes.rows.map(r => ({
      id: r.id,
      reporterId: r.reporter_id,
      reporterName: r.reporter_name || undefined,
      videoId: r.video_id || undefined,
      channelId: r.channel_id || undefined,
      commentId: r.comment_id || undefined,
      playlistId: r.playlist_id || undefined,
      targetType: r.target_type || undefined,
      targetTitle: r.target_title || undefined,
      reason: r.reason,
      details: r.details,
      status: r.status,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      resolvedAt: r.resolved_at ? new Date(r.resolved_at).toISOString() : undefined,
      resolvedBy: r.resolved_by || undefined,
      actionTaken: r.action_taken || undefined,
      copyrightInfo: r.copyright_info || undefined
    }));

    const viewLogs: DBViewLog[] = viewsRes.rows.map(r => ({
      id: r.id,
      videoId: r.video_id,
      viewerKey: r.viewer_key,
      timestamp: Number(r.timestamp)
    }));

    const searchHistory: DBSearchHistory[] = searchRes.rows.map(r => ({
      id: r.id,
      userId: r.user_id,
      query: r.query,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
    }));

    const auditLogs: DBAuditLog[] = auditRes.rows.map(r => ({
      id: r.id,
      adminId: r.admin_id,
      adminEmail: r.admin_email,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      targetTitle: r.target_title || undefined,
      details: r.details || undefined,
      reason: r.reason || undefined,
      ip: r.ip || undefined,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
    }));

    return {
      users,
      videos,
      comments,
      likes,
      followers,
      playlists,
      watchHistory,
      notifications,
      reports,
      viewLogs,
      searchHistory,
      auditLogs
    };
  }

  // --------------------------------------------------------------------------
  // COLLECTION IMPORT: DatabaseSchema JSON -> PostgreSQL (with Dry Run)
  // --------------------------------------------------------------------------

  public async importDatabase(
    data: DatabaseSchema, 
    options: { dryRun?: boolean; force?: boolean } = {}
  ): Promise<MigrationReport> {
    const start = Date.now();
    const dryRun = !!options.dryRun;
    const validationErrors: string[] = [];
    let duplicateKeysDetected = 0;
    let orphanedRecordsCleaned = 0;

    // 1. Data Schema Sanity Verification
    if (!data || typeof data !== 'object') {
      throw new Error('Migration failed: Source data is not a valid DatabaseSchema object.');
    }
    const requiredKeys: (keyof DatabaseSchema)[] = [
      'users', 'videos', 'comments', 'likes', 'followers', 'playlists',
      'watchHistory', 'notifications', 'reports', 'viewLogs', 'searchHistory', 'auditLogs'
    ];
    for (const key of requiredKeys) {
      if (!Array.isArray(data[key])) {
        validationErrors.push(`Missing or non-array collection: "${key}".`);
      }
    }
    if (validationErrors.length > 0) {
      throw new Error(`Migration schema validation failed: ${validationErrors.join(' | ')}`);
    }

    // 2. Referential Integrity & Primary Key Checks
    const userIds = new Set<string>();
    const userEmails = new Set<string>();
    const userHandles = new Set<string>();

    for (const user of data.users) {
      if (!user.id || !user.email) {
        validationErrors.push(`User record missing required ID or Email: ${JSON.stringify(user).slice(0, 80)}`);
      }
      if (userIds.has(user.id)) {
        duplicateKeysDetected++;
        validationErrors.push(`Duplicate user ID detected: "${user.id}"`);
      }
      userIds.add(user.id);

      const normEmail = user.email.toLowerCase().trim();
      if (userEmails.has(normEmail)) {
        validationErrors.push(`Duplicate user email detected: "${normEmail}"`);
      }
      userEmails.add(normEmail);

      const normHandle = user.handle.toLowerCase().trim();
      if (userHandles.has(normHandle)) {
        validationErrors.push(`Duplicate user handle detected: "${normHandle}"`);
      }
      userHandles.add(normHandle);
    }

    // Auto-reconcile embedded creator profiles from videos into users for relational integrity
    const workingUsers: DBUser[] = [...data.users];
    for (const video of data.videos) {
      if (video.creatorId && !userIds.has(video.creatorId) && video.creator && video.creator.name) {
        const handle = (video.creator.handle || video.creatorId).replace('@', '');
        const email = `${handle}@chenlla.com`;
        const syntheticUser: DBUser = {
          id: video.creator.id || video.creatorId,
          name: video.creator.name,
          email,
          passwordHash: '',
          handle,
          avatar: video.creator.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
          coverImage: video.creator.coverImage,
          banner: video.creator.coverImage,
          bio: video.creator.bio,
          category: video.creator.category || 'Cinema',
          role: 'creator',
          verified: !!video.creator.verified,
          subscribersCount: video.creator.followers || 0,
          followingCount: video.creator.following || 0,
          createdAt: video.createdAt || new Date().toISOString()
        };
        workingUsers.push(syntheticUser);
        userIds.add(syntheticUser.id);
        userEmails.add(email.toLowerCase().trim());
        userHandles.add(handle.toLowerCase().trim());
      }
    }

    const videoIds = new Set<string>();
    for (const video of data.videos) {
      if (!video.id) {
        validationErrors.push(`Video record missing ID.`);
      }
      if (videoIds.has(video.id)) {
        duplicateKeysDetected++;
        validationErrors.push(`Duplicate video ID detected: "${video.id}"`);
      }
      videoIds.add(video.id);

      // Verify creator exists
      const cid = video.creatorId || (video.creator && video.creator.id);
      if (!cid || !userIds.has(cid)) {
        validationErrors.push(`Video "${video.id}" references non-existent creatorId "${video.creatorId}"`);
      }
    }

    // Filter or report orphan relations
    const validComments = data.comments.filter(c => {
      const authorId = c.userId || (c.user && (c.user as any).id);
      const ok = videoIds.has(c.videoId) && (authorId ? userIds.has(authorId) : true);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    const validLikes = data.likes.filter(l => {
      const ok = videoIds.has(l.videoId) && userIds.has(l.userId);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    const validFollowers = data.followers.filter(f => {
      const ok = userIds.has(f.followerId) && userIds.has(f.creatorId);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    const validPlaylists = data.playlists.filter(p => {
      const ok = userIds.has(p.userId);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    const validHistory = data.watchHistory.filter(w => {
      const ok = userIds.has(w.userId) && videoIds.has(w.videoId);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    const validNotifs = data.notifications.filter(n => {
      const ok = userIds.has(n.userId);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    const validReports = data.reports.filter(r => {
      const ok = userIds.has(r.reporterId);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    const validViewLogs = data.viewLogs.filter(v => {
      const ok = videoIds.has(v.videoId);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    const validSearch = data.searchHistory.filter(s => {
      const ok = userIds.has(s.userId);
      if (!ok) orphanedRecordsCleaned++;
      return ok;
    });

    if (validationErrors.length > 0 && !options.force) {
      return {
        success: false,
        dryRun,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - start,
        counts: {
          users: data.users.length,
          videos: data.videos.length,
          comments: data.comments.length,
          likes: data.likes.length,
          followers: data.followers.length,
          playlists: data.playlists.length,
          watchHistory: data.watchHistory.length,
          notifications: data.notifications.length,
          reports: data.reports.length,
          viewLogs: data.viewLogs.length,
          searchHistory: data.searchHistory.length,
          auditLogs: data.auditLogs.length,
          total: data.users.length + data.videos.length + data.comments.length
        },
        validationErrors,
        duplicateKeysDetected,
        orphanedRecordsCleaned
      };
    }

    // 3. Execute Transactional Database Load
    if (!this.pool) {
      throw new Error('PostgreSQL adapter is not connected to a database pool.');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Users
      for (const u of workingUsers) {
        await client.query(`
          INSERT INTO users (
            id, name, email, password_hash, handle, avatar, cover_image, banner, bio,
            role, verified, status, suspension_reason, publishing_suspended,
            restrictions, strikes, strike_history, subscribers_count, following_count,
            saved_video_ids, watch_later_video_ids, preferences, category, location,
            website, social_links, channel_visibility, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            email = EXCLUDED.email,
            password_hash = EXCLUDED.password_hash,
            handle = EXCLUDED.handle,
            avatar = EXCLUDED.avatar,
            role = EXCLUDED.role,
            verified = EXCLUDED.verified,
            subscribers_count = EXCLUDED.subscribers_count,
            following_count = EXCLUDED.following_count,
            updated_at = EXCLUDED.updated_at;
        `, [
          u.id, u.name, u.email, u.passwordHash, u.handle, u.avatar, u.coverImage || null, u.banner || null, u.bio || null,
          u.role || 'user', !!u.verified, u.status || 'active', u.suspensionReason || null, !!u.publishingSuspended,
          JSON.stringify(u.restrictions || {}), u.strikes || 0, JSON.stringify(u.strikeHistory || []),
          u.subscribersCount || 0, u.followingCount || 0,
          JSON.stringify(u.savedVideoIds || []), JSON.stringify(u.watchLaterVideoIds || []),
          JSON.stringify(u.preferences || {}), u.category || null, u.location || null,
          u.website || null, JSON.stringify(u.socialLinks || {}), u.channelVisibility || 'public',
          u.createdAt ? new Date(u.createdAt) : new Date(),
          u.updatedAt ? new Date(u.updatedAt) : new Date()
        ]);
      }

      // 2. Videos
      for (const v of data.videos) {
        await client.query(`
          INSERT INTO videos (
            id, creator_id, title, description, category, tags, duration, duration_sec,
            views, upload_date, likes, dislikes, video_url, thumbnail, thumbnail_url,
            creator_snapshot, visibility, status, moderation_status, moderation_reason,
            is_featured, is_trending, is_short, aspect_ratio, comments_count, renditions,
            hls_master_url, hls_status, hls_error, scheduled_publish_at, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32)
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            description = EXCLUDED.description,
            views = EXCLUDED.views,
            likes = EXCLUDED.likes,
            visibility = EXCLUDED.visibility,
            status = EXCLUDED.status,
            moderation_status = EXCLUDED.moderation_status,
            updated_at = EXCLUDED.updated_at;
        `, [
          v.id, v.creatorId || v.creator.id, v.title, v.description || '', v.category || 'General', JSON.stringify(v.tags || []),
          v.duration || '0:00', v.durationSec || 0, v.views || 0, v.uploadDate || '', v.likes || 0, v.dislikes || 0,
          v.videoUrl, v.thumbnail || '', v.thumbnailUrl || v.thumbnail || '', JSON.stringify(v.creator || {}),
          v.visibility || 'public', v.status || 'published', v.moderationStatus || 'active', (v as any).moderationReason || null,
          !!v.isFeatured, !!v.isTrending, !!v.isShort, v.aspectRatio || '16:9', v.commentsCount || 0,
          JSON.stringify((v as any).renditions || {}), (v as any).hlsMasterUrl || null, (v as any).hlsStatus || null, (v as any).hlsError || null,
          (v as any).scheduledPublishAt ? new Date((v as any).scheduledPublishAt) : null,
          v.createdAt ? new Date(v.createdAt) : new Date(),
          v.updatedAt ? new Date(v.updatedAt) : new Date()
        ]);
      }

      // 3. Comments
      for (const c of validComments) {
        await client.query(`
          INSERT INTO comments (
            id, video_id, user_id, user_snapshot, content, timestamp, likes,
            is_liked_by_user, parent_comment_id, replies, is_hidden, hidden_reason,
            original_content, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
          ON CONFLICT (id) DO NOTHING;
        `, [
          c.id, c.videoId, c.userId || (c.user as any).id || 'usr_anonymous', JSON.stringify(c.user || {}), c.content, c.timestamp || 'Just now',
          c.likes || 0, !!c.isLikedByUser, c.parentCommentId || null, JSON.stringify(c.replies || []),
          !!(c as any).isHidden, (c as any).hiddenReason || null, (c as any).originalContent || null,
          new Date(), new Date()
        ]);
      }

      // 4. Likes
      for (const l of validLikes) {
        await client.query(`
          INSERT INTO likes (id, user_id, video_id, created_at)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (user_id, video_id) DO NOTHING;
        `, [l.id, l.userId, l.videoId, l.createdAt ? new Date(l.createdAt) : new Date()]);
      }

      // 5. Followers (BONDS)
      for (const f of validFollowers) {
        await client.query(`
          INSERT INTO followers (id, follower_id, creator_id, created_at)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (follower_id, creator_id) DO NOTHING;
        `, [f.id, f.followerId, f.creatorId, f.createdAt ? new Date(f.createdAt) : new Date()]);
      }

      // 6. Playlists
      for (const p of validPlaylists) {
        await client.query(`
          INSERT INTO playlists (
            id, user_id, title, description, is_private, visibility, thumbnail_url, video_ids, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            description = EXCLUDED.description,
            video_ids = EXCLUDED.video_ids,
            updated_at = EXCLUDED.updated_at;
        `, [
          p.id, p.userId, p.title, p.description || '', !!p.isPrivate, p.visibility || 'public',
          p.thumbnailUrl || '', JSON.stringify(p.videoIds || []),
          p.createdAt ? new Date(p.createdAt) : new Date(),
          p.updatedAt ? new Date(p.updatedAt) : new Date()
        ]);
      }

      // 7. Watch History
      for (const w of validHistory) {
        await client.query(`
          INSERT INTO watch_history (
            id, user_id, video_id, progress_percent, last_position_sec, duration_sec, completed, last_watched_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT (id) DO NOTHING;
        `, [
          w.id, w.userId, w.videoId, w.progressPercent || 0, w.lastPositionSec || 0,
          w.durationSec || 0, !!w.completed,
          w.lastWatchedAt ? new Date(w.lastWatchedAt) : new Date()
        ]);
      }

      // 8. Notifications
      for (const n of validNotifs) {
        await client.query(`
          INSERT INTO notifications (
            id, user_id, type, title, message, link, read, actor, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          ON CONFLICT (id) DO NOTHING;
        `, [
          n.id, n.userId, n.type, n.title, n.message, n.link || '', !!n.read,
          JSON.stringify(n.actor || {}),
          n.createdAt ? new Date(n.createdAt) : new Date()
        ]);
      }

      // 9. Reports
      for (const r of validReports) {
        await client.query(`
          INSERT INTO reports (
            id, reporter_id, reporter_name, video_id, channel_id, comment_id, playlist_id,
            target_type, target_title, reason, details, status, created_at, resolved_at,
            resolved_by, action_taken, copyright_info
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
          ON CONFLICT (id) DO NOTHING;
        `, [
          r.id, r.reporterId, r.reporterName || null, r.videoId || null, r.channelId || null,
          r.commentId || null, r.playlistId || null, r.targetType || null, r.targetTitle || null,
          r.reason, r.details, r.status || 'pending',
          r.createdAt ? new Date(r.createdAt) : new Date(),
          r.resolvedAt ? new Date(r.resolvedAt) : null,
          r.resolvedBy || null, r.actionTaken || null, JSON.stringify(r.copyrightInfo || {})
        ]);
      }

      // 10. View Logs
      for (const vl of validViewLogs) {
        await client.query(`
          INSERT INTO view_logs (id, video_id, viewer_key, timestamp)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (id) DO NOTHING;
        `, [vl.id, vl.videoId, vl.viewerKey, vl.timestamp]);
      }

      // 11. Search History
      for (const sh of validSearch) {
        await client.query(`
          INSERT INTO search_history (id, user_id, query, created_at)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (id) DO NOTHING;
        `, [sh.id, sh.userId, sh.query, sh.createdAt ? new Date(sh.createdAt) : new Date()]);
      }

      // 12. Audit Logs
      for (const al of data.auditLogs) {
        await client.query(`
          INSERT INTO audit_logs (
            id, admin_id, admin_email, action, target_type, target_id, target_title, details, reason, ip, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (id) DO NOTHING;
        `, [
          al.id, al.adminId, al.adminEmail, al.action, al.targetType, al.targetId,
          al.targetTitle || null, al.details || null, al.reason || null, al.ip || null,
          al.createdAt ? new Date(al.createdAt) : new Date()
        ]);
      }

      // If dry run, roll back transaction so no changes persist
      if (dryRun) {
        await client.query('ROLLBACK');
      } else {
        await client.query('COMMIT');
      }

      const total = workingUsers.length + data.videos.length + validComments.length +
        validLikes.length + validFollowers.length + validPlaylists.length +
        validHistory.length + validNotifs.length + validReports.length +
        validViewLogs.length + validSearch.length + data.auditLogs.length;

      return {
        success: true,
        dryRun,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - start,
        counts: {
          users: workingUsers.length,
          videos: data.videos.length,
          comments: validComments.length,
          likes: validLikes.length,
          followers: validFollowers.length,
          playlists: validPlaylists.length,
          watchHistory: validHistory.length,
          notifications: validNotifs.length,
          reports: validReports.length,
          viewLogs: validViewLogs.length,
          searchHistory: validSearch.length,
          auditLogs: data.auditLogs.length,
          total
        },
        validationErrors,
        duplicateKeysDetected,
        orphanedRecordsCleaned
      };
    } catch (err: any) {
      try {
        await client.query('ROLLBACK');
      } catch {}
      throw new Error(`Transactional migration failed: ${err.message || 'unknown error'}`);
    } finally {
      client.release();
    }
  }

  // ==========================================================================
  // PHASE B & C: GRANULAR SQL CRUD OPERATIONS & DIRECT QUERIES
  // ==========================================================================

  // --- 1. USERS ---
  public async getUserById(id: string): Promise<DBUser | null> {
    const res = await this.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  public async getUserByEmail(email: string): Promise<DBUser | null> {
    const normalized = email.toLowerCase().trim();
    let res = await this.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [normalized]);
    if (res.rows[0]) return mapUserRow(res.rows[0]);
    
    // Check brand transition emails
    if (normalized.endsWith('@vivora.tv')) {
      const chenllaEmail = normalized.replace('@vivora.tv', '@chenlla.com');
      res = await this.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [chenllaEmail]);
      if (res.rows[0]) return mapUserRow(res.rows[0]);
    } else if (normalized.endsWith('@chenlla.com')) {
      const vivoraEmail = normalized.replace('@chenlla.com', '@vivora.tv');
      res = await this.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [vivoraEmail]);
      if (res.rows[0]) return mapUserRow(res.rows[0]);
    }
    return null;
  }

  public async getUserByHandle(handle: string): Promise<DBUser | null> {
    const clean = handle.toLowerCase().replace('@', '');
    let res = await this.query('SELECT * FROM users WHERE LOWER(handle) = LOWER($1) LIMIT 1', [clean]);
    if (res.rows[0]) return mapUserRow(res.rows[0]);

    if (clean === 'vivora') {
      res = await this.query('SELECT * FROM users WHERE LOWER(handle) = LOWER($1) LIMIT 1', ['chenlla']);
      if (res.rows[0]) return mapUserRow(res.rows[0]);
    } else if (clean === 'chenlla') {
      res = await this.query('SELECT * FROM users WHERE LOWER(handle) = LOWER($1) LIMIT 1', ['vivora']);
      if (res.rows[0]) return mapUserRow(res.rows[0]);
    }
    return null;
  }

  public async insertUser(user: DBUser): Promise<DBUser> {
    const query = `
      INSERT INTO users (
        id, name, email, password_hash, handle, avatar, cover_image, banner, bio,
        role, verified, status, suspension_reason, publishing_suspended, restrictions,
        strikes, strike_history, subscribers_count, following_count, saved_video_ids,
        watch_later_video_ids, preferences, category, location, website, social_links,
        channel_visibility, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9,
        $10, $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26,
        $27, $28, $29
      ) RETURNING *;
    `;
    const params = [
      user.id, user.name, user.email, user.passwordHash, user.handle, user.avatar,
      user.coverImage || null, user.banner || null, user.bio || null,
      user.role || 'user', !!user.verified, user.status || 'active',
      user.suspensionReason || null, !!user.publishingSuspended,
      user.restrictions ? JSON.stringify(user.restrictions) : null,
      user.strikes || 0, JSON.stringify(user.strikeHistory || []),
      user.subscribersCount || 0, user.followingCount || 0,
      JSON.stringify(user.savedVideoIds || []), JSON.stringify(user.watchLaterVideoIds || []),
      user.preferences ? JSON.stringify(user.preferences) : null,
      user.category || null, user.location || null, user.website || null,
      user.socialLinks ? JSON.stringify(user.socialLinks) : null,
      user.channelVisibility || 'public',
      user.createdAt ? new Date(user.createdAt) : new Date(),
      user.updatedAt ? new Date(user.updatedAt) : new Date()
    ];
    const res = await this.query(query, params);
    return mapUserRow(res.rows[0]);
  }

  public async updateUser(id: string, updates: Partial<DBUser>): Promise<DBUser | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    const mapping: Record<string, string> = {
      name: 'name',
      email: 'email',
      passwordHash: 'password_hash',
      handle: 'handle',
      avatar: 'avatar',
      coverImage: 'cover_image',
      banner: 'banner',
      bio: 'bio',
      role: 'role',
      verified: 'verified',
      status: 'status',
      suspensionReason: 'suspension_reason',
      publishingSuspended: 'publishing_suspended',
      restrictions: 'restrictions',
      strikes: 'strikes',
      strikeHistory: 'strike_history',
      subscribersCount: 'subscribers_count',
      followingCount: 'following_count',
      savedVideoIds: 'saved_video_ids',
      watchLaterVideoIds: 'watch_later_video_ids',
      preferences: 'preferences',
      category: 'category',
      location: 'location',
      website: 'website',
      socialLinks: 'social_links',
      channelVisibility: 'channel_visibility'
    };

    for (const [key, col] of Object.entries(mapping)) {
      if ((updates as any)[key] !== undefined) {
        fields.push(`${col} = $${idx++}`);
        let val = (updates as any)[key];
        if (typeof val === 'object' && val !== null) {
          val = JSON.stringify(val);
        }
        values.push(val);
      }
    }

    if (fields.length === 0) {
      return this.getUserById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);
    const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *;`;
    const res = await this.query(sql, values);
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  public async deleteUser(id: string): Promise<boolean> {
    const res = await this.query('DELETE FROM users WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  // --- 2. VIDEOS & PULSE (SHORTS) ---
  public async getVideoById(id: string): Promise<Video | null> {
    const res = await this.query('SELECT * FROM videos WHERE id = $1 LIMIT 1', [id]);
    return res.rows[0] ? mapVideoRow(res.rows[0]) : null;
  }

  public async getVideos(options?: {
    category?: string;
    search?: string;
    status?: string;
    visibility?: string;
    isShort?: boolean;
    creatorId?: string;
    limit?: number;
    offset?: number;
    sort?: string;
    includeRemoved?: boolean;
  }): Promise<Video[]> {
    const conditions: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (!options?.includeRemoved) {
      conditions.push(`status != 'removed' AND moderation_status != 'removed'`);
    }

    if (options?.visibility && options.visibility !== 'all') {
      conditions.push(`visibility = $${idx++}`);
      values.push(options.visibility);
    }

    if (options?.status && options.status !== 'all') {
      conditions.push(`status = $${idx++}`);
      values.push(options.status);
    }

    if (options?.isShort !== undefined) {
      conditions.push(`is_short = $${idx++}`);
      values.push(options.isShort);
    }

    if (options?.creatorId) {
      conditions.push(`creator_id = $${idx++}`);
      values.push(options.creatorId);
    }

    if (options?.category && options.category !== 'All') {
      conditions.push(`category = $${idx++}`);
      values.push(options.category);
    }

    if (options?.search) {
      conditions.push(`(title ILIKE $${idx} OR description ILIKE $${idx})`);
      values.push(`%${options.search}%`);
      idx++;
    }

    let orderBy = 'created_at DESC';
    if (options?.sort === 'views') orderBy = 'views DESC';
    else if (options?.sort === 'trending') orderBy = 'views DESC, likes DESC';
    else if (options?.sort === 'oldest') orderBy = 'created_at ASC';

    let limitClause = '';
    if (options?.limit) {
      limitClause += ` LIMIT $${idx++}`;
      values.push(options.limit);
    }
    if (options?.offset) {
      limitClause += ` OFFSET $${idx++}`;
      values.push(options.offset);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT * FROM videos ${whereClause} ORDER BY ${orderBy}${limitClause};`;
    const res = await this.query(sql, values);
    return res.rows.map(mapVideoRow);
  }

  public async insertVideo(video: Video): Promise<Video> {
    const query = `
      INSERT INTO videos (
        id, creator_id, title, description, category, tags, duration, duration_sec,
        views, upload_date, likes, dislikes, video_url, thumbnail, thumbnail_url,
        creator_snapshot, visibility, status, moderation_status, moderation_reason,
        is_featured, is_trending, is_short, aspect_ratio, comments_count, renditions,
        hls_master_url, hls_status, hls_error, scheduled_publish_at, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26,
        $27, $28, $29, $30, $31, $32
      ) RETURNING *;
    `;
    const params = [
      video.id, video.creatorId || video.creator?.id || null, video.title, video.description || null,
      video.category || 'General', JSON.stringify(video.tags || []),
      video.duration || '0:00', video.durationSec || 0, video.views || 0,
      video.uploadDate || 'Just now', video.likes || 0, video.dislikes || 0,
      video.videoUrl, video.thumbnail || '', video.thumbnailUrl || video.thumbnail || '',
      JSON.stringify(video.creator || {}), video.visibility || 'public',
      video.status || 'published', video.moderationStatus || 'active',
      video.moderationReason || null, !!video.isFeatured, !!video.isTrending,
      !!video.isShort, video.aspectRatio || '16:9', video.commentsCount || 0,
      video.renditions ? JSON.stringify(video.renditions) : null,
      video.hlsMasterUrl || null, video.hlsStatus || null, video.hlsError || null,
      video.scheduledPublishAt ? new Date(video.scheduledPublishAt) : null,
      video.createdAt ? new Date(video.createdAt) : new Date(),
      video.updatedAt ? new Date(video.updatedAt) : new Date()
    ];
    const res = await this.query(query, params);
    return mapVideoRow(res.rows[0]);
  }

  public async updateVideo(id: string, updates: Partial<Video>): Promise<Video | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    const mapping: Record<string, string> = {
      title: 'title',
      description: 'description',
      category: 'category',
      tags: 'tags',
      duration: 'duration',
      durationSec: 'duration_sec',
      views: 'views',
      uploadDate: 'upload_date',
      likes: 'likes',
      dislikes: 'dislikes',
      videoUrl: 'video_url',
      thumbnail: 'thumbnail',
      thumbnailUrl: 'thumbnail_url',
      creator: 'creator_snapshot',
      visibility: 'visibility',
      status: 'status',
      moderationStatus: 'moderation_status',
      moderationReason: 'moderation_reason',
      isFeatured: 'is_featured',
      isTrending: 'is_trending',
      isShort: 'is_short',
      aspectRatio: 'aspect_ratio',
      commentsCount: 'comments_count',
      renditions: 'renditions',
      hlsMasterUrl: 'hls_master_url',
      hlsStatus: 'hls_status',
      hlsError: 'hls_error',
      scheduledPublishAt: 'scheduled_publish_at'
    };

    for (const [key, col] of Object.entries(mapping)) {
      if ((updates as any)[key] !== undefined) {
        fields.push(`${col} = $${idx++}`);
        let val = (updates as any)[key];
        if (key === 'scheduledPublishAt' && val) {
          val = new Date(val);
        } else if (typeof val === 'object' && val !== null) {
          val = JSON.stringify(val);
        }
        values.push(val);
      }
    }

    if (fields.length === 0) {
      return this.getVideoById(id);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id);
    const sql = `UPDATE videos SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *;`;
    const res = await this.query(sql, values);
    return res.rows[0] ? mapVideoRow(res.rows[0]) : null;
  }

  public async deleteVideo(id: string): Promise<boolean> {
    const res = await this.query('DELETE FROM videos WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  public async incrementVideoViews(videoId: string, viewerKey: string): Promise<{ views: number; isNewView: boolean }> {
    return this.withTransaction(async (client) => {
      const cooldownMs = 30000;
      const now = Date.now();
      const recentView = await client.query(
        'SELECT timestamp FROM view_logs WHERE video_id = $1 AND viewer_key = $2 ORDER BY timestamp DESC LIMIT 1',
        [videoId, viewerKey]
      );

      if (recentView.rows[0] && now - Number(recentView.rows[0].timestamp) < cooldownMs) {
        const vRes = await client.query('SELECT views FROM videos WHERE id = $1', [videoId]);
        return { views: Number(vRes.rows[0]?.views) || 0, isNewView: false };
      }

      const logId = `vl_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      await client.query(
        'INSERT INTO view_logs (id, video_id, viewer_key, timestamp) VALUES ($1, $2, $3, $4)',
        [logId, videoId, viewerKey, now]
      );

      const updateRes = await client.query(
        'UPDATE videos SET views = views + 1, updated_at = NOW() WHERE id = $1 RETURNING views',
        [videoId]
      );

      return { views: Number(updateRes.rows[0]?.views) || 0, isNewView: true };
    });
  }

  // --- 3. COMMENTS ---
  public async getCommentsForVideo(videoId: string, sort: 'newest' | 'top' = 'newest'): Promise<Comment[]> {
    const order = sort === 'top' ? 'likes DESC, created_at DESC' : 'created_at DESC';
    const res = await this.query(
      `SELECT * FROM comments WHERE video_id = $1 AND is_hidden = FALSE ORDER BY ${order}`,
      [videoId]
    );
    return res.rows.map(mapCommentRow);
  }

  public async insertComment(comment: Comment): Promise<Comment> {
    return this.withTransaction(async (client) => {
      const query = `
        INSERT INTO comments (
          id, video_id, user_id, user_snapshot, content, timestamp, likes,
          is_liked_by_user, parent_comment_id, replies, is_hidden, hidden_reason,
          original_content, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        RETURNING *;
      `;
      const params = [
        comment.id, comment.videoId, comment.userId || comment.user?.id || null,
        JSON.stringify(comment.user || {}), comment.content, comment.timestamp || 'Just now',
        comment.likes || 0, !!comment.isLikedByUser, comment.parentCommentId || null,
        JSON.stringify(comment.replies || []), !!comment.isHidden, comment.hiddenReason || null,
        comment.originalContent || null,
        comment.createdAt ? new Date(comment.createdAt) : new Date(),
        comment.updatedAt ? new Date(comment.updatedAt) : new Date()
      ];
      const res = await client.query(query, params);

      // Recalculate comments_count on videos table
      await client.query(
        `UPDATE videos SET comments_count = (
          SELECT COUNT(*) FROM comments WHERE video_id = $1 AND is_hidden = FALSE
        ) WHERE id = $1`,
        [comment.videoId]
      );

      return mapCommentRow(res.rows[0]);
    });
  }

  public async deleteComment(commentId: string, userId: string): Promise<boolean> {
    return this.withTransaction(async (client) => {
      const findRes = await client.query(
        'SELECT video_id, user_id FROM comments WHERE id = $1',
        [commentId]
      );
      if (!findRes.rows[0]) return false;
      const { video_id: videoId, user_id: authorId } = findRes.rows[0];

      // Admin or author permission check
      const userRes = await client.query('SELECT role FROM users WHERE id = $1', [userId]);
      const isAdmin = userRes.rows[0]?.role === 'admin';
      if (!isAdmin && authorId !== userId) {
        return false;
      }

      await client.query('DELETE FROM comments WHERE id = $1', [commentId]);
      await client.query(
        `UPDATE videos SET comments_count = (
          SELECT COUNT(*) FROM comments WHERE video_id = $1 AND is_hidden = FALSE
        ) WHERE id = $1`,
        [videoId]
      );
      return true;
    });
  }

  public async likeComment(commentId: string): Promise<{ likes: number }> {
    const res = await this.query(
      'UPDATE comments SET likes = likes + 1, updated_at = NOW() WHERE id = $1 RETURNING likes',
      [commentId]
    );
    return { likes: Number(res.rows[0]?.likes) || 0 };
  }

  // --- 4. LIKES ---
  public async toggleLike(userId: string, videoId: string): Promise<{ liked: boolean; totalLikes: number }> {
    return this.withTransaction(async (client) => {
      const existing = await client.query(
        'SELECT id FROM likes WHERE user_id = $1 AND video_id = $2',
        [userId, videoId]
      );
      let liked = false;
      if (existing.rows[0]) {
        await client.query('DELETE FROM likes WHERE user_id = $1 AND video_id = $2', [userId, videoId]);
        liked = false;
      } else {
        const likeId = `lk_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        await client.query(
          'INSERT INTO likes (id, user_id, video_id, created_at) VALUES ($1, $2, $3, NOW())',
          [likeId, userId, videoId]
        );
        liked = true;
      }

      const countRes = await client.query(
        'UPDATE videos SET likes = (SELECT COUNT(*) FROM likes WHERE video_id = $1) WHERE id = $1 RETURNING likes',
        [videoId]
      );
      return { liked, totalLikes: Number(countRes.rows[0]?.likes) || 0 };
    });
  }

  public async hasUserLiked(userId: string, videoId: string): Promise<boolean> {
    const res = await this.query(
      'SELECT 1 FROM likes WHERE user_id = $1 AND video_id = $2 LIMIT 1',
      [userId, videoId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  // --- 5. FOLLOWERS (BONDS) ---
  public async toggleFollow(followerId: string, creatorId: string): Promise<{ following: boolean; followersCount: number }> {
    return this.withTransaction(async (client) => {
      const existing = await client.query(
        'SELECT id FROM followers WHERE follower_id = $1 AND creator_id = $2',
        [followerId, creatorId]
      );
      let following = false;
      if (existing.rows[0]) {
        await client.query('DELETE FROM followers WHERE follower_id = $1 AND creator_id = $2', [followerId, creatorId]);
        following = false;
      } else {
        const followId = `fol_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        await client.query(
          'INSERT INTO followers (id, follower_id, creator_id, created_at) VALUES ($1, $2, $3, NOW())',
          [followId, followerId, creatorId]
        );
        following = true;
      }

      const subsRes = await client.query(
        'UPDATE users SET subscribers_count = (SELECT COUNT(*) FROM followers WHERE creator_id = $1) WHERE id = $1 RETURNING subscribers_count',
        [creatorId]
      );
      await client.query(
        'UPDATE users SET following_count = (SELECT COUNT(*) FROM followers WHERE follower_id = $1) WHERE id = $1',
        [followerId]
      );

      return { following, followersCount: Number(subsRes.rows[0]?.subscribers_count) || 0 };
    });
  }

  public async isUserFollowing(followerId: string, creatorId: string): Promise<boolean> {
    const res = await this.query(
      'SELECT 1 FROM followers WHERE follower_id = $1 AND creator_id = $2 LIMIT 1',
      [followerId, creatorId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  public async getUserSubscribedCreatorIds(followerId: string): Promise<string[]> {
    const res = await this.query('SELECT creator_id FROM followers WHERE follower_id = $1', [followerId]);
    return res.rows.map(r => r.creator_id);
  }

  // --- 6. PLAYLISTS ---
  public async getUserPlaylists(userId: string): Promise<DBPlaylist[]> {
    const res = await this.query('SELECT * FROM playlists WHERE user_id = $1 ORDER BY updated_at DESC', [userId]);
    return res.rows.map(mapPlaylistRow);
  }

  public async getPlaylistById(id: string, requesterId?: string): Promise<DBPlaylist | null> {
    const res = await this.query('SELECT * FROM playlists WHERE id = $1 LIMIT 1', [id]);
    if (!res.rows[0]) return null;
    const pl = mapPlaylistRow(res.rows[0]);
    if (pl.isPrivate && requesterId !== pl.userId) {
      return null;
    }
    return pl;
  }

  public async insertPlaylist(playlist: DBPlaylist): Promise<DBPlaylist> {
    const query = `
      INSERT INTO playlists (
        id, user_id, title, description, is_private, visibility, thumbnail_url,
        video_ids, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *;
    `;
    const params = [
      playlist.id, playlist.userId, playlist.title, playlist.description || '',
      !!playlist.isPrivate, playlist.visibility || 'public', playlist.thumbnailUrl || '',
      JSON.stringify(playlist.videoIds || []),
      playlist.createdAt ? new Date(playlist.createdAt) : new Date(),
      playlist.updatedAt ? new Date(playlist.updatedAt) : new Date()
    ];
    const res = await this.query(query, params);
    return mapPlaylistRow(res.rows[0]);
  }

  public async updatePlaylist(id: string, userId: string, updates: Partial<DBPlaylist>): Promise<DBPlaylist | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (updates.title !== undefined) {
      fields.push(`title = $${idx++}`);
      values.push(updates.title);
    }
    if (updates.description !== undefined) {
      fields.push(`description = $${idx++}`);
      values.push(updates.description);
    }
    if (updates.isPrivate !== undefined) {
      fields.push(`is_private = $${idx++}`);
      values.push(updates.isPrivate);
    }
    if (updates.visibility !== undefined) {
      fields.push(`visibility = $${idx++}`);
      values.push(updates.visibility);
    }
    if (updates.thumbnailUrl !== undefined) {
      fields.push(`thumbnail_url = $${idx++}`);
      values.push(updates.thumbnailUrl);
    }
    if (updates.videoIds !== undefined) {
      fields.push(`video_ids = $${idx++}`);
      values.push(JSON.stringify(updates.videoIds));
    }

    if (fields.length === 0) {
      return this.getPlaylistById(id, userId);
    }

    fields.push(`updated_at = NOW()`);
    values.push(id, userId);
    const sql = `UPDATE playlists SET ${fields.join(', ')} WHERE id = $${idx++} AND user_id = $${idx} RETURNING *;`;
    const res = await this.query(sql, values);
    return res.rows[0] ? mapPlaylistRow(res.rows[0]) : null;
  }

  public async deletePlaylist(id: string, userId: string): Promise<boolean> {
    const res = await this.query('DELETE FROM playlists WHERE id = $1 AND user_id = $2', [id, userId]);
    return (res.rowCount ?? 0) > 0;
  }

  // --- 7. WATCH HISTORY ---
  public async recordWatchProgress(
    userId: string,
    videoId: string,
    progress: { progressPercent: number; lastPositionSec?: number; durationSec?: number; completed?: boolean }
  ): Promise<void> {
    const existing = await this.query(
      'SELECT id FROM watch_history WHERE user_id = $1 AND video_id = $2 LIMIT 1',
      [userId, videoId]
    );

    if (existing.rows[0]) {
      await this.query(`
        UPDATE watch_history
        SET progress_percent = $1, last_position_sec = $2, duration_sec = $3, completed = $4, last_watched_at = NOW()
        WHERE id = $5
      `, [
        progress.progressPercent, progress.lastPositionSec || 0,
        progress.durationSec || 0, !!progress.completed, existing.rows[0].id
      ]);
    } else {
      const id = `wh_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      await this.query(`
        INSERT INTO watch_history (id, user_id, video_id, progress_percent, last_position_sec, duration_sec, completed, last_watched_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      `, [
        id, userId, videoId, progress.progressPercent,
        progress.lastPositionSec || 0, progress.durationSec || 0, !!progress.completed
      ]);
    }
  }

  public async getUserWatchHistory(userId: string): Promise<any[]> {
    const res = await this.query(`
      SELECT wh.*, v.title, v.duration, v.duration_sec, v.thumbnail, v.thumbnail_url, v.creator_snapshot
      FROM watch_history wh
      JOIN videos v ON wh.video_id = v.id
      WHERE wh.user_id = $1
      ORDER BY wh.last_watched_at DESC
      LIMIT 100
    `, [userId]);

    return res.rows.map(r => ({
      id: r.id,
      userId: r.user_id,
      videoId: r.video_id,
      video: mapVideoRow(r),
      progressPercent: Number(r.progress_percent) || 0,
      lastPositionSec: r.last_position_sec || 0,
      durationSec: r.duration_sec || 0,
      completed: !!r.completed,
      lastWatchedAt: r.last_watched_at ? new Date(r.last_watched_at).toISOString() : new Date().toISOString()
    }));
  }

  public async removeWatchHistoryItem(userId: string, videoId: string): Promise<boolean> {
    const res = await this.query('DELETE FROM watch_history WHERE user_id = $1 AND video_id = $2', [userId, videoId]);
    return (res.rowCount ?? 0) > 0;
  }

  public async clearWatchHistory(userId: string): Promise<void> {
    await this.query('DELETE FROM watch_history WHERE user_id = $1', [userId]);
  }

  // --- 8. NOTIFICATIONS ---
  public async insertNotification(notif: NotificationItem): Promise<NotificationItem> {
    const query = `
      INSERT INTO notifications (id, user_id, type, title, message, link, read, actor, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *;
    `;
    const params = [
      notif.id, notif.userId, notif.type, notif.title, notif.message,
      notif.link || '', !!notif.read, notif.actor ? JSON.stringify(notif.actor) : null,
      notif.createdAt ? new Date(notif.createdAt) : new Date()
    ];
    const res = await this.query(query, params);
    return mapNotificationRow(res.rows[0]);
  }

  public async getUserNotifications(userId: string): Promise<NotificationItem[]> {
    const res = await this.query(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
      [userId]
    );
    return res.rows.map(mapNotificationRow);
  }

  public async markNotificationAsRead(id: string, userId: string): Promise<boolean> {
    const res = await this.query('UPDATE notifications SET read = TRUE WHERE id = $1 AND user_id = $2', [id, userId]);
    return (res.rowCount ?? 0) > 0;
  }

  public async markAllNotificationsRead(userId: string): Promise<void> {
    await this.query('UPDATE notifications SET read = TRUE WHERE user_id = $1', [userId]);
  }

  // --- 9. REPORTS ---
  public async insertReport(report: DBReport): Promise<DBReport> {
    const query = `
      INSERT INTO reports (
        id, reporter_id, reporter_name, video_id, channel_id, comment_id, playlist_id,
        target_type, target_title, reason, details, status, created_at, copyright_info
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING *;
    `;
    const params = [
      report.id, report.reporterId || null, report.reporterName || null,
      report.videoId || null, report.channelId || null, report.commentId || null,
      report.playlistId || null, report.targetType || null, report.targetTitle || null,
      report.reason, report.details, report.status || 'pending',
      report.createdAt ? new Date(report.createdAt) : new Date(),
      report.copyrightInfo ? JSON.stringify(report.copyrightInfo) : null
    ];
    const res = await this.query(query, params);
    return mapReportRow(res.rows[0]);
  }

  public async updateReportStatus(id: string, status: string, resolution?: { resolvedBy?: string; actionTaken?: string }): Promise<boolean> {
    const res = await this.query(`
      UPDATE reports
      SET status = $2, resolved_at = NOW(), resolved_by = $3, action_taken = $4
      WHERE id = $1
    `, [id, status, resolution?.resolvedBy || null, resolution?.actionTaken || null]);
    return (res.rowCount ?? 0) > 0;
  }

  public async getReports(filter?: { status?: string; limit?: number }): Promise<DBReport[]> {
    let sql = 'SELECT * FROM reports';
    const values: any[] = [];
    if (filter?.status && filter.status !== 'all') {
      sql += ' WHERE status = $1';
      values.push(filter.status);
    }
    sql += ' ORDER BY created_at DESC';
    if (filter?.limit) {
      sql += ` LIMIT $${values.length + 1}`;
      values.push(filter.limit);
    }
    const res = await this.query(sql, values);
    return res.rows.map(mapReportRow);
  }

  // --- 10. SEARCH HISTORY ---
  public async insertSearchHistory(userId: string, queryText: string): Promise<void> {
    const id = `sh_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    await this.query(
      'INSERT INTO search_history (id, user_id, query, created_at) VALUES ($1, $2, $3, NOW())',
      [id, userId, queryText]
    );
  }

  public async getUserSearchHistory(userId: string): Promise<string[]> {
    const res = await this.query(
      'SELECT query FROM search_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
      [userId]
    );
    return res.rows.map(r => r.query);
  }

  public async clearUserSearchHistory(userId: string): Promise<void> {
    await this.query('DELETE FROM search_history WHERE user_id = $1', [userId]);
  }

  // --- 11. AUDIT LOGS ---
  public async insertAuditLog(log: DBAuditLog): Promise<DBAuditLog> {
    const query = `
      INSERT INTO audit_logs (
        id, admin_id, admin_email, action, target_type, target_id, target_title,
        details, reason, ip, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *;
    `;
    const params = [
      log.id, log.adminId, log.adminEmail, log.action, log.targetType,
      log.targetId, log.targetTitle || null, log.details || null,
      log.reason || null, log.ip || null,
      log.createdAt ? new Date(log.createdAt) : new Date()
    ];
    const res = await this.query(query, params);
    return mapAuditLogRow(res.rows[0]);
  }

  public async getAuditLogs(filter?: { limit?: number; action?: string }): Promise<DBAuditLog[]> {
    let sql = 'SELECT * FROM audit_logs';
    const values: any[] = [];
    if (filter?.action) {
      sql += ' WHERE action = $1';
      values.push(filter.action);
    }
    sql += ' ORDER BY created_at DESC';
    if (filter?.limit) {
      sql += ` LIMIT $${values.length + 1}`;
      values.push(filter.limit);
    }
    const res = await this.query(sql, values);
    return res.rows.map(mapAuditLogRow);
  }

  /**
   * Health and diagnostics summary
   */
  public async getHealth(): Promise<{
    status: 'ok' | 'degraded' | 'error';
    provider: 'postgres';
    latencyMs?: number;
    error?: string;
  }> {
    const conn = await this.testConnection();
    return {
      status: conn.ok ? 'ok' : 'degraded',
      provider: 'postgres',
      latencyMs: conn.latencyMs,
      error: conn.error
    };
  }

  /**
   * Graceful connection pool shutdown
   */
  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}

// Default singleton instance (configured dynamically via server/config)
export const postgresAdapter = new PostgresAdapter();
