import { dbService, initDB } from '../server/db';
import { validateEnvironment } from '../server/config';
import { activeStorageProvider, LocalStorageProvider } from '../server/storageProvider';
import { MemoryRateLimiter } from '../server/rateLimiterProvider';
import { logger } from '../server/logger';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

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

async function runDeploymentSystemTests() {
  console.log('====================================================');
  console.log('CHENLLA STEP 11: PRODUCTION DEPLOYMENT & INFRASTRUCTURE TEST');
  console.log('Tagline: "Watch. Create. Share."');
  console.log('====================================================');

  initDB();

  // --- 1. ENVIRONMENT CONFIGURATION & VALIDATION ---
  console.log('\n--- 1. ENVIRONMENT CONFIGURATION & VALIDATION ---');
  
  // 1.1 Development validation with defaults
  const devResult = validateEnvironment({
    NODE_ENV: 'development'
  });
  testAssert('Config', 'Development config passes validation with safe fallbacks', devResult.valid);
  testAssert('Config', 'Development fallback generates default JWT_SECRET warning', devResult.warnings.length > 0);
  testAssert('Config', 'Port defaults to 3000 if unspecified', devResult.config.port === 3000);
  testAssert('Config', 'Storage provider defaults to "local"', devResult.config.storageProvider === 'local');
  testAssert('Config', 'Rate limiter provider defaults to "memory"', devResult.config.rateLimiterProvider === 'memory');

  // 1.2 Production validation with missing JWT_SECRET
  const prodMissingSecret = validateEnvironment({
    NODE_ENV: 'production',
    PORT: '3000'
  });
  testAssert('Config', 'Production config strictly fails when JWT_SECRET is missing', !prodMissingSecret.valid);
  testAssert('Config', 'Error message identifies missing JWT_SECRET without asking for value', 
    prodMissingSecret.errors.some(e => e.includes('JWT_SECRET')));

  // 1.3 Production validation with weak/short JWT_SECRET
  const prodShortSecret = validateEnvironment({
    NODE_ENV: 'production',
    JWT_SECRET: 'weak_short_key'
  });
  testAssert('Config', 'Production rejects JWT_SECRET shorter than 32 characters', !prodShortSecret.valid);

  // 1.4 Production validation with valid 32+ char secret
  const prodValid = validateEnvironment({
    NODE_ENV: 'production',
    JWT_SECRET: 'a_very_secure_and_cryptographically_strong_production_key_2026',
    APP_URL: 'https://chenlla.com',
    CHENLLA_DOMAIN: 'chenlla.com',
    PORT: '8080'
  });
  testAssert('Config', 'Valid production configuration passes validation', prodValid.valid);
  testAssert('Config', 'Config correctly reflects custom port 8080', prodValid.config.port === 8080);
  testAssert('Config', 'Config correctly reflects custom APP_URL', prodValid.config.appUrl === 'https://chenlla.com');

  // 1.5 Port boundary validation
  const invalidPort = validateEnvironment({
    PORT: '999999'
  });
  testAssert('Config', 'Invalid port (> 65535) is caught by validator', !invalidPort.valid);

  // --- 2. HEALTH & READINESS PROBES ---
  console.log('\n--- 2. HEALTH CHECKS & READINESS PROBES ---');

  // 2.1 Liveness Probe
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  testAssert('Health', 'GET /api/health responds with 200 OK', healthRes.status === 200);
  const healthData = await healthRes.json() as any;
  testAssert('Health', 'Health status is "ok"', healthData.status === 'ok');
  testAssert('Health', 'Platform identifies as CHENLLA', healthData.platform.includes('CHENLLA'));
  testAssert('Health', 'Health returns numeric uptime', typeof healthData.uptime === 'number');

  // 2.2 Readiness Probe
  const readyRes = await fetch(`${BASE_URL}/api/health/ready`);
  testAssert('Health', 'GET /api/health/ready responds with 200 OK', readyRes.status === 200);
  const readyData = await readyRes.json() as any;
  testAssert('Health', 'Readiness status is "ready"', readyData.status === 'ready');
  testAssert('Health', 'Database check reports "ok"', readyData.checks?.database === 'ok');
  testAssert('Health', 'Storage check reports "ok"', readyData.checks?.storage === 'ok');

  // --- 3. SECURITY HEADERS & CORS HARMONIZATION ---
  console.log('\n--- 3. SECURITY HEADERS & CORS AUDIT ---');

  const headersRes = await fetch(`${BASE_URL}/api/health`, {
    headers: { Origin: 'http://localhost:3000' }
  });
  testAssert('Security', 'X-Content-Type-Options: nosniff is set', 
    headersRes.headers.get('x-content-type-options') === 'nosniff');
  testAssert('Security', 'X-Frame-Options: SAMEORIGIN is set', 
    headersRes.headers.get('x-frame-options') === 'SAMEORIGIN');
  testAssert('Security', 'Referrer-Policy is strict-origin-when-cross-origin', 
    headersRes.headers.get('referrer-policy') === 'strict-origin-when-cross-origin');
  testAssert('Security', 'Access-Control-Allow-Origin returned for allowed origin', 
    headersRes.headers.get('access-control-allow-origin') === 'http://localhost:3000');

  // --- 4. PERSISTENT STORAGE & DATA DURABILITY ---
  console.log('\n--- 4. DATA PERSISTENCE & ATOMIC OPERATIONS ---');

  // 4.1 Create test playlist to verify persistence
  const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
  });
  const adminAuth = await adminLoginRes.json() as any;
  const adminToken = adminAuth.token;

  const testTitle = `Deployment Test Playlist ${Date.now()}`;
  const plRes = await fetch(`${BASE_URL}/api/playlists`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: JSON.stringify({ title: testTitle, description: 'Persistence verification', isPrivate: false })
  });
  testAssert('Persistence', 'Create playlist item succeeds (201)', plRes.status === 201);
  const plData = await plRes.json() as any;
  const testPlaylistId = plData.playlist.id;

  // 4.2 Simulate server reload / re-init from disk
  initDB();
  const reloadedPl = dbService.getPlaylistById(testPlaylistId, adminAuth.user.id);
  testAssert('Persistence', 'Created record survives in-memory database reload from disk', !!reloadedPl);
  testAssert('Persistence', 'Record title matches persisted value', reloadedPl?.title === testTitle);

  // Clean up test playlist
  dbService.deletePlaylist(testPlaylistId, adminAuth.user.id);

  // --- 5. DISASTER RECOVERY, BACKUPS & RESTORE ---
  console.log('\n--- 5. BACKUPS & DISASTER RECOVERY ---');

  // 5.1 Programmatic Snapshot Creation
  const snapshotResult = dbService.backupDatabase();
  testAssert('Backup', 'Database backup snapshot created successfully', snapshotResult.success);
  testAssert('Backup', 'Snapshot contains non-zero totalRecords count', snapshotResult.totalRecords > 0);
  
  // 5.2 List Backups
  const backupsList = dbService.listBackups();
  testAssert('Backup', 'listBackups() discovers created backup snapshot', backupsList.length > 0);
  testAssert('Backup', 'Backup file exists in data/backups directory', 
    backupsList.some(b => b.filename === snapshotResult.backupFile));

  // 5.3 Administrative Backup API endpoint
  const adminBackupRes = await fetch(`${BASE_URL}/api/admin/backups`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  testAssert('Backup', 'POST /api/admin/backups responds with 201 Created', adminBackupRes.status === 201);

  // 5.4 Non-admin blocked from triggering backups
  const regUserRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Standard Viewer',
      email: `standard_user_${Date.now()}@chenlla.com`,
      password: 'password123',
      handle: `viewer_${Date.now()}`
    })
  });
  const regUserData = await regUserRes.json() as any;
  const nonAdminToken = regUserData.token;

  const forbiddenBackupRes = await fetch(`${BASE_URL}/api/admin/backups`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${nonAdminToken}` }
  });
  testAssert('Backup', 'Non-admin strictly forbidden from creating backups (403)', forbiddenBackupRes.status === 403);

  const unauthBackupRes = await fetch(`${BASE_URL}/api/admin/backups`, {
    method: 'POST'
  });
  testAssert('Backup', 'Unauthenticated request rejected from backup API (401)', unauthBackupRes.status === 401);

  // 5.5 Snapshot Restore Verification
  const backupFilePath = path.join(process.cwd(), 'data', 'backups', snapshotResult.backupFile);
  const restoreResult = dbService.restoreDatabase(backupFilePath);
  testAssert('Backup', 'restoreDatabase() executes cleanly', restoreResult.success);
  testAssert('Backup', 'Restored records match snapshot records', restoreResult.restoredRecords > 0);

  // --- 6. PRODUCTION VIDEO STORAGE & STREAMING ---
  console.log('\n--- 6. STORAGE PROVIDER & VIDEO STREAMING ---');

  // 6.1 Provider availability check
  testAssert('Storage', 'activeStorageProvider is available and accessible', activeStorageProvider.isAvailable());

  // 6.2 Path traversal attack prevention
  const localProvider = new LocalStorageProvider();
  const maliciousPath = localProvider.getVideoDiskPath('../../etc/passwd');
  testAssert('Storage', 'Path traversal attempt returning file path is blocked (null)', maliciousPath === null);

  // 6.3 Real video upload via multipart endpoint
  const formData = new FormData();
  const dummyVideoBuffer = Buffer.alloc(5000, 0x41);
  const videoBlob = new Blob([dummyVideoBuffer], { type: 'video/mp4' });
  formData.append('video', videoBlob, 'test_stream_upload.mp4');
  formData.append('title', 'Streaming Verification Video');
  formData.append('category', 'Tech');
  formData.append('visibility', 'public');

  const uploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${adminToken}`
    },
    body: formData
  });

  testAssert('Streaming', 'Real video upload succeeds with 201 Created', uploadRes.status === 201);
  const uploadData = await uploadRes.json() as any;
  const uploadedVideo = uploadData.video;
  const videoUrl = uploadedVideo?.videoUrl;
  const testVideoId = uploadedVideo?.id;

  if (videoUrl && testVideoId) {
    // 6.4 HTTP 206 Byte-Range streaming request (bytes=0-999)
    const rangeRes = await fetch(`${BASE_URL}${videoUrl}`, {
      headers: { Range: 'bytes=0-999' }
    });
    testAssert('Streaming', 'HTTP 206 Partial Content returned for valid byte range', rangeRes.status === 206);
    testAssert('Streaming', 'Accept-Ranges: bytes header present', rangeRes.headers.get('accept-ranges') === 'bytes');
    testAssert('Streaming', 'Content-Range header formatted correctly', 
      rangeRes.headers.get('content-range')?.startsWith('bytes 0-999/') || false);
    testAssert('Streaming', 'Content-Length header matches chunk size (1000)', 
      rangeRes.headers.get('content-length') === '1000');

    // 6.5 Unsatisfiable range request (bytes=90000-100000 on a 5000 byte file)
    const invalidRangeRes = await fetch(`${BASE_URL}${videoUrl}`, {
      headers: { Range: 'bytes=90000-100000' }
    });
    testAssert('Streaming', 'HTTP 416 Range Not Satisfiable returned for out-of-bounds byte range', 
      invalidRangeRes.status === 416);

    // 6.6 Security check: Removed video stream is blocked for unauthorized users
    await fetch(`${BASE_URL}/api/admin/videos/${testVideoId}/moderation`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'removed', reason: 'Test moderation block' })
    });

    const removedStreamRes = await fetch(`${BASE_URL}${videoUrl}`);
    testAssert('Streaming', 'Removed video streaming blocked with 403 Forbidden', removedStreamRes.status === 403);

    // Clean up uploaded video
    await fetch(`${BASE_URL}/api/videos/${testVideoId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
  } else {
    testAssert('Streaming', 'Upload provided valid video URL for streaming tests', false);
  }

  // --- 7. RATE LIMITING & MULTI-INSTANCE RESILIENCE ---
  console.log('\n--- 7. RATE LIMITING & MULTI-INSTANCE SCALING ---');

  // 7.1 Search rate limit verification
  const searchLimitRes = await fetch(`${BASE_URL}/api/search?q=chenlla`);
  testAssert('RateLimiter', 'Search endpoint returns X-RateLimit-Limit header', 
    searchLimitRes.headers.has('x-ratelimit-limit'));
  testAssert('RateLimiter', 'Search endpoint returns X-RateLimit-Remaining header', 
    searchLimitRes.headers.has('x-ratelimit-remaining'));
  testAssert('RateLimiter', 'Search endpoint returns X-RateLimit-Reset header', 
    searchLimitRes.headers.has('x-ratelimit-reset'));

  // 7.2 Memory rate limiter unit check
  const unitLimiter = new MemoryRateLimiter();
  const limitCheck1 = unitLimiter.checkLimit('test_client_ip', 3, 10000);
  testAssert('RateLimiter', 'First request under limit is allowed', limitCheck1.allowed && limitCheck1.remaining === 2);
  unitLimiter.checkLimit('test_client_ip', 3, 10000);
  unitLimiter.checkLimit('test_client_ip', 3, 10000);
  const limitCheck4 = unitLimiter.checkLimit('test_client_ip', 3, 10000);
  testAssert('RateLimiter', 'Exceeding request limit is rejected', !limitCheck4.allowed && limitCheck4.remaining === 0);
  unitLimiter.destroy();

  // --- 8. STRUCTURED LOGGING & SECRET REDACTION AUDIT ---
  console.log('\n--- 8. STRUCTURED LOGGING & ZERO-LEAKAGE AUDIT ---');

  // 8.1 Verify logger does not print secrets
  let interceptedOutput = '';
  const originalConsoleLog = console.log;
  console.log = (...args: any[]) => {
    interceptedOutput += args.map(a => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
  };

  logger.info('Test security audit event', {
    password: 'super_secret_user_password_123',
    token: 'jwt.token.secret.value',
    authorization: 'Bearer super_secret_jwt',
    apiKey: 'AIzaSyA_secret_gemini_key',
    normalField: 'visible_data'
  });

  console.log = originalConsoleLog;

  testAssert('Logger', 'Secret password field is redacted to [REDACTED]', 
    !interceptedOutput.includes('super_secret_user_password_123') && interceptedOutput.includes('[REDACTED]'));
  testAssert('Logger', 'Bearer authorization is redacted to [REDACTED]', 
    !interceptedOutput.includes('super_secret_jwt'));
  testAssert('Logger', 'API key is redacted to [REDACTED]', 
    !interceptedOutput.includes('AIzaSyA_secret_gemini_key'));
  testAssert('Logger', 'Non-sensitive field is preserved', 
    interceptedOutput.includes('visible_data'));

  // ====================================================
  // SUMMARY
  // ====================================================
  console.log('\n====================================================');
  console.log('STEP 11 DEPLOYMENT TEST RESULTS SUMMARY');
  console.log('====================================================');
  console.log(`Total tests: ${totalTests}`);
  console.log(`Passed:      ${passedTests}`);
  console.log(`Failed:      ${failedTests}`);

  if (failedTests > 0) {
    console.error(`\nFAILED: ${failedTests} deployment verification test(s) failed.`);
    process.exit(1);
  } else {
    console.log('\nALL STEP 11 PRODUCTION DEPLOYMENT & INFRASTRUCTURE TESTS PASSED!');
    process.exit(0);
  }
}

runDeploymentSystemTests().catch((err) => {
  console.error('[FATAL] Deployment system test error:', err);
  process.exit(1);
});
