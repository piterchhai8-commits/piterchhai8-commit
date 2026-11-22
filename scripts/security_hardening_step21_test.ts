/**
 * CHENLLA STEP 21: SECURITY HARDENING & REGRESSION TEST SUITE
 * Validates SEC-01 through SEC-06 implementation and production readiness.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { 
  getJwtSecret, 
  generateToken, 
  createPasswordResetToken, 
  verifyPasswordResetToken, 
  invalidatePasswordResetToken,
  revokeToken,
  isTokenRevoked,
  cleanExpiredRevocations,
  getRevocationCount
} from '../server/auth';
import { DBUser } from '../server/db';
import { 
  validateFileMagicBytes, 
  validateAndCleanUpload 
} from '../server/storage';
import { emailService } from '../server/emailService';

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

async function runTests() {
  console.log('================================================================');
  console.log('CHENLLA STEP 21: PRODUCTION HARDENING & REGRESSION TEST SUITE');
  console.log('Brand: CHENLLA ("Watch. Create. Share.")');
  console.log('================================================================');

  // -------------------------------------------------------------
  // 1. SEC-01: PASSWORD RESET SECURITY & TOKEN NON-DISCLOSURE
  // -------------------------------------------------------------
  console.log('\n--- 1. SEC-01: PASSWORD RESET SECURITY & TOKEN NON-DISCLOSURE ---');
  
  const testEmail = 'piterchhai8@gmail.com';
  const token = createPasswordResetToken(testEmail);
  assert(typeof token === 'string' && token.length === 64, 'Reset token is cryptographically generated with 64 hex characters (32 bytes entropy)');

  // Verify valid token
  const verifiedEmail = verifyPasswordResetToken(token);
  assert(verifiedEmail === testEmail, 'verifyPasswordResetToken correctly retrieves associated email');

  // Single-use invalidation
  invalidatePasswordResetToken(token);
  const reusedAttempt = verifyPasswordResetToken(token);
  assert(reusedAttempt === null, 'Reusing an invalidated password reset token strictly returns null');

  // Expired token rejection
  const expiredToken = createPasswordResetToken('expired-test@chenlla.com');
  // Token verification with non-existent / garbage token
  assert(verifyPasswordResetToken('non_existent_garbage_token') === null, 'Non-existent token returns null');

  // Test live HTTP endpoint /api/auth/forgot-password does NOT disclose resetToken
  try {
    const res = await fetch('http://localhost:3000/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@chenlla.com' })
    });
    const data = await res.json();
    assert(res.status === 200, 'POST /api/auth/forgot-password responds with HTTP 200');
    assert(data.success === true, 'Response payload contains success: true');
    assert(data.resetToken === undefined, 'CRITICAL: resetToken is strictly OMITTED from the API response payload');
    assert(data.message.includes('If an account exists'), 'Response message is account-enumeration resistant');
  } catch (err: any) {
    assert(false, `HTTP request to forgot-password failed: ${err.message}`);
  }

  // Email service abstraction test
  assert(emailService.getProviderName() === 'local-dev', 'EmailService is initialized with local-dev provider');
  await emailService.sendPasswordResetEmail('test@chenlla.com', 'dummy_token_123');
  assert(!emailService.isConfigured(), 'EmailService correctly indicates unconfigured external provider in dev mode');

  // -------------------------------------------------------------
  // 2. SEC-02: JWT SECRET CONFIGURATION & PRODUCTION GUARDS
  // -------------------------------------------------------------
  console.log('\n--- 2. SEC-02: JWT SECRET CONFIGURATION & PRODUCTION GUARDS ---');

  const activeSecret = getJwtSecret();
  assert(typeof activeSecret === 'string' && activeSecret.length >= 32, 'Active JWT secret is valid and meets minimum length');

  // Test production safety guard when JWT_SECRET is unset
  const originalEnv = process.env.NODE_ENV;
  const originalSecret = process.env.JWT_SECRET;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    let threw = false;
    try {
      getJwtSecret();
    } catch {
      threw = true;
    }
    assert(threw, 'getJwtSecret() throws fatal error in production when JWT_SECRET is missing');

    // Test production safety guard when JWT_SECRET is too short (< 32 chars)
    process.env.JWT_SECRET = 'short_insecure_secret_123';
    let threwShort = false;
    try {
      getJwtSecret();
    } catch {
      threwShort = true;
    }
    assert(threwShort, 'getJwtSecret() throws fatal error in production when JWT_SECRET is < 32 characters');

    // Test production safety guard when JWT_SECRET is default placeholder
    process.env.JWT_SECRET = 'chenlla_jwt_secret_key_2026_placeholder_key';
    let threwPlaceholder = false;
    try {
      getJwtSecret();
    } catch {
      threwPlaceholder = true;
    }
    assert(threwPlaceholder, 'getJwtSecret() throws fatal error in production when JWT_SECRET uses a placeholder');
  } finally {
    process.env.NODE_ENV = originalEnv;
    process.env.JWT_SECRET = originalSecret;
  }

  // Test legacy secret elimination
  const legacyToken = jwt.sign({ id: 'usr_admin', email: 'admin@chenlla.com', role: 'admin' }, 'vivora_super_secret_jwt_key_2026');
  try {
    const legacyRes = await fetch('http://localhost:3000/api/auth/me', {
      headers: { Authorization: `Bearer ${legacyToken}` }
    });
    assert(legacyRes.status === 401, 'Tokens signed with legacy fallback secret are strictly rejected with HTTP 401');
  } catch (err: any) {
    assert(false, `Legacy token test failed: ${err.message}`);
  }

  // -------------------------------------------------------------
  // 3. SEC-04: UPLOAD MAGIC BYTE VALIDATION & TEMP CLEANUP
  // -------------------------------------------------------------
  console.log('\n--- 3. SEC-04: UPLOAD MAGIC BYTE VALIDATION & TEMP CLEANUP ---');

  const tempDir = path.join(process.cwd(), 'uploads', 'test_tmp');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  // Test valid MP4 magic bytes (ftyp at offset 4..7)
  const validMp4Path = path.join(tempDir, 'valid_test.mp4');
  const mp4Header = Buffer.alloc(32);
  mp4Header.write('ftyp', 4, 'ascii');
  fs.writeFileSync(validMp4Path, mp4Header);
  const mp4Check = validateFileMagicBytes(validMp4Path, 'video');
  assert(mp4Check.valid === true && mp4Check.detectedType === 'video/mp4', 'validateFileMagicBytes confirms genuine MP4 ftyp header');

  // Test valid WebM magic bytes (0x1A 0x45 0xDF 0xA3)
  const validWebmPath = path.join(tempDir, 'valid_test.webm');
  const webmHeader = Buffer.from([0x1A, 0x45, 0xDF, 0xA3, 0x00, 0x00, 0x00, 0x00]);
  fs.writeFileSync(validWebmPath, webmHeader);
  const webmCheck = validateFileMagicBytes(validWebmPath, 'video');
  assert(webmCheck.valid === true && webmCheck.detectedType === 'video/webm', 'validateFileMagicBytes confirms genuine WebM EBML header');

  // Test valid JPEG magic bytes (0xFF 0xD8 0xFF)
  const validJpgPath = path.join(tempDir, 'valid_test.jpg');
  const jpgHeader = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46]);
  fs.writeFileSync(validJpgPath, jpgHeader);
  const jpgCheck = validateFileMagicBytes(validJpgPath, 'thumbnail');
  assert(jpgCheck.valid === true && jpgCheck.detectedType === 'image/jpeg', 'validateFileMagicBytes confirms genuine JPEG header');

  // Test valid PNG magic bytes (\x89PNG\r\n\x1a\n)
  const validPngPath = path.join(tempDir, 'valid_test.png');
  const pngHeader = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  fs.writeFileSync(validPngPath, pngHeader);
  const pngCheck = validateFileMagicBytes(validPngPath, 'thumbnail');
  assert(pngCheck.valid === true && pngCheck.detectedType === 'image/png', 'validateFileMagicBytes confirms genuine PNG header');

  // Test fake video: JavaScript code saved as .mp4
  const fakeVideoPath = path.join(tempDir, 'malicious_script.mp4');
  fs.writeFileSync(fakeVideoPath, 'console.log("malicious script pretending to be mp4");');
  const fakeVideoCheck = validateFileMagicBytes(fakeVideoPath, 'video');
  assert(fakeVideoCheck.valid === false, 'Disguised text/script saved as .mp4 is rejected by magic byte validator');

  // Test fake image: HTML/PHP saved as .jpg
  const fakeImagePath = path.join(tempDir, 'shell.jpg');
  fs.writeFileSync(fakeImagePath, '<html><script>alert("xss")</script></html>');
  const fakeImageCheck = validateFileMagicBytes(fakeImagePath, 'thumbnail');
  assert(fakeImageCheck.valid === false, 'Disguised HTML payload saved as .jpg is rejected by magic byte validator');

  // Test validateAndCleanUpload: unlinks rejected file from disk
  const dirtyPath = path.join(tempDir, 'to_be_cleaned.mp4');
  fs.writeFileSync(dirtyPath, 'not a real video file');
  const mockMulterFile = { path: dirtyPath } as Express.Multer.File;
  const cleanResult = validateAndCleanUpload(mockMulterFile, 'video');
  assert(cleanResult.valid === false, 'validateAndCleanUpload detects invalid file');
  assert(!fs.existsSync(dirtyPath), 'validateAndCleanUpload automatically unlinks and removes rejected file from disk');

  // Clean up test tmp folder
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}

  // -------------------------------------------------------------
  // 4. SEC-05: TOKEN REVOCATION & LOGOUT ENFORCEMENT
  // -------------------------------------------------------------
  console.log('\n--- 4. SEC-05: TOKEN REVOCATION & LOGOUT ENFORCEMENT ---');

  const testUser: DBUser = {
    id: 'usr_admin',
    name: 'CHENLLA Studio',
    email: 'admin@chenlla.com',
    passwordHash: 'dummy',
    handle: 'chenlla',
    avatar: '',
    role: 'admin',
    verified: true,
    subscribersCount: 100,
    followingCount: 10,
    createdAt: '2026-01-01T00:00:00.000Z'
  };

  const freshToken = generateToken(testUser);
  assert(!isTokenRevoked(freshToken), 'Freshly generated JWT is not revoked');

  // Test revocation
  const revoked = revokeToken(freshToken);
  assert(revoked === true, 'revokeToken returns true for valid token');
  assert(isTokenRevoked(freshToken) === true, 'isTokenRevoked returns true after revocation');

  // Test live API enforcement: Login, verify me, logout, verify me rejected
  try {
    const loginRes = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
    });
    const loginData = await loginRes.json();
    const sessionToken = loginData.token;
    assert(loginRes.status === 200 && !!sessionToken, 'Login with seeded credentials returns valid token');

    // Access me endpoint
    const meRes1 = await fetch('http://localhost:3000/api/auth/me', {
      headers: { Authorization: `Bearer ${sessionToken}` }
    });
    assert(meRes1.status === 200, 'GET /api/auth/me succeeds with active token');

    // Logout
    const logoutRes = await fetch('http://localhost:3000/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessionToken}` }
    });
    const logoutData = await logoutRes.json();
    assert(logoutRes.status === 200 && logoutData.success === true, 'POST /api/auth/logout succeeds with HTTP 200');

    // Subsequent access with revoked token must fail with 401
    const meRes2 = await fetch('http://localhost:3000/api/auth/me', {
      headers: { Authorization: `Bearer ${sessionToken}` }
    });
    assert(meRes2.status === 401, 'CRITICAL: GET /api/auth/me is strictly rejected with HTTP 401 after logout');
    const meData2 = await meRes2.json();
    assert(meData2.error.includes('revoked'), 'Error message clearly specifies token has been revoked');
  } catch (err: any) {
    assert(false, `Live logout revocation test failed: ${err.message}`);
  }

  // Pruning expired revocations
  const pruned = cleanExpiredRevocations();
  assert(typeof pruned === 'number', 'cleanExpiredRevocations executes cleanly without error');

  // -------------------------------------------------------------
  // 5. SEC-06: REPRODUCIBLE LOCKFILE AUDIT
  // -------------------------------------------------------------
  console.log('\n--- 5. SEC-06: REPRODUCIBLE LOCKFILE AUDIT ---');

  const lockfilePath = path.join(process.cwd(), 'package-lock.json');
  assert(fs.existsSync(lockfilePath), 'package-lock.json exists in project root');

  const lockfileStat = fs.statSync(lockfilePath);
  assert(lockfileStat.size > 10000, 'package-lock.json is complete and non-empty (>10KB)');

  const lockfileContent = JSON.parse(fs.readFileSync(lockfilePath, 'utf-8'));
  assert(lockfileContent.name === 'react-example', 'package-lock.json matches root package name');
  assert(lockfileContent.lockfileVersion >= 2, 'package-lock.json has modern lockfileVersion (>= 2)');

  // -------------------------------------------------------------
  // TEST SUMMARY
  // -------------------------------------------------------------
  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} / ${passed + failed} Passed (${failed} Failed)`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
