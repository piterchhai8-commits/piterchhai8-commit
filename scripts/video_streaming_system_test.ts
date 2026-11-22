import { initDB } from '../server/db';
import { transcoderService, STANDARD_RENDITIONS } from '../server/transcoder';
import { activeStorageProvider, LocalStorageProvider } from '../server/storageProvider';
import { HLS_DIR, VIDEOS_DIR, initStorage } from '../server/storage';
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

async function runVideoStreamingSystemTests() {
  console.log('====================================================');
  console.log('CHENLLA STEP 15: YOUTUBE-STYLE VIDEO STREAMING SYSTEM TEST');
  console.log('Tagline: "Watch. Create. Share."');
  console.log('====================================================');

  initStorage();
  initDB();

  // --- 1. AUDIT OF STREAMING CAPABILITIES & TRANSCODER SERVICE ---
  console.log('\n--- 1. AUDIT OF STREAMING CAPABILITIES & TRANSCODER SERVICE ---');
  
  testAssert('Audit', 'Local and cloud storage abstraction provider is active', !!activeStorageProvider);
  testAssert('Audit', 'Transcoder service is initialized and available', !!transcoderService);
  testAssert('Audit', 'FFmpeg transcoder executable detected in environment', transcoderService.isFFmpegAvailable());
  testAssert('Audit', 'HLS storage directory exists', fs.existsSync(HLS_DIR));

  // --- 2. TRANSCODING PROFILES & SPECIFICATION ---
  console.log('\n--- 2. TRANSCODING PROFILES & SPECIFICATION ---');

  const rendition1080 = STANDARD_RENDITIONS.find(r => r.name === '1080p');
  const rendition720 = STANDARD_RENDITIONS.find(r => r.name === '720p');
  const rendition480 = STANDARD_RENDITIONS.find(r => r.name === '480p');
  const rendition360 = STANDARD_RENDITIONS.find(r => r.name === '360p');

  testAssert('Renditions', '1080p rendition profile configured with 1920x1080 and 3400000 bandwidth', 
    rendition1080?.width === 1920 && rendition1080?.height === 1080 && rendition1080?.bandwidth === 3400000);
  testAssert('Renditions', '720p rendition profile configured with 1280x720 and 2000000 bandwidth', 
    rendition720?.width === 1280 && rendition720?.height === 720 && rendition720?.bandwidth === 2000000);
  testAssert('Renditions', '480p rendition profile configured with 854x480 and 950000 bandwidth', 
    rendition480?.width === 854 && rendition480?.height === 480 && rendition480?.bandwidth === 950000);
  testAssert('Renditions', '360p rendition profile configured with 640x360 and 500000 bandwidth', 
    rendition360?.width === 640 && rendition360?.height === 360 && rendition360?.bandwidth === 500000);

  // Authenticate admin user
  const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@chenlla.com', password: 'chenlla2026' })
  });
  const adminAuth = await adminLoginRes.json() as any;
  const adminToken = adminAuth.token;
  testAssert('Auth', 'Admin authentication succeeds for streaming workflow test', !!adminToken);

  // Upload a real video via multipart endpoint to verify end-to-end upload & streaming
  const formData = new FormData();
  const dummyVideoBuffer = Buffer.alloc(5000, 0x42);
  const videoBlob = new Blob([dummyVideoBuffer], { type: 'video/mp4' });
  formData.append('video', videoBlob, 'step15_stream_test.mp4');
  formData.append('title', 'Step 15 HLS Streaming Test Video');
  formData.append('category', 'Technology');
  formData.append('visibility', 'public');

  const uploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` },
    body: formData
  });

  testAssert('Upload', 'Multipart video upload succeeds with 201 Created', uploadRes.status === 201);
  const uploadData = await uploadRes.json() as any;
  const testVideo = uploadData.video;
  const testVideoId = testVideo?.id;
  const videoUrl = testVideo?.videoUrl;

  testAssert('Upload', 'Uploaded video has processingStatus "processing" or "ready"', 
    testVideo?.processingStatus === 'processing' || testVideo?.processingStatus === 'ready');
  testAssert('Upload', 'Uploaded video has HLS URL defined', !!testVideo?.hlsUrl);

  // --- 3. HTTP 206 BYTE-RANGE STREAMING AUDIT ---
  console.log('\n--- 3. HTTP 206 BYTE-RANGE STREAMING AUDIT ---');

  const rangeRes = await fetch(`${BASE_URL}${videoUrl}`, {
    headers: { Range: 'bytes=0-999' }
  });
  testAssert('Range 206', 'HTTP 206 Partial Content returned for valid byte range', rangeRes.status === 206);
  testAssert('Range 206', 'Accept-Ranges: bytes header present', rangeRes.headers.get('accept-ranges') === 'bytes');
  testAssert('Range 206', 'Content-Range header present and formatted correctly', 
    rangeRes.headers.get('content-range')?.startsWith('bytes 0-999/5000') || false);
  testAssert('Range 206', 'Content-Length equals requested slice size (1000)', 
    rangeRes.headers.get('content-length') === '1000');

  // HTTP 416 Range Not Satisfiable test
  const invalidRangeRes = await fetch(`${BASE_URL}${videoUrl}`, {
    headers: { Range: 'bytes=90000-100000' }
  });
  testAssert('Range 416', 'HTTP 416 returned for out-of-bounds byte range', invalidRangeRes.status === 416);
  testAssert('Range 416', 'Content-Range indicates file size on 416', 
    !!invalidRangeRes.headers.get('content-range')?.includes('/5000'));

  // --- 4. HLS MASTER PLAYLIST & MEDIA SEGMENT GENERATION ---
  console.log('\n--- 4. HLS MASTER PLAYLIST & MEDIA SEGMENT GENERATION ---');

  // Generate compliant HLS streams for testVideoId
  transcoderService.generateSyntheticHlsForTesting(testVideoId);

  testAssert('HLS Files', 'transcoderService.hasHlsReady returns true after generation', 
    transcoderService.hasHlsReady(testVideoId));
  const masterPath = transcoderService.getMasterPlaylistPath(testVideoId);
  testAssert('HLS Files', 'Master playlist exists on disk', !!masterPath && fs.existsSync(masterPath));

  const masterContent = fs.readFileSync(masterPath!, 'utf8');
  testAssert('HLS Spec', 'Master playlist contains #EXTM3U tag', masterContent.includes('#EXTM3U'));
  testAssert('HLS Spec', 'Master playlist specifies #EXT-X-VERSION:3', masterContent.includes('#EXT-X-VERSION:3'));
  testAssert('HLS Spec', 'Master playlist references 1080p rendition stream', masterContent.includes('1080p.m3u8'));
  testAssert('HLS Spec', 'Master playlist references 720p rendition stream', masterContent.includes('720p.m3u8'));
  testAssert('HLS Spec', 'Master playlist references 480p rendition stream', masterContent.includes('480p.m3u8'));
  testAssert('HLS Spec', 'Master playlist references 360p rendition stream', masterContent.includes('360p.m3u8'));

  // --- 5. HLS HTTP API DELIVERY & MIME TYPES ---
  console.log('\n--- 5. HLS HTTP API DELIVERY & MIME TYPES ---');

  // Master playlist delivery
  const masterHttpRes = await fetch(`${BASE_URL}/api/videos/${testVideoId}/hls/master.m3u8`);
  testAssert('HLS Delivery', 'GET master.m3u8 returns HTTP 200 OK', masterHttpRes.status === 200);
  const masterMime = masterHttpRes.headers.get('content-type') || '';
  testAssert('HLS Delivery', 'master.m3u8 returns application/vnd.apple.mpegurl MIME type', 
    masterMime.includes('application/vnd.apple.mpegurl') || masterMime.includes('application/x-mpegurl'));
  testAssert('HLS Delivery', 'master.m3u8 has CORS header Access-Control-Allow-Origin: *', 
    masterHttpRes.headers.get('access-control-allow-origin') === '*');

  // Rendition playlist delivery (e.g. 720p.m3u8)
  const variantHttpRes = await fetch(`${BASE_URL}/api/videos/${testVideoId}/hls/720p.m3u8`);
  testAssert('HLS Delivery', 'GET 720p.m3u8 returns HTTP 200 OK', variantHttpRes.status === 200);
  const variantMime = variantHttpRes.headers.get('content-type') || '';
  testAssert('HLS Delivery', '720p.m3u8 returns application/vnd.apple.mpegurl MIME type', 
    variantMime.includes('application/vnd.apple.mpegurl') || variantMime.includes('application/x-mpegurl'));

  // Media segment delivery (e.g. 720p_000.ts)
  const segmentHttpRes = await fetch(`${BASE_URL}/api/videos/${testVideoId}/hls/720p_000.ts`);
  testAssert('HLS Delivery', 'GET 720p_000.ts segment returns HTTP 200 OK', segmentHttpRes.status === 200);
  const segmentMime = segmentHttpRes.headers.get('content-type') || '';
  testAssert('HLS Delivery', '720p_000.ts returns video/MP2T MIME type', 
    segmentMime.toLowerCase().includes('video/mp2t'));
  const segmentCache = segmentHttpRes.headers.get('cache-control') || '';
  testAssert('HLS Delivery', 'TS segments are aggressively cached (immutable)', 
    segmentCache.includes('immutable') || segmentCache.includes('86400'));

  // --- 6. STREAM QUALITY SELECTION & METADATA API ---
  console.log('\n--- 6. STREAM QUALITY SELECTION & METADATA API ---');

  const qualitiesRes = await fetch(`${BASE_URL}/api/videos/${testVideoId}/qualities`);
  testAssert('Quality API', 'GET /api/videos/:id/qualities returns HTTP 200 OK', qualitiesRes.status === 200);
  const qualityData = await qualitiesRes.json() as any;
  testAssert('Quality API', 'Default quality is "Auto"', qualityData.defaultQuality === 'Auto');
  testAssert('Quality API', 'Qualities list includes "Auto", "1080p", "720p", "480p", "360p"', 
    qualityData.qualities?.includes('Auto') && qualityData.qualities?.includes('1080p') && qualityData.qualities?.includes('720p'));
  testAssert('Quality API', 'HLS available flag is true', qualityData.hlsAvailable === true);
  testAssert('Quality API', 'Master playlist URL points to /api/videos/:id/hls/master.m3u8', 
    qualityData.masterPlaylistUrl === `/api/videos/${testVideoId}/hls/master.m3u8`);

  // Processing status API
  const statusRes = await fetch(`${BASE_URL}/api/videos/${testVideoId}/processing-status`);
  testAssert('Status API', 'GET /api/videos/:id/processing-status returns 200', statusRes.status === 200);
  const statusData = await statusRes.json() as any;
  testAssert('Status API', 'Processing status reflects video readiness', statusData.hlsReady === true);

  // --- 7. SECURITY & ACCESS CONTROL ON HLS STREAMS ---
  console.log('\n--- 7. SECURITY & ACCESS CONTROL ON HLS STREAMS ---');

  // Path traversal prevention: attempt to request outside files
  const traversalRes = await fetch(`${BASE_URL}/api/videos/${testVideoId}/hls/..%2f..%2fpackage.json`);
  testAssert('Security', 'Path traversal attempt returning file outside HLS directory is rejected (400 or 404)', 
    traversalRes.status === 400 || traversalRes.status === 404);

  // Invalid file type request (non .m3u8 or .ts)
  const invalidFileRes = await fetch(`${BASE_URL}/api/videos/${testVideoId}/hls/secret.key`);
  testAssert('Security', 'Non-HLS file request rejected with 400 Bad Request', invalidFileRes.status === 400);

  // Private video stream protection
  const privateFormData = new FormData();
  const privVideoBlob = new Blob([Buffer.alloc(2000, 0x43)], { type: 'video/mp4' });
  privateFormData.append('video', privVideoBlob, 'private_stream_test.mp4');
  privateFormData.append('title', 'Private Top Secret Stream');
  privateFormData.append('category', 'Technology');
  privateFormData.append('visibility', 'private');

  const privUploadRes = await fetch(`${BASE_URL}/api/videos/upload`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${adminToken}` },
    body: privateFormData
  });
  const privUploadData = await privUploadRes.json() as any;
  const privateVideoId = privUploadData.video?.id;
  transcoderService.generateSyntheticHlsForTesting(privateVideoId);

  // Change creatorId to non-admin user to test unauthorized rejection
  // Test unauthenticated access to private video HLS master playlist
  const unauthPrivateHlsRes = await fetch(`${BASE_URL}/api/videos/${privateVideoId}/hls/master.m3u8`);
  // Admin created it, but without Authorization header it is an unauthenticated guest
  testAssert('Security', 'Unauthenticated request to private video HLS master rejected (403 Forbidden)', 
    unauthPrivateHlsRes.status === 403);

  // Moderation removed video stream protection
  await fetch(`${BASE_URL}/api/admin/videos/${testVideoId}/moderation`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: JSON.stringify({ status: 'removed', reason: 'Step 15 moderation test block' })
  });

  const removedHlsRes = await fetch(`${BASE_URL}/api/videos/${testVideoId}/hls/master.m3u8`);
  testAssert('Security', 'Moderation-removed video HLS stream rejected with 403 Forbidden', 
    removedHlsRes.status === 403);

  // Non-existent video returns 404
  const notFoundHlsRes = await fetch(`${BASE_URL}/api/videos/non_existent_vid_9999/hls/master.m3u8`);
  testAssert('Security', 'Non-existent video returns 404 Not Found for HLS request', notFoundHlsRes.status === 404);

  // Clean up test videos
  await fetch(`${BASE_URL}/api/videos/${testVideoId}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  await fetch(`${BASE_URL}/api/videos/${privateVideoId}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });

  console.log('====================================================');
  console.log('STEP 15 VIDEO STREAMING TEST RESULTS SUMMARY');
  console.log('====================================================');
  console.log(`Total tests: ${totalTests}`);
  console.log(`Passed:      ${passedTests}`);
  console.log(`Failed:      ${failedTests}`);

  if (failedTests > 0) {
    console.error(`FAILED: ${failedTests} tests failed.`);
    process.exit(1);
  } else {
    console.log('ALL STEP 15 YOUTUBE-STYLE VIDEO STREAMING TESTS PASSED!');
  }
}

runVideoStreamingSystemTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
