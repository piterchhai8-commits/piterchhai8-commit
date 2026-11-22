/**
 * CHENLLA STEP 24.1: FOCUSED UPLOADS_DIR & VIDEO/THUMBNAIL DELETION TEST
 * Verifies:
 * 1. Default UPLOADS_DIR resolution remains intact when UPLOADS_DIR env var is unset.
 * 2. Custom UPLOADS_DIR resolves VIDEOS_DIR & THUMBNAILS_DIR inside the configured directory.
 * 3. dbService.deleteVideo() removes the physical video file from custom VIDEOS_DIR.
 * 4. dbService.deleteVideo() removes the physical thumbnail file from custom THUMBNAILS_DIR.
 * 5. Missing physical video/thumbnail files do not crash dbService.deleteVideo().
 * 6. Traversal URLs (../) and symlinks pointing outside VIDEOS_DIR/THUMBNAILS_DIR cannot delete external files.
 * 7. Database cascade cleanup (comments, likes, playlists, watchHistory, reports, saved/watchLater) remains unchanged.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawnSync } from 'child_process';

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

function runChildVerification(envOverrides: Record<string, string | undefined>, inlineScript: string) {
  const cleanEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined) cleanEnv[k] = v;
  }
  for (const [k, v] of Object.entries(envOverrides)) {
    if (v === undefined) delete cleanEnv[k];
    else cleanEnv[k] = v;
  }

  return spawnSync('npx', ['tsx', '-e', inlineScript], {
    cwd: process.cwd(),
    env: cleanEnv,
    encoding: 'utf-8'
  });
}

async function run() {
  console.log('================================================================');
  console.log('CHENLLA STEP 24.1: UPLOADS_DIR DELETION & PATH SAFETY TEST');
  console.log('Brand: CHENLLA ("Watch. Create. Share.")');
  console.log('================================================================');

  const origDbPath = path.join(process.cwd(), 'data', 'chenlla_db.json');
  const origDbHashBefore = fs.existsSync(origDbPath) ? sha256File(origDbPath) : '';

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chenlla-uploads-dir-test-'));

  try {
    // -------------------------------------------------------------
    // 1. DEFAULT UPLOADS_DIR RESOLUTION (ENV UNSET)
    // -------------------------------------------------------------
    console.log('\n--- 1. DEFAULT UPLOADS_DIR RESOLUTION ---');
    const defaultCheck = runChildVerification(
      { UPLOADS_DIR: undefined, DATA_DIR: path.join(tmpRoot, 'default_data') },
      `
        import path from 'path';
        import { UPLOADS_DIR, VIDEOS_DIR, THUMBNAILS_DIR, IMAGES_DIR } from './server/storage';
        const expectedRoot = path.join(process.cwd(), 'uploads');
        console.log(JSON.stringify({
          uploadsOk: UPLOADS_DIR === expectedRoot,
          videosOk: VIDEOS_DIR === path.join(expectedRoot, 'videos'),
          thumbsOk: THUMBNAILS_DIR === path.join(expectedRoot, 'thumbnails'),
          imagesOk: IMAGES_DIR === path.join(expectedRoot, 'images')
        }));
      `
    );
    assert(defaultCheck.status === 0, 'Default UPLOADS_DIR inspection process exited 0');
    const defaultOut = JSON.parse(defaultCheck.stdout.trim().split('\n').pop() || '{}');
    assert(defaultOut.uploadsOk === true, 'Default UPLOADS_DIR resolves to <cwd>/uploads when env is unset');
    assert(defaultOut.videosOk === true, 'Default VIDEOS_DIR resolves to <cwd>/uploads/videos');
    assert(defaultOut.thumbsOk === true, 'Default THUMBNAILS_DIR resolves to <cwd>/uploads/thumbnails');
    assert(defaultOut.imagesOk === true, 'Default IMAGES_DIR resolves to <cwd>/uploads/images');

    // -------------------------------------------------------------
    // 2-7. CUSTOM UPLOADS_DIR, DELETION, MISSING FILES, TRAVERSAL & CASCADE
    // -------------------------------------------------------------
    console.log('\n--- 2. CUSTOM UPLOADS_DIR DELETION & ISOLATION SUITE ---');
    const customDataDir = path.join(tmpRoot, 'render_disk', 'data');
    const customUploadsDir = path.join(tmpRoot, 'render_disk', 'uploads');
    const outsideDir = path.join(tmpRoot, 'outside_sensitive');
    fs.mkdirSync(customDataDir, { recursive: true });
    fs.mkdirSync(customUploadsDir, { recursive: true });
    fs.mkdirSync(outsideDir, { recursive: true });

    const outsideSecretVideo = path.join(outsideDir, 'outside_secret.mp4');
    const outsideSecretThumb = path.join(outsideDir, 'outside_thumb.jpg');
    const outsideSymlinkTarget = path.join(outsideDir, 'symlink_target.mp4');
    fs.writeFileSync(outsideSecretVideo, 'DO_NOT_DELETE_OUTSIDE_VIDEO');
    fs.writeFileSync(outsideSecretThumb, 'DO_NOT_DELETE_OUTSIDE_THUMB');
    fs.writeFileSync(outsideSymlinkTarget, 'DO_NOT_DELETE_SYMLINK_TARGET');

    const childTestScript = `
      import fs from 'fs';
      import path from 'path';
      import { initDB, dbService } from './server/db';
      import { initStorage, UPLOADS_DIR, VIDEOS_DIR, THUMBNAILS_DIR } from './server/storage';

      initStorage();
      initDB();

      const customUploads = process.env.UPLOADS_DIR!;
      const outsideSecretVideo = ${JSON.stringify(outsideSecretVideo)};
      const outsideSecretThumb = ${JSON.stringify(outsideSecretThumb)};
      const outsideSymlinkTarget = ${JSON.stringify(outsideSymlinkTarget)};

      const results: Record<string, boolean> = {};
      results.customUploadsResolved = path.resolve(UPLOADS_DIR) === path.resolve(customUploads);
      results.customVideosResolved = path.resolve(VIDEOS_DIR) === path.resolve(customUploads, 'videos');
      results.customThumbsResolved = path.resolve(THUMBNAILS_DIR) === path.resolve(customUploads, 'thumbnails');

      // Case A: Custom UPLOADS_DIR deletion + DB cascade cleanup
      const vidFileA = path.join(VIDEOS_DIR, 'custom_video_a.mp4');
      const thumbFileA = path.join(THUMBNAILS_DIR, 'custom_thumb_a.jpg');
      fs.writeFileSync(vidFileA, 'custom-video-bytes');
      fs.writeFileSync(thumbFileA, 'custom-thumb-bytes');

      const createdA = dbService.createVideo({
        id: 'vid_custom_a',
        creatorId: 'usr_admin',
        title: 'Custom UPLOADS_DIR Video A',
        description: 'Fixture A',
        category: 'Technology',
        tags: ['CHENLLA'],
        duration: '01:00',
        durationSec: 60,
        views: 10,
        uploadDate: 'Just now',
        likes: 0,
        dislikes: 0,
        videoUrl: '/api/storage/videos/custom_video_a.mp4',
        thumbnail: '/uploads/thumbnails/custom_thumb_a.jpg',
        thumbnailUrl: '/uploads/thumbnails/custom_thumb_a.jpg',
        creator: {
          id: 'usr_admin', name: 'CHENLLA Studio', handle: 'chenlla',
          avatar: '', verified: true, followers: 100, following: 1,
          bio: '', category: 'Tech', totalViews: 0, videosCount: 1, isFollowed: false
        },
        visibility: 'public',
        status: 'published',
        moderationStatus: 'active',
        commentsCount: 0,
        comments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      } as any);

      // Attach cascade records: comment, like, playlist, history, saved, watchLater, report
      dbService.addComment('vid_custom_a', 'usr_admin', 'Cascade comment');
      dbService.toggleLike('usr_admin', 'vid_custom_a');
      const pl = dbService.createPlaylist('usr_admin', { title: 'Cascade Playlist' });
      dbService.addVideoToPlaylist(pl.id, 'vid_custom_a', 'usr_admin');
      dbService.recordWatchProgress('usr_admin', 'vid_custom_a', {
        progressPercent: 25,
        lastPositionSec: 15,
        durationSec: 60
      });
      dbService.toggleSaveVideo('usr_admin', 'vid_custom_a');
      dbService.toggleWatchLater('usr_admin', 'vid_custom_a');
      const rep = dbService.createReport({
        reporterId: 'usr_admin', reporterName: 'CHENLLA Studio',
        targetType: 'video', videoId: 'vid_custom_a', reason: 'Spam'
      });

      const deletedA = dbService.deleteVideo('vid_custom_a');
      const userAfterA = dbService.getUserById('usr_admin')!;
      const plAfterA = dbService.getPlaylistById(pl.id, 'usr_admin')!;
      const commentsAfterA = dbService.getCommentsForVideo('vid_custom_a') as any[];
      const historyAfterA = dbService.getUserWatchHistory('usr_admin') as any[];
      const reportsAfterA = (dbService.getReports() as { reports: any[] }).reports;
      const repAfterA = reportsAfterA.find((r: any) => r.id === rep.id);

      results.deletedAReturnsTrue = deletedA === true && !!createdA;
      results.videoRemovedFromCustomDir = !fs.existsSync(vidFileA);
      results.thumbRemovedFromCustomDir = !fs.existsSync(thumbFileA);
      results.videoRemovedFromDb = !dbService.getVideoById('vid_custom_a');
      results.cascadeCommentsCleared = commentsAfterA.length === 0;
      results.cascadePlaylistCleared = !(plAfterA.videos || []).some((v: any) => v.id === 'vid_custom_a');
      results.cascadeHistoryCleared = !historyAfterA.some((h: any) => h.videoId === 'vid_custom_a');
      results.cascadeSavedCleared = !(userAfterA.savedVideoIds || []).includes('vid_custom_a');
      results.cascadeWatchLaterCleared = !(userAfterA.watchLaterVideoIds || []).includes('vid_custom_a');
      results.cascadeReportResolved = repAfterA?.status === 'resolved';

      // Case B: Missing physical files do not crash deletion
      dbService.createVideo({
        id: 'vid_missing_files',
        creatorId: 'usr_admin',
        title: 'Missing Files Video',
        description: 'Fixture B',
        category: 'Technology',
        tags: ['CHENLLA'],
        duration: '01:00',
        durationSec: 60,
        views: 0,
        uploadDate: 'Just now',
        likes: 0,
        dislikes: 0,
        videoUrl: '/api/storage/videos/does_not_exist_999.mp4',
        thumbnail: '/uploads/thumbnails/does_not_exist_999.jpg',
        thumbnailUrl: '/uploads/thumbnails/does_not_exist_999.jpg',
        creator: {
          id: 'usr_admin', name: 'CHENLLA Studio', handle: 'chenlla',
          avatar: '', verified: true, followers: 100, following: 1,
          bio: '', category: 'Tech', totalViews: 0, videosCount: 1, isFollowed: false
        },
        visibility: 'public',
        status: 'published',
        moderationStatus: 'active',
        commentsCount: 0,
        comments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      } as any);
      const deletedMissing = dbService.deleteVideo('vid_missing_files');
      results.missingFilesHandledSafely = deletedMissing === true && !dbService.getVideoById('vid_missing_files');

      // Case C: Path traversal attempt cannot delete files outside VIDEOS_DIR / THUMBNAILS_DIR
      const relVidTraversal = path.relative(VIDEOS_DIR, outsideSecretVideo).split(path.sep).join('/');
      const relThumbTraversal = path.relative(THUMBNAILS_DIR, outsideSecretThumb).split(path.sep).join('/');
      dbService.createVideo({
        id: 'vid_traversal_guard',
        creatorId: 'usr_admin',
        title: 'Traversal Guard Video',
        description: 'Fixture C',
        category: 'Technology',
        tags: ['CHENLLA'],
        duration: '01:00',
        durationSec: 60,
        views: 0,
        uploadDate: 'Just now',
        likes: 0,
        dislikes: 0,
        videoUrl: '/api/storage/videos/' + relVidTraversal,
        thumbnail: '/uploads/thumbnails/' + relThumbTraversal,
        thumbnailUrl: '/uploads/thumbnails/' + relThumbTraversal,
        creator: {
          id: 'usr_admin', name: 'CHENLLA Studio', handle: 'chenlla',
          avatar: '', verified: true, followers: 100, following: 1,
          bio: '', category: 'Tech', totalViews: 0, videosCount: 1, isFollowed: false
        },
        visibility: 'public',
        status: 'published',
        moderationStatus: 'active',
        commentsCount: 0,
        comments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      } as any);
      const deletedTraversal = dbService.deleteVideo('vid_traversal_guard');
      results.traversalDbRecordDeleted = deletedTraversal === true && !dbService.getVideoById('vid_traversal_guard');
      results.traversalDidNotDeleteOutsideVideo = fs.existsSync(outsideSecretVideo);
      results.traversalDidNotDeleteOutsideThumb = fs.existsSync(outsideSecretThumb);

      // Case D: Symlink inside VIDEOS_DIR pointing outside VIDEOS_DIR cannot delete external target
      const symlinkPath = path.join(VIDEOS_DIR, 'escape_symlink.mp4');
      fs.symlinkSync(outsideSymlinkTarget, symlinkPath);
      dbService.createVideo({
        id: 'vid_symlink_guard',
        creatorId: 'usr_admin',
        title: 'Symlink Guard Video',
        description: 'Fixture D',
        category: 'Technology',
        tags: ['CHENLLA'],
        duration: '01:00',
        durationSec: 60,
        views: 0,
        uploadDate: 'Just now',
        likes: 0,
        dislikes: 0,
        videoUrl: '/api/storage/videos/escape_symlink.mp4',
        thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475',
        thumbnailUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475',
        creator: {
          id: 'usr_admin', name: 'CHENLLA Studio', handle: 'chenlla',
          avatar: '', verified: true, followers: 100, following: 1,
          bio: '', category: 'Tech', totalViews: 0, videosCount: 1, isFollowed: false
        },
        visibility: 'public',
        status: 'published',
        moderationStatus: 'active',
        commentsCount: 0,
        comments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      } as any);
      const deletedSymlink = dbService.deleteVideo('vid_symlink_guard');
      results.symlinkDbRecordDeleted = deletedSymlink === true && !dbService.getVideoById('vid_symlink_guard');
      results.symlinkTargetUntouched = fs.existsSync(outsideSymlinkTarget);

      console.log('RESULT_JSON:' + JSON.stringify(results));
    `;

    const customCheck = runChildVerification(
      {
        DATA_DIR: customDataDir,
        UPLOADS_DIR: customUploadsDir,
        DATABASE_TYPE: 'json',
        STORAGE_PROVIDER: 'local'
      },
      childTestScript
    );

    if (customCheck.status !== 0) {
      console.error(customCheck.stderr);
    }
    assert(customCheck.status === 0, 'Isolated custom UPLOADS_DIR test process exited 0');

    const resultLine = customCheck.stdout.split('\n').find(l => l.startsWith('RESULT_JSON:')) || '';
    const results = JSON.parse(resultLine.replace('RESULT_JSON:', '') || '{}');

    assert(results.customUploadsResolved === true, 'Custom UPLOADS_DIR env var respected cleanly');
    assert(results.customVideosResolved === true, 'Custom VIDEOS_DIR resolves inside custom UPLOADS_DIR');
    assert(results.customThumbsResolved === true, 'Custom THUMBNAILS_DIR resolves inside custom UPLOADS_DIR');
    assert(results.deletedAReturnsTrue === true, 'dbService.deleteVideo() succeeds cleanly for custom upload fixture');
    assert(results.videoRemovedFromCustomDir === true, 'Video deletion removes physical video file from custom VIDEOS_DIR');
    assert(results.thumbRemovedFromCustomDir === true, 'Video deletion removes physical thumbnail file from custom THUMBNAILS_DIR');
    assert(results.videoRemovedFromDb === true, 'Database video record deleted cleanly');
    assert(results.cascadeCommentsCleared === true, 'Cascade cleanup removes comments for deleted video');
    assert(results.cascadePlaylistCleared === true, 'Cascade cleanup removes video from playlists');
    assert(results.cascadeHistoryCleared === true, 'Cascade cleanup removes video from watch history');
    assert(results.cascadeSavedCleared === true, 'Cascade cleanup removes video from savedVideoIds');
    assert(results.cascadeWatchLaterCleared === true, 'Cascade cleanup removes video from watchLaterVideoIds');
    assert(results.cascadeReportResolved === true, 'Cascade cleanup marks video reports as resolved');
    assert(results.missingFilesHandledSafely === true, 'Missing physical video and thumbnail files do not crash deletion');
    assert(results.traversalDbRecordDeleted === true, 'Traversal fixture DB cleanup succeeds');
    assert(results.traversalDidNotDeleteOutsideVideo === true, 'Path traversal URL cannot delete video file outside VIDEOS_DIR');
    assert(results.traversalDidNotDeleteOutsideThumb === true, 'Path traversal URL cannot delete thumbnail file outside THUMBNAILS_DIR');
    assert(results.symlinkDbRecordDeleted === true, 'Symlink guard fixture DB cleanup succeeds');
    assert(results.symlinkTargetUntouched === true, 'Symlink pointing outside VIDEOS_DIR cannot delete external file');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  const origDbHashAfter = fs.existsSync(origDbPath) ? sha256File(origDbPath) : '';
  assert(origDbHashBefore === origDbHashAfter, 'Original data/chenlla_db.json remained 100% unmodified (identical SHA-256)');

  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passed} / ${passed + failed} Passed (${failed} Failed)`);
  console.log('================================================================');
  if (failed > 0) process.exit(1);
}

run().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
