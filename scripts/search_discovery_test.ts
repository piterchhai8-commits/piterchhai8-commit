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

async function runSearchDiscoveryTests() {
  console.log('====================================================');
  console.log('CHENLLA STEP 7: SEARCH, DISCOVERY & RECOMMENDATIONS TEST');
  console.log('====================================================');

  const timestamp = Date.now();
  const userAEmail = `search_user_a_${timestamp}@example.com`;
  const userBEmail = `search_user_b_${timestamp}@example.com`;
  const password = 'Password123!';

  // Register User A
  const regARes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Search User A', email: userAEmail, password, handle: `user_a_${timestamp}` })
  });
  const regAData = (await regARes.json()) as any;
  const tokenA = regAData.token;
  const userA = regAData.user;

  // Register User B
  const regBRes = await fetch(`${BASE_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Search User B', email: userBEmail, password, handle: `user_b_${timestamp}` })
  });
  const regBData = (await regBRes.json()) as any;
  const tokenB = regBData.token;

  // Upgrade User A to creator so they can upload videos
  await fetch(`${BASE_URL}/api/auth/become-creator`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` }
  });

  // 1. Create and Publish Public Video for User A
  const pubVidTitle = `Quantum Computing Deep Dive ${timestamp}`;
  const pubDraftRes = await fetch(`${BASE_URL}/api/creator/drafts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: pubVidTitle,
      description: 'An advanced exploration of quantum qubit superpositions and algorithms',
      category: 'Technology',
      tags: ['Quantum', 'Physics', 'Qubits', 'Superposition'],
      visibility: 'public'
    })
  });
  const pubDraftData = (await pubDraftRes.json()) as any;
  const publicVideo = pubDraftData.video;
  await fetch(`${BASE_URL}/api/videos/${publicVideo.id}/publish`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` }
  });

  // 2. Create and Publish Private Video for User A
  const privVidTitle = `Top Secret Strategy Blueprint ${timestamp}`;
  const privDraftRes = await fetch(`${BASE_URL}/api/creator/drafts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: privVidTitle,
      description: 'Confidential business strategy for upcoming Q4 product launch',
      category: 'Business',
      tags: ['Secret', 'Strategy', 'Confidential'],
      visibility: 'private'
    })
  });
  const privDraftData = (await privDraftRes.json()) as any;
  const privateVideo = privDraftData.video;
  await fetch(`${BASE_URL}/api/videos/${privateVideo.id}/publish`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` }
  });

  // 3. Create Draft Video for User A (remains in draft state)
  const draftVidTitle = `Unfinished Draft Keynote ${timestamp}`;
  const draftVidRes = await fetch(`${BASE_URL}/api/creator/drafts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: draftVidTitle,
      description: 'Rough notes and cut scenes for summer event',
      category: 'Technology',
      tags: ['Draft', 'Keynote'],
      visibility: 'public'
    })
  });
  const draftVidData = (await draftVidRes.json()) as any;
  const draftVideo = draftVidData.video;

  // ----------------------------------------------------
  // SECTION 1: GLOBAL SEARCH FUNCTIONALITY
  // ----------------------------------------------------
  console.log('\n--- 1. GLOBAL SEARCH FUNCTIONALITY ---');

  // 1.1 Basic search returns matching video
  const s1Res = await fetch(`${BASE_URL}/api/search?q=Quantum`);
  const s1 = (await s1Res.json()) as any;
  assert('SEARCH', 'Search finds video by title keyword', 
    s1Res.status === 200 && s1.videos.some((v: any) => v.id === publicVideo.id)
  );

  // 1.2 Description search
  const s2Res = await fetch(`${BASE_URL}/api/search?q=superpositions`);
  const s2 = (await s2Res.json()) as any;
  assert('SEARCH', 'Search finds video by description keyword', 
    s2Res.status === 200 && s2.videos.some((v: any) => v.id === publicVideo.id)
  );

  // 1.3 Category search
  const s3Res = await fetch(`${BASE_URL}/api/search?category=Technology`);
  const s3 = (await s3Res.json()) as any;
  assert('SEARCH', 'Search filters by category', 
    s3Res.status === 200 && s3.videos.some((v: any) => v.category.toLowerCase() === 'technology')
  );

  // 1.4 Tag search
  const s4Res = await fetch(`${BASE_URL}/api/search?q=Qubits`);
  const s4 = (await s4Res.json()) as any;
  assert('SEARCH', 'Search finds video by tag match', 
    s4Res.status === 200 && s4.videos.some((v: any) => v.id === publicVideo.id)
  );

  // 1.5 Creator name search
  const s5Res = await fetch(`${BASE_URL}/api/search?q=Search+User+A`);
  const s5 = (await s5Res.json()) as any;
  assert('SEARCH', 'Search finds video by creator name', 
    s5Res.status === 200 && s5.videos.some((v: any) => v.creator.name === 'Search User A')
  );

  // 1.6 Creator handle search
  const s6Res = await fetch(`${BASE_URL}/api/search?q=${userA.handle}`);
  const s6 = (await s6Res.json()) as any;
  assert('SEARCH', 'Search finds video by creator handle', 
    s6Res.status === 200 && s6.videos.some((v: any) => v.id === publicVideo.id)
  );

  // 1.7 Empty query returns all discoverable videos
  const s7Res = await fetch(`${BASE_URL}/api/search?q=`);
  const s7 = (await s7Res.json()) as any;
  assert('SEARCH', 'Empty search query returns discoverable videos without error', 
    s7Res.status === 200 && Array.isArray(s7.videos) && s7.videos.length > 0
  );

  // ----------------------------------------------------
  // SECTION 2: SANITIZATION & INJECTION RESISTANCE
  // ----------------------------------------------------
  console.log('\n--- 2. INPUT SANITIZATION & INJECTION RESISTANCE ---');

  // 2.1 SQL Injection attempt in q
  const sqliRes = await fetch(`${BASE_URL}/api/search?q=' OR '1'='1' --`);
  const sqli = (await sqliRes.json()) as any;
  assert('SECURITY', 'SQL injection string handled safely without 500 error', sqliRes.status === 200);

  // 2.2 XSS / HTML tags in query
  const xssRes = await fetch(`${BASE_URL}/api/search?q=<script>alert("xss")</script>`);
  const xss = (await xssRes.json()) as any;
  assert('SECURITY', 'HTML/Script tags handled safely and sanitized', 
    xssRes.status === 200 && typeof xss.query === 'string'
  );

  // 2.3 Dangerous control characters stripped
  const ctrlRes = await fetch(`${BASE_URL}/api/search?q=Quantum%00%1FComputing`);
  const ctrl = (await ctrlRes.json()) as any;
  assert('SECURITY', 'Control characters sanitized from query', 
    ctrlRes.status === 200 && !ctrl.query.includes('\x00')
  );

  // ----------------------------------------------------
  // SECTION 3: PAGINATION & BOUNDS
  // ----------------------------------------------------
  console.log('\n--- 3. PAGINATION & BOUNDARY CHECKS ---');

  // 3.1 Custom page and limit
  const pagRes = await fetch(`${BASE_URL}/api/search?page=1&limit=2`);
  const pag = (await pagRes.json()) as any;
  assert('PAGINATION', 'Pagination respects requested limit of 2', 
    pagRes.status === 200 && pag.videos.length <= 2 && pag.page === 1 && pag.limit === 2
  );

  // 3.2 Page 2 returns next window without duplicates from page 1
  const pag2Res = await fetch(`${BASE_URL}/api/search?page=2&limit=2`);
  const pag2 = (await pag2Res.json()) as any;
  const page1Ids = new Set(pag.videos.map((v: any) => v.id));
  const hasOverlap = pag2.videos.some((v: any) => page1Ids.has(v.id));
  assert('PAGINATION', 'Page 2 provides non-overlapping items', 
    pag2Res.status === 200 && pag2.page === 2 && !hasOverlap
  );

  // 3.3 Excessive limit capped at max 50
  const maxLimRes = await fetch(`${BASE_URL}/api/search?limit=999`);
  const maxLim = (await maxLimRes.json()) as any;
  assert('PAGINATION', 'Excessive limit capped at max 50', 
    maxLimRes.status === 200 && maxLim.limit <= 50
  );

  // 3.4 Out of bounds page returns empty array
  const oobRes = await fetch(`${BASE_URL}/api/search?page=9999&limit=10`);
  const oob = (await oobRes.json()) as any;
  assert('PAGINATION', 'Out of bounds page returns empty videos array gracefully', 
    oobRes.status === 200 && Array.isArray(oob.videos) && oob.videos.length === 0
  );

  // ----------------------------------------------------
  // SECTION 4: SORTING
  // ----------------------------------------------------
  console.log('\n--- 4. SORTING ALGORITHMS ---');

  // 4.1 Sort by newest
  const newestRes = await fetch(`${BASE_URL}/api/search?sort=newest`);
  const newest = (await newestRes.json()) as any;
  assert('SORTING', 'Sort by newest orders descending by date', 
    newestRes.status === 200 && newest.videos.length > 0 &&
    (newest.videos.length < 2 || new Date(newest.videos[0].createdAt).getTime() >= new Date(newest.videos[1].createdAt).getTime())
  );

  // 4.2 Sort by views
  const viewsRes = await fetch(`${BASE_URL}/api/search?sort=views`);
  const views = (await viewsRes.json()) as any;
  assert('SORTING', 'Sort by views orders descending by views count', 
    viewsRes.status === 200 && views.videos.length > 0 &&
    (views.videos.length < 2 || views.videos[0].views >= views.videos[1].views)
  );

  // 4.3 Sort by relevance ranks highest match first
  const relRes = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(pubVidTitle)}&sort=relevance`);
  const rel = (await relRes.json()) as any;
  assert('SORTING', 'Relevance sort prioritizes exact title match at top', 
    relRes.status === 200 && rel.videos.length > 0 && rel.videos[0].id === publicVideo.id
  );

  // ----------------------------------------------------
  // SECTION 5: PRIVACY & MODERATION EXCLUSIONS
  // ----------------------------------------------------
  console.log('\n--- 5. PRIVACY, DRAFTS & MODERATION EXCLUSIONS ---');

  // 5.1 Public guest search CANNOT find private video
  const privGuestRes = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(privVidTitle)}`);
  const privGuest = (await privGuestRes.json()) as any;
  assert('SECURITY', 'Guest search excludes private video', 
    privGuestRes.status === 200 && !privGuest.videos.some((v: any) => v.id === privateVideo.id)
  );

  // 5.2 User B search CANNOT find User A's private video
  const privUserBRes = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(privVidTitle)}`, {
    headers: { Authorization: `Bearer ${tokenB}` }
  });
  const privUserB = (await privUserBRes.json()) as any;
  assert('SECURITY', 'User B search excludes User A private video', 
    privUserBRes.status === 200 && !privUserB.videos.some((v: any) => v.id === privateVideo.id)
  );

  // 5.3 Owner User A CAN find their own private video when authenticated
  const privOwnerRes = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(privVidTitle)}`, {
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  const privOwner = (await privOwnerRes.json()) as any;
  assert('SECURITY', 'Owner can discover their own private video when authenticated', 
    privOwnerRes.status === 200 && privOwner.videos.some((v: any) => v.id === privateVideo.id)
  );

  // 5.4 Public guest search CANNOT find draft video
  const draftGuestRes = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(draftVidTitle)}`);
  const draftGuest = (await draftGuestRes.json()) as any;
  assert('SECURITY', 'Guest search excludes draft video', 
    draftGuestRes.status === 200 && !draftGuest.videos.some((v: any) => v.id === draftVideo.id)
  );

  // 5.5 User B search CANNOT find User A's draft video
  const draftUserBRes = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(draftVidTitle)}`, {
    headers: { Authorization: `Bearer ${tokenB}` }
  });
  const draftUserB = (await draftUserBRes.json()) as any;
  assert('SECURITY', 'User B search excludes User A draft video', 
    draftUserBRes.status === 200 && !draftUserB.videos.some((v: any) => v.id === draftVideo.id)
  );

  // 5.6 Moderation-removed videos NEVER discoverable in search
  // Admin login and remove a video
  const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
  });
  const adminData = (await adminLoginRes.json()) as any;
  const adminToken = adminData.token;

  await fetch(`${BASE_URL}/api/admin/videos/${publicVideo.id}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'removed' })
  });

  const removedSearchRes = await fetch(`${BASE_URL}/api/search?q=${encodeURIComponent(pubVidTitle)}`);
  const removedSearch = (await removedSearchRes.json()) as any;
  assert('SECURITY', 'Moderation-removed video is excluded from search results', 
    removedSearchRes.status === 200 && !removedSearch.videos.some((v: any) => v.id === publicVideo.id)
  );

  // Restore video for subsequent tests
  await fetch(`${BASE_URL}/api/admin/videos/${publicVideo.id}/moderation`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status: 'active' })
  });

  // ----------------------------------------------------
  // SECTION 6: SEARCH SUGGESTIONS
  // ----------------------------------------------------
  console.log('\n--- 6. SEARCH SUGGESTIONS AUTOCOMPLETE ---');

  // 6.1 Suggestions autocomplete for video title
  const sugRes = await fetch(`${BASE_URL}/api/search/suggestions?q=Quantum`);
  const sug = (await sugRes.json()) as any;
  assert('SUGGESTIONS', 'Suggestions return matching video titles', 
    sugRes.status === 200 && Array.isArray(sug.suggestions) && sug.suggestions.length > 0
  );

  // 6.2 Suggestions never leak private video title
  const privSugRes = await fetch(`${BASE_URL}/api/search/suggestions?q=Blueprint`);
  const privSug = (await privSugRes.json()) as any;
  assert('SUGGESTIONS', 'Suggestions never expose private video titles', 
    privSugRes.status === 200 && !privSug.suggestions.some((s: string) => s.includes('Blueprint'))
  );

  // 6.3 Suggestions never leak draft video title
  const draftSugRes = await fetch(`${BASE_URL}/api/search/suggestions?q=Keynote`);
  const draftSug = (await draftSugRes.json()) as any;
  assert('SUGGESTIONS', 'Suggestions never expose draft video titles', 
    draftSugRes.status === 200 && !draftSug.suggestions.some((s: string) => s.includes(draftVidTitle))
  );

  // ----------------------------------------------------
  // SECTION 7: SEARCH HISTORY & USER ISOLATION
  // ----------------------------------------------------
  console.log('\n--- 7. SEARCH HISTORY & USER ISOLATION ---');

  // 7.1 Unauthenticated request to search history returns 401
  const unauthHistRes = await fetch(`${BASE_URL}/api/search/history`);
  assert('HISTORY', 'Unauthenticated request to search history rejected (401)', unauthHistRes.status === 401);

  // 7.2 User A saves search queries
  const addQueryRes = await fetch(`${BASE_URL}/api/search/history`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: 'Machine Learning' })
  });
  const addQueryData = (await addQueryRes.json()) as any;
  assert('HISTORY', 'User A saves search query to history', 
    addQueryRes.status === 200 && addQueryData.history.includes('Machine Learning')
  );

  await fetch(`${BASE_URL}/api/search/history`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: 'Robotics' })
  });

  // 7.3 User A gets their search history
  const getHistARes = await fetch(`${BASE_URL}/api/search/history`, {
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  const histA = (await getHistARes.json()) as any;
  assert('HISTORY', 'User A retrieves their search history', 
    getHistARes.status === 200 && histA.history.includes('Robotics') && histA.history.includes('Machine Learning')
  );

  // 7.4 Cross-user isolation: User B history does not contain User A queries
  const getHistBRes = await fetch(`${BASE_URL}/api/search/history`, {
    headers: { Authorization: `Bearer ${tokenB}` }
  });
  const histB = (await getHistBRes.json()) as any;
  assert('HISTORY', 'Cross-user isolation: User B cannot see User A search history', 
    getHistBRes.status === 200 && !histB.history.includes('Machine Learning')
  );

  // 7.5 User A deletes individual item
  const delItemRes = await fetch(`${BASE_URL}/api/search/history/Robotics`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  const getHistAAfterDel = await (await fetch(`${BASE_URL}/api/search/history`, {
    headers: { Authorization: `Bearer ${tokenA}` }
  })).json() as any;
  assert('HISTORY', 'User A deletes individual search history item', 
    delItemRes.status === 200 && !getHistAAfterDel.history.includes('Robotics')
  );

  // 7.6 User A clears entire history
  const clearHistRes = await fetch(`${BASE_URL}/api/search/history`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  const getHistAAfterClear = await (await fetch(`${BASE_URL}/api/search/history`, {
    headers: { Authorization: `Bearer ${tokenA}` }
  })).json() as any;
  assert('HISTORY', 'User A clears all search history', 
    clearHistRes.status === 200 && getHistAAfterClear.history.length === 0
  );

  // ----------------------------------------------------
  // SECTION 8: TRENDING ENGINE
  // ----------------------------------------------------
  console.log('\n--- 8. TRENDING ENGINE ---');

  // 8.1 Trending endpoint returns videos with trending status
  const trendRes = await fetch(`${BASE_URL}/api/trending`);
  const trend = (await trendRes.json()) as any;
  assert('TRENDING', 'Trending endpoint returns video list', 
    trendRes.status === 200 && Array.isArray(trend.videos) && trend.videos.length > 0
  );

  // 8.2 Trending videos exclude private and draft content
  const hasPrivateInTrending = trend.videos.some((v: any) => v.id === privateVideo.id);
  const hasDraftInTrending = trend.videos.some((v: any) => v.id === draftVideo.id);
  assert('TRENDING', 'Trending feed excludes private and draft videos', 
    !hasPrivateInTrending && !hasDraftInTrending
  );

  // ----------------------------------------------------
  // SECTION 9: RECOMMENDATIONS ENGINE
  // ----------------------------------------------------
  console.log('\n--- 9. RECOMMENDATIONS ENGINE ---');

  // 9.1 Guest recommendations
  const guestRecRes = await fetch(`${BASE_URL}/api/recommendations`);
  const guestRec = (await guestRecRes.json()) as any;
  assert('RECOMMENDATIONS', 'Guest recommendations return safe public video list', 
    guestRecRes.status === 200 && Array.isArray(guestRec.videos) && guestRec.videos.length > 0
  );

  // 9.2 Recommendations exclude private and draft videos
  const hasPrivateInRec = guestRec.videos.some((v: any) => v.id === privateVideo.id);
  const hasDraftInRec = guestRec.videos.some((v: any) => v.id === draftVideo.id);
  assert('RECOMMENDATIONS', 'Recommendations exclude private and draft videos', 
    !hasPrivateInRec && !hasDraftInRec
  );

  // 9.3 Authenticated personalized recommendations
  // User B likes a technology video
  await fetch(`${BASE_URL}/api/videos/${publicVideo.id}/like`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenB}` }
  });

  const authRecRes = await fetch(`${BASE_URL}/api/recommendations`, {
    headers: { Authorization: `Bearer ${tokenB}` }
  });
  const authRec = (await authRecRes.json()) as any;
  assert('RECOMMENDATIONS', 'Authenticated user personalized recommendations returned', 
    authRecRes.status === 200 && Array.isArray(authRec.videos) && authRec.videos.length > 0
  );

  // ----------------------------------------------------
  // SECTION 10: RELATED VIDEOS ("UP NEXT")
  // ----------------------------------------------------
  console.log('\n--- 10. RELATED VIDEOS ("UP NEXT") ---');

  // 10.1 Related videos endpoint
  const relVidRes = await fetch(`${BASE_URL}/api/videos/${publicVideo.id}/related`);
  const relVid = (await relVidRes.json()) as any;
  assert('RELATED', 'Related videos endpoint returns list of related videos', 
    relVidRes.status === 200 && Array.isArray(relVid.videos)
  );

  // 10.2 Related videos exclude the currently watched video
  const hasSelfInRelated = relVid.videos.some((v: any) => v.id === publicVideo.id);
  assert('RELATED', 'Related videos exclude the source video itself', !hasSelfInRelated);

  // ----------------------------------------------------
  // SECTION 11: EXPLORE & DISCOVERY FEED
  // ----------------------------------------------------
  console.log('\n--- 11. EXPLORE & DISCOVERY FEED ---');

  // 11.1 Explore feed returns all 5 required discovery sections
  const expRes = await fetch(`${BASE_URL}/api/explore`);
  const exp = (await expRes.json()) as any;
  assert('EXPLORE', 'Explore feed includes trending videos', Array.isArray(exp.trending) && exp.trending.length > 0);
  assert('EXPLORE', 'Explore feed includes new uploads', Array.isArray(exp.newUploads) && exp.newUploads.length > 0);
  assert('EXPLORE', 'Explore feed includes popular categories', Array.isArray(exp.popularCategories) && exp.popularCategories.length > 0);
  assert('EXPLORE', 'Explore feed includes recommended creators', Array.isArray(exp.recommendedCreators) && exp.recommendedCreators.length > 0);
  assert('EXPLORE', 'Explore feed includes recommended videos', Array.isArray(exp.recommendedVideos) && exp.recommendedVideos.length > 0);

  // Clean up test videos to restore clean state
  await fetch(`${BASE_URL}/api/videos/${publicVideo.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  await fetch(`${BASE_URL}/api/videos/${privateVideo.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` }
  });
  await fetch(`${BASE_URL}/api/videos/${draftVideo.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` }
  });

  // ----------------------------------------------------
  // SUMMARY
  // ----------------------------------------------------
  console.log('\n====================================================');
  console.log('SEARCH & DISCOVERY TEST RESULTS SUMMARY');
  console.log('====================================================');
  console.log(`Total tests: ${passed + failed}`);
  console.log(`Passed:      ${passed}`);
  console.log(`Failed:      ${failed}`);

  if (failed === 0) {
    console.log('ALL SEARCH, DISCOVERY & RECOMMENDATION TESTS PASSED SUCCESSFULLY!\n');
    process.exit(0);
  } else {
    console.error(`FAILED: ${failed} assertion(s) failed.\n`);
    process.exit(1);
  }
}

runSearchDiscoveryTests().catch((err) => {
  console.error('Fatal error during search & discovery test execution:', err);
  process.exit(1);
});
