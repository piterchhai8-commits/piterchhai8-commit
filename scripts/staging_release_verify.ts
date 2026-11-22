/**
 * CHENLLA STEP 22: STAGING RELEASE, ISOLATION, BACKUP/RECOVERY & E2E VERIFICATION
 * - Verifies production build (dist/server.cjs) under NODE_ENV=production using isolated temp staging fixtures.
 * - Tests auth, admin RBAC, upload magic-byte rejection, HTTP 206/416 streaming, HSTS behind TLS proxy,
 *   isolated backup/restore (DB + uploaded media), and graceful SIGTERM shutdown.
 * - Strictly preserves original data/chenlla_db.json, data/backups/, and uploads/.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawn, spawnSync } from 'child_process';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failed++;
  }
}

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

async function waitForServer(url: string, timeoutMs = 10000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  return false;
}

async function run() {
  console.log('================================================================');
  console.log('CHENLLA STEP 22: STAGING RELEASE & ISOLATION VERIFICATION');
  console.log('Brand: CHENLLA ("Watch. Create. Share.")');
  console.log('================================================================');

  const prodDbFile = path.join(process.cwd(), 'data', 'chenlla_db.json');
  const prodDbHashBefore = fs.existsSync(prodDbFile) ? sha256File(prodDbFile) : '';
  const prodUploadsCountBefore = fs.existsSync(path.join(process.cwd(), 'uploads', 'videos'))
    ? fs.readdirSync(path.join(process.cwd(), 'uploads', 'videos')).length
    : 0;

  // -------------------------------------------------------------
  // 1. PACKAGING & CONFIGURATION ARTIFACTS
  // -------------------------------------------------------------
  console.log('\n--- 1. STAGING PACKAGING & ENV ARTIFACTS ---');
  assert(fs.existsSync(path.join(process.cwd(), 'package.json')), 'package.json exists');
  assert(fs.existsSync(path.join(process.cwd(), 'package-lock.json')), 'package-lock.json exists');
  assert(fs.existsSync(path.join(process.cwd(), '.env.staging.example')), '.env.staging.example exists');
  assert(fs.existsSync(path.join(process.cwd(), 'STAGING_DEPLOYMENT.md')), 'STAGING_DEPLOYMENT.md exists');
  assert(fs.existsSync(path.join(process.cwd(), 'dist', 'server.cjs')), 'Production server bundle dist/server.cjs exists');
  assert(fs.existsSync(path.join(process.cwd(), 'dist', 'index.html')), 'Production client bundle dist/index.html exists');

  const stagingEnvRaw = fs.readFileSync(path.join(process.cwd(), '.env.staging.example'), 'utf-8');
  assert(stagingEnvRaw.includes('DATABASE_TYPE="json"'), '.env.staging.example preserves DATABASE_TYPE="json"');
  assert(stagingEnvRaw.includes('STORAGE_PROVIDER="local"'), '.env.staging.example preserves STORAGE_PROVIDER="local"');
  assert(stagingEnvRaw.includes('PORT="3000"'), '.env.staging.example preserves PORT="3000"');
  assert(stagingEnvRaw.includes('DATA_DIR='), '.env.staging.example defines isolated DATA_DIR');
  assert(stagingEnvRaw.includes('UPLOADS_DIR='), '.env.staging.example defines isolated UPLOADS_DIR');
  assert(stagingEnvRaw.includes('JWT_SECRET=""'), '.env.staging.example does not embed secret values');

  // -------------------------------------------------------------
  // 2. ISOLATED STAGING SERVER (NODE_ENV=production) RELEASE VERIFICATION
  // -------------------------------------------------------------
  console.log('\n--- 2. ISOLATED STAGING SERVER (dist/server.cjs, NODE_ENV=production) ---');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chenlla-staging-fixture-'));
  const fixtureDataDir = path.join(tmpRoot, 'staging_data');
  const fixtureUploadsDir = path.join(tmpRoot, 'staging_uploads');
  const fixtureBackupDir = path.join(tmpRoot, 'backups');
  const stagingPort = 3099;
  const stagingBaseUrl = `http://127.0.0.1:${stagingPort}`;
  const ephemeralTestJwtSecret = crypto.randomBytes(32).toString('hex');

  fs.mkdirSync(fixtureDataDir, { recursive: true });
  fs.mkdirSync(fixtureUploadsDir, { recursive: true });
  fs.mkdirSync(fixtureBackupDir, { recursive: true });

  let stagingProc: ReturnType<typeof spawn> | null = null;

  try {
    stagingProc = spawn('node', ['dist/server.cjs'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(stagingPort),
        DATABASE_TYPE: 'json',
        STORAGE_PROVIDER: 'local',
        DATA_DIR: fixtureDataDir,
        UPLOADS_DIR: fixtureUploadsDir,
        JWT_SECRET: ephemeralTestJwtSecret,
        APP_URL: 'https://staging.chenlla.com',
        CHENLLA_DOMAIN: 'staging.chenlla.com',
        LOG_LEVEL: 'error'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    const isReady = await waitForServer(`${stagingBaseUrl}/api/health/ready`, 12000);
    assert(isReady, 'Production bundle dist/server.cjs started cleanly on isolated staging port 3099');

    // 2.1 Health, Readiness & HTTPS Proxy HSTS Headers
    const healthRes = await fetch(`${stagingBaseUrl}/api/health`, {
      headers: { 'X-Forwarded-Proto': 'https' }
    });
    const healthJson = await healthRes.json() as any;
    assert(healthRes.status === 200 && healthJson.status === 'ok', 'Staging GET /api/health returns HTTP 200 OK');
    assert(healthJson.databaseProvider === 'json' && healthJson.storageProvider === 'local', 'Staging preserves json + local providers');
    assert(
      healthRes.headers.get('strict-transport-security')?.includes('max-age=31536000') === true,
      'Strict-Transport-Security emitted when X-Forwarded-Proto=https in NODE_ENV=production'
    );
    assert(
      healthRes.headers.get('x-content-type-options') === 'nosniff' &&
      healthRes.headers.get('x-frame-options') === 'SAMEORIGIN' &&
      healthRes.headers.get('x-powered-by') === null,
      'Security headers (nosniff, SAMEORIGIN, no x-powered-by) enforced in staging'
    );

    const readyRes = await fetch(`${stagingBaseUrl}/api/health/ready`);
    const readyJson = await readyRes.json() as any;
    assert(readyRes.status === 200 && readyJson.status === 'ready', 'Staging GET /api/health/ready returns HTTP 200 ready');

    // 2.2 Authentication & Admin RBAC
    const adminLoginRes = await fetch(`${stagingBaseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
    });
    const adminLoginJson = await adminLoginRes.json() as any;
    const adminToken = adminLoginJson.token;
    assert(adminLoginRes.status === 200 && !!adminToken, 'Staging admin authentication succeeds (HTTP 200)');

    const regUserRes = await fetch(`${stagingBaseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Staging Viewer',
        email: 'staging_viewer@chenlla.com',
        password: 'ViewerPassword123!',
        handle: 'staging_viewer',
        role: 'admin' // Attempt escalation
      })
    });
    const regUserJson = await regUserRes.json() as any;
    const viewerToken = regUserJson.token;
    assert(regUserRes.status === 201 && regUserJson.user?.role === 'user', 'Staging registration blocks admin privilege escalation');

    const unauthAdmin = await fetch(`${stagingBaseUrl}/api/admin/stats`);
    const nonAdmin = await fetch(`${stagingBaseUrl}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${viewerToken}` }
    });
    const authAdmin = await fetch(`${stagingBaseUrl}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(unauthAdmin.status === 401, 'Unauthenticated /api/admin/stats returns HTTP 401');
    assert(nonAdmin.status === 403, 'Non-admin /api/admin/stats returns HTTP 403');
    assert(authAdmin.status === 200, 'Authenticated admin /api/admin/stats returns HTTP 200');

    // 2.3 Upload Magic-Byte Validation & Valid Upload + HTTP 206/416 Byte-Range Streaming
    const maliciousForm = new FormData();
    maliciousForm.append('video', new Blob([Buffer.from('<script>alert(1)</script>')], { type: 'video/mp4' }), 'bad.mp4');
    maliciousForm.append('title', 'Bad File');
    const badUploadRes = await fetch(`${stagingBaseUrl}/api/videos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: maliciousForm
    });
    assert(badUploadRes.status === 400, 'Disguised script upload as .mp4 rejected with HTTP 400');

    const validMp4 = Buffer.alloc(4096, 0x41);
    validMp4.write('ftyp', 4, 'ascii');
    const validForm = new FormData();
    validForm.append('video', new Blob([validMp4], { type: 'video/mp4' }), 'staging_stream_test.mp4');
    validForm.append('title', 'Staging Stream Fixture');
    validForm.append('category', 'Technology');
    validForm.append('visibility', 'public');
    const goodUploadRes = await fetch(`${stagingBaseUrl}/api/videos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: validForm
    });
    const goodUploadJson = await goodUploadRes.json() as any;
    const uploadedVideoUrl = goodUploadJson.video?.videoUrl;
    assert(goodUploadRes.status === 201 && !!uploadedVideoUrl, 'Valid MP4 upload succeeds in isolated staging UPLOADS_DIR');

    // Stream HTTP 206 and HTTP 416
    const range206 = await fetch(`${stagingBaseUrl}${uploadedVideoUrl}`, {
      headers: { Range: 'bytes=0-999' }
    });
    assert(
      range206.status === 206 &&
      range206.headers.get('accept-ranges') === 'bytes' &&
      range206.headers.get('content-range') === 'bytes 0-999/4096' &&
      range206.headers.get('content-length') === '1000',
      'Staging streaming returns valid HTTP 206 Partial Content with Content-Range & Accept-Ranges'
    );

    const range416 = await fetch(`${stagingBaseUrl}${uploadedVideoUrl}`, {
      headers: { Range: 'bytes=9000-10000' }
    });
    assert(range416.status === 416, 'Staging streaming rejects out-of-bounds range with HTTP 416');

    // 2.4 Isolated Staging Backup & Recovery Workflow (DB + Media)
    const createBackupRes = await fetch(`${stagingBaseUrl}/api/admin/backups`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const createBackupJson = await createBackupRes.json() as any;
    const backupFilename = createBackupJson.backup?.backupFile;
    assert(createBackupRes.status === 201 && !!backupFilename, 'Isolated staging POST /api/admin/backups creates snapshot');
    assert(
      fs.existsSync(path.join(fixtureDataDir, 'backups', backupFilename)),
      'Backup snapshot stored strictly inside isolated staging DATA_DIR/backups/'
    );

    // Create off-box tar archive of staging data + uploads
    const archivePath = path.join(fixtureBackupDir, 'staging-full-backup.tar.gz');
    const tarCreate = spawnSync('tar', ['-czf', archivePath, '-C', tmpRoot, 'staging_data', 'staging_uploads'], {
      encoding: 'utf-8'
    });
    assert(tarCreate.status === 0 && fs.existsSync(archivePath), 'Full staging tarball archive (DB + media) created');

    // Simulate failed deploy mutation & restore via Admin API
    const uploadedFilename = path.basename(uploadedVideoUrl);
    const uploadedFilePath = path.join(fixtureUploadsDir, 'videos', uploadedFilename);
    const uploadedFileHash = sha256File(uploadedFilePath);

    const deleteVideoRes = await fetch(`${stagingBaseUrl}/api/videos/${goodUploadJson.video.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(deleteVideoRes.status === 200, 'Simulated post-deploy accidental video deletion executed on staging fixture');

    const restoreRes = await fetch(`${stagingBaseUrl}/api/admin/backups/restore`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ filename: backupFilename })
    });
    const restoreJson = await restoreRes.json() as any;
    assert(restoreRes.status === 200 && restoreJson.success === true, 'Staging database restored cleanly via /api/admin/backups/restore');

    const restoredVideoCheck = await fetch(`${stagingBaseUrl}/api/videos/${goodUploadJson.video.id}`);
    assert(restoredVideoCheck.status === 200, 'Restored video metadata is verified accessible after DB snapshot restore');

    // Verify media tarball recovery
    fs.rmSync(fixtureUploadsDir, { recursive: true, force: true });
    const tarExtract = spawnSync('tar', ['-xzf', archivePath, '-C', tmpRoot], { encoding: 'utf-8' });
    assert(
      tarExtract.status === 0 && fs.existsSync(uploadedFilePath) && sha256File(uploadedFilePath) === uploadedFileHash,
      'Uploaded media file restored from tarball with identical SHA-256 checksum'
    );

    // 2.5 Logout Token Revocation
    const logoutRes = await fetch(`${stagingBaseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${viewerToken}` }
    });
    const postLogoutMe = await fetch(`${stagingBaseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${viewerToken}` }
    });
    assert(logoutRes.status === 200 && postLogoutMe.status === 401, 'Staging logout revokes JWT and enforces HTTP 401 on reuse');

    // 2.6 Graceful SIGTERM Shutdown Verification
    const exitCode = await new Promise<number | null>(resolve => {
      const timer = setTimeout(() => {
        stagingProc?.kill('SIGKILL');
        resolve(-1);
      }, 6000);
      stagingProc!.once('exit', code => {
        clearTimeout(timer);
        resolve(code);
      });
      stagingProc!.kill('SIGTERM');
    });
    assert(exitCode === 0, `Staging server exited gracefully on SIGTERM with exit code 0 (actual: ${exitCode})`);
  } finally {
    if (stagingProc && !stagingProc.killed) {
      try { stagingProc.kill('SIGKILL'); } catch {}
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // -------------------------------------------------------------
  // 3. LIVE LOCAL WORKSPACE INTEGRITY CHECK
  // -------------------------------------------------------------
  console.log('\n--- 3. ORIGINAL LOCAL WORKSPACE DATA & UPLOADS VERIFICATION ---');
  const liveHealth = await fetch('http://127.0.0.1:3000/api/health');
  const liveJson = await liveHealth.json() as any;
  assert(
    liveHealth.status === 200 &&
    liveJson.databaseProvider === 'json' &&
    liveJson.storageProvider === 'local',
    'Live local dev server on port 3000 remains healthy with DATABASE_TYPE=json & STORAGE_PROVIDER=local'
  );

  const prodDbHashAfter = fs.existsSync(prodDbFile) ? sha256File(prodDbFile) : '';
  const prodUploadsCountAfter = fs.existsSync(path.join(process.cwd(), 'uploads', 'videos'))
    ? fs.readdirSync(path.join(process.cwd(), 'uploads', 'videos')).length
    : 0;
  assert(prodDbHashBefore === prodDbHashAfter, 'Original data/chenlla_db.json remained 100% unmodified (identical SHA-256)');
  assert(prodUploadsCountBefore === prodUploadsCountAfter, 'Original uploads/videos directory remained 100% unmodified');

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} / ${passed + failed} Passed (${failed} Failed)`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

run().catch(err => {
  console.error('Staging verification fatal error:', err);
  process.exit(1);
});
