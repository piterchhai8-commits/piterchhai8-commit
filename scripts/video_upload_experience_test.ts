/**
 * CHENLLA — VIDEO UPLOAD EXPERIENCE TEST SUITE
 * Covers:
 * A. Video preview validation, HTML5 attributes, formatting, and object URL cleanup
 * B. Custom thumbnail validation (JPG/JPEG/PNG/WebP), rejection, priority, replacement, removal
 * C. Real backend upload integration, storage persistence across restart, private/unlisted visibility, failed cleanup
 * D. Mobile responsive modal & gallery structure verification
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn, ChildProcess } from 'child_process';
import {
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  GeneratedVideoFrame,
  formatFileSizeMB,
  formatMediaDuration,
  resolveEffectiveThumbnail,
  validateThumbnailFile,
  validateVideoFile
} from '../src/utils/uploadMedia';

let passed = 0;
let failed = 0;

function assert(category: string, name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`  [PASS] [${category}] ${name}`);
    passed++;
  } else {
    console.error(`  [FAIL] [${category}] ${name}${detail ? ` -> ${detail}` : ''}`);
    failed++;
  }
}

async function waitForServer(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server at ${url} did not become ready within ${timeoutMs}ms`);
}

function buildValidMp4Buffer(size = 2048): Buffer {
  const buf = Buffer.alloc(size, 0x00);
  buf.writeUInt32BE(24, 0);
  buf.write('ftyp', 4, 'ascii');
  buf.write('isom', 8, 'ascii');
  return buf;
}

function buildValidJpegBuffer(size = 256): Buffer {
  const buf = Buffer.alloc(size, 0x11);
  buf[0] = 0xff;
  buf[1] = 0xd8;
  buf[2] = 0xff;
  buf[3] = 0xe0;
  return buf;
}

function buildValidPngBuffer(size = 256): Buffer {
  const buf = Buffer.alloc(size, 0x22);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  sig.forEach((b, i) => {
    buf[i] = b;
  });
  return buf;
}

function buildValidWebpBuffer(size = 256): Buffer {
  const buf = Buffer.alloc(size, 0x33);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(size - 8, 4);
  buf.write('WEBP', 8, 'ascii');
  return buf;
}

function spawnIsolatedServer(port: number, dataDir: string, uploadsDir: string, extraEnv: Record<string, string> = {}): ChildProcess {
  const cleanEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) cleanEnv[k] = v;
  }
  const tsxBin = path.resolve(process.cwd(), 'node_modules/.bin/tsx');
  return spawn(tsxBin, ['server.ts'], {
    cwd: process.cwd(),
    detached: true,
    env: {
      ...cleanEnv,
      NODE_ENV: 'development',
      PORT: String(port),
      DEFAULT_APP_PORT: String(port),
      DATA_DIR: dataDir,
      UPLOADS_DIR: uploadsDir,
      DATABASE_TYPE: 'json',
      STORAGE_PROVIDER: 'local',
      ...extraEnv
    },
    stdio: 'ignore'
  });
}

async function stopIsolatedServer(proc: ChildProcess | null): Promise<void> {
  if (!proc || proc.pid === undefined) return;
  try {
    process.kill(-proc.pid, 'SIGTERM');
  } catch {
    try {
      proc.kill('SIGTERM');
    } catch {}
  }
  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    proc.once('exit', done);
    setTimeout(() => {
      if (!settled && proc.pid !== undefined) {
        try {
          process.kill(-proc.pid, 'SIGKILL');
        } catch {
          try {
            proc.kill('SIGKILL');
          } catch {}
        }
      }
      done();
    }, 1000);
  });
}

async function runTests() {
  console.log('================================================================');
  console.log('CHENLLA — VIDEO UPLOAD EXPERIENCE & MOBILE THUMBNAIL TEST SUITE');
  console.log('================================================================\n');

  const modalSource = fs.readFileSync(path.resolve(process.cwd(), 'src/components/UploadModal.tsx'), 'utf-8');

  // ------------------------------------------------------------------
  // A. VIDEO PREVIEW VALIDATION, RENDERING CONTRACT & URL LIFECYCLE
  // ------------------------------------------------------------------
  console.log('--- A. VIDEO PREVIEW ---');

  assert('Video Preview', 'Accepts valid MP4 file', validateVideoFile({ name: 'clip.mp4', type: 'video/mp4', size: 1024 * 1024 }).valid);
  assert('Video Preview', 'Accepts valid WebM file', validateVideoFile({ name: 'clip.webm', type: 'video/webm', size: 1024 * 1024 }).valid);
  assert('Video Preview', 'Accepts valid MOV file (iOS)', validateVideoFile({ name: 'IMG_0123.MOV', type: 'video/quicktime', size: 2 * 1024 * 1024 }).valid);
  assert('Video Preview', 'Rejects empty video file', !validateVideoFile({ name: 'empty.mp4', type: 'video/mp4', size: 0 }).valid);
  assert('Video Preview', 'Rejects non-video file (image/png)', !validateVideoFile({ name: 'photo.png', type: 'image/png', size: 10000 }).valid);
  assert('Video Preview', 'Rejects oversized video (> 500MB)', !validateVideoFile({ name: 'huge.mp4', type: 'video/mp4', size: MAX_VIDEO_SIZE_BYTES + 1 }).valid);
  assert('Video Preview', 'Formats duration cleanly (85s -> 1:25)', formatMediaDuration(85) === '1:25');
  assert('Video Preview', 'Formats size cleanly (5MB -> 5.0 MB)', formatFileSizeMB(5 * 1024 * 1024) === '5.0 MB');

  assert('Video Preview', 'UploadModal renders HTML5 <video> with local object URL src', /<video[\s\S]*src=\{videoPreviewUrl\}/.test(modalSource));
  assert('Video Preview', 'UploadModal <video> enables native controls, playsInline, preload="metadata"', /<video[\s\S]*controls[\s\S]*playsInline[\s\S]*preload="metadata"/.test(modalSource));
  assert('Video Preview', 'UploadModal <video> uses object-contain and responsive max-h-[320px]', /<video[\s\S]*className="[^"]*w-full[^"]*max-h-\[320px\][^"]*object-contain/.test(modalSource));
  assert('Video Preview', 'UploadModal creates video preview URL via URL.createObjectURL', /setVideoPreviewUrl\(objectUrl\)/.test(modalSource));
  assert('Video Preview', 'UploadModal includes Play/Pause quick button', /togglePlayPreview/.test(modalSource));
  assert('Video Preview', 'UploadModal includes video loading & preview error states', /videoPreviewLoading/.test(modalSource) && /videoPreviewError/.test(modalSource));
  assert('Video Preview', 'UploadModal supports video replacement & removal', /changeVideoInputRef/.test(modalSource) && /handleClearVideo/.test(modalSource));
  assert('Video Preview', 'UploadModal revokes videoPreviewUrl on change, unmount, and close', /URL\.revokeObjectURL\(videoPreviewUrl\)/.test(modalSource));

  // ------------------------------------------------------------------
  // B. CUSTOM THUMBNAIL SELECTION, VALIDATION & PRIORITY
  // ------------------------------------------------------------------
  console.log('\n--- B. CUSTOM THUMBNAIL ---');

  assert('Custom Thumbnail', 'Accepts JPG image', validateThumbnailFile({ name: 'cover.jpg', type: 'image/jpeg', size: 500_000 }).valid);
  assert('Custom Thumbnail', 'Accepts JPEG image', validateThumbnailFile({ name: 'cover.jpeg', type: 'image/jpeg', size: 500_000 }).valid);
  assert('Custom Thumbnail', 'Accepts PNG image', validateThumbnailFile({ name: 'cover.png', type: 'image/png', size: 500_000 }).valid);
  assert('Custom Thumbnail', 'Accepts WebP image', validateThumbnailFile({ name: 'cover.webp', type: 'image/webp', size: 500_000 }).valid);
  assert('Custom Thumbnail', 'Rejects unsupported GIF image', !validateThumbnailFile({ name: 'anim.gif', type: 'image/gif', size: 50_000 }).valid);
  assert('Custom Thumbnail', 'Rejects unsupported SVG image', !validateThumbnailFile({ name: 'vector.svg', type: 'image/svg+xml', size: 10_000 }).valid);
  assert('Custom Thumbnail', 'Rejects non-image file (HTML/PDF)', !validateThumbnailFile({ name: 'doc.pdf', type: 'application/pdf', size: 10_000 }).valid);
  assert('Custom Thumbnail', 'Rejects oversized thumbnail (> 10MB)', !validateThumbnailFile({ name: 'huge.jpg', type: 'image/jpeg', size: MAX_THUMBNAIL_SIZE_BYTES + 1 }).valid);

  // Priority tests using resolveEffectiveThumbnail
  const fakeFrameFile = { name: 'frame_1.jpg', type: 'image/jpeg', size: 1024 } as unknown as File;
  const fakeCustomFile = { name: 'phone_photo.png', type: 'image/png', size: 2048 } as unknown as File;
  const mockGeneratedFrames: GeneratedVideoFrame[] = [
    { id: 'frame_1', label: 'Generated Frame 1', timestampSec: 2, previewUrl: 'blob:frame-1', file: fakeFrameFile },
    { id: 'frame_2', label: 'Generated Frame 2', timestampSec: 6, previewUrl: 'blob:frame-2', file: fakeFrameFile }
  ];

  const resolvedCustom = resolveEffectiveThumbnail({
    customFile: fakeCustomFile,
    customPreviewUrl: 'blob:custom-photo',
    generatedFrames: mockGeneratedFrames,
    selectedFrameId: 'frame_1',
    presetThumbnailUrl: 'https://example.com/preset.jpg'
  });
  assert(
    'Custom Thumbnail',
    'Custom thumbnail takes priority over generated frames & presets',
    resolvedCustom.source === 'custom' &&
      resolvedCustom.badgeLabel === 'Custom Thumbnail' &&
      resolvedCustom.previewUrl === 'blob:custom-photo' &&
      resolvedCustom.uploadFile === fakeCustomFile
  );

  const resolvedGeneratedAfterRemoval = resolveEffectiveThumbnail({
    customFile: null,
    customPreviewUrl: '',
    generatedFrames: mockGeneratedFrames,
    selectedFrameId: 'frame_2',
    presetThumbnailUrl: 'https://example.com/preset.jpg'
  });
  assert(
    'Custom Thumbnail',
    'Removing custom thumbnail returns cleanly to selected generated video frame',
    resolvedGeneratedAfterRemoval.source === 'generated' &&
      resolvedGeneratedAfterRemoval.badgeLabel === 'Generated Frame 2' &&
      resolvedGeneratedAfterRemoval.previewUrl === 'blob:frame-2'
  );

  const resolvedPresetFallback = resolveEffectiveThumbnail({
    customFile: null,
    customPreviewUrl: '',
    generatedFrames: [],
    selectedFrameId: null,
    presetThumbnailUrl: 'https://example.com/preset.jpg'
  });
  assert(
    'Custom Thumbnail',
    'Falls back cleanly to preset thumbnail when no custom or generated frames exist',
    resolvedPresetFallback.source === 'preset' && resolvedPresetFallback.presetUrl === 'https://example.com/preset.jpg'
  );

  assert('Custom Thumbnail', 'UploadModal renders mobile-friendly thumbnail input accepting JPG/PNG/WebP', /accept="image\/jpeg,image\/png,image\/webp"/.test(modalSource));
  assert('Custom Thumbnail', 'UploadModal supports Choose From Phone button & Replace/Remove controls', /choose-thumbnail-btn/.test(modalSource) && /handleRemoveCustomThumbnail/.test(modalSource) && /\+ Choose From Phone/.test(modalSource));
  assert('Custom Thumbnail', 'UploadModal revokes customThumbnailPreviewUrl and generated frame URLs', /URL\.revokeObjectURL\(customThumbnailPreviewUrl\)/.test(modalSource) && /revokeGeneratedFrameUrls\(generatedFrames\)/.test(modalSource));

  // ------------------------------------------------------------------
  // C. BACKEND & STORAGE INTEGRATION (ISOLATED EPHEMERAL SERVER)
  // ------------------------------------------------------------------
  console.log('\n--- C. BACKEND & STORAGE INTEGRATION ---');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chenlla-upload-exp-'));
  const tmpDataDir = path.join(tmpRoot, 'data');
  const tmpUploadsDir = path.join(tmpRoot, 'uploads');
  fs.mkdirSync(tmpDataDir, { recursive: true });
  fs.mkdirSync(tmpUploadsDir, { recursive: true });

  const port = 3199;
  const baseUrl = `http://127.0.0.1:${port}`;
  let serverProc: ChildProcess | null = null;

  try {
    serverProc = spawnIsolatedServer(port, tmpDataDir, tmpUploadsDir, { MAX_THUMBNAIL_SIZE_MB: '1' });
    await waitForServer(baseUrl);

    // Register & promote a creator + a second viewer for visibility tests
    const creatorEmail = `creator_uexp_${Date.now()}@chenlla.test`;
    const regCreator = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Mobile Creator', email: creatorEmail, password: 'Password123!', handle: `mcreator_${Date.now()}`, role: 'creator' })
    });
    const creatorData = (await regCreator.json()) as any;
    const creatorToken = creatorData.token;
    assert('Backend', 'Creator registration succeeds for isolated upload integration tests', regCreator.status === 201 && !!creatorToken);

    const viewerRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Other Viewer', email: `viewer_uexp_${Date.now()}@chenlla.test`, password: 'Password123!', handle: `oviewer_${Date.now()}` })
    });
    const viewerData = (await viewerRes.json()) as any;
    const viewerToken = viewerData.token;

    // C1. Upload video with custom PNG thumbnail
    const fdPng = new FormData();
    fdPng.append('video', new Blob([new Uint8Array(buildValidMp4Buffer(4096))], { type: 'video/mp4' }), 'mobile_clip.mp4');
    fdPng.append('thumbnail', new Blob([new Uint8Array(buildValidPngBuffer(512))], { type: 'image/png' }), 'phone_cover.png');
    fdPng.append('title', 'Custom PNG Thumbnail Video');
    fdPng.append('visibility', 'public');

    const upPngRes = await fetch(`${baseUrl}/api/videos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creatorToken}` },
      body: fdPng
    });
    const upPngData = (await upPngRes.json()) as any;
    const pngVideoId = upPngData.video?.id;
    const pngThumbUrl = upPngData.video?.thumbnailUrl;

    assert(
      'Backend',
      'Video upload with custom PNG thumbnail stores /uploads/thumbnails/... reference',
      upPngRes.status === 201 &&
        typeof pngThumbUrl === 'string' &&
        pngThumbUrl.startsWith('/uploads/thumbnails/') &&
        upPngData.video?.thumbnail === pngThumbUrl
    );

    const fetchedPngThumb = await fetch(`${baseUrl}${pngThumbUrl}`);
    assert('Backend', 'Uploaded PNG thumbnail is immediately served by local storage', fetchedPngThumb.status === 200);

    // C2. Upload video with custom WebP thumbnail + private visibility check
    const fdWebp = new FormData();
    fdWebp.append('video', new Blob([new Uint8Array(buildValidMp4Buffer(4096))], { type: 'video/mp4' }), 'private_clip.mp4');
    fdWebp.append('thumbnail', new Blob([new Uint8Array(buildValidWebpBuffer(512))], { type: 'image/webp' }), 'phone_cover.webp');
    fdWebp.append('title', 'Private WebP Thumbnail Video');
    fdWebp.append('visibility', 'private');

    const upWebpRes = await fetch(`${baseUrl}/api/videos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creatorToken}` },
      body: fdWebp
    });
    const upWebpData = (await upWebpRes.json()) as any;
    const privateVideoId = upWebpData.video?.id;
    assert(
      'Backend',
      'Private video upload with custom WebP thumbnail succeeds',
      upWebpRes.status === 201 && upWebpData.video?.visibility === 'private' && upWebpData.video?.thumbnailUrl?.endsWith('.webp')
    );

    // Private video metadata must remain hidden from other users
    const otherPrivateGet = await fetch(`${baseUrl}/api/videos/${privateVideoId}`, {
      headers: { Authorization: `Bearer ${viewerToken}` }
    });
    assert('Backend', 'Private video metadata & thumbnail reference stay hidden from non-owners (403)', otherPrivateGet.status === 403);

    // Owner can still fetch their private video
    const ownerPrivateGet = await fetch(`${baseUrl}/api/videos/${privateVideoId}`, {
      headers: { Authorization: `Bearer ${creatorToken}` }
    });
    assert('Backend', 'Creator owner can access private video & custom thumbnail metadata (200)', ownerPrivateGet.status === 200);

    // C3. Upload with presetThumbnail fallback (existing auto-thumbnail / preset compatibility)
    const fdPreset = new FormData();
    fdPreset.append('video', new Blob([new Uint8Array(buildValidMp4Buffer(4096))], { type: 'video/mp4' }), 'preset_clip.mp4');
    fdPreset.append('title', 'Preset Fallback Video');
    fdPreset.append('presetThumbnail', 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=800');

    const upPresetRes = await fetch(`${baseUrl}/api/videos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creatorToken}` },
      body: fdPreset
    });
    const upPresetData = (await upPresetRes.json()) as any;
    assert(
      'Backend',
      'Existing presetThumbnail fallback workflow preserved when no custom file uploaded',
      upPresetRes.status === 201 && upPresetData.video?.thumbnail === 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=800'
    );

    // C4. Magic-byte rejection & temp file cleanup (disguised HTML saved as .jpg)
    const videosBeforeFail = fs.readdirSync(path.join(tmpUploadsDir, 'videos')).length;
    const thumbsBeforeFail = fs.readdirSync(path.join(tmpUploadsDir, 'thumbnails')).length;

    const fdBadSig = new FormData();
    fdBadSig.append('video', new Blob([new Uint8Array(buildValidMp4Buffer(2048))], { type: 'video/mp4' }), 'good.mp4');
    fdBadSig.append('thumbnail', new Blob(['<html><script>alert(1)</script></html>'], { type: 'image/jpeg' }), 'fake_thumb.jpg');
    fdBadSig.append('title', 'Should Fail Bad Thumb Signature');

    const badSigRes = await fetch(`${baseUrl}/api/videos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creatorToken}` },
      body: fdBadSig
    });
    const videosAfterBadSig = fs.readdirSync(path.join(tmpUploadsDir, 'videos')).length;
    const thumbsAfterBadSig = fs.readdirSync(path.join(tmpUploadsDir, 'thumbnails')).length;

    assert('Backend', 'Disguised HTML thumbnail rejected by server magic-byte validation (400)', badSigRes.status === 400);
    assert(
      'Backend',
      'Failed upload cleans up BOTH temporary video and rejected thumbnail files',
      videosAfterBadSig === videosBeforeFail && thumbsAfterBadSig === thumbsBeforeFail
    );

    // C5. Oversized thumbnail rejection (> 1MB configured via MAX_THUMBNAIL_SIZE_MB=1) & temp cleanup
    const fdOversized = new FormData();
    fdOversized.append('video', new Blob([new Uint8Array(buildValidMp4Buffer(2048))], { type: 'video/mp4' }), 'good2.mp4');
    fdOversized.append('thumbnail', new Blob([new Uint8Array(buildValidJpegBuffer(1200 * 1024))], { type: 'image/jpeg' }), 'oversized_thumb.jpg');
    fdOversized.append('title', 'Should Fail Oversized Thumb');

    const oversizedRes = await fetch(`${baseUrl}/api/videos/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creatorToken}` },
      body: fdOversized
    });
    const videosAfterOversized = fs.readdirSync(path.join(tmpUploadsDir, 'videos')).length;
    const thumbsAfterOversized = fs.readdirSync(path.join(tmpUploadsDir, 'thumbnails')).length;

    assert('Backend', 'Oversized thumbnail exceeds configurable limit and returns 400', oversizedRes.status === 400);
    assert(
      'Backend',
      'Oversized thumbnail failure cleans up temporary video & thumbnail files',
      videosAfterOversized === videosBeforeFail && thumbsAfterOversized === thumbsBeforeFail
    );

    // C6. Server restart persistence check
    await stopIsolatedServer(serverProc);
    serverProc = spawnIsolatedServer(port, tmpDataDir, tmpUploadsDir);
    await waitForServer(baseUrl);

    const persistedVideoRes = await fetch(`${baseUrl}/api/videos/${pngVideoId}`);
    const persistedVideoData = (await persistedVideoRes.json()) as any;
    const persistedThumbFetch = await fetch(`${baseUrl}${pngThumbUrl}`);
    assert(
      'Backend',
      'Video record and custom thumbnail file remain available after server restart',
      persistedVideoRes.status === 200 &&
        persistedVideoData.video?.thumbnail === pngThumbUrl &&
        persistedThumbFetch.status === 200
    );
  } finally {
    await stopIsolatedServer(serverProc);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // ------------------------------------------------------------------
  // D. MOBILE RESPONSIVE BEHAVIOR & ACCESSIBILITY
  // ------------------------------------------------------------------
  console.log('\n--- D. MOBILE RESPONSIVE BEHAVIOR ---');

  assert('Responsive', 'Modal fits mobile viewport height via max-h-[100dvh] and flex-col scroll container', /max-h-\[100dvh\][\s\S]*sm:max-h-\[90dvh\][\s\S]*flex flex-col/.test(modalSource));
  assert('Responsive', 'Modal respects mobile safe-area insets (top & bottom)', /env\(safe-area-inset-top\)/.test(modalSource) && /env\(safe-area-inset-bottom\)/.test(modalSource));
  assert('Responsive', 'Modal content scrolls vertically inside viewport (flex-1 min-h-0 overflow-y-auto)', /flex-1 min-h-0 overflow-y-auto/.test(modalSource));
  assert('Responsive', 'Thumbnail gallery supports horizontal scrolling (overflow-x-auto)', /data-testid="thumbnail-gallery-scroll"[\s\S]*overflow-x-auto/.test(modalSource));
  assert('Responsive', 'Choose Thumbnail button has comfortable mobile tap target (min-h-[40px])', /id="choose-thumbnail-btn"[\s\S]*min-h-\[40px\]/.test(modalSource));
  assert('Responsive', 'Footer action buttons wrap cleanly on narrow 320px screens (flex-wrap)', /flex-wrap items-center justify-between gap-2/.test(modalSource));
  assert('Responsive', 'No unsafe fixed wide pixel widths in UploadModal', !/w-\[[4-9]\d{2}px\]|min-w-\[[3-9]\d{2}px\]/.test(modalSource));

  console.log('\n================================================================');
  console.log(`VIDEO UPLOAD EXPERIENCE RESULTS: ${passed} passed, ${failed} failed`);
  console.log('================================================================');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
