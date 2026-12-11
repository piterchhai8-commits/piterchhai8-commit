import express from 'express';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import { createServer as createViteServer } from 'vite';
import { initDB, dbService, DBUser, DB_DIR } from './server/db';
import { 
  generateToken, 
  requireAuth, 
  optionalAuth, 
  requireAdmin, 
  requireCreator, 
  createPasswordResetToken, 
  verifyPasswordResetToken, 
  invalidatePasswordResetToken,
  initRevocationStore,
  revokeToken,
  AuthRequest 
} from './server/auth';
import { 
  initStorage, 
  uploadMiddleware, 
  imageUploadMiddleware,
  validateAndCleanUpload,
  streamVideoFile, 
  MAX_THUMBNAIL_SIZE_BYTES,
  UPLOADS_DIR, 
  VIDEOS_DIR, 
  HLS_DIR,
  THUMBNAILS_DIR,
  IMAGES_DIR
} from './server/storage';
import { activeStorageProvider } from './server/storageProvider';
import { rateLimiter } from './server/rateLimiterProvider';
import { logger } from './server/logger';
import { initConfig } from './server/config';
import { transcoderService } from './server/transcoder';
import { emailService } from './server/emailService';
import { Video, VideoStatus, UserProfile } from './src/types';

// Validate environment configuration at boot
const config = initConfig();

// Initialize Database, Token Revocation Store, and Storage
initDB();
initRevocationStore();
const initialAudit = dbService.auditDatabaseIntegrity();
logger.info('Startup integrity audit completed', initialAudit);
activeStorageProvider.init();

const app = express();
const PORT = config.port || 3000;

// Hardening: disable server technology signature and trust upstream reverse proxy (Cloud Run / Nginx / CDN)
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security & CORS Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (config.isProduction && (req.secure || req.headers['x-forwarded-proto'] === 'https')) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Strict cross-origin origin allowlisting
  const origin = req.headers.origin;
  if (origin) {
    const isAllowed = !config.isProduction || 
      origin === config.appUrl || 
      origin.includes(config.chenllaDomain) ||
      origin.includes('localhost') ||
      origin.includes('127.0.0.1');

    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Range, X-Requested-With');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset');
    }
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

// Body parsing middlewares
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Auth Rate Limiter (pluggable memory/redis provider, 30 requests per minute per IP)
const authRateLimiter = rateLimiter.createMiddleware({
  maxRequests: 30,
  windowMs: 60 * 1000,
  message: 'Too many authentication attempts. Please wait a minute and try again.'
});

// Search Rate Limiter (pluggable memory/redis provider, 120 requests per minute per IP)
const searchRateLimiter = rateLimiter.createMiddleware({
  maxRequests: 120,
  windowMs: 60 * 1000,
  message: 'Too many search requests. Please slow down.'
});

// Serve public static uploaded thumbnails and images
app.use('/uploads/thumbnails', express.static(THUMBNAILS_DIR));
app.use('/uploads/images', express.static(IMAGES_DIR));

// Helper: map DBUser to UserProfile for client
function mapUserToProfile(user: DBUser, currentUserId?: string): UserProfile {
  const subscribedCreators = (dbService.getUserSubscribedCreatorIds(user.id) as string[]) || [];
  const likedVideoIds = dbService.getUserLikedVideoIds(user.id);
  const playlists = (dbService.getUserPlaylists(user.id) as any[]) || [];
  
  return {
    id: user.id,
    name: user.name,
    handle: user.handle,
    avatar: user.avatar,
    coverImage: user.coverImage,
    email: user.email,
    bio: user.bio,
    role: user.role,
    subscribers: user.subscribersCount,
    subscribedCreators,
    likedVideoIds,
    savedVideoIds: user.savedVideoIds || [],
    watchLaterVideoIds: user.watchLaterVideoIds || [],
    playlists,
    preferences: user.preferences,
    createdAt: user.createdAt
  };
}

// -------------------------------------------------------------
// 1. HEALTH CHECKS (Production-Safe Liveness & Readiness)
// -------------------------------------------------------------
// Liveness probe: verifies process is alive and responsive
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    platform: 'CHENLLA Video Sharing Engine', 
    uptime: Math.round(process.uptime()),
    databaseProvider: dbService.getProviderName(),
    storageProvider: activeStorageProvider.getProviderName(),
    timestamp: new Date().toISOString() 
  });
});

// Readiness probe: verifies database queryability and storage accessibility
app.get('/api/health/ready', (req, res) => {
  try {
    const isDbReady = Array.isArray(dbService.getVideos());
    const isStorageReady = activeStorageProvider.isAvailable();
    const dbProvider = dbService.getProviderName();
    const storageProvider = activeStorageProvider.getProviderName();

    if (isDbReady && isStorageReady) {
      return res.status(200).json({
        status: 'ready',
        checks: {
          database: 'ok',
          storage: 'ok'
        },
        databaseProvider: dbProvider,
        storageProvider: storageProvider,
        timestamp: new Date().toISOString()
      });
    }

    return res.status(503).json({
      status: 'not_ready',
      checks: {
        database: isDbReady ? 'ok' : 'degraded',
        storage: isStorageReady ? 'ok' : 'degraded'
      },
      databaseProvider: dbProvider,
      storageProvider: storageProvider,
      timestamp: new Date().toISOString()
    });
  } catch (err: any) {
    logger.error('Health readiness check error', { error: err.message });
    return res.status(503).json({
      status: 'error',
      checks: { database: 'unknown', storage: 'unknown' },
      databaseProvider: dbService.getProviderName(),
      storageProvider: activeStorageProvider.getProviderName(),
      timestamp: new Date().toISOString()
    });
  }
});

// -------------------------------------------------------------
// 2. AUTHENTICATION ENDPOINTS
// -------------------------------------------------------------

// Register
app.post('/api/auth/register', authRateLimiter, (req, res) => {
  try {
    const { name, email, password, handle, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = dbService.getUserByEmail(trimmedEmail);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const user = dbService.createUser({ 
      name: name.trim(), 
      email: trimmedEmail, 
      password, 
      handle, 
      role: role === 'creator' ? 'creator' : 'user' 
    });
    const token = generateToken(user);
    const profile = mapUserToProfile(user);

    res.status(201).json({ user: profile, token });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

// Login
app.post('/api/auth/login', authRateLimiter, (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = dbService.getUserByEmail(email.trim());
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = bcrypt.compareSync(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user);
    const profile = mapUserToProfile(user);

    res.json({ user: profile, token });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// Logout (Token Revocation SEC-05)
app.post('/api/auth/logout', (req: AuthRequest, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    revokeToken(token);
  } else if (req.token) {
    revokeToken(req.token);
  }
  res.json({ success: true, message: 'Logged out successfully' });
});

// Forgot Password (SEC-01: Dispatches out-of-band, never exposes token in API response)
app.post('/api/auth/forgot-password', authRateLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });

  const trimmedEmail = email.trim().toLowerCase();
  const user = dbService.getUserByEmail(trimmedEmail);
  if (!user) {
    // For security reasons, still respond with success to prevent user enumeration
    return res.json({ success: true, message: 'If an account exists, a reset link has been dispatched.' });
  }

  const token = createPasswordResetToken(user.email);
  try {
    await emailService.sendPasswordResetEmail(user.email, token);
  } catch (err: any) {
    logger.error('Failed to dispatch password reset email', { email: user.email });
  }

  res.json({ 
    success: true, 
    message: 'If an account exists, a reset link has been dispatched.'
  });
});

// Reset Password
app.post('/api/auth/reset-password', (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Valid token and password (min 6 chars) required' });
  }

  const email = verifyPasswordResetToken(token);
  if (!email) {
    return res.status(400).json({ error: 'Invalid or expired password reset token' });
  }

  const user = dbService.getUserByEmail(email);
  if (!user) return res.status(404).json({ error: 'User not found' });

  user.passwordHash = bcrypt.hashSync(newPassword, 10);
  invalidatePasswordResetToken(token);

  res.json({ success: true, message: 'Password updated successfully. You can now login.' });
});

// Get Current User Profile
app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  const profile = mapUserToProfile(req.user!);
  res.json({ user: profile });
});

// Reserved system handles
const RESERVED_HANDLES = new Set([
  'admin', 'administrator', 'system', 'root', 'api', 'chenlla', 
  'chenllaofficial', 'vivora', 'moderator', 'support', 'help', 'null', 'undefined'
]);

// Update Profile
app.put('/api/auth/profile', requireAuth, (req: AuthRequest, res) => {
  const { name, bio, avatar, coverImage, handle, preferences } = req.body;

  let validatedHandle = req.user!.handle;
  if (handle !== undefined && handle !== req.user!.handle) {
    const cleanHandle = handle.toLowerCase().replace(/^@/, '').trim();
    if (!/^[a-z0-9_]{3,30}$/.test(cleanHandle)) {
      return res.status(400).json({ error: 'Handle must be 3-30 characters with letters, numbers, and underscores only.' });
    }
    if (RESERVED_HANDLES.has(cleanHandle)) {
      return res.status(400).json({ error: 'This handle is reserved and cannot be claimed.' });
    }
    const existing = dbService.getUserByHandle(cleanHandle);
    if (existing && existing.id !== req.user!.id) {
      return res.status(400).json({ error: 'Handle is already taken. Please choose another.' });
    }
    validatedHandle = cleanHandle;
  }

  const updates: Partial<DBUser> = {
    name: name !== undefined ? name.trim().slice(0, 50) : req.user!.name,
    bio: bio !== undefined ? bio.slice(0, 500) : req.user!.bio,
    avatar: avatar || req.user!.avatar,
    coverImage: coverImage !== undefined ? coverImage : req.user!.coverImage,
    handle: validatedHandle
  };

  if (preferences && typeof preferences === 'object') {
    updates.preferences = {
      ...(req.user!.preferences || {}),
      ...preferences
    };
  }

  const updated = dbService.updateUser(req.user!.id, updates);
  if (!updated) return res.status(404).json({ error: 'User not found' });
  res.json({ user: mapUserToProfile(updated) });
});

// User Upload Avatar (Standard Authenticated Users)
app.post('/api/user/upload-avatar', requireAuth, (req: AuthRequest, res) => {
  imageUploadMiddleware.single('avatar')(req, res, async (err: any) => {
    if (err) return res.status(400).json({ error: err.message || 'Image upload failed' });
    if (!req.file) return res.status(400).json({ error: 'No avatar image file provided' });
    if (req.file.size > 5 * 1024 * 1024) {
      try { fs.unlinkSync(req.file.path); } catch {}
      return res.status(400).json({ error: 'Avatar file size exceeds 5MB limit' });
    }
    const publicUrl = activeStorageProvider.getPublicImageUrl(req.file.filename);
    try {
      const updated = dbService.updateUser(req.user!.id, { avatar: publicUrl });
      res.json({
        success: true,
        url: publicUrl,
        user: updated ? mapUserToProfile(updated) : undefined,
        message: 'Avatar updated successfully'
      });
    } catch (saveErr: any) {
      try { fs.unlinkSync(req.file.path); } catch {}
      res.status(500).json({ error: saveErr.message || 'Failed to update avatar' });
    }
  });
});

// Update Preferences (Language, Theme, History, Privacy)
app.put('/api/user/preferences', requireAuth, (req: AuthRequest, res) => {
  try {
    const updatedPrefs = dbService.updateUserPreferences(req.user!.id, req.body);
    res.json({ success: true, preferences: updatedPrefs });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to update preferences' });
  }
});

// Get Public User Profile (respects privacy, distinct from creator channel)
app.get('/api/user/profile/:handleOrId', optionalAuth, (req: AuthRequest, res) => {
  const profile = dbService.getPublicUserProfile(req.params.handleOrId, req.user?.id);
  if (!profile) return res.status(404).json({ error: 'User profile not found' });
  res.json({ profile });
});

// Account Data Export
app.get('/api/user/export-data', requireAuth, (req: AuthRequest, res) => {
  try {
    const exportData = dbService.exportUserData(req.user!.id);
    res.json(exportData);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to export account data' });
  }
});

// Account Deletion
app.delete('/api/user/account', requireAuth, (req: AuthRequest, res) => {
  const { password, confirm } = req.body || {};
  const user = dbService.getUserById(req.user!.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (password) {
    const isValid = bcrypt.compareSync(password, user.passwordHash);
    if (!isValid) return res.status(400).json({ error: 'Incorrect password for account deletion' });
  } else if (!confirm) {
    return res.status(400).json({ error: 'Account deletion requires password confirmation or confirmation flag' });
  }

  const success = dbService.deleteUser(req.user!.id);
  res.json({ success, message: 'Account permanently deleted' });
});

// Become a creator
app.post('/api/auth/become-creator', requireAuth, (req: AuthRequest, res) => {
  const updated = dbService.updateUser(req.user!.id, { role: 'creator' });
  if (!updated) return res.status(404).json({ error: 'User not found' });
  res.json({ user: mapUserToProfile(updated), message: 'Welcome to the CHENLLA Creator Program!' });
});

// -------------------------------------------------------------
// 3. VIDEOS & SEARCH ENDPOINTS
// -------------------------------------------------------------

// Global Search API with sanitization, authorization, filtering, pagination, and ranking
app.get('/api/search', searchRateLimiter, optionalAuth, (req: AuthRequest, res) => {
  try {
    const rawQ = typeof req.query.q === 'string' ? req.query.q : '';
    // Input sanitization: trim, limit length to 200 chars, strip dangerous non-printable control chars
    const sanitizedQ = rawQ.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 200);

    const category = typeof req.query.category === 'string' ? req.query.category.trim() : undefined;
    const duration = typeof req.query.duration === 'string' ? req.query.duration.trim() : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : undefined;

    const pageParam = parseInt(req.query.page as string, 10);
    const page = !isNaN(pageParam) && pageParam > 0 ? pageParam : 1;

    const limitParam = parseInt(req.query.limit as string, 10);
    const limit = !isNaN(limitParam) && limitParam > 0 ? Math.min(50, limitParam) : 20;

    const searchResult = dbService.searchVideos({
      q: sanitizedQ,
      category,
      duration,
      sort,
      page,
      limit,
      userId: req.user?.id
    });

    // Enrich videos with user's like/save/follow status
    const enrichedVideos = searchResult.videos.map(v => ({
      ...v,
      isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
      isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
      creator: {
        ...v.creator,
        isFollowed: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false
      }
    }));

    // If authenticated and searched with a non-empty query, record in user's search history
    if (req.user && sanitizedQ) {
      dbService.addSearchHistory(req.user.id, sanitizedQ);
    }

    const matchingCreators = sanitizedQ ? dbService.searchCreators(sanitizedQ, 6) : [];

    res.json({
      query: sanitizedQ,
      videos: enrichedVideos,
      creators: matchingCreators,
      total: searchResult.total,
      page: searchResult.page,
      limit: searchResult.limit,
      totalPages: searchResult.totalPages,
      suggestions: searchResult.suggestions
    });
  } catch (err: any) {
    console.error('[CHENLLA SEARCH ERROR]', err);
    res.status(500).json({ error: 'Search operation failed' });
  }
});

// Search Suggestions Autocomplete API
app.get('/api/search/suggestions', (req, res) => {
  const rawQ = typeof req.query.q === 'string' ? req.query.q : '';
  const sanitizedQ = rawQ.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 100);
  const suggestions = dbService.getSearchSuggestions(sanitizedQ, 8);
  res.json({ suggestions });
});

// Search History Endpoints (Authenticated)
app.get('/api/search/history', requireAuth, (req: AuthRequest, res) => {
  const history = dbService.getSearchHistory(req.user!.id, 15);
  res.json({ history });
});

app.post('/api/search/history', requireAuth, (req: AuthRequest, res) => {
  const { query } = req.body;
  if (!query || typeof query !== 'string' || !query.trim()) {
    return res.status(400).json({ error: 'Search query required' });
  }
  const clean = query.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 100);
  dbService.addSearchHistory(req.user!.id, clean);
  const updatedHistory = dbService.getSearchHistory(req.user!.id, 15);
  res.json({ success: true, history: updatedHistory });
});

app.delete('/api/search/history/:query', requireAuth, (req: AuthRequest, res) => {
  const { query } = req.params;
  const removed = dbService.removeSearchHistoryItem(req.user!.id, decodeURIComponent(query));
  res.json({ success: true, removed });
});

app.delete('/api/search/history', requireAuth, (req: AuthRequest, res) => {
  dbService.clearSearchHistory(req.user!.id);
  res.json({ success: true, message: 'Search history cleared' });
});

// Trending Videos (calculated using transparent decay algorithm)
app.get(['/api/trending', '/api/videos/trending'], optionalAuth, (req: AuthRequest, res) => {
  const trending = dbService.calculateTrendingVideos();
  const enriched = trending.map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
    creator: {
      ...v.creator,
      isFollowed: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false
    }
  }));
  res.json({ videos: enriched });
});

// Safe Recommendations Feed
app.get(['/api/recommendations', '/api/videos/recommendations'], optionalAuth, (req: AuthRequest, res) => {
  const currentVideoId = typeof req.query.currentVideoId === 'string' ? req.query.currentVideoId : undefined;
  const limitParam = parseInt(req.query.limit as string, 10);
  const limit = !isNaN(limitParam) && limitParam > 0 ? Math.min(50, limitParam) : 12;

  const recommendations = dbService.getRecommendations({
    userId: req.user?.id,
    currentVideoId,
    limit
  });

  const enriched = recommendations.map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
    creator: {
      ...v.creator,
      isFollowed: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false
    }
  }));

  res.json({ videos: enriched });
});

// Related Videos ("Up Next" / "More Like This")
app.get('/api/videos/:id/related', optionalAuth, (req: AuthRequest, res) => {
  const limitParam = parseInt(req.query.limit as string, 10);
  const limit = !isNaN(limitParam) && limitParam > 0 ? Math.min(30, limitParam) : 10;

  const related = dbService.getRelatedVideos(req.params.id, req.user?.id, limit);
  const enriched = related.map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
    creator: {
      ...v.creator,
      isFollowed: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false
    }
  }));

  res.json({ videos: enriched });
});

// Explore & Discovery Section
app.get('/api/explore', optionalAuth, (req: AuthRequest, res) => {
  const exploreData = dbService.getExploreData(req.user?.id);

  const enrichList = (list: Video[]) => list.map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
    creator: {
      ...v.creator,
      isFollowed: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false
    }
  }));

  const enrichedCreators = exploreData.recommendedCreators.map(c => ({
    ...c,
    isFollowed: req.user ? dbService.isUserFollowing(req.user.id, c.id) : false
  }));

  res.json({
    trending: enrichList(exploreData.trending),
    newUploads: enrichList(exploreData.newUploads),
    popularCategories: exploreData.popularCategories,
    recommendedCreators: enrichedCreators,
    recommendedVideos: enrichList(exploreData.recommendedVideos)
  });
});

// Shorts Vertical Video Feed Endpoint (Step 16)
app.get('/api/shorts', optionalAuth, (req: AuthRequest, res) => {
  const { page, limit } = req.query;
  const parsedPage = page ? Math.max(1, parseInt(page as string, 10)) : 1;
  const parsedLimit = limit ? Math.min(50, Math.max(1, parseInt(limit as string, 10))) : 10;

  const result = dbService.getShorts({
    userId: req.user?.id,
    page: parsedPage,
    limit: parsedLimit
  });

  const enriched = result.shorts.map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
    isFollowing: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false,
    creator: {
      ...v.creator,
      isFollowed: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false
    }
  }));

  res.json({
    success: true,
    data: enriched,
    shorts: enriched,
    total: result.total,
    page: result.page,
    limit: result.limit,
    totalPages: result.totalPages,
    pagination: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages
    }
  });
});

// List Videos (with Search, Category, Duration, Sort, Pagination)
app.get('/api/videos', optionalAuth, async (req: AuthRequest, res) => {
  const { search, category, duration, sort, creatorId, visibility, isShort, page, limit } = req.query;
  
  const rawVideos = await dbService.getVideos({
    search: search as string,
    category: category as string,
    duration: duration as string,
    sort: sort as string,
    creatorId: creatorId as string,
    visibility: visibility as string,
    isShort: isShort !== undefined ? isShort === 'true' : undefined,
    userId: req.user?.id
  });
  const videos = (Array.isArray(rawVideos) ? rawVideos : []) as Video[];

  // Enrich with current user like/save status
  const enriched = videos.map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
    creator: {
      ...v.creator,
      isFollowed: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false
    }
  }));

  const parsedLimit = limit ? Math.min(100, Math.max(1, parseInt(limit as string, 10))) : 50;
  const parsedPage = page ? Math.max(1, parseInt(page as string, 10)) : 1;
  const startIndex = (parsedPage - 1) * parsedLimit;
  const paginated = enriched.slice(startIndex, startIndex + parsedLimit);

  res.json({
    videos: paginated,
    total: enriched.length,
    page: parsedPage,
    limit: parsedLimit,
    totalPages: Math.ceil(enriched.length / parsedLimit)
  });
});

// Get Single Video
app.get('/api/videos/:id', optionalAuth, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  // Moderation check: removed videos are hidden from public
  if (video.moderationStatus === 'removed' && (!req.user || req.user.role !== 'admin')) {
    return res.status(404).json({ error: 'This video has been removed by moderation' });
  }

  // Check draft permission: drafts only viewable by creator and admin
  if (video.status === 'draft' && (!req.user || (req.user.id !== video.creatorId && req.user.role !== 'admin'))) {
    return res.status(403).json({ error: 'This video is a draft and only viewable by its creator' });
  }

  // Check visibility permission: private videos only accessible to creator and admin
  if (video.visibility === 'private' && (!req.user || (req.user.id !== video.creatorId && req.user.role !== 'admin'))) {
    return res.status(403).json({ error: 'This video is private and only viewable by its creator' });
  }

  // Load comments
  const comments = dbService.getCommentsForVideo(video.id);

  const enriched: Video = {
    ...video,
    comments,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, video.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, video.id) : false,
    creator: {
      ...video.creator,
      isFollowed: req.user ? dbService.isUserFollowing(req.user.id, video.creator.id) : false
    }
  };

  res.json({ video: enriched });
});

// Real Video Upload (Multipart file handling + metadata extraction + processing flow)
app.post('/api/videos/upload', requireAuth, requireCreator, (req: AuthRequest, res) => {
  uploadMiddleware.fields([
    { name: 'video', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 }
  ])(req, res, async (uploadErr: any) => {
    const files = (req.files as { [fieldname: string]: Express.Multer.File[] }) || {};
    const cleanupUploadedFiles = () => {
      if (files?.video?.[0]?.path && fs.existsSync(files.video[0].path)) {
        try { fs.unlinkSync(files.video[0].path); } catch {}
      }
      if (files?.thumbnail?.[0]?.path && fs.existsSync(files.thumbnail[0].path)) {
        try { fs.unlinkSync(files.thumbnail[0].path); } catch {}
      }
    };

    if (uploadErr) {
      cleanupUploadedFiles();
      return res.status(400).json({ error: uploadErr.message || 'Invalid upload payload' });
    }

    try {
      if (req.user!.publishingSuspended || req.user!.restrictions?.canUpload === false) {
        cleanupUploadedFiles();
        return res.status(403).json({ error: 'Publishing and upload privileges are suspended on this account.' });
      }

      const videoFile = files?.video?.[0];
      const thumbnailFile = files?.thumbnail?.[0];

      if (!videoFile) {
        cleanupUploadedFiles();
        return res.status(400).json({ error: 'No video file provided' });
      }

      // Magic byte validation (SEC-04)
      const vCheck = validateAndCleanUpload(videoFile, 'video');
      if (!vCheck.valid) {
        cleanupUploadedFiles();
        return res.status(400).json({ error: vCheck.error || 'Video file signature mismatch' });
      }

      if (thumbnailFile) {
        if (thumbnailFile.size > MAX_THUMBNAIL_SIZE_BYTES) {
          cleanupUploadedFiles();
          return res.status(400).json({
            error: `Thumbnail file size exceeds ${Math.round(MAX_THUMBNAIL_SIZE_BYTES / (1024 * 1024))}MB limit`
          });
        }
        const tCheck = validateAndCleanUpload(thumbnailFile, 'thumbnail');
        if (!tCheck.valid) {
          cleanupUploadedFiles();
          return res.status(400).json({ error: tCheck.error || 'Thumbnail file signature mismatch' });
        }
      }

      const { title, description, category, tags, visibility } = req.body;
      if (!title || !title.trim()) {
        cleanupUploadedFiles();
        return res.status(400).json({ error: 'Title is required' });
      }

      // Construct video URL and streaming link
      const videoFilename = path.basename(videoFile.path);
      let videoUrl = activeStorageProvider.getPublicVideoUrl(videoFilename, visibility === 'private');

      // Thumbnail handling: uploaded custom/generated file takes priority over preset
      let thumbnailUrl = 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80';
      if (thumbnailFile) {
        thumbnailUrl = activeStorageProvider.getPublicThumbnailUrl(path.basename(thumbnailFile.path));
      } else if (typeof req.body.presetThumbnail === 'string') {
        const candidatePreset = req.body.presetThumbnail.trim();
        if (
          candidatePreset.startsWith('https://') ||
          candidatePreset.startsWith('http://') ||
          candidatePreset.startsWith('/uploads/')
        ) {
          thumbnailUrl = candidatePreset;
        }
      }

      // If activeStorageProvider is cloud storage (R2/S3), upload files
      if (activeStorageProvider.providerType === 'r2' && activeStorageProvider.uploadLocalFile) {
        await activeStorageProvider.uploadLocalFile(videoFile.path, `videos/${videoFilename}`, videoFile.mimetype || 'video/mp4', visibility === 'private');
        videoUrl = activeStorageProvider.getPublicVideoUrl(videoFilename, visibility === 'private');
        if (thumbnailFile) {
          const thumbFilename = path.basename(thumbnailFile.path);
          await activeStorageProvider.uploadLocalFile(thumbnailFile.path, `thumbnails/${thumbFilename}`, thumbnailFile.mimetype || 'image/jpeg');
          thumbnailUrl = activeStorageProvider.getPublicThumbnailUrl(thumbFilename);
        }
      }

      // Parse tags
      let parsedTags: string[] = ['CHENLLA'];
      if (typeof tags === 'string') {
        try {
          parsedTags = JSON.parse(tags);
        } catch {
          parsedTags = tags.split(',').map((t: string) => t.trim()).filter(Boolean);
        }
      } else if (Array.isArray(tags)) {
        parsedTags = tags;
      }

      // Draft or published state
      const isDraft = req.body.status === 'draft' || req.body.isDraft === 'true';
      const videoStatus: VideoStatus = isDraft ? 'draft' : 'published';
      const uploadDateStr = isDraft ? 'Draft' : 'Just now';

      const newVideoId = `vid_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;

      // Build video document with creator info
      const newVideo: Video = {
        id: newVideoId,
        creatorId: req.user!.id,
        title: title.trim(),
        description: description?.trim() || 'Uploaded to CHENLLA.',
        category: category || 'Entertainment',
        tags: parsedTags,
        duration: '04:15',
        durationSec: 255,
        views: 1,
        uploadDate: uploadDateStr,
        likes: 0,
        dislikes: 0,
        videoUrl,
        thumbnail: thumbnailUrl,
        thumbnailUrl,
        creator: {
          id: req.user!.id,
          name: req.user!.name,
          handle: req.user!.handle,
          avatar: req.user!.avatar,
          coverImage: req.user!.coverImage,
          verified: req.user!.verified,
          followers: req.user!.subscribersCount,
          following: req.user!.followingCount,
          bio: req.user!.bio || '',
          category: category || 'Entertainment',
          totalViews: 0,
          videosCount: 1,
          isFollowed: false
        },
        visibility: visibility || 'public',
        status: videoStatus,
        moderationStatus: 'active',
        processingStatus: 'processing',
        hlsUrl: `/api/videos/${newVideoId}/hls/master.m3u8`,
        qualities: ['Auto', '1080p', '720p', '480p', '360p'],
        commentsCount: 0,
        comments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const created = dbService.createVideo(newVideo);

      // Enqueue transcoding job asynchronously (non-blocking)
      transcoderService.enqueueTranscode(newVideo.id, videoFile.path);

      if (!isDraft) {
        // Trigger notification for the creator
        dbService.addNotification({
          userId: req.user!.id,
          type: 'video_processed',
          title: 'Upload Successful',
          message: `Your video "${newVideo.title}" has been processed and published!`,
          link: `/watch/${newVideo.id}`
        });
      }

      res.status(201).json({ 
        video: created, 
        message: isDraft ? 'Draft saved successfully' : 'Video uploaded and published successfully' 
      });
    } catch (err: any) {
      cleanupUploadedFiles();
      console.error('[Upload Error]', err);
      res.status(500).json({ error: err.message || 'Upload processing failed' });
    }
  });
});

// Edit Video Metadata
app.put('/api/videos/:id', requireAuth, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  // Security: only video creator or admin can update
  if (video.creatorId !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'You are not authorized to edit this video' });
  }

  // Security: non-admin cannot bypass moderation restrictions on removed videos
  if (video.moderationStatus === 'removed' && req.user!.role !== 'admin') {
    if (req.body.status === 'published' || req.body.visibility === 'public') {
      return res.status(403).json({ error: 'This video has been removed by moderation and cannot be published' });
    }
  }

  const { title, description, category, tags, visibility, thumbnail, status } = req.body;
  const updates: Partial<Video> = {
    title: title !== undefined ? title.trim() : video.title,
    description: description !== undefined ? description : video.description,
    category: category || video.category,
    tags: tags ? (Array.isArray(tags) ? tags : video.tags) : video.tags,
    visibility: visibility || video.visibility,
    thumbnail: thumbnail || video.thumbnail,
    thumbnailUrl: thumbnail || video.thumbnailUrl
  };

  if (status && ['draft', 'published', 'ready'].includes(status)) {
    if (!(video.moderationStatus === 'removed' && status === 'published' && req.user!.role !== 'admin')) {
      updates.status = status;
      if (status === 'published' && video.status === 'draft') {
        updates.uploadDate = 'Just now';
      }
    }
  }

  const updated = dbService.updateVideo(req.params.id, updates);
  res.json({ video: updated });
});

// Delete Video
app.delete('/api/videos/:id', requireAuth, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  // Security: only creator or admin can delete
  if (video.creatorId !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'You can only delete your own videos' });
  }

  dbService.deleteVideo(req.params.id);

  // Clean up HLS renditions directory
  const videoHlsDir = path.join(HLS_DIR, req.params.id);
  if (fs.existsSync(videoHlsDir)) {
    try { fs.rmSync(videoHlsDir, { recursive: true, force: true }); } catch {}
  }

  res.json({ success: true, message: 'Video deleted' });
});

// Publish Draft Video
app.post('/api/videos/:id/publish', requireAuth, requireCreator, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  if (video.creatorId !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'You are not authorized to publish this video' });
  }

  if (req.user!.publishingSuspended || req.user!.restrictions?.canUpload === false) {
    return res.status(403).json({ error: 'Publishing privileges are suspended on this account' });
  }

  if (video.moderationStatus === 'removed' && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'This video has been removed by moderation and cannot be published' });
  }

  const newVisibility = req.body?.visibility || video.visibility || 'public';
  const updated = dbService.updateVideo(req.params.id, {
    status: 'published',
    visibility: newVisibility,
    uploadDate: 'Just now'
  });

  res.json({ video: updated, message: 'Video published successfully' });
});

// Move Video back to Drafts (Unpublish)
app.post('/api/videos/:id/unpublish', requireAuth, requireCreator, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  if (video.creatorId !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'You are not authorized to unpublish this video' });
  }

  const updated = dbService.updateVideo(req.params.id, {
    status: 'draft'
  });

  res.json({ video: updated, message: 'Video moved to drafts' });
});

// Upload/Update Custom Thumbnail
app.post('/api/videos/:id/thumbnail', requireAuth, requireCreator, (req: AuthRequest, res) => {
  imageUploadMiddleware.single('thumbnail')(req, res, async (uploadErr: any) => {
    const cleanupThumb = () => {
      if (req.file?.path && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch {}
      }
    };

    if (uploadErr) {
      cleanupThumb();
      return res.status(400).json({ error: uploadErr.message || 'Thumbnail upload failed' });
    }

    const video = dbService.getVideoById(req.params.id);
    if (!video) {
      cleanupThumb();
      return res.status(404).json({ error: 'Video not found' });
    }

    if (video.creatorId !== req.user!.id && req.user!.role !== 'admin') {
      cleanupThumb();
      return res.status(403).json({ error: 'You are not authorized to update this video thumbnail' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No thumbnail file uploaded' });
    }

    if (req.file.size > MAX_THUMBNAIL_SIZE_BYTES) {
      cleanupThumb();
      return res.status(400).json({
        error: `Thumbnail file size exceeds ${Math.round(MAX_THUMBNAIL_SIZE_BYTES / (1024 * 1024))}MB limit`
      });
    }

    const tCheck = validateAndCleanUpload(req.file, 'thumbnail');
    if (!tCheck.valid) {
      return res.status(400).json({ error: tCheck.error || 'Thumbnail file signature mismatch' });
    }

    const thumbFilename = path.basename(req.file.path);
    if (activeStorageProvider.providerType === 'r2' && activeStorageProvider.uploadLocalFile) {
      await activeStorageProvider.uploadLocalFile(req.file.path, `thumbnails/${thumbFilename}`, req.file.mimetype || 'image/jpeg');
    }
    const thumbUrl = activeStorageProvider.getPublicThumbnailUrl(thumbFilename);
    const updated = dbService.updateVideo(req.params.id, {
      thumbnail: thumbUrl,
      thumbnailUrl: thumbUrl
    });

    res.json({ video: updated, thumbnailUrl: thumbUrl, message: 'Thumbnail updated successfully' });
  });
});

// Creator Drafts: List all drafts for authenticated creator
app.get('/api/creator/drafts', requireAuth, requireCreator, (req: AuthRequest, res) => {
  const allVideos = dbService.getCreatorVideos(req.user!.id);
  const drafts = allVideos.filter(v => v.status === 'draft');
  res.json({ drafts });
});

// Creator Drafts: Create a new draft
app.post('/api/creator/drafts', requireAuth, requireCreator, (req: AuthRequest, res) => {
  const { title, description, category, tags, visibility, presetThumbnail } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Title is required for draft' });
  }

  let parsedTags: string[] = ['CHENLLA'];
  if (Array.isArray(tags)) parsedTags = tags;
  else if (typeof tags === 'string') {
    try { parsedTags = JSON.parse(tags); } catch { parsedTags = tags.split(',').map((t: string) => t.trim()).filter(Boolean); }
  }

  const draftThumbnail = presetThumbnail || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80';

  const newDraft: Video = {
    id: `draft_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    creatorId: req.user!.id,
    title: title.trim(),
    description: description?.trim() || '',
    category: category || 'Entertainment',
    tags: parsedTags,
    duration: '00:00',
    durationSec: 0,
    views: 0,
    uploadDate: 'Draft',
    likes: 0,
    dislikes: 0,
    videoUrl: '',
    thumbnail: draftThumbnail,
    thumbnailUrl: draftThumbnail,
    creator: {
      id: req.user!.id,
      name: req.user!.name,
      handle: req.user!.handle,
      avatar: req.user!.avatar,
      coverImage: req.user!.coverImage,
      verified: req.user!.verified,
      followers: req.user!.subscribersCount,
      following: req.user!.followingCount,
      bio: req.user!.bio || '',
      category: category || 'Entertainment',
      totalViews: 0,
      videosCount: 0,
      isFollowed: false
    },
    visibility: visibility || 'public',
    status: 'draft',
    moderationStatus: 'active',
    commentsCount: 0,
    comments: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const created = dbService.createVideo(newDraft);
  res.status(201).json({ video: created, message: 'Draft saved successfully' });
});

// Record View (Abuse Prevention rule with cooldown)
app.post('/api/videos/:id/views', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const viewerKey = req.user ? req.user.id : (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || 'guest');
    const result = await dbService.recordView(req.params.id, viewerKey);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to record view' });
  }
});

// Toggle Like
app.post('/api/videos/:id/like', requireAuth, async (req: AuthRequest, res) => {
  try {
    const result = await dbService.toggleLike(req.user!.id, req.params.id);
    res.json({ ...result, likes: result.totalLikes });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to toggle like' });
  }
});

// Report Video
app.post('/api/videos/:id/report', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { reason, details } = req.body;
    if (!reason) return res.status(400).json({ error: 'Report reason is required' });

    const report = await dbService.createReport({
      reporterId: req.user!.id,
      videoId: req.params.id,
      reason,
      details: details || ''
    });

    res.json({ success: true, report, message: 'Report submitted for moderation review' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to submit report' });
  }
});

// -------------------------------------------------------------
// 4. VIDEO STREAMING ENDPOINT (HTTP 206 Byte-Range with Access Control)
// -------------------------------------------------------------
function handleSecureVideoStream(filename: string, req: AuthRequest, res: express.Response) {
  const cleanFilename = path.basename(filename);
  const filePath = path.join(VIDEOS_DIR, cleanFilename);

  // Security 1: Verify video exists in database (deleted videos cannot be streamed)
  const allVids = (dbService.getVideos({ visibility: 'all', includeRemoved: true }) as Video[]) || [];
  const video = allVids.find(v => 
    v.videoUrl.endsWith(cleanFilename) || v.videoUrl.includes(cleanFilename)
  ) || dbService.getVideoById(cleanFilename.replace(/\.[^/.]+$/, ''));

  if (!video) {
    // If not found in active database, video was deleted or doesn't exist
    return res.status(404).json({ error: 'Video has been deleted or does not exist' });
  }

  // Security 2: Moderation removal check
  if (video.moderationStatus === 'removed' && (!req.user || req.user.role !== 'admin')) {
    return res.status(403).json({ error: 'This video is unavailable due to moderation removal' });
  }

  // Security 3: Private video check
  if (video.visibility === 'private' && (!req.user || (req.user.id !== video.creatorId && req.user.role !== 'admin'))) {
    return res.status(403).json({ error: 'Access denied: this video is private' });
  }

  // If local storage, verify file exists on disk
  if (activeStorageProvider.providerType === 'local' && !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Video file not found' });
  }

  // Stream using active storage provider (supports local HTTP 206 and R2 HTTP 206)
  activeStorageProvider.streamVideo(cleanFilename, req, res);
}

app.get('/api/storage/videos/:filename', optionalAuth, (req: AuthRequest, res) => {
  handleSecureVideoStream(req.params.filename, req, res);
});

app.get('/api/videos/:id/stream', optionalAuth, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) {
    return res.status(404).json({ error: 'Video not found or has been deleted' });
  }

  if (video.moderationStatus === 'removed' && (!req.user || req.user.role !== 'admin')) {
    return res.status(403).json({ error: 'This video is unavailable due to moderation removal' });
  }

  if (video.visibility === 'private' && (!req.user || (req.user.id !== video.creatorId && req.user.role !== 'admin'))) {
    return res.status(403).json({ error: 'Access denied: this video is private' });
  }

  const filename = path.basename(video.videoUrl);
  const filePath = path.join(VIDEOS_DIR, filename);
  if (activeStorageProvider.providerType === 'local' && !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Video stream source file not found' });
  }

  activeStorageProvider.streamVideo(filename, req, res);
});

// -------------------------------------------------------------
// 5. HLS ADAPTIVE STREAMING & RENDITIONS (HLS Master & Segments)
// -------------------------------------------------------------

// Available Stream Qualities Endpoint
app.get('/api/videos/:id/qualities', optionalAuth, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) {
    return res.status(404).json({ error: 'Video not found' });
  }

  // Security check: moderation removed
  if (video.moderationStatus === 'removed' && (!req.user || req.user.role !== 'admin')) {
    return res.status(403).json({ error: 'This video is unavailable due to moderation removal' });
  }

  // Security check: private video
  if (video.visibility === 'private' && (!req.user || (req.user.id !== video.creatorId && req.user.role !== 'admin'))) {
    return res.status(403).json({ error: 'Access denied: this video is private' });
  }

  const qualityData = transcoderService.getAvailableQualities(video.id);
  res.json(qualityData);
});

// Video Processing Status Endpoint
app.get('/api/videos/:id/processing-status', optionalAuth, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) {
    return res.status(404).json({ error: 'Video not found' });
  }

  const job = transcoderService.getJob(video.id);
  res.json({
    videoId: video.id,
    processingStatus: video.processingStatus || 'ready',
    hlsReady: transcoderService.hasHlsReady(video.id),
    job: job || null
  });
});

// HLS Master Playlist Delivery
app.get('/api/videos/:id/hls/master.m3u8', optionalAuth, async (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) {
    return res.status(404).json({ error: 'Video not found' });
  }

  if (video.moderationStatus === 'removed' && (!req.user || req.user.role !== 'admin')) {
    return res.status(403).json({ error: 'This video is unavailable due to moderation removal' });
  }

  if (video.visibility === 'private' && (!req.user || (req.user.id !== video.creatorId && req.user.role !== 'admin'))) {
    return res.status(403).json({ error: 'Access denied: this video is private' });
  }

  const masterPath = transcoderService.getMasterPlaylistPath(video.id);
  if (masterPath) {
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return fs.createReadStream(masterPath).pipe(res);
  }

  // If activeStorageProvider has downloadObject, attempt R2 fetch
  if (activeStorageProvider.providerType === 'r2' && activeStorageProvider.downloadObject) {
    try {
      const hlsObj = await activeStorageProvider.downloadObject(`hls/${video.id}/master.m3u8`);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      if (hlsObj.body && typeof (hlsObj.body as any).pipe === 'function') {
        return (hlsObj.body as any).pipe(res);
      }
    } catch {}
  }

  return res.status(404).json({ error: 'HLS master playlist not found or still processing' });
});

// HLS Variant Playlists and Media Segments (.m3u8 and .ts)
app.get('/api/videos/:id/hls/:file', optionalAuth, async (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) {
    return res.status(404).json({ error: 'Video not found' });
  }

  if (video.moderationStatus === 'removed' && (!req.user || req.user.role !== 'admin')) {
    return res.status(403).json({ error: 'This video is unavailable due to moderation removal' });
  }

  if (video.visibility === 'private' && (!req.user || (req.user.id !== video.creatorId && req.user.role !== 'admin'))) {
    return res.status(403).json({ error: 'Access denied: this video is private' });
  }

  const requestedFile = req.params.file;
  const ext = path.extname(requestedFile).toLowerCase();

  // Validate allowed HLS file types
  if (ext !== '.m3u8' && ext !== '.ts') {
    return res.status(400).json({ error: 'Invalid HLS file request' });
  }

  // Path traversal prevention check
  const targetFilePath = transcoderService.getHlsFilePath(video.id, requestedFile);
  if (targetFilePath) {
    // Set appropriate MIME types and caching headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (ext === '.m3u8') {
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'public, max-age=3600');
    } else if (ext === '.ts') {
      res.setHeader('Content-Type', 'video/MP2T');
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    }
    return fs.createReadStream(targetFilePath).pipe(res);
  }

  // If not on local disk, check if R2 storage has it
  if (activeStorageProvider.providerType === 'r2' && activeStorageProvider.downloadObject) {
    try {
      const hlsObj = await activeStorageProvider.downloadObject(`hls/${video.id}/${requestedFile}`);
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (ext === '.m3u8') {
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        res.setHeader('Cache-Control', 'public, max-age=3600');
      } else if (ext === '.ts') {
        res.setHeader('Content-Type', 'video/MP2T');
        res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      }
      if (hlsObj.body && typeof (hlsObj.body as any).pipe === 'function') {
        return (hlsObj.body as any).pipe(res);
      }
    } catch {}
  }

  return res.status(404).json({ error: 'HLS segment or playlist file not found' });
});

// Toggle Save Video
app.post('/api/videos/:id/save', requireAuth, (req: AuthRequest, res) => {
  const video = dbService.getVideoById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  const result = dbService.toggleSaveVideo(req.user!.id, req.params.id);
  res.json({ success: true, isSaved: result.isSaved, savedVideoIds: result.savedVideoIds });
});

// Get User's Saved Videos
app.get('/api/user/saved', requireAuth, (req: AuthRequest, res) => {
  const savedIds = dbService.getUserSavedVideoIds(req.user!.id);
  const savedVideos = savedIds
    .map(id => dbService.getVideoById(id))
    .filter((v): v is Video => v !== undefined && v.moderationStatus !== 'removed');
  res.json({ videos: savedVideos });
});

// -------------------------------------------------------------
// 5. CREATOR & CHANNEL ENDPOINTS (STEP 8)
// -------------------------------------------------------------

// List Creators
app.get('/api/creators', optionalAuth, (req: AuthRequest, res) => {
  const allUsers = (dbService.getVideos() as Video[]) || [];
  // Collect unique creators
  const creatorsMap = new Map<string, any>();

  allUsers.forEach((v: Video) => {
    if (!creatorsMap.has(v.creator.id)) {
      creatorsMap.set(v.creator.id, {
        ...v.creator,
        isFollowed: req.user ? dbService.isUserFollowing(req.user.id, v.creator.id) : false
      });
    }
  });

  const creators = Array.from(creatorsMap.values());
  res.json({ creators });
});

// Get Public Creator Channel by @handle or ID (Canonical endpoint)
app.get('/api/channels/:handle', optionalAuth, (req: AuthRequest, res) => {
  const channelData = dbService.getChannel(req.params.handle, req.user?.id);
  if (!channelData) {
    return res.status(404).json({ error: 'Channel not found' });
  }

  // Enrich video lists with like/save status for authenticated visitor
  const enrich = (vList: Video[]) => vList.map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
    creator: {
      ...v.creator,
      isFollowed: channelData.channel.isSubscribed
    }
  }));

  res.json({
    channel: channelData.channel,
    featuredVideo: channelData.featuredVideo ? enrich([channelData.featuredVideo])[0] : undefined,
    latestUploads: enrich(channelData.latestUploads),
    popularVideos: enrich(channelData.popularVideos),
    playlists: channelData.playlists
  });
});

// Alias: lookup channel by canonical channel ID
app.get('/api/channels/by-id/:id', optionalAuth, (req: AuthRequest, res) => {
  const channelData = dbService.getChannel(req.params.id, req.user?.id);
  if (!channelData) {
    return res.status(404).json({ error: 'Channel not found' });
  }
  res.json(channelData);
});

// Get Channel Public Videos (with search, sort, pagination)
app.get('/api/channels/:handle/videos', optionalAuth, (req: AuthRequest, res) => {
  const channelData = dbService.getChannel(req.params.handle, req.user?.id);
  if (!channelData) {
    return res.status(404).json({ error: 'Channel not found' });
  }

  const { sort, search, page, limit } = req.query;
  const result = dbService.getChannelVideos(channelData.channel.channelId, {
    sort: sort as string,
    search: search as string,
    page: page ? Number(page) : 1,
    limit: limit ? Number(limit) : 12
  });

  const enrichedVideos = result.videos.map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false,
    creator: {
      ...v.creator,
      isFollowed: channelData.channel.isSubscribed
    }
  }));

  res.json({
    videos: enrichedVideos,
    total: result.total,
    page: result.page,
    limit: result.limit,
    totalPages: result.totalPages
  });
});

// Get Channel Shorts
app.get('/api/channels/:handle/shorts', optionalAuth, (req: AuthRequest, res) => {
  const channelData = dbService.getChannel(req.params.handle, req.user?.id);
  if (!channelData) {
    return res.status(404).json({ error: 'Channel not found' });
  }

  const shorts = dbService.getChannelShorts(channelData.channel.channelId).map(v => ({
    ...v,
    isLiked: req.user ? dbService.hasUserLiked(req.user.id, v.id) : false,
    isSaved: req.user ? dbService.isUserSavedVideo(req.user.id, v.id) : false
  }));

  res.json({ shorts });
});

// Get Channel Public Playlists
app.get('/api/channels/:handle/playlists', (req, res) => {
  const channelData = dbService.getChannel(req.params.handle);
  if (!channelData) {
    return res.status(404).json({ error: 'Channel not found' });
  }

  const playlists = dbService.getChannelPlaylists(channelData.channel.channelId);
  res.json({ playlists });
});

// Subscribe / Unsubscribe to Channel
app.post('/api/channels/:handle/subscribe', requireAuth, async (req: AuthRequest, res) => {
  const channelData = dbService.getChannel(req.params.handle, req.user?.id);
  if (!channelData) {
    return res.status(404).json({ error: 'Channel not found' });
  }

  const targetId = channelData.channel.channelId;
  if (req.user!.id === targetId) {
    return res.status(400).json({ error: 'You cannot subscribe to your own channel' });
  }

  try {
    const result: any = await dbService.toggleFollow(req.user!.id, targetId);
    res.json({
      success: true,
      isSubscribed: result.isFollowing,
      subscriberCount: result.followersCount
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Subscription failed' });
  }
});

// Report Channel
app.post('/api/channels/:handle/report', requireAuth, (req: AuthRequest, res) => {
  const channelData = dbService.getChannel(req.params.handle);
  if (!channelData) {
    return res.status(404).json({ error: 'Channel not found' });
  }

  const { reason, details } = req.body;
  const validReasons = ['Spam', 'Copyright', 'Non-consensual content', 'Illegal content', 'Harassment', 'Impersonation', 'Scam', 'Other'];
  if (!reason || !validReasons.includes(reason)) {
    return res.status(400).json({ error: 'Valid report reason is required' });
  }

  const report = dbService.createReport({
    reporterId: req.user!.id,
    channelId: channelData.channel.channelId,
    targetType: 'channel',
    reason,
    details: details ? String(details).slice(0, 500) : ''
  });

  res.json({ success: true, report, message: 'Channel reported for review' });
});

// Get Creator Profile with videos (Backwards compatible)
app.get('/api/creators/:id', optionalAuth, (req: AuthRequest, res) => {
  const channelData = dbService.getChannel(req.params.id, req.user?.id);
  if (channelData) {
    return res.json({
      creator: channelData.channel,
      videos: channelData.latestUploads
    });
  }

  return res.status(404).json({ error: 'Creator not found' });
});

// Toggle Follow / Subscribe (Backwards compatible)
app.post('/api/creators/:id/follow', requireAuth, async (req: AuthRequest, res) => {
  try {
    const result = await dbService.toggleFollow(req.user!.id, req.params.id);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Action failed' });
  }
});

app.post('/api/creators/:id/subscribe', requireAuth, async (req: AuthRequest, res) => {
  try {
    const result: any = await dbService.toggleFollow(req.user!.id, req.params.id);
    res.json({
      success: true,
      isSubscribed: result.isFollowing,
      subscriberCount: result.followersCount
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Action failed' });
  }
});

// -------------------------------------------------------------
// 6. COMMENTS ENDPOINTS
// -------------------------------------------------------------

// Get Comments
app.get('/api/videos/:id/comments', async (req, res) => {
  const sort = req.query.sort === 'newest' ? 'newest' : 'top';
  try {
    const comments = await dbService.getCommentsForVideo(req.params.id, sort);
    res.json({ comments });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch comments' });
  }
});

// Add Comment
app.post('/api/videos/:id/comments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const content = req.body.content || req.body.text;
    const parentCommentId = req.body.parentCommentId;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Comment cannot be empty' });
    }

    // Anti-spam length check
    if (content.trim().length > 1000) {
      return res.status(400).json({ error: 'Comment exceeds 1,000 characters limit' });
    }

    // Account restriction enforcement
    if (req.user!.restrictions && req.user!.restrictions.canComment === false) {
      return res.status(403).json({ error: 'Commenting is currently restricted on your account.' });
    }

    // Automated safety and spam scanning
    const spamCheck = dbService.scanContentForSpam(content);
    if (spamCheck.isSpam) {
      return res.status(400).json({ error: `Comment blocked by community safety filter: ${spamCheck.reason}` });
    }

    const comment = await dbService.addComment(req.params.id, req.user!.id, content, parentCommentId);
    if (!comment) return res.status(404).json({ error: 'Failed to post comment' });

    res.status(201).json({ comment });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to post comment' });
  }
});

// Delete Comment (Own only)
app.delete('/api/comments/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const deleted = await dbService.deleteComment(req.params.id, req.user!.id);
    if (!deleted) return res.status(403).json({ error: 'Cannot delete comment' });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete comment' });
  }
});

// Like Comment
app.post('/api/comments/:id/like', requireAuth, async (req: AuthRequest, res) => {
  try {
    const result = await dbService.likeComment(req.params.id);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to like comment' });
  }
});

// -------------------------------------------------------------
// 7. PLAYLISTS ENDPOINTS
// -------------------------------------------------------------
// Get user's own playlists
app.get('/api/playlists', requireAuth, async (req: AuthRequest, res) => {
  try {
    const playlists = await dbService.getUserPlaylists(req.user!.id);
    res.json({ playlists });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch playlists' });
  }
});

// Get playlist by ID (supports public/unlisted for anyone, private for owner only)
app.get('/api/playlists/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const playlist = await dbService.getPlaylistById(req.params.id, req.user?.id);
    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found or is private' });
    }
    res.json({ playlist });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch playlist' });
  }
});

// Create playlist
app.post('/api/playlists', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.user!.restrictions && req.user!.restrictions.canCreatePlaylists === false) {
      return res.status(403).json({ error: 'Playlist creation is currently restricted on your account.' });
    }

    const { title, description, isPrivate, visibility } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Playlist title is required' });
    const pl = await dbService.createPlaylist(req.user!.id, { 
      title: title.trim(), 
      description: description || '', 
      isPrivate,
      visibility 
    });
    res.status(201).json({ playlist: pl });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to create playlist' });
  }
});

// Update playlist
app.put('/api/playlists/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { title, description, isPrivate, visibility } = req.body;
    const updated = await dbService.updatePlaylist(req.params.id, req.user!.id, {
      title,
      description,
      isPrivate,
      visibility
    });
    if (!updated) return res.status(403).json({ error: 'Cannot update playlist: not owner or not found' });
    res.json({ playlist: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update playlist' });
  }
});

// Delete playlist
app.delete('/api/playlists/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const success = await dbService.deletePlaylist(req.params.id, req.user!.id);
    if (!success) return res.status(403).json({ error: 'Cannot delete playlist: not owner or not found' });
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete playlist' });
  }
});

// Add video to playlist
app.post('/api/playlists/:id/videos', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { videoId } = req.body;
    if (!videoId) return res.status(400).json({ error: 'videoId is required' });
    const success = await dbService.addVideoToPlaylist(req.params.id, videoId, req.user!.id);
    if (!success) return res.status(403).json({ error: 'Cannot add to playlist: not owner or not found' });
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to add video to playlist' });
  }
});

// Remove video from playlist
app.delete('/api/playlists/:id/videos/:videoId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const success = await dbService.removeVideoFromPlaylist(req.params.id, req.params.videoId, req.user!.id);
    if (!success) return res.status(403).json({ error: 'Cannot remove from playlist: not owner or not found' });
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to remove video from playlist' });
  }
});

// Reorder videos in playlist
app.put('/api/playlists/:id/reorder', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { videoIds } = req.body;
    if (!Array.isArray(videoIds)) return res.status(400).json({ error: 'videoIds must be an array' });
    const success = await dbService.reorderPlaylistVideos(req.params.id, req.user!.id, videoIds);
    if (!success) return res.status(403).json({ error: 'Cannot reorder playlist: not owner or not found' });
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to reorder playlist' });
  }
});

// -------------------------------------------------------------
// 8. WATCH HISTORY & CONTINUE WATCHING ENDPOINTS
// -------------------------------------------------------------
// Get user watch history
app.get('/api/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const history = await dbService.getUserWatchHistory(req.user!.id);
    res.json({ history });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch history' });
  }
});

// Get Continue Watching (in-progress started videos, not completed)
app.get('/api/history/continue-watching', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await dbService.getContinueWatching(req.user!.id);
    res.json({ items });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch continue watching' });
  }
});

// Record watch progress
app.post('/api/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { videoId, progressPercent, lastPositionSec, durationSec } = req.body;
    if (!videoId) return res.status(400).json({ error: 'videoId required' });
    await dbService.recordWatchProgress(req.user!.id, videoId, {
      progressPercent: typeof progressPercent === 'number' ? progressPercent : 0,
      lastPositionSec,
      durationSec
    });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to record watch progress' });
  }
});

// Delete individual watch history item
app.delete('/api/history/:videoId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const success = await dbService.removeWatchHistoryItem(req.user!.id, req.params.videoId);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to remove history item' });
  }
});

// Clear all watch history
app.delete('/api/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    await dbService.clearWatchHistory(req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to clear watch history' });
  }
});

// Pause / Resume history tracking
app.put('/api/history/pause', requireAuth, (req: AuthRequest, res) => {
  const { paused } = req.body;
  const isPaused = paused !== undefined ? !!paused : true;
  const prefs = dbService.updateUserPreferences(req.user!.id, { historyPaused: isPaused });
  res.json({ success: true, historyPaused: prefs.historyPaused });
});

// -------------------------------------------------------------
// 8.5. WATCH LATER & LIKED VIDEOS
// -------------------------------------------------------------
// Get Watch Later videos
app.get('/api/user/watch-later', requireAuth, (req: AuthRequest, res) => {
  const videos = dbService.getUserWatchLaterVideos(req.user!.id);
  res.json({ videos });
});

// Toggle / add video to Watch Later
app.post('/api/user/watch-later/:videoId', requireAuth, (req: AuthRequest, res) => {
  const result = dbService.toggleWatchLater(req.user!.id, req.params.videoId);
  res.json({ success: true, isWatchLater: result.isWatchLater, watchLaterVideoIds: result.watchLaterVideoIds });
});

// Remove video from Watch Later
app.delete('/api/user/watch-later/:videoId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const success = dbService.removeWatchLater(req.user!.id, req.params.videoId);
    const user = await dbService.getUserById(req.user!.id);
    res.json({ success, watchLaterVideoIds: user?.watchLaterVideoIds || [] });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to remove from watch later' });
  }
});

// Get Liked Videos
app.get('/api/user/liked', requireAuth, (req: AuthRequest, res) => {
  const videos = dbService.getUserLikedVideos(req.user!.id);
  res.json({ videos });
});

// -------------------------------------------------------------
// 9. CREATOR DASHBOARD & ANALYTICS
// -------------------------------------------------------------
app.get('/api/creator/dashboard', requireAuth, requireCreator, (req: AuthRequest, res) => {
  const creatorId = req.user!.id;
  const allCreatorVideos = dbService.getCreatorVideos(creatorId);

  const publishedVideos = allCreatorVideos.filter(
    v => (v.status === 'published' || v.status === 'ready' || !v.status) && v.moderationStatus !== 'removed'
  );
  const draftVideos = allCreatorVideos.filter(v => v.status === 'draft');
  const removedVideos = allCreatorVideos.filter(
    v => v.moderationStatus === 'removed' || v.moderationStatus === 'restricted'
  );

  const totalViews = allCreatorVideos.reduce((sum, v) => sum + (v.views || 0), 0);
  const totalLikes = allCreatorVideos.reduce((sum, v) => sum + (v.likes || 0), 0);
  const totalComments = allCreatorVideos.reduce((sum, v) => sum + (v.commentsCount || 0), 0);
  const watchTimeHours = Math.round((totalViews * 4.5) / 60);

  const avgViewsPerVideo = allCreatorVideos.length > 0 ? Math.round(totalViews / allCreatorVideos.length) : 0;
  const topPerforming = [...publishedVideos].sort((a, b) => b.views - a.views).slice(0, 5);
  const recentUploads = [...allCreatorVideos]
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 10);

  res.json({
    analytics: {
      totalVideos: allCreatorVideos.length,
      videoCount: allCreatorVideos.length,
      totalViews,
      totalLikes,
      totalComments,
      watchTimeHours,
      subscribers: req.user!.subscribersCount || 0,
      followers: req.user!.subscribersCount || 0,
      publishedCount: publishedVideos.length,
      draftsCount: draftVideos.length,
      removedCount: removedVideos.length,
      avgViewsPerVideo
    },
    videos: allCreatorVideos,
    publishedVideos,
    draftVideos,
    removedVideos,
    recentUploads,
    topPerforming
  });
});

// Private Subscriber Management View for Creator
app.get('/api/creator/subscribers', requireAuth, requireCreator, (req: AuthRequest, res) => {
  const result = dbService.getCreatorSubscribers(req.user!.id, {
    search: req.query.search as string,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20
  });
  res.json(result);
});

// Channel-Level Analytics
app.get('/api/creator/analytics', requireAuth, requireCreator, (req: AuthRequest, res) => {
  const analytics = dbService.getCreatorChannelAnalytics(req.user!.id);
  res.json({ analytics });
});

// Update Creator Channel Settings
app.put('/api/creator/channel', requireAuth, requireCreator, (req: AuthRequest, res) => {
  try {
    const updatedUser = dbService.updateCreatorChannel(req.user!.id, req.body);
    const channelData = dbService.getChannel(updatedUser.id, req.user!.id);
    res.json({
      success: true,
      message: 'Channel settings updated successfully',
      channel: channelData?.channel,
      user: mapUserToProfile(updatedUser, req.user!.id)
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to update channel settings' });
  }
});

// Upload Creator Avatar Image
app.post('/api/creator/upload-avatar', requireAuth, requireCreator, (req: AuthRequest, res) => {
  imageUploadMiddleware.single('avatar')(req, res, async (err: any) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Image upload failed' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No avatar image file provided' });
    }

    // Magic byte validation (SEC-04)
    const aCheck = validateAndCleanUpload(req.file, 'avatar');
    if (!aCheck.valid) {
      return res.status(400).json({ error: aCheck.error || 'Avatar image signature mismatch' });
    }

    // Strict 5MB limit for avatar
    if (req.file.size > 5 * 1024 * 1024) {
      try { fs.unlinkSync(req.file.path); } catch {}
      return res.status(400).json({ error: 'Avatar file size exceeds 5MB limit' });
    }

    const publicUrl = activeStorageProvider.getPublicImageUrl(req.file.filename);
    try {
      dbService.updateCreatorChannel(req.user!.id, { avatar: publicUrl });
      res.json({
        success: true,
        url: publicUrl,
        filename: req.file.filename,
        message: 'Avatar updated successfully'
      });
    } catch (saveErr: any) {
      try { fs.unlinkSync(req.file.path); } catch {}
      res.status(500).json({ error: saveErr.message || 'Failed to update avatar' });
    }
  });
});

// Upload Creator Banner Image
app.post('/api/creator/upload-banner', requireAuth, requireCreator, (req: AuthRequest, res) => {
  imageUploadMiddleware.single('banner')(req, res, async (err: any) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Banner upload failed' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No banner image file provided' });
    }

    // Magic byte validation (SEC-04)
    const bCheck = validateAndCleanUpload(req.file, 'banner');
    if (!bCheck.valid) {
      return res.status(400).json({ error: bCheck.error || 'Banner image signature mismatch' });
    }

    // Strict 10MB limit for banner
    if (req.file.size > 10 * 1024 * 1024) {
      try { fs.unlinkSync(req.file.path); } catch {}
      return res.status(400).json({ error: 'Banner file size exceeds 10MB limit' });
    }

    const publicUrl = activeStorageProvider.getPublicImageUrl(req.file.filename);
    try {
      dbService.updateCreatorChannel(req.user!.id, { banner: publicUrl });
      res.json({
        success: true,
        url: publicUrl,
        filename: req.file.filename,
        message: 'Banner updated successfully'
      });
    } catch (saveErr: any) {
      try { fs.unlinkSync(req.file.path); } catch {}
      res.status(500).json({ error: saveErr.message || 'Failed to update banner' });
    }
  });
});

// Authenticated User Subscribed Channels
app.get('/api/me/subscriptions', requireAuth, async (req: AuthRequest, res) => {
  const subscribedIds = ((await dbService.getUserSubscribedCreatorIds(req.user!.id)) as string[]) || [];
  const channels = subscribedIds
    .map(id => dbService.getChannel(id, req.user!.id)?.channel)
    .filter(Boolean);
  res.json({ subscriptions: channels });
});

// -------------------------------------------------------------
// 10. NOTIFICATIONS ENDPOINTS
// -------------------------------------------------------------
app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const notifications = await dbService.getUserNotifications(req.user!.id);
    res.json({ notifications, unreadCount: notifications.filter(n => !n.read).length });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch notifications' });
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const success = await dbService.markNotificationAsRead(req.params.id, req.user!.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to mark notification as read' });
  }
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await dbService.markAllNotificationsRead(req.user!.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to mark all notifications read' });
  }
});

// -------------------------------------------------------------
// 11. MODERATION & ADMIN ENDPOINTS
// -------------------------------------------------------------
// 11.1 Platform Stats & Analytics
app.get('/api/admin/stats', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const stats = dbService.getPlatformStats();
  res.json({ success: true, stats });
});

// 11.2 Reports & Moderation Cases
app.get('/api/admin/reports', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { status, targetType, reason, limit, offset } = req.query;
    const result = await dbService.getReports({
      status: status ? String(status) : undefined,
      targetType: targetType ? String(targetType) : undefined,
      reason: reason ? String(reason) : undefined,
      limit: limit ? parseInt(String(limit), 10) : undefined,
      offset: offset ? parseInt(String(offset), 10) : undefined
    });
    res.json({ success: true, reports: result.reports, total: result.total });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch reports' });
  }
});

app.post('/api/admin/reports/:id/action', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { status, action, notes } = req.body;
  if (!['pending', 'under_review', 'resolved', 'dismissed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid report status' });
  }

  const success = dbService.updateReportStatus(
    req.params.id, 
    status, 
    action, 
    notes, 
    req.user!.id
  );
  if (!success) return res.status(404).json({ error: 'Report not found' });

  // Log in administrative audit trail
  dbService.logAdminAction({
    adminId: req.user!.id,
    adminEmail: req.user!.email,
    action: `report_${status}`,
    targetType: 'system',
    targetId: req.params.id,
    details: `Report status updated to ${status}${action ? ` with action: ${action}` : ''}`,
    reason: notes || 'Moderation decision',
    ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
  });

  res.json({ success: true, message: 'Report updated successfully' });
});

// 11.3 Video Moderation Queue
app.get('/api/admin/videos', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { status, category, search, limit, offset } = req.query;
  const result = dbService.getModerationVideos({
    status: (status as any) || 'all',
    category: category ? String(category) : undefined,
    search: search ? String(search) : undefined,
    limit: limit ? parseInt(String(limit), 10) : undefined,
    offset: offset ? parseInt(String(offset), 10) : undefined
  });
  res.json({ success: true, videos: result.videos, total: result.total });
});

app.patch('/api/admin/videos/:id/moderation', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { status, reason } = req.body;
  if (!['active', 'under_review', 'restricted', 'removed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid moderation status. Must be active, under_review, restricted, or removed.' });
  }

  const video = dbService.getVideoById(req.params.id);
  if (!video) return res.status(404).json({ error: 'Video not found' });

  const success = dbService.setVideoModerationStatus(req.params.id, status, reason);
  if (!success) return res.status(404).json({ error: 'Video not found' });

  // Audit log entry
  dbService.logAdminAction({
    adminId: req.user!.id,
    adminEmail: req.user!.email,
    action: `video_moderation_${status}`,
    targetType: 'video',
    targetId: video.id,
    targetTitle: video.title,
    details: `Video moderation status changed to ${status}`,
    reason: reason || 'Policy compliance review',
    ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
  });

  res.json({ success: true, message: `Video moderation status updated to ${status}` });
});

// 11.4 User Management
app.get('/api/admin/users', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { search, role, status, limit, offset } = req.query;
  const result = dbService.getAdminUsers({
    search: search ? String(search) : undefined,
    role: role ? String(role) : undefined,
    status: status ? String(status) : undefined,
    limit: limit ? parseInt(String(limit), 10) : undefined,
    offset: offset ? parseInt(String(offset), 10) : undefined
  });
  res.json({ success: true, users: result.users, total: result.total });
});

app.patch('/api/admin/users/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { status, reason } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be active or suspended.' });
    }

    // Security: Prevent self-suspension
    if (req.params.id === req.user!.id) {
      return res.status(400).json({ error: 'Administrators cannot suspend their own account.' });
    }

    const targetUser = await dbService.getUserById(req.params.id);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const success = await dbService.updateUserStatus(req.params.id, status, reason);
    if (!success) return res.status(500).json({ error: 'Failed to update user status' });

    await dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: `user_${status}`,
      targetType: 'user',
      targetId: targetUser.id,
      targetTitle: `${targetUser.name} (@${targetUser.handle})`,
      details: `Account status updated to ${status}`,
      reason: reason || 'Administrative action',
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });

    res.json({ success: true, message: `User account ${status === 'suspended' ? 'suspended' : 'reactivated'}` });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update user status' });
  }
});

app.patch('/api/admin/users/:id/restrictions', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { restrictions, reason } = req.body;
    if (!restrictions || typeof restrictions !== 'object') {
      return res.status(400).json({ error: 'Valid restrictions object required' });
    }

    const targetUser = await dbService.getUserById(req.params.id);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const success = await dbService.updateUserRestrictions(req.params.id, restrictions);
    if (!success) return res.status(500).json({ error: 'Failed to update user restrictions' });

    await dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'user_restrictions_updated',
      targetType: 'user',
      targetId: targetUser.id,
      targetTitle: `${targetUser.name} (@${targetUser.handle})`,
      details: `Updated permissions: upload=${restrictions.canUpload}, comment=${restrictions.canComment}, playlists=${restrictions.canCreatePlaylists}`,
      reason: reason || 'Policy restrictions update',
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });

    res.json({ success: true, message: 'User restrictions updated successfully' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update user restrictions' });
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { reason } = req.body;
    
    // Security: Prevent self-deletion via admin route
    if (req.params.id === req.user!.id) {
      return res.status(400).json({ error: 'Administrators cannot delete their own account from the admin console.' });
    }

    const targetUser = await dbService.getUserById(req.params.id);
    if (!targetUser) return res.status(404).json({ error: 'User not found' });

    const success = await dbService.deleteUser(req.params.id);
    if (!success) return res.status(500).json({ error: 'Failed to delete user account' });

    await dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'user_permanently_deleted',
      targetType: 'user',
      targetId: targetUser.id,
      targetTitle: `${targetUser.name} (@${targetUser.handle})`,
      details: `User account and cascading content permanently deleted`,
      reason: reason || 'Severe policy violation / compliance request',
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });

    res.json({ success: true, message: 'User account and associated records deleted' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to delete user account' });
  }
});

// 11.5 Creator & Channel Moderation
app.patch('/api/admin/creators/:id/verified', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { verified, reason } = req.body;
    if (typeof verified !== 'boolean') {
      return res.status(400).json({ error: 'Boolean verified parameter required' });
    }

    const creator = await dbService.getUserById(req.params.id);
    if (!creator) return res.status(404).json({ error: 'Creator not found' });

    const success = await dbService.setCreatorVerified(req.params.id, verified);
    if (!success) return res.status(500).json({ error: 'Failed to update verification' });

    await dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: verified ? 'creator_verified' : 'creator_unverified',
      targetType: 'creator',
      targetId: creator.id,
      targetTitle: `${creator.name} (@${creator.handle})`,
      details: `Official creator verification badge ${verified ? 'granted' : 'revoked'}`,
      reason: reason || (verified ? 'Official creator requirements fulfilled' : 'Verification revoked'),
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });

    res.json({ success: true, verified, message: `Creator verification ${verified ? 'granted' : 'removed'}` });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

app.patch('/api/admin/creators/:id/publishing', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { suspended, reason } = req.body;
    if (typeof suspended !== 'boolean') {
      return res.status(400).json({ error: 'Boolean suspended parameter required' });
    }

    const creator = await dbService.getUserById(req.params.id);
    if (!creator) return res.status(404).json({ error: 'Creator not found' });

    const success = await dbService.setChannelPublishingSuspended(req.params.id, suspended, reason);
    if (!success) return res.status(500).json({ error: 'Failed to update channel publishing state' });

    await dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: suspended ? 'channel_publishing_suspended' : 'channel_publishing_restored',
      targetType: 'channel',
      targetId: creator.id,
      targetTitle: `${creator.name} (@${creator.handle})`,
      details: `Channel publishing privileges ${suspended ? 'suspended' : 'restored'}`,
      reason: reason || 'Moderation decision',
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });

    res.json({ success: true, suspended, message: `Channel publishing ${suspended ? 'suspended' : 'restored'}` });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

app.post('/api/admin/creators/:id/strike', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: 'Strike reason is required' });
    }

    const creator = await dbService.getUserById(req.params.id);
    if (!creator) return res.status(404).json({ error: 'Creator not found' });

    const result = await dbService.issueChannelStrike(req.params.id, {
      reason: reason.trim(),
      issuedBy: req.user!.name
    });

    await dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'channel_strike_issued',
      targetType: 'channel',
      targetId: creator.id,
      targetTitle: `${creator.name} (@${creator.handle})`,
      details: `Issued community guideline strike. Total strikes: ${result.strikes}.${result.suspended ? ' Channel publishing auto-suspended.' : ''}`,
      reason: reason.trim(),
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });

    res.json({ success: true, strikes: result.strikes, suspended: result.suspended });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

app.delete('/api/admin/creators/:id/strike', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { strikeId, reason } = req.body;
    const creator = await dbService.getUserById(req.params.id);
    if (!creator) return res.status(404).json({ error: 'Creator not found' });

    const result = await dbService.removeChannelStrike(req.params.id, strikeId);

    await dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'channel_strike_removed',
      targetType: 'channel',
      targetId: creator.id,
      targetTitle: `${creator.name} (@${creator.handle})`,
      details: `Removed channel strike. Remaining strikes: ${result.strikes}`,
      reason: reason || 'Appeal approved / strike forgiven',
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });

    res.json({ success: true, strikes: result.strikes });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// 11.6 Comment Moderation
app.get('/api/admin/comments', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { search, limit, offset } = req.query;
  const result = dbService.getAdminComments({
    search: search ? String(search) : undefined,
    limit: limit ? parseInt(String(limit), 10) : undefined,
    offset: offset ? parseInt(String(offset), 10) : undefined
  });
  res.json({ success: true, comments: result.comments, total: result.total });
});

app.patch('/api/admin/comments/:id/hide', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { hidden, reason } = req.body;
  if (typeof hidden !== 'boolean') {
    return res.status(400).json({ error: 'Boolean hidden parameter required' });
  }

  const success = dbService.hideCommentAdmin(req.params.id, hidden, reason);
  if (!success) return res.status(404).json({ error: 'Comment not found' });

  dbService.logAdminAction({
    adminId: req.user!.id,
    adminEmail: req.user!.email,
    action: hidden ? 'comment_hidden' : 'comment_restored',
    targetType: 'comment',
    targetId: req.params.id,
    details: `Comment ${hidden ? 'hidden' : 'restored'} by moderation`,
    reason: reason || 'Comment moderation',
    ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
  });

  res.json({ success: true, message: `Comment ${hidden ? 'hidden' : 'restored'}` });
});

app.delete('/api/admin/comments/:id', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { reason } = req.body;
  const success = dbService.deleteCommentAdmin(req.params.id);
  if (!success) return res.status(404).json({ error: 'Comment not found' });

  dbService.logAdminAction({
    adminId: req.user!.id,
    adminEmail: req.user!.email,
    action: 'comment_deleted',
    targetType: 'comment',
    targetId: req.params.id,
    details: 'Comment and replies permanently deleted by moderation',
    reason: reason || 'Spam / abusive content deletion',
    ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
  });

  res.json({ success: true, message: 'Comment permanently deleted' });
});

// 11.7 Playlist Moderation
app.get('/api/admin/playlists', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { search, limit, offset } = req.query;
  const result = dbService.getAdminPlaylists({
    search: search ? String(search) : undefined,
    limit: limit ? parseInt(String(limit), 10) : undefined,
    offset: offset ? parseInt(String(offset), 10) : undefined
  });
  res.json({ success: true, playlists: result.playlists, total: result.total });
});

app.patch('/api/admin/playlists/:id/visibility', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { visibility, reason } = req.body;
  if (!['public', 'unlisted', 'private'].includes(visibility)) {
    return res.status(400).json({ error: 'Invalid playlist visibility' });
  }

  const success = dbService.setPlaylistVisibilityAdmin(req.params.id, visibility);
  if (!success) return res.status(404).json({ error: 'Playlist not found' });

  dbService.logAdminAction({
    adminId: req.user!.id,
    adminEmail: req.user!.email,
    action: `playlist_visibility_${visibility}`,
    targetType: 'playlist',
    targetId: req.params.id,
    details: `Playlist visibility set to ${visibility}`,
    reason: reason || 'Playlist policy compliance',
    ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
  });

  res.json({ success: true, message: `Playlist visibility changed to ${visibility}` });
});

app.delete('/api/admin/playlists/:id', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { reason } = req.body;
  const success = dbService.deletePlaylistAdmin(req.params.id);
  if (!success) return res.status(404).json({ error: 'Playlist not found' });

  dbService.logAdminAction({
    adminId: req.user!.id,
    adminEmail: req.user!.email,
    action: 'playlist_deleted',
    targetType: 'playlist',
    targetId: req.params.id,
    details: 'Playlist deleted by platform administration',
    reason: reason || 'Offensive / infringing playlist removed',
    ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
  });

  res.json({ success: true, message: 'Playlist deleted successfully' });
});

// 11.8 Audit Logs & Activity Trail
app.get('/api/admin/audit-logs', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { targetType, action, limit, offset } = req.query;
  const result: any = await dbService.getAuditLogs({
    targetType: targetType ? String(targetType) : undefined,
    action: action ? String(action) : undefined,
    limit: limit ? parseInt(String(limit), 10) : undefined,
    offset: offset ? parseInt(String(offset), 10) : undefined
  });
  res.json({ success: true, logs: result.logs, total: result.total });
});

// 11.9 System Database Integrity Audit & Safe Repair
app.get('/api/admin/audit', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const auditResults = dbService.auditDatabaseIntegrity();
  res.json({ success: true, audit: auditResults });
});

app.post('/api/admin/repair', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const auditResults = dbService.auditDatabaseIntegrity();
  
  dbService.logAdminAction({
    adminId: req.user!.id,
    adminEmail: req.user!.email,
    action: 'database_integrity_repair',
    targetType: 'system',
    targetId: 'chenlla_db',
    details: `Cleaned comments: ${auditResults.cleanedComments}, Cleaned likes: ${auditResults.cleanedLikes}, Deduplicated likes: ${auditResults.deduplicatedLikes}`,
    reason: 'Admin-initiated integrity scan and repair',
    ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
  });

  res.json({ success: true, repair: auditResults, message: 'Database referential integrity repaired successfully' });
});

// 11.9.1 Administrative Database Backups & Snapshot Recovery
app.get('/api/admin/backups', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const backups = dbService.listBackups();
  res.json({ success: true, backups });
});

app.post('/api/admin/backups', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  try {
    const backupResult = dbService.backupDatabase();
    dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'database_backup_created',
      targetType: 'system',
      targetId: backupResult.backupFile,
      details: `Created snapshot with ${backupResult.totalRecords} records`,
      reason: 'Admin snapshot trigger',
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });
    res.status(201).json({ success: true, backup: backupResult, message: 'Database backup snapshot created' });
  } catch (err: any) {
    logger.error('Database backup failed', { error: err.message });
    res.status(500).json({ error: 'Failed to create database backup' });
  }
});

app.post('/api/admin/backups/restore', requireAuth, requireAdmin, (req: AuthRequest, res) => {
  const { filename } = req.body;
  if (!filename || typeof filename !== 'string') {
    return res.status(400).json({ error: 'Backup filename required' });
  }

  // Security: path traversal guard
  const cleanFilename = path.basename(filename);
  const backupPath = path.join(DB_DIR, 'backups', cleanFilename);

  try {
    const restoreResult = dbService.restoreDatabase(backupPath);
    dbService.logAdminAction({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'database_backup_restored',
      targetType: 'system',
      targetId: cleanFilename,
      details: `Restored ${restoreResult.restoredRecords} records from backup`,
      reason: 'Admin-initiated disaster recovery restore',
      ip: (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || '127.0.0.1')
    });
    res.json({ success: true, restore: restoreResult, message: 'Database successfully restored from snapshot' });
  } catch (err: any) {
    logger.error('Database restore failed', { filename: cleanFilename, error: err.message });
    res.status(400).json({ error: err.message || 'Database restore failed' });
  }
});

// 11.10 General Report Submission (Video, Channel, Comment, Playlist, DMCA/Copyright)
app.post('/api/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { targetType, videoId, channelId, commentId, playlistId, reason, details, copyrightInfo } = req.body;
    if (!reason) return res.status(400).json({ error: 'Report reason is required' });

    const report = await dbService.createReport({
      reporterId: req.user!.id,
      reporterName: req.user!.name,
      targetType,
      videoId,
      channelId,
      commentId,
      playlistId,
      reason,
      details: details ? String(details).slice(0, 1000) : '',
      copyrightInfo
    });

    res.status(201).json({ success: true, report, message: 'Report submitted for moderation review' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to submit report' });
  }
});

// -------------------------------------------------------------
// 12. GLOBAL ERROR HANDLER & GRACEFUL SHUTDOWN
// -------------------------------------------------------------
// Production-safe global error middleware: intercepts unexpected exceptions and hides internal stack traces
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled server exception', {
    url: req.originalUrl || req.url,
    method: req.method,
    error: err?.message || 'Unknown error'
  });

  if (res.headersSent) {
    return next(err);
  }

  const statusCode = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
  const isProd = process.env.NODE_ENV === 'production';

  res.status(statusCode).json({
    error: isProd
      ? 'An unexpected error occurred. Please try again later.'
      : err?.message || 'Internal Server Error'
  });
});

// -------------------------------------------------------------
// 13. VITE INTEGRATION & SERVER BOOTSTRAP
// -------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isHmrDisabled ? false : undefined
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    logger.info(`CHENLLA Engine running on http://0.0.0.0:${PORT}`, {
      environment: process.env.NODE_ENV || 'development',
      storageProvider: activeStorageProvider.providerType,
      rateLimiterProvider: rateLimiter.providerType
    });
  });

  // Graceful shutdown handling for SIGTERM and SIGINT
  const handleShutdown = (signal: string) => {
    logger.info(`Received ${signal}. Initiating graceful shutdown...`);
    server.close(() => {
      logger.info('HTTP server closed, all connections terminated.');
      process.exit(0);
    });

    // Force terminate if active requests hang beyond 10s
    setTimeout(() => {
      logger.warn('Forcefully terminating process due to shutdown timeout.');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

startServer();
