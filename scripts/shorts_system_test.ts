import { initDB, dbService } from '../server/db';
import { initStorage } from '../server/storage';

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

async function runShortsSystemTests() {
  console.log('====================================================');
  console.log('CHENLLA STEP 16: SHORTS VERTICAL VIDEO EXPERIENCE TEST');
  console.log('Tagline: "Watch. Create. Share."');
  console.log('====================================================');

  initStorage();
  initDB();

  // --- 1. SHORTS FEED ENDPOINT AUDIT ---
  console.log('\n--- 1. SHORTS FEED ENDPOINT AUDIT ---');

  const shortsRes = await fetch(`${BASE_URL}/api/shorts?limit=10`);
  testAssert('Feed', 'GET /api/shorts returns HTTP 200', shortsRes.status === 200);

  const shortsData = await shortsRes.json();
  testAssert('Feed', 'Shorts response contains success flag', shortsData.success === true);
  testAssert('Feed', 'Shorts response contains data array', Array.isArray(shortsData.data));
  testAssert('Feed', 'Shorts response includes pagination metadata', 
    shortsData.pagination && typeof shortsData.pagination.total === 'number' && typeof shortsData.pagination.limit === 'number');
  testAssert('Feed', 'At least 1 short video is returned in feed', shortsData.data.length > 0);

  // --- 2. SHORT VIDEO ATTRIBUTES & SPECIFICATION ---
  console.log('\n--- 2. SHORT VIDEO ATTRIBUTES & SPECIFICATION ---');

  const firstShort = shortsData.data[0];
  testAssert('Metadata', 'Short contains valid video ID', !!firstShort.id);
  testAssert('Metadata', 'Short contains non-empty title', typeof firstShort.title === 'string' && firstShort.title.length > 0);
  testAssert('Metadata', 'Short contains videoUrl streaming source', typeof firstShort.videoUrl === 'string' && firstShort.videoUrl.length > 0);
  testAssert('Metadata', 'Short contains creator profile object', !!firstShort.creator && typeof firstShort.creator.name === 'string');
  testAssert('Metadata', 'Short contains creator handle', !!firstShort.creator.handle);
  testAssert('Metadata', 'Short conforms to vertical short duration or tagging (durationSec <= 60 or tagged short)',
    firstShort.isShort === true || firstShort.durationSec <= 60 || 
    (Array.isArray(firstShort.tags) && firstShort.tags.some((t: string) => t.toLowerCase().includes('short'))));
  testAssert('Metadata', 'Short has engagement counters (likes, views, commentsCount)',
    typeof firstShort.likes === 'number' && typeof firstShort.views === 'number' && typeof firstShort.commentsCount === 'number');

  // --- 3. PAGINATION & FEED LIMITS ---
  console.log('\n--- 3. PAGINATION & FEED LIMITS ---');

  const page1Res = await fetch(`${BASE_URL}/api/shorts?page=1&limit=2`);
  const page1Data = await page1Res.json();
  testAssert('Pagination', 'Page 1 limit=2 returns at most 2 items', page1Data.data.length <= 2);
  testAssert('Pagination', 'Pagination page matches requested page 1', page1Data.pagination.page === 1);

  const page2Res = await fetch(`${BASE_URL}/api/shorts?page=2&limit=1`);
  const page2Data = await page2Res.json();
  testAssert('Pagination', 'Page 2 limit=1 returns 200', page2Res.status === 200);
  testAssert('Pagination', 'Pagination page matches requested page 2', page2Data.pagination.page === 2);

  // --- 4. PRIVACY & MODERATION SAFETY ---
  console.log('\n--- 4. PRIVACY & MODERATION SAFETY ---');

  // Verify DB directly does not return removed or private items in getShorts
  const dbShorts = dbService.getShorts({ limit: 50 });
  const hasRemoved = dbShorts.shorts.some((v: any) => v.moderationStatus === 'removed');
  const hasDraft = dbShorts.shorts.some((v: any) => v.status === 'draft');
  const hasPrivate = dbShorts.shorts.some((v: any) => v.visibility === 'private');

  testAssert('Safety', 'Shorts feed strictly excludes removed moderation videos', !hasRemoved);
  testAssert('Safety', 'Shorts feed strictly excludes draft videos', !hasDraft);
  testAssert('Safety', 'Shorts feed strictly excludes private visibility videos', !hasPrivate);

  // --- 5. AUTHENTICATED USER ENGAGEMENT ON SHORTS ---
  console.log('\n--- 5. AUTHENTICATED USER ENGAGEMENT ON SHORTS ---');

  // Log in as user
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
  });
  testAssert('Auth', 'Test user login succeeds', loginRes.status === 200);
  const loginData = await loginRes.json();
  const token = loginData.token;
  testAssert('Auth', 'Auth token received for engagement tests', !!token);

  // Authenticated shorts feed has enrichment
  const authShortsRes = await fetch(`${BASE_URL}/api/shorts?limit=5`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const authShortsData = await authShortsRes.json();
  testAssert('Enrichment', 'Authenticated shorts response returns 200', authShortsRes.status === 200);
  const enrichedItem = authShortsData.data[0];
  testAssert('Enrichment', 'Item contains boolean isLiked flag', typeof enrichedItem.isLiked === 'boolean');
  testAssert('Enrichment', 'Item contains boolean isSaved flag', typeof enrichedItem.isSaved === 'boolean');
  testAssert('Enrichment', 'Item contains boolean isFollowing flag', typeof enrichedItem.isFollowing === 'boolean');

  // Test Like on Short Video
  const targetShortId = firstShort.id;
  const initialLikes = firstShort.likes;
  const likeRes = await fetch(`${BASE_URL}/api/videos/${targetShortId}/like`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
  testAssert('Engagement', 'POST /api/videos/:id/like succeeds for short', likeRes.status === 200);
  const likeData = await likeRes.json();
  testAssert('Engagement', 'Like endpoint returns updated likes count', typeof likeData.likes === 'number');

  // Test Comment on Short Video
  const commentText = `Awesome short! Loving the 60fps vertical flow on CHENLLA.`;
  const commentRes = await fetch(`${BASE_URL}/api/videos/${targetShortId}/comments`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ content: commentText })
  });
  testAssert('Engagement', 'POST /api/videos/:id/comments succeeds on short', commentRes.status === 200 || commentRes.status === 201);

  // Fetch comments to verify
  const getCommentsRes = await fetch(`${BASE_URL}/api/videos/${targetShortId}/comments`);
  const commentsList = await getCommentsRes.json();
  const foundComment = (commentsList.comments || commentsList).some((c: any) => c.content === commentText);
  testAssert('Engagement', 'Comment appears in video comments list', foundComment);

  // Test Creator Follow from Short
  const creatorId = (firstShort.creator.id && firstShort.creator.id !== 'usr_admin') ? firstShort.creator.id : 'usr_maya';
  const followRes = await fetch(`${BASE_URL}/api/creators/${creatorId}/follow`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });
  testAssert('Engagement', 'POST /api/creators/:id/follow returns 200', followRes.status === 200);
  const followData = await followRes.json();
  testAssert('Engagement', 'Follow response returns valid isFollowing status', typeof followData.isFollowing === 'boolean');

  // Test Watch Progress Recording
  const progressRes = await fetch(`${BASE_URL}/api/history`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      videoId: targetShortId,
      progressPercent: 75,
      lastPositionSec: 18,
      durationSec: 24,
      completed: true
    })
  });
  testAssert('Watch History', 'POST /api/history records short watch progress', progressRes.status === 200 || progressRes.status === 201);

  // --- SUMMARY ---
  console.log('\n====================================================');
  console.log(`CHENLLA STEP 16 TEST SUMMARY: ${passedTests}/${totalTests} PASSED`);
  if (failedTests > 0) {
    console.error(`FAILED: ${failedTests} tests failed.`);
    process.exit(1);
  } else {
    console.log('ALL SHORTS SYSTEM TESTS PASSED SUCCESSFULLY!');
  }
}

runShortsSystemTests().catch(err => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
