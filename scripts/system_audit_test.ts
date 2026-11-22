/**
 * CHENLLA STEP 3: SYSTEM AUDIT, TESTING & HARDENING SUITE
 * Comprehensive programmatic verification across all 15 audit checkpoints.
 */

import fs from 'fs';
import path from 'path';

const BASE_URL = 'http://127.0.0.1:3000';

interface TestResult {
  category: string;
  name: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function assert(category: string, name: string, condition: boolean, details?: string) {
  if (condition) {
    results.push({ category, name, passed: true });
    console.log(`  [PASS] ${name}`);
  } else {
    results.push({ category, name, passed: false, details });
    console.error(`  [FAIL] ${name} -> ${details || 'Assertion failed'}`);
  }
}

async function runAudit() {
  console.log('====================================================');
  console.log('CHENLLA STEP 3: FULL SYSTEM AUDIT & HARDENING TEST');
  console.log('====================================================\n');

  // ----------------------------------------------------
  // 1. AUTHENTICATION TEST
  // ----------------------------------------------------
  console.log('--- 1. AUTHENTICATION TEST ---');
  const uniqueId = Date.now();
  const testEmail = `audit_user_${uniqueId}@chenlla.com`;
  const testPassword = 'Password123!';

  // 1.1 Invalid email rejection
  const invalidEmailRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Audit User', email: 'not-an-email', password: testPassword })
  });
  assert('Auth', 'Rejects invalid email format', invalidEmailRes.status === 400);

  // 1.2 Short password rejection
  const shortPassRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Audit User', email: testEmail, password: '123' })
  });
  assert('Auth', 'Rejects password shorter than 6 chars', shortPassRes.status === 400);

  // 1.3 Register valid user
  const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Audit Tester', email: testEmail, password: testPassword, handle: `tester_${uniqueId}` })
  });
  const regData = await regRes.json();
  assert('Auth', 'Register new user', regRes.status === 201 && !!regData.token && regData.user.email === testEmail);
  const userToken = regData.token;
  const userId = regData.user.id;

  // 1.4 Duplicate email registration rejection
  const dupRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Dup User', email: testEmail, password: testPassword })
  });
  assert('Auth', 'Rejects duplicate email registration', dupRes.status === 400);

  // 1.5 Login with invalid password
  const badLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: 'WrongPassword!' })
  });
  assert('Auth', 'Rejects login with invalid password', badLoginRes.status === 401);

  // 1.6 Login with valid credentials
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword })
  });
  const loginData = await loginRes.json();
  assert('Auth', 'Login with valid credentials', loginRes.status === 200 && !!loginData.token);

  // 1.7 Session persistence (/api/auth/me)
  const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  const meData = await meRes.json();
  assert('Auth', 'Session persistence via /api/auth/me', meRes.status === 200 && meData.user.id === userId);

  // 1.8 Reject tampered JWT
  const badJwtRes = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Authorization: 'Bearer invalid.tampered.token' }
  });
  assert('Auth', 'Rejects invalid/tampered JWT', badJwtRes.status === 401);

  // 1.9 Password reset flow
  const forgotRes = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail })
  });
  const forgotData = await forgotRes.json();
  const resetToken = forgotData.resetToken;
  assert('Auth', 'Forgot password generates reset token', forgotRes.status === 200 && !!resetToken);

  const newPassword = 'NewSecretPassword456!';
  const resetRes = await fetch(`${BASE_URL}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: resetToken, newPassword })
  });
  assert('Auth', 'Reset password with valid token', resetRes.status === 200);

  const newLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: newPassword })
  });
  const newLoginData = await newLoginRes.json();
  assert('Auth', 'Login succeeds with updated password', newLoginRes.status === 200 && !!newLoginData.token);
  const activeUserToken = newLoginData.token;

  // ----------------------------------------------------
  // 2. CREATOR ROLES & PERMISSIONS TEST
  // ----------------------------------------------------
  console.log('\n--- 2. CREATOR ROLES & PERMISSIONS TEST ---');

  // 2.1 Standard user cannot access creator dashboard
  const userDashRes = await fetch(`${BASE_URL}/api/creator/dashboard`, {
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  assert('Creator', 'Standard user blocked from creator dashboard (403)', userDashRes.status === 403);

  // 2.2 Become a creator
  const becomeCreatorRes = await fetch(`${BASE_URL}/api/auth/become-creator`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  assert('Creator', 'Upgrade to creator account', becomeCreatorRes.status === 200);

  // 2.3 Creator can now access creator dashboard
  const creatorDashRes = await fetch(`${BASE_URL}/api/creator/dashboard`, {
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  const creatorDashData = await creatorDashRes.json();
  assert('Creator', 'Creator can access creator dashboard', creatorDashRes.status === 200 && !!creatorDashData.analytics);

  // ----------------------------------------------------
  // 3. VIDEO UPLOAD & STREAMING TEST
  // ----------------------------------------------------
  console.log('\n--- 3. VIDEO UPLOAD & STREAMING TEST ---');

  // Create temporary video buffer for multipart upload test
  const dummyVideoContent = Buffer.from('CHENLLA_TEST_VIDEO_CONTAINER_STREAM_DATA_BYTE_RANGE_VERIFICATION_SAMPLE_1234567890');
  const boundary = '----WebKitFormBoundaryChenllaAudit7MA4YWxkTrZu0gW';

  let body = '';
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="title"\r\n\r\nAudit Test Video\r\n`;
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="description"\r\n\r\nAutomated audit test video description.\r\n`;
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="category"\r\n\r\nTechnology\r\n`;
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="visibility"\r\n\r\npublic\r\n`;
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="video"; filename="audit_test.mp4"\r\n`;
  body += `Content-Type: video/mp4\r\n\r\n`;

  const payload = Buffer.concat([
    Buffer.from(body, 'utf8'),
    dummyVideoContent,
    Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
  ]);

  const uploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${activeUserToken}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`
    },
    body: payload
  });

  const uploadData = await uploadRes.json();
  assert('Upload', 'Upload video with multipart format', uploadRes.status === 201 && !!uploadData.video?.id);
  const uploadedVideoId = uploadData.video?.id;
  const uploadedVideoUrl = uploadData.video?.videoUrl;

  // 3.2 Video Streaming HTTP 206 Byte-Range test
  const streamRes = await fetch(`${BASE_URL}${uploadedVideoUrl}`, {
    headers: {
      Range: 'bytes=0-19'
    }
  });
  const contentRange = streamRes.headers.get('content-range');
  const acceptRanges = streamRes.headers.get('accept-ranges');
  assert('Streaming', 'HTTP 206 Partial Content byte-range response', streamRes.status === 206);
  assert('Streaming', 'Content-Range header returned correctly', !!contentRange && contentRange.startsWith('bytes 0-19/'));
  assert('Streaming', 'Accept-Ranges: bytes header present', acceptRanges === 'bytes');

  // ----------------------------------------------------
  // 4. VIDEO SECURITY & PRIVACY TEST
  // ----------------------------------------------------
  console.log('\n--- 4. VIDEO SECURITY & PRIVACY TEST ---');

  // 4.1 Create private video
  let privateBody = '';
  privateBody += `--${boundary}\r\n`;
  privateBody += `Content-Disposition: form-data; name="title"\r\n\r\nPrivate Top Secret Video\r\n`;
  privateBody += `--${boundary}\r\n`;
  privateBody += `Content-Disposition: form-data; name="visibility"\r\n\r\nprivate\r\n`;
  privateBody += `--${boundary}\r\n`;
  privateBody += `Content-Disposition: form-data; name="video"; filename="audit_private.mp4"\r\n`;
  privateBody += `Content-Type: video/mp4\r\n\r\n`;

  const privatePayload = Buffer.concat([
    Buffer.from(privateBody, 'utf8'),
    dummyVideoContent,
    Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
  ]);

  const privateUploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${activeUserToken}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`
    },
    body: privatePayload
  });
  const privateUploadData = await privateUploadRes.json();
  const privateVideoId = privateUploadData.video?.id;
  const privateVideoUrl = privateUploadData.video?.videoUrl;

  // Unauthenticated user requesting private video -> 403
  const anonPrivateRes = await fetch(`${BASE_URL}/api/videos/${privateVideoId}`);
  assert('Privacy', 'Unauthenticated request to private video returns 403', anonPrivateRes.status === 403);

  // Unauthenticated streaming of private video -> 403
  const anonPrivateStreamRes = await fetch(`${BASE_URL}${privateVideoUrl}`);
  assert('Privacy', 'Direct stream request to private video without auth returns 403', anonPrivateStreamRes.status === 403);

  // Owner requesting private video -> 200
  const ownerPrivateRes = await fetch(`${BASE_URL}/api/videos/${privateVideoId}`, {
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  assert('Privacy', 'Owner can access their private video', ownerPrivateRes.status === 200);

  // ----------------------------------------------------
  // 5. SOCIAL FEATURES TEST
  // ----------------------------------------------------
  console.log('\n--- 5. SOCIAL FEATURES TEST ---');

  // 5.1 Like video
  const likeRes = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}/like`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  const likeData = await likeRes.json();
  assert('Social', 'Like video toggle (isLiked: true)', likeData.isLiked === true && likeData.totalLikes === 1);

  // Unlike video
  const unlikeRes = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}/like`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  const unlikeData = await unlikeRes.json();
  assert('Social', 'Unlike video toggle (isLiked: false)', unlikeData.isLiked === false && unlikeData.totalLikes === 0);

  // 5.2 Comments & Replies
  const commentRes = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}/comments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${activeUserToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ content: 'Top-level audit comment on CHENLLA!' })
  });
  const commentData = await commentRes.json();
  assert('Social', 'Add top-level comment', commentRes.status === 201 && !!commentData.comment?.id);
  const commentId = commentData.comment?.id;

  const replyRes = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}/comments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${activeUserToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ content: 'Nested reply to comment.', parentCommentId: commentId })
  });
  const replyData = await replyRes.json();
  assert('Social', 'Add nested reply comment', replyRes.status === 201 && replyData.comment?.parentCommentId === commentId);

  // 5.3 Save / Bookmark video
  const saveRes = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}/save`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  const saveData = await saveRes.json();
  assert('Social', 'Save video toggle (isSaved: true)', saveData.isSaved === true);

  const savedListRes = await fetch(`${BASE_URL}/api/user/saved`, {
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  const savedListData = await savedListRes.json();
  assert('Social', 'Get user saved videos includes bookmarked video', savedListData.videos.some((v: any) => v.id === uploadedVideoId));

  // 5.4 Playlists
  const createPlaylistRes = await fetch(`${BASE_URL}/api/playlists`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${activeUserToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ title: 'My Audit Playlist', description: 'Test playlist description' })
  });
  const playlistData = await createPlaylistRes.json();
  const playlistId = playlistData.playlist?.id;
  assert('Social', 'Create playlist', createPlaylistRes.status === 201 && !!playlistId);

  const addVidToPlaylistRes = await fetch(`${BASE_URL}/api/playlists/${playlistId}/videos`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${activeUserToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ videoId: uploadedVideoId })
  });
  assert('Social', 'Add video to playlist', addVidToPlaylistRes.status === 200);

  // ----------------------------------------------------
  // 6. VIEW COUNTER & ABUSE PREVENTION TEST
  // ----------------------------------------------------
  console.log('\n--- 6. VIEW COUNTER TEST ---');
  const view1Res = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}/views`, { method: 'POST' });
  const view1Data = await view1Res.json();
  assert('Views', 'First view incremented', view1Data.counted === true);

  // Immediate second view from same guest/IP
  const view2Res = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}/views`, { method: 'POST' });
  const view2Data = await view2Res.json();
  assert('Views', 'Spam/rapid view throttled by abuse prevention rule', view2Data.counted === false);

  // ----------------------------------------------------
  // 7. SEARCH & FILTER TEST
  // ----------------------------------------------------
  console.log('\n--- 7. SEARCH & FILTER TEST ---');
  const searchRes = await fetch(`${BASE_URL}/api/videos?search=Audit`);
  const searchData = await searchRes.json();
  assert('Search', 'Search by keyword finds matching video', searchData.videos.some((v: any) => v.id === uploadedVideoId));

  // Special characters search (injection & XSS safety)
  const specialCharsRes = await fetch(`${BASE_URL}/api/videos?search=${encodeURIComponent("<script>alert(1)</script>' OR 1=1; --")}`);
  assert('Search', 'Search safely handles dangerous characters/SQL strings without crash', specialCharsRes.status === 200);

  // Category filter
  const catRes = await fetch(`${BASE_URL}/api/videos?category=Technology`);
  const catData = await catRes.json();
  assert('Search', 'Category filter returns videos matching Technology', catData.videos.every((v: any) => v.category === 'Technology'));

  // ----------------------------------------------------
  // 8. ADMIN MODERATION & REPORTS TEST
  // ----------------------------------------------------
  console.log('\n--- 8. ADMIN MODERATION TEST ---');

  // Submit report
  const reportRes = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}/report`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${activeUserToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ reason: 'spam', details: 'Audit report test details' })
  });
  assert('Moderation', 'User can report video', reportRes.status === 200);

  // Non-admin attempting to view admin reports -> 403
  const userAdminReportsRes = await fetch(`${BASE_URL}/api/admin/reports`, {
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  assert('Moderation', 'Non-admin rejected from admin reports (403)', userAdminReportsRes.status === 403);

  // Login as seeded Admin
  const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
  });
  const adminLoginData = await adminLoginRes.json();
  assert('Moderation', 'Admin login with seeded credentials', adminLoginRes.status === 200 && adminLoginData.user?.role === 'admin');
  const adminToken = adminLoginData.token;

  // Admin access to reports
  const adminReportsRes = await fetch(`${BASE_URL}/api/admin/reports`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const adminReportsData = await adminReportsRes.json();
  assert('Moderation', 'Admin can fetch all moderation reports', adminReportsRes.status === 200 && Array.isArray(adminReportsData.reports));

  // Admin update moderation status (remove video)
  const modStatusRes = await fetch(`${BASE_URL}/api/admin/videos/${uploadedVideoId}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'removed' })
  });
  assert('Moderation', 'Admin sets video status to removed', modStatusRes.status === 200);

  // Public user requesting removed video -> 404
  const publicRemovedRes = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}`);
  assert('Moderation', 'Removed video is hidden from public (404)', publicRemovedRes.status === 404);

  // Restore video
  const restoreRes = await fetch(`${BASE_URL}/api/admin/videos/${uploadedVideoId}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'active' })
  });
  assert('Moderation', 'Admin restores video to active', restoreRes.status === 200);

  // ----------------------------------------------------
  // 9. DATABASE INTEGRITY & CASCADE DELETE TEST
  // ----------------------------------------------------
  console.log('\n--- 9. DATABASE INTEGRITY & CASCADE DELETE TEST ---');

  // Admin Database Audit endpoint
  const auditRes = await fetch(`${BASE_URL}/api/admin/audit`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const auditData = await auditRes.json();
  assert('Database', 'Admin database integrity audit succeeds', auditRes.status === 200 && auditData.success === true);

  // Delete video and test cascade cleanup
  const delVideoRes = await fetch(`${BASE_URL}/api/videos/${uploadedVideoId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });
  assert('Database', 'Creator deletes video', delVideoRes.status === 200);

  // Streaming deleted video returns 404
  const streamDeletedRes = await fetch(`${BASE_URL}${uploadedVideoUrl}`);
  assert('Database', 'Deleted video stream returns 404', streamDeletedRes.status === 404);

  // ----------------------------------------------------
  // 10. API SECURITY AUDIT
  // ----------------------------------------------------
  console.log('\n--- 10. API SECURITY AUDIT ---');

  // Path traversal test
  const traversalRes = await fetch(`${BASE_URL}/api/storage/videos/..%2F..%2F..%2Fetc%2Fpasswd`);
  assert('Security', 'Path traversal attempt blocked (returns 404/403, no leakage)', traversalRes.status >= 400);

  // Security headers check
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const nosniff = healthRes.headers.get('x-content-type-options');
  const frameOptions = healthRes.headers.get('x-frame-options');
  assert('Security', 'X-Content-Type-Options: nosniff header present', nosniff === 'nosniff');
  assert('Security', 'X-Frame-Options: SAMEORIGIN header present', frameOptions === 'SAMEORIGIN');

  // Clean up private test video
  await fetch(`${BASE_URL}/api/videos/${privateVideoId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${activeUserToken}` }
  });

  // Summary
  console.log('\n====================================================');
  console.log('AUDIT RESULTS SUMMARY');
  console.log('====================================================');
  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  console.log(`Total tests: ${total}`);
  console.log(`Passed:      ${passed}`);
  console.log(`Failed:      ${failed}`);

  if (failed > 0) {
    console.error('\nFAILED TESTS:');
    results.filter(r => !r.passed).forEach(r => {
      console.error(`- [${r.category}] ${r.name}: ${r.details}`);
    });
    process.exit(1);
  } else {
    console.log('\nALL AUDIT & HARDENING VERIFICATIONS PASSED SUCCESSFULLY!');
  }
}

runAudit().catch(err => {
  console.error('Audit suite encountered error:', err);
  process.exit(1);
});
