-- ============================================================================
-- CHENLLA Platform PostgreSQL Relational Database Schema
-- Brand: CHENLLA ("Watch. Create. Share.")
-- STEP 19B: Persistent PostgreSQL Dual-Mode Integration
-- Supports all 12 platform collections with full referential integrity.
-- ============================================================================

-- 1. USERS & CREATOR CHANNELS
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  handle VARCHAR(100) UNIQUE NOT NULL,
  avatar TEXT NOT NULL,
  cover_image TEXT,
  banner TEXT,
  bio TEXT,
  role VARCHAR(32) NOT NULL DEFAULT 'user',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  suspension_reason TEXT,
  publishing_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  restrictions JSONB,
  strikes INTEGER NOT NULL DEFAULT 0,
  strike_history JSONB DEFAULT '[]'::jsonb,
  subscribers_count INTEGER NOT NULL DEFAULT 0,
  following_count INTEGER NOT NULL DEFAULT 0,
  saved_video_ids JSONB DEFAULT '[]'::jsonb,
  watch_later_video_ids JSONB DEFAULT '[]'::jsonb,
  preferences JSONB,
  category VARCHAR(100),
  location VARCHAR(255),
  website TEXT,
  social_links JSONB,
  channel_visibility VARCHAR(32) DEFAULT 'public',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_handle ON users(LOWER(handle));
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 2. VIDEOS & PULSE (SHORTS)
CREATE TABLE IF NOT EXISTS videos (
  id VARCHAR(64) PRIMARY KEY,
  creator_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  tags JSONB DEFAULT '[]'::jsonb,
  duration VARCHAR(32),
  duration_sec INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  upload_date VARCHAR(64),
  likes INTEGER NOT NULL DEFAULT 0,
  dislikes INTEGER NOT NULL DEFAULT 0,
  video_url TEXT NOT NULL,
  thumbnail TEXT,
  thumbnail_url TEXT,
  creator_snapshot JSONB NOT NULL,
  visibility VARCHAR(32) NOT NULL DEFAULT 'public',
  status VARCHAR(32) NOT NULL DEFAULT 'published',
  moderation_status VARCHAR(32) NOT NULL DEFAULT 'active',
  moderation_reason TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  is_short BOOLEAN NOT NULL DEFAULT FALSE,
  aspect_ratio VARCHAR(16) DEFAULT '16:9',
  comments_count INTEGER NOT NULL DEFAULT 0,
  renditions JSONB,
  hls_master_url TEXT,
  hls_status VARCHAR(32),
  hls_error TEXT,
  scheduled_publish_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_videos_creator_id ON videos(creator_id);
CREATE INDEX IF NOT EXISTS idx_videos_visibility_status ON videos(visibility, status, moderation_status);
CREATE INDEX IF NOT EXISTS idx_videos_is_short ON videos(is_short);
CREATE INDEX IF NOT EXISTS idx_videos_created_at ON videos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_views ON videos(views DESC);

-- 3. COMMENTS & COMMUNITY DISCUSSIONS
CREATE TABLE IF NOT EXISTS comments (
  id VARCHAR(64) PRIMARY KEY,
  video_id VARCHAR(64) NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  user_snapshot JSONB NOT NULL,
  content TEXT NOT NULL,
  timestamp VARCHAR(64),
  likes INTEGER NOT NULL DEFAULT 0,
  is_liked_by_user BOOLEAN NOT NULL DEFAULT FALSE,
  parent_comment_id VARCHAR(64) REFERENCES comments(id) ON DELETE CASCADE,
  replies JSONB DEFAULT '[]'::jsonb,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_reason TEXT,
  original_content TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_video_id ON comments(video_id);
CREATE INDEX IF NOT EXISTS idx_comments_user_id ON comments(user_id);
CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments(parent_comment_id);

-- 4. LIKES
CREATE TABLE IF NOT EXISTS likes (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id VARCHAR(64) NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_likes_user_video UNIQUE (user_id, video_id)
);

CREATE INDEX IF NOT EXISTS idx_likes_user_id ON likes(user_id);
CREATE INDEX IF NOT EXISTS idx_likes_video_id ON likes(video_id);

-- 5. FOLLOWERS (BONDS)
CREATE TABLE IF NOT EXISTS followers (
  id VARCHAR(64) PRIMARY KEY,
  follower_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  creator_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_followers_pair UNIQUE (follower_id, creator_id)
);

CREATE INDEX IF NOT EXISTS idx_followers_follower ON followers(follower_id);
CREATE INDEX IF NOT EXISTS idx_followers_creator ON followers(creator_id);

-- 6. PLAYLISTS
CREATE TABLE IF NOT EXISTS playlists (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  visibility VARCHAR(32) NOT NULL DEFAULT 'public',
  thumbnail_url TEXT,
  video_ids JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_playlists_user_id ON playlists(user_id);

-- 7. WATCH HISTORY
CREATE TABLE IF NOT EXISTS watch_history (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id VARCHAR(64) NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  progress_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  last_position_sec INTEGER DEFAULT 0,
  duration_sec INTEGER DEFAULT 0,
  completed BOOLEAN DEFAULT FALSE,
  last_watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_watch_history_user ON watch_history(user_id);
CREATE INDEX IF NOT EXISTS idx_watch_history_video ON watch_history(video_id);
CREATE INDEX IF NOT EXISTS idx_watch_history_last_watched ON watch_history(last_watched_at DESC);

-- 8. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(64) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  actor JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);

-- 9. REPORTS (COMMUNITY MODERATION)
CREATE TABLE IF NOT EXISTS reports (
  id VARCHAR(64) PRIMARY KEY,
  reporter_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  reporter_name VARCHAR(255),
  video_id VARCHAR(64),
  channel_id VARCHAR(64),
  comment_id VARCHAR(64),
  playlist_id VARCHAR(64),
  target_type VARCHAR(32),
  target_title VARCHAR(255),
  reason VARCHAR(255) NOT NULL,
  details TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by VARCHAR(64),
  action_taken TEXT,
  copyright_info JSONB
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at DESC);

-- 10. VIEW LOGS (ANALYTICS & RATE LIMITING)
CREATE TABLE IF NOT EXISTS view_logs (
  id VARCHAR(64) PRIMARY KEY,
  video_id VARCHAR(64) NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  viewer_key VARCHAR(128) NOT NULL,
  timestamp BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_view_logs_video ON view_logs(video_id, timestamp);

-- 11. SEARCH HISTORY
CREATE TABLE IF NOT EXISTS search_history (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  query VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_history_user ON search_history(user_id, created_at DESC);

-- 12. AUDIT LOGS (ADMINISTRATIVE SECURITY AUDITING)
CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(64) PRIMARY KEY,
  admin_id VARCHAR(64) NOT NULL,
  admin_email VARCHAR(255) NOT NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(64) NOT NULL,
  target_id VARCHAR(128) NOT NULL,
  target_title VARCHAR(255),
  details TEXT,
  reason TEXT,
  ip VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
