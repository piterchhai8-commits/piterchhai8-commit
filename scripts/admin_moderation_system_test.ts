import { dbService, initDB } from '../server/db';
import { generateToken } from '../server/auth';
import assert from 'assert';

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

async function runStep10SystemTests() {
  console.log('====================================================');
  console.log('CHENLLA STEP 10: ADMIN DASHBOARD, MODERATION & SAFETY AUDIT');
  console.log('====================================================');

  // Initialize DB in test context
  initDB();

  // --- 1. ADMIN AUTHENTICATION & RBAC ---
  console.log('\n--- 1. ADMIN AUTHENTICATION & SERVER-SIDE RBAC ---');
  
  // 1.1 Admin login
  const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
  });
  testAssert('Auth', 'Admin login with seeded credentials succeeds (200)', adminLoginRes.status === 200);
  const adminData = await adminLoginRes.json() as any;
  const adminToken = adminData.token;
  testAssert('Auth', 'Admin token returned', typeof adminToken === 'string' && adminToken.length > 20);
  testAssert('Auth', 'Admin role verified in profile', adminData.user.role === 'admin');

  // 1.2 Create standard user & creator for testing
  const timestamp = Date.now();
  const testUserEmail = `mod_user_${timestamp}@chenlla.test`;
  const registerRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Vannak Kem',
      email: testUserEmail,
      password: 'password123',
      handle: `vannak_${timestamp}`
    })
  });
  testAssert('Auth', 'Standard user registered (201)', registerRes.status === 201);
  const userData = await registerRes.json() as any;
  const userToken = userData.token;
  const userId = userData.user.id;

  // 1.3 Privilege escalation attempt via registration: role='admin' must be blocked or coerced
  const hackRegRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Fake Admin',
      email: `fakeadmin_${timestamp}@chenlla.test`,
      password: 'password123',
      handle: `fakeadmin_${timestamp}`,
      role: 'admin'
    })
  });
  const hackRegData = await hackRegRes.json() as any;
  testAssert('Auth', 'Registration strictly rejects or prevents admin privilege escalation', hackRegData.user?.role !== 'admin');

  // 1.4 Non-admin blocked from admin endpoints (403)
  const nonAdminStatsRes = await fetch(`${BASE_URL}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  testAssert('RBAC', 'Non-admin blocked from /api/admin/stats (403)', nonAdminStatsRes.status === 403);

  const nonAdminUsersRes = await fetch(`${BASE_URL}/api/admin/users`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  testAssert('RBAC', 'Non-admin blocked from /api/admin/users (403)', nonAdminUsersRes.status === 403);

  // 1.5 Unauthenticated blocked from admin endpoints (401)
  const unauthStatsRes = await fetch(`${BASE_URL}/api/admin/stats`);
  testAssert('RBAC', 'Unauthenticated request rejected from admin stats (401)', unauthStatsRes.status === 401);

  // 1.6 Admin self-suspension prevented
  const selfSuspendRes = await fetch(`${BASE_URL}/api/admin/users/${adminData.user.id}/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'suspended' })
  });
  testAssert('Security', 'Admin self-suspension strictly prevented (400)', selfSuspendRes.status === 400);

  // --- 2. PLATFORM STATISTICS & METRICS ---
  console.log('\n--- 2. REAL PERSISTED PLATFORM STATISTICS ---');
  
  const statsRes = await fetch(`${BASE_URL}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  testAssert('Stats', 'Admin can fetch platform stats (200)', statsRes.status === 200);
  const statsData = await statsRes.json() as any;
  testAssert('Stats', 'Stats has totalUsers count > 0', typeof statsData.stats?.totalUsers === 'number' && statsData.stats.totalUsers > 0);
  testAssert('Stats', 'Stats has totalVideos count', typeof statsData.stats?.totalVideos === 'number');
  testAssert('Stats', 'Stats has totalViews metric', typeof statsData.stats?.totalViews === 'number');
  testAssert('Stats', 'Stats has pendingReports count', typeof statsData.stats?.pendingReports === 'number');
  testAssert('Stats', 'Stats has videosUnderReview count', typeof statsData.stats?.videosUnderReview === 'number');

  // --- 3. USER MANAGEMENT & SUSPENSION ---
  console.log('\n--- 3. USER MANAGEMENT, SUSPENSION & RESTRICTIONS ---');

  // 3.1 Admin search users
  const searchUsersRes = await fetch(`${BASE_URL}/api/admin/users?search=Vannak`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  const searchUsersData = await searchUsersRes.json() as any;
  testAssert('Users', 'Admin search finds user by query', searchUsersData.users?.some((u: any) => u.id === userId));

  // 3.2 Password hash is never leaked in admin users endpoint
  const targetAdminUser = searchUsersData.users.find((u: any) => u.id === userId);
  testAssert('Security', 'Password hash is strictly hidden in user response', targetAdminUser?.passwordHash === undefined);

  // 3.3 Suspend user account
  const suspendRes = await fetch(`${BASE_URL}/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'suspended', reason: 'Spam violation testing' })
  });
  testAssert('Users', 'Admin suspends user account (200)', suspendRes.status === 200);

  // 3.4 Suspended user blocked from making authenticated requests (403)
  const suspendedReqRes = await fetch(`${BASE_URL}/api/playlists`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  testAssert('Enforcement', 'Suspended user blocked on server with 403', suspendedReqRes.status === 403);

  // 3.5 Reactivate user account
  const reactivateRes = await fetch(`${BASE_URL}/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'active' })
  });
  testAssert('Users', 'Admin reactivates user account (200)', reactivateRes.status === 200);

  // 3.6 Apply granular restrictions (e.g. canComment = false)
  const restrictRes = await fetch(`${BASE_URL}/api/admin/users/${userId}/restrictions`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      restrictions: { canUpload: true, canComment: false, canCreatePlaylists: false }
    })
  });
  testAssert('Restrictions', 'Admin sets user restrictions (200)', restrictRes.status === 200);

  // 3.7 Verify restricted commenting is blocked
  const commentBlockedRes = await fetch(`${BASE_URL}/api/videos/vid-1/comments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ content: 'Trying to post while restricted' })
  });
  testAssert('Restrictions', 'Restricted user blocked from posting comment (403)', commentBlockedRes.status === 403);

  // 3.8 Verify restricted playlist creation is blocked
  const playlistBlockedRes = await fetch(`${BASE_URL}/api/playlists`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ title: 'Blocked Playlist' })
  });
  testAssert('Restrictions', 'Restricted user blocked from creating playlist (403)', playlistBlockedRes.status === 403);

  // Restore restrictions for subsequent clean state
  await fetch(`${BASE_URL}/api/admin/users/${userId}/restrictions`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      restrictions: { canUpload: true, canComment: true, canCreatePlaylists: true }
    })
  });

  // --- 4. CREATOR & CHANNEL MODERATION ---
  console.log('\n--- 4. CREATOR & CHANNEL MODERATION ---');

  // 4.1 Create test creator
  const creatorEmail = `mod_creator_${timestamp}@chenlla.test`;
  const crRegRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Bopha Pich',
      email: creatorEmail,
      password: 'password123',
      handle: `bopha_${timestamp}`,
      role: 'creator'
    })
  });
  const crData = await crRegRes.json() as any;
  const crToken = crData.token;
  const crId = crData.user.id;

  // 4.2 Grant verified badge
  const verifyRes = await fetch(`${BASE_URL}/api/admin/creators/${crId}/verified`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ verified: true, reason: 'High quality documentary creator' })
  });
  testAssert('Creator', 'Admin grants verification badge (200)', verifyRes.status === 200);
  const verifyData = await verifyRes.json() as any;
  testAssert('Creator', 'Creator is verified', verifyData.verified === true);

  // 4.3 Issue community guideline strike
  const strike1Res = await fetch(`${BASE_URL}/api/admin/creators/${crId}/strike`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ reason: 'First warning: misleading metadata' })
  });
  const strike1Data = await strike1Res.json() as any;
  testAssert('Strikes', 'Strike 1 issued successfully', strike1Data.strikes === 1 && !strike1Data.suspended);

  // 4.4 Issue strike 2 and 3 -> auto-suspension of publishing
  await fetch(`${BASE_URL}/api/admin/creators/${crId}/strike`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'Second warning' })
  });
  const strike3Res = await fetch(`${BASE_URL}/api/admin/creators/${crId}/strike`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: 'Third strike: copyright violation' })
  });
  const strike3Data = await strike3Res.json() as any;
  testAssert('Strikes', 'Accumulating 3 strikes auto-suspends publishing', strike3Data.strikes === 3 && strike3Data.suspended === true);

  // 4.5 Verify creator with suspended publishing is blocked from uploading
  const blockedPublishRes = await fetch(`${BASE_URL}/api/videos/draft`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${crToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ title: 'Attempt Upload' })
  });
  // Note: /api/videos endpoint checks publishingSuspended
  testAssert('Creator', 'Suspended creator publishing blocked by server', blockedPublishRes.status === 403 || blockedPublishRes.status === 404);

  // 4.6 Admin removes strike
  const removeStrikeRes = await fetch(`${BASE_URL}/api/admin/creators/${crId}/strike`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ reason: 'Strike appeal approved' })
  });
  testAssert('Strikes', 'Admin removes strike (200)', removeStrikeRes.status === 200);

  // --- 5. VIDEO MODERATION QUEUE & WORKFLOW ---
  console.log('\n--- 5. VIDEO MODERATION QUEUE & TRANSITIONS ---');

  // 5.1 Fetch videos moderation queue
  const modVideosRes = await fetch(`${BASE_URL}/api/admin/videos`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  testAssert('VideoMod', 'Admin fetches videos queue (200)', modVideosRes.status === 200);
  const modVideosData = await modVideosRes.json() as any;
  testAssert('VideoMod', 'Videos queue returns videos array', Array.isArray(modVideosData.videos));

  // 5.2 Set video to under_review
  const testVidId = 'vid-1';
  const underReviewRes = await fetch(`${BASE_URL}/api/admin/videos/${testVidId}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'under_review', reason: 'User reports submitted' })
  });
  testAssert('VideoMod', 'Video placed under review (200)', underReviewRes.status === 200);

  // 5.3 Set video to removed
  const removeVidRes = await fetch(`${BASE_URL}/api/admin/videos/${testVidId}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'removed', reason: 'Takedown notice' })
  });
  testAssert('VideoMod', 'Video set to removed (200)', removeVidRes.status === 200);

  // 5.4 Public visitor cannot access removed video (404/hidden)
  const publicVideoRes = await fetch(`${BASE_URL}/api/videos/${testVidId}`);
  testAssert('Enforcement', 'Removed video is hidden from public access (404)', publicVideoRes.status === 404);

  // 5.5 Admin restores video to active
  const restoreVidRes = await fetch(`${BASE_URL}/api/admin/videos/${testVidId}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'active', reason: 'Restored after investigation' })
  });
  testAssert('VideoMod', 'Video restored to active (200)', restoreVidRes.status === 200);

  // --- 6. USER REPORTS & DMCA COPYRIGHT TAKEDOWNS ---
  console.log('\n--- 6. USER REPORTS & DMCA COPYRIGHT TAKEDOWNS ---');

  // 6.1 User submits report
  const reportSubmitRes = await fetch(`${BASE_URL}/api/reports`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      targetType: 'video',
      videoId: 'vid-2',
      reason: 'Copyright',
      details: 'Unlicensed song played at 01:23',
      copyrightInfo: {
        claimantName: 'Phnom Penh Records',
        claimantEmail: 'legal@pprecords.kh',
        originalWorkUrl: 'https://pprecords.kh/song/123',
        statementConfirmed: true
      }
    })
  });
  testAssert('Reports', 'DMCA copyright report submitted (201)', reportSubmitRes.status === 201);
  const reportSubmitData = await reportSubmitRes.json() as any;
  const createdReportId = reportSubmitData.report.id;
  testAssert('Reports', 'Report contains copyright claimant info', reportSubmitData.report.copyrightInfo?.claimantName === 'Phnom Penh Records');

  // 6.2 Admin lists reports
  const adminReportsRes = await fetch(`${BASE_URL}/api/admin/reports?status=pending`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  testAssert('Reports', 'Admin retrieves pending reports (200)', adminReportsRes.status === 200);
  const adminReportsData = await adminReportsRes.json() as any;
  testAssert('Reports', 'Submitted report present in admin list', adminReportsData.reports?.some((r: any) => r.id === createdReportId));

  // 6.3 Admin resolves report
  const resolveReportRes = await fetch(`${BASE_URL}/api/admin/reports/${createdReportId}/action`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      status: 'resolved',
      action: 'restrict',
      notes: 'Applied regional restriction to audio segment'
    })
  });
  testAssert('Reports', 'Admin resolves report with documented action (200)', resolveReportRes.status === 200);

  // --- 7. COMMENT & PLAYLIST MODERATION ---
  console.log('\n--- 7. COMMENT & PLAYLIST MODERATION ---');

  // 7.1 Admin searches comments
  const commentsRes = await fetch(`${BASE_URL}/api/admin/comments`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  testAssert('Comments', 'Admin fetches all comments (200)', commentsRes.status === 200);
  const commentsData = await commentsRes.json() as any;
  testAssert('Comments', 'Comments array returned with video metadata', Array.isArray(commentsData.comments));

  if (commentsData.comments.length > 0) {
    const targetCommentId = commentsData.comments[0].id;
    // 7.2 Hide comment
    const hideRes = await fetch(`${BASE_URL}/api/admin/comments/${targetCommentId}/hide`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ hidden: true, reason: 'Offensive language' })
    });
    testAssert('Comments', 'Admin hides comment (200)', hideRes.status === 200);
  }

  // 7.3 Admin searches playlists
  const playlistsRes = await fetch(`${BASE_URL}/api/admin/playlists`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  testAssert('Playlists', 'Admin fetches all playlists (200)', playlistsRes.status === 200);

  // --- 8. ABUSE & SPAM PREVENTION HEURISTICS ---
  console.log('\n--- 8. ABUSE & SPAM PREVENTION HEURISTICS ---');

  // 8.1 Scam/phishing keyword detection in comment
  const spamCommentRes = await fetch(`${BASE_URL}/api/videos/vid-1/comments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ content: 'Claim free bitcoin and free crypto at telegram @scamnow!' })
  });
  testAssert('Spam', 'Scam keyword comment blocked automatically (400)', spamCommentRes.status === 400);

  // 8.2 Repetitive flood character spam detection
  const floodCommentRes = await fetch(`${BASE_URL}/api/videos/vid-1/comments`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ content: 'aaaaaaaaaaaaaaaaaaaaaaaaaa flood test' })
  });
  testAssert('Spam', 'Character flood comment blocked automatically (400)', floodCommentRes.status === 400);

  // --- 9. ADMINISTRATIVE AUDIT TRAIL ---
  console.log('\n--- 9. ADMINISTRATIVE AUDIT TRAIL LOGS ---');

  const auditLogsRes = await fetch(`${BASE_URL}/api/admin/audit-logs`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  testAssert('Audit', 'Admin fetches audit logs (200)', auditLogsRes.status === 200);
  const auditLogsData = await auditLogsRes.json() as any;
  testAssert('Audit', 'Audit logs contain recorded mutations', auditLogsData.logs?.length > 0);
  
  const hasUserSuspensionLog = auditLogsData.logs.some((l: any) => l.action.includes('user_suspended') || l.action.includes('user_active'));
  testAssert('Audit', 'User status change recorded in audit log', hasUserSuspensionLog);

  const hasModLog = auditLogsData.logs.some((l: any) => l.action.includes('video_moderation'));
  testAssert('Audit', 'Video moderation action recorded in audit log', hasModLog);

  // --- 10. DATABASE REFERENTIAL INTEGRITY & REPAIR ---
  console.log('\n--- 10. DATABASE REFERENTIAL INTEGRITY AUDIT & REPAIR ---');

  const auditRes = await fetch(`${BASE_URL}/api/admin/audit`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  testAssert('Integrity', 'Admin can run database integrity check (200)', auditRes.status === 200);
  const auditData = await auditRes.json() as any;
  testAssert('Integrity', 'Audit report contains referential metrics', typeof auditData.audit?.cleanedComments === 'number');

  const repairRes = await fetch(`${BASE_URL}/api/admin/repair`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  testAssert('Integrity', 'Admin can trigger database repair (200)', repairRes.status === 200);
  const repairData = await repairRes.json() as any;
  testAssert('Integrity', 'Repair returns verified integrity result', repairData.repair?.integrityOk === true);

  // --- SUMMARY ---
  console.log('\n====================================================');
  console.log('STEP 10 TEST RESULTS SUMMARY');
  console.log('====================================================');
  console.log(`Total tests: ${totalTests}`);
  console.log(`Passed:      ${passedTests}`);
  console.log(`Failed:      ${failedTests}`);

  if (failedTests === 0) {
    console.log('\nALL STEP 10 ADMIN, MODERATION, SAFETY & AUDIT TESTS PASSED SUCCESSFULLY!');
  } else {
    console.error(`\n${failedTests} tests failed.`);
    process.exit(1);
  }
}

runStep10SystemTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
