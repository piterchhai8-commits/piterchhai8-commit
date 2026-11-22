import fetch from 'node-fetch';

const BASE_URL = process.env.TEST_URL || 'http://localhost:3000';

let passed = 0;
let failed = 0;

function assert(category: string, name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  [PASS] ${name}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${name}${detail ? ` -> ${detail}` : ''}`);
    failed++;
  }
}

async function runCreatorStudioTests() {
  console.log('====================================================');
  console.log('CHENLLA STEP 6: CREATOR STUDIO & VIDEO WORKFLOW TEST');
  console.log('====================================================');

  const timestamp = Date.now();
  const creatorEmailA = `creator_a_${timestamp}@example.com`;
  const creatorEmailB = `creator_b_${timestamp}@example.com`;
  const standardEmail = `standard_${timestamp}@example.com`;
  const password = 'Password123!';

  // 1. REGISTER USERS
  console.log('\n--- 1. CREATOR ACCESS AUTHORIZATION & RBAC ---');
  
  // Register Standard User
  const stdRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Standard User', email: standardEmail, password, handle: `std_${timestamp}` })
  });
  const stdData = await stdRes.json() as any;
  const stdToken = stdData.token;
  assert('RBAC', 'Standard user registered', stdRes.status === 201 && !!stdToken);

  // 1.1 Standard user blocked from /api/creator/dashboard (403)
  const stdDashRes = await fetch(`${BASE_URL}/api/creator/dashboard`, {
    headers: { Authorization: `Bearer ${stdToken}` }
  });
  assert('RBAC', 'Standard user blocked from creator dashboard (403)', stdDashRes.status === 403);

  // 1.2 Standard user blocked from /api/creator/drafts (403)
  const stdDraftsRes = await fetch(`${BASE_URL}/api/creator/drafts`, {
    headers: { Authorization: `Bearer ${stdToken}` }
  });
  assert('RBAC', 'Standard user blocked from creator drafts (403)', stdDraftsRes.status === 403);

  // 1.3 Standard user blocked from upload (403)
  const stdUploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${stdToken}` }
  });
  assert('RBAC', 'Standard user blocked from video upload (403)', stdUploadRes.status === 403);

  // Register Creator A
  const crARes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Creator Alpha', email: creatorEmailA, password, handle: `cra_${timestamp}` })
  });
  const crAData = await crARes.json() as any;
  let crAToken = crAData.token;

  // Upgrade Creator A
  const upgARes = await fetch(`${BASE_URL}/api/auth/become-creator`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${crAToken}` }
  });
  const upgAData = await upgARes.json() as any;
  assert('RBAC', 'Creator A upgraded to creator role', upgARes.status === 200 && upgAData.user.role === 'creator');

  // Register Creator B
  const crBRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Creator Beta', email: creatorEmailB, password, handle: `crb_${timestamp}` })
  });
  const crBData = await crBRes.json() as any;
  const crBToken = crBData.token;
  await fetch(`${BASE_URL}/api/auth/become-creator`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${crBToken}` }
  });

  // Creator A can now access Creator Dashboard
  const crADashRes = await fetch(`${BASE_URL}/api/creator/dashboard`, {
    headers: { Authorization: `Bearer ${crAToken}` }
  });
  const crADashData = await crADashRes.json() as any;
  assert('RBAC', 'Creator A authorized for creator dashboard', crADashRes.status === 200 && !!crADashData.analytics);

  // ----------------------------------------------------
  // 2. CREATOR DASHBOARD ANALYTICS
  // ----------------------------------------------------
  console.log('\n--- 2. CREATOR DASHBOARD ANALYTICS ---');
  assert('Analytics', 'Analytics object has totalViews', typeof crADashData.analytics.totalViews === 'number');
  assert('Analytics', 'Analytics object has totalLikes', typeof crADashData.analytics.totalLikes === 'number');
  assert('Analytics', 'Analytics object has watchTimeHours', typeof crADashData.analytics.watchTimeHours === 'number');
  assert('Analytics', 'Analytics object has draftsCount', typeof crADashData.analytics.draftsCount === 'number');
  assert('Analytics', 'Analytics object has publishedCount', typeof crADashData.analytics.publishedCount === 'number');
  assert('Analytics', 'Analytics provides categorized video arrays', 
    Array.isArray(crADashData.videos) && 
    Array.isArray(crADashData.publishedVideos) && 
    Array.isArray(crADashData.draftVideos)
  );

  // ----------------------------------------------------
  // 3. DRAFT CREATION, EDITING, AND PUBLISHING
  // ----------------------------------------------------
  console.log('\n--- 3. DRAFTS WORKFLOW & MANAGEMENT ---');

  // 3.1 Save draft via /api/creator/drafts
  const saveDraftRes = await fetch(`${BASE_URL}/api/creator/drafts`, {
    method: 'POST',
    headers: { 
      Authorization: `Bearer ${crAToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: 'Cinematic Odyssey Draft',
      description: 'An unreleased documentary exploring northern landscapes.',
      category: 'Cinema',
      tags: ['Nordic', 'Cinematic', 'Documentary'],
      visibility: 'private'
    })
  });
  const saveDraftData = await saveDraftRes.json() as any;
  assert('Drafts', 'Creator A saves new draft', saveDraftRes.status === 201 && saveDraftData.video?.status === 'draft');
  const draftId = saveDraftData.video?.id;

  // 3.2 List drafts for Creator A
  const listDraftsRes = await fetch(`${BASE_URL}/api/creator/drafts`, {
    headers: { Authorization: `Bearer ${crAToken}` }
  });
  const listDraftsData = await listDraftsRes.json() as any;
  assert('Drafts', 'Creator drafts endpoint returns saved draft', 
    listDraftsRes.status === 200 && listDraftsData.drafts.some((d: any) => d.id === draftId)
  );

  // 3.3 Draft privacy enforcement: public list does NOT return drafts
  const publicListRes = await fetch(`${BASE_URL}/api/videos`);
  const publicListData = await publicListRes.json() as any;
  assert('Drafts', 'Public video listings filter out draft videos', 
    !publicListData.videos.some((v: any) => v.id === draftId)
  );

  // 3.4 Unauthorized user cannot view draft details (403)
  const unauthDraftRes = await fetch(`${BASE_URL}/api/videos/${draftId}`);
  assert('Drafts', 'Unauthenticated request to draft returns 403', unauthDraftRes.status === 403);

  const crBDraftRes = await fetch(`${BASE_URL}/api/videos/${draftId}`, {
    headers: { Authorization: `Bearer ${crBToken}` }
  });
  assert('Drafts', 'Other creator blocked from accessing Creator A draft (403)', crBDraftRes.status === 403);

  // 3.5 Owner can view their draft details
  const ownerDraftRes = await fetch(`${BASE_URL}/api/videos/${draftId}`, {
    headers: { Authorization: `Bearer ${crAToken}` }
  });
  assert('Drafts', 'Creator A can view their own draft', ownerDraftRes.status === 200);

  // 3.6 Edit draft metadata
  const editDraftRes = await fetch(`${BASE_URL}/api/videos/${draftId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${crAToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: 'Cinematic Odyssey (Updated Cut)',
      description: 'Revised director cut description.',
      category: 'Documentary'
    })
  });
  const editDraftData = await editDraftRes.json() as any;
  assert('Drafts', 'Creator A edits draft metadata', 
    editDraftRes.status === 200 && editDraftData.video?.title === 'Cinematic Odyssey (Updated Cut)'
  );

  // 3.7 Publish draft video
  const publishDraftRes = await fetch(`${BASE_URL}/api/videos/${draftId}/publish`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${crAToken}` }
  });
  const publishDraftData = await publishDraftRes.json() as any;
  assert('Drafts', 'Creator A publishes draft video', 
    publishDraftRes.status === 200 && publishDraftData.video?.status === 'published'
  );

  // 3.8 Move video back to draft (Unpublish)
  const unpublishRes = await fetch(`${BASE_URL}/api/videos/${draftId}/unpublish`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${crAToken}` }
  });
  const unpublishData = await unpublishRes.json() as any;
  assert('Drafts', 'Creator A unpublishes video back to drafts', 
    unpublishRes.status === 200 && unpublishData.video?.status === 'draft'
  );

  // ----------------------------------------------------
  // 4. PRODUCTION VIDEO UPLOAD & MULTIPART HANDLING
  // ----------------------------------------------------
  console.log('\n--- 4. PRODUCTION VIDEO UPLOAD WORKFLOW ---');

  const dummyVideoContent = Buffer.from('CHENLLA_STEP6_CREATOR_STUDIO_TEST_STREAM_CONTAINER_BYTE_RANGE_VERIFY');
  const boundary = '----WebKitFormBoundaryChenllaStudioWorkflowTest98765';

  let body = '';
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="title"\r\n\r\nStep 6 Production Video\r\n`;
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="description"\r\n\r\nProduction upload workflow verified.\r\n`;
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="category"\r\n\r\nTechnology\r\n`;
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="visibility"\r\n\r\npublic\r\n`;
  body += `--${boundary}\r\n`;
  body += `Content-Disposition: form-data; name="video"; filename="production_test.mp4"\r\n`;
  body += `Content-Type: video/mp4\r\n\r\n`;

  const payload = Buffer.concat([
    Buffer.from(body, 'utf8'),
    dummyVideoContent,
    Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
  ]);

  const uploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${crAToken}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`
    },
    body: payload
  });
  const uploadData = await uploadRes.json() as any;
  assert('Upload', 'Multipart video upload succeeds', uploadRes.status === 201 && !!uploadData.video?.id);
  const uploadedVidId = uploadData.video?.id;

  // 4.2 Upload rejection on missing title with temporary cleanup
  const badUploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${crAToken}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`
    },
    body: Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="description"\r\n\r\nNo title\r\n--${boundary}--\r\n`)
  });
  assert('Upload', 'Upload rejects invalid request without title', badUploadRes.status === 400);

  // ----------------------------------------------------
  // 5. CROSS-CREATOR OWNERSHIP & MODERATION LOCK
  // ----------------------------------------------------
  console.log('\n--- 5. CROSS-CREATOR OWNERSHIP & MODERATION ENFORCEMENT ---');

  // 5.1 Creator B cannot edit Creator A video (403)
  const crossEditRes = await fetch(`${BASE_URL}/api/videos/${uploadedVidId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${crBToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ title: 'Hijacked Title by Creator B' })
  });
  assert('Ownership', 'Cross-creator edit attempt blocked (403)', crossEditRes.status === 403);

  // 5.2 Creator B cannot delete Creator A video (403)
  const crossDelRes = await fetch(`${BASE_URL}/api/videos/${uploadedVidId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${crBToken}` }
  });
  assert('Ownership', 'Cross-creator delete attempt blocked (403)', crossDelRes.status === 403);

  // 5.3 Creator B cannot publish/unpublish Creator A video (403)
  const crossPubRes = await fetch(`${BASE_URL}/api/videos/${uploadedVidId}/publish`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${crBToken}` }
  });
  assert('Ownership', 'Cross-creator publish attempt blocked (403)', crossPubRes.status === 403);

  // 5.4 Admin Moderation Lock: Creator cannot publish removed video
  const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
  });
  const adminData = await adminLoginRes.json() as any;
  const adminToken = adminData.token;

  // Admin marks video as removed
  await fetch(`${BASE_URL}/api/admin/videos/${uploadedVidId}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'removed' })
  });

  // Creator A tries to publish removed video (must be blocked 403)
  const publishRemovedRes = await fetch(`${BASE_URL}/api/videos/${uploadedVidId}/publish`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${crAToken}` }
  });
  assert('Moderation', 'Creator blocked from publishing moderation-removed video (403)', publishRemovedRes.status === 403);

  // Creator A tries to edit visibility to public on removed video (must be blocked 403)
  const makePublicRes = await fetch(`${BASE_URL}/api/videos/${uploadedVidId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${crAToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ visibility: 'public', status: 'published' })
  });
  assert('Moderation', 'Creator blocked from making removed video public via edit (403)', makePublicRes.status === 403);

  // Restore video
  await fetch(`${BASE_URL}/api/admin/videos/${uploadedVidId}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'active' })
  });

  // 5.5 Creator deletes own video
  const delVidRes = await fetch(`${BASE_URL}/api/videos/${uploadedVidId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${crAToken}` }
  });
  assert('Ownership', 'Creator A can delete their own video', delVidRes.status === 200);

  // Stream deleted video returns 404
  const streamDelRes = await fetch(`${BASE_URL}/api/videos/${uploadedVidId}/stream`);
  assert('Ownership', 'Deleted video stream returns 404', streamDelRes.status === 404);

  // Clean up draft
  await fetch(`${BASE_URL}/api/videos/${draftId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${crAToken}` }
  });

  console.log('\n====================================================');
  console.log('CREATOR STUDIO TEST RESULTS SUMMARY');
  console.log('====================================================');
  console.log(`Total tests: ${passed + failed}`);
  console.log(`Passed:      ${passed}`);
  console.log(`Failed:      ${failed}`);

  if (failed > 0) {
    process.exit(1);
  } else {
    console.log('ALL CREATOR STUDIO & VIDEO UPLOAD TESTS PASSED SUCCESSFULLY!\n');
    process.exit(0);
  }
}

runCreatorStudioTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
