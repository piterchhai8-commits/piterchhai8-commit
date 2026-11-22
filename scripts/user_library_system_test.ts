import { dbService } from '../server/db';
import bcrypt from 'bcryptjs';

let passed = 0;
let failed = 0;

function assert(condition: boolean, desc: string) {
  if (condition) {
    console.log(`  [PASS] ${desc}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${desc}`);
    failed++;
  }
}

async function runTests() {
  console.log('====================================================');
  console.log('CHENLLA STEP 9: USER ACCOUNT, LIBRARY & PLAYLIST SYSTEM TEST');
  console.log('====================================================');

  // --- 1. USER ACCOUNT SETTINGS & VALIDATION ---
  console.log('\n--- 1. USER ACCOUNT SETTINGS & VALIDATION ---');
  const testUser = dbService.createUser({
    name: 'Sokha Ly',
    email: 'sokha.test@chenlla.com',
    password: 'password123',
    handle: 'sokhaly'
  });
  assert(!!testUser && testUser.handle === 'sokhaly', 'Created test user for Step 9');

  // Update profile
  const updatedUser = dbService.updateUser(testUser.id, {
    name: 'Sokha Ly (Director)',
    bio: 'Independent filmmaker from Phnom Penh exploring 4K visual arts.',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200'
  });
  assert(updatedUser?.name === 'Sokha Ly (Director)', 'Display name updated');
  assert(updatedUser?.bio?.includes('Phnom Penh') === true, 'Bio updated');
  assert(updatedUser?.avatar?.includes('unsplash') === true, 'Avatar updated');

  // Validate preferences update
  const prefs = dbService.updateUserPreferences(testUser.id, {
    preferredLanguage: 'km',
    themePreference: 'dark',
    profileVisibility: 'public',
    likedVideosVisibility: 'public'
  });
  assert(prefs.preferredLanguage === 'km', 'Preferred language saved as Khmer');
  assert(prefs.themePreference === 'dark', 'Theme preference saved as Dark');

  // --- 2. WATCH HISTORY & CONTINUE WATCHING ---
  console.log('\n--- 2. WATCH HISTORY & CONTINUE WATCHING ---');
  const vid1 = dbService.createVideo({
    title: 'Phnom Penh Urban Symphony',
    description: 'Cinematic 4K journey through the capital.',
    videoUrl: '/uploads/videos/phnom_penh.mp4',
    thumbnail: 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?w=800',
    duration: '04:20',
    durationSec: 260,
    category: 'Cinema',
    tags: ['phnompenh', 'cambodia', '4k'],
    creatorId: testUser.id,
    visibility: 'public',
    status: 'published',
    views: 1200,
    likes: 80
  } as any);

  const vid2 = dbService.createVideo({
    title: 'Bokor Mountain Mist',
    description: 'Highland clouds and abandoned architecture.',
    videoUrl: '/uploads/videos/bokor.mp4',
    thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800',
    duration: '03:00',
    durationSec: 180,
    category: 'Nature',
    tags: ['bokor', 'nature', 'cambodia'],
    creatorId: testUser.id,
    visibility: 'public',
    status: 'published',
    views: 850,
    likes: 45
  } as any);

  assert(!!vid1 && !!vid2, 'Created test videos for Step 9 test suite');

  // Record initial watch progress (in progress: 45%)
  dbService.recordWatchProgress(testUser.id, vid1.id, {
    progressPercent: 45,
    lastPositionSec: 120,
    durationSec: 260
  });

  const history: any = dbService.getUserWatchHistory(testUser.id);
  assert(history.length === 1, 'Watch history contains 1 entry');
  assert(history[0].video.id === vid1.id, 'History item matches watched video');
  assert(history[0].progressPercent === 45, 'Progress percent recorded accurately (45%)');
  assert(history[0].lastPositionSec === 120, 'Last position saved in seconds (120s)');
  assert(history[0].completed === false, 'Video marked as not completed');

  // Check Continue Watching (should include vid1)
  const continueWatching: any = dbService.getContinueWatching(testUser.id);
  assert(continueWatching.length === 1, 'Continue Watching contains in-progress video');
  assert(continueWatching[0].video.id === vid1.id, 'Continue Watching video matches vid1');

  // Record completed watch progress (95%)
  dbService.recordWatchProgress(testUser.id, vid1.id, {
    progressPercent: 95,
    lastPositionSec: 250,
    durationSec: 260
  });

  const updatedHistory: any = dbService.getUserWatchHistory(testUser.id);
  assert(updatedHistory[0].completed === true, 'Video reaching threshold marked as completed');

  // Completed video must be excluded from Continue Watching
  const continueAfterComplete: any = dbService.getContinueWatching(testUser.id);
  assert(continueAfterComplete.length === 0, 'Completed video excluded from Continue Watching');

  // --- 3. WATCH HISTORY MANAGEMENT & PAUSE ---
  console.log('\n--- 3. WATCH HISTORY MANAGEMENT & PAUSE ---');
  // Pause tracking
  dbService.updateUserPreferences(testUser.id, { historyPaused: true });

  // Attempt to record while paused
  dbService.recordWatchProgress(testUser.id, vid2.id, {
    progressPercent: 30,
    lastPositionSec: 50,
    durationSec: 180
  });

  const historyWhilePaused: any = dbService.getUserWatchHistory(testUser.id);
  assert(
    !historyWhilePaused.some((h: any) => h.video.id === vid2.id),
    'New playback activity is NOT recorded when history is paused'
  );

  // Resume tracking
  dbService.updateUserPreferences(testUser.id, { historyPaused: false });
  dbService.recordWatchProgress(testUser.id, vid2.id, {
    progressPercent: 30,
    lastPositionSec: 50,
    durationSec: 180
  });
  const historyAfterResume: any = dbService.getUserWatchHistory(testUser.id);
  assert(
    historyAfterResume.some((h: any) => h.video.id === vid2.id),
    'Playback activity is recorded after history is resumed'
  );

  // Remove individual entry
  const removeRes = dbService.removeWatchHistoryItem(testUser.id, vid2.id);
  assert(removeRes === true, 'Single history entry removed successfully');
  const historyAfterRemove: any = dbService.getUserWatchHistory(testUser.id);
  assert(!historyAfterRemove.some((h: any) => h.video.id === vid2.id), 'Removed entry is no longer present');

  // Clear all history
  dbService.clearWatchHistory(testUser.id);
  const historyAfterClear: any = dbService.getUserWatchHistory(testUser.id);
  assert(historyAfterClear.length === 0, 'Clear all watch history leaves 0 items');

  // --- 4. WATCH LATER LIBRARY ---
  console.log('\n--- 4. WATCH LATER LIBRARY ---');
  // Add to watch later
  const wl1 = dbService.toggleWatchLater(testUser.id, vid1.id);
  assert(wl1.isWatchLater === true, 'Video added to Watch Later');
  assert(wl1.watchLaterVideoIds.includes(vid1.id), 'Video ID in watchLaterVideoIds array');

  // Get watch later videos
  const wlVideos = dbService.getUserWatchLaterVideos(testUser.id);
  assert(wlVideos.length === 1 && wlVideos[0].id === vid1.id, 'getUserWatchLaterVideos returns saved video');

  // Deduplication check
  const wlUser = dbService.getUserById(testUser.id);
  const countOfVid1 = wlUser?.watchLaterVideoIds?.filter((id: string) => id === vid1.id).length;
  assert(countOfVid1 === 1, 'No duplicate records in Watch Later');

  // Remove from watch later
  const removeWl = dbService.removeWatchLater(testUser.id, vid1.id);
  assert(removeWl === true, 'Video removed from Watch Later');
  const wlVideosAfter = dbService.getUserWatchLaterVideos(testUser.id);
  assert(wlVideosAfter.length === 0, 'Watch Later library is empty after removal');

  // --- 5. LIKED VIDEOS & SAVED VIDEOS ---
  console.log('\n--- 5. LIKED VIDEOS & SAVED VIDEOS ---');
  // Like video
  const likeRes: any = dbService.toggleLike(testUser.id, vid1.id);
  assert(likeRes.isLiked === true, 'Video liked');

  const likedVideos = dbService.getUserLikedVideos(testUser.id);
  assert(likedVideos.some(v => v.id === vid1.id), 'Liked videos library contains liked video');

  // Save video (Bookmark)
  const saveRes = dbService.toggleSaveVideo(testUser.id, vid2.id);
  assert(saveRes.isSaved === true, 'Video bookmarked in saved library');
  const savedIds = dbService.getUserSavedVideoIds(testUser.id);
  assert(savedIds.includes(vid2.id), 'Saved videos contains vid2');
  assert(!savedIds.includes(vid1.id), 'Saved videos distinct from Watch Later and Liked');

  // --- 6. PERSONAL PLAYLISTS & PRIVACY ---
  console.log('\n--- 6. PERSONAL PLAYLISTS & PRIVACY ---');
  // Create Public Playlist
  const plPublic = dbService.createPlaylist(testUser.id, {
    title: 'Phnom Penh Cinema Collection',
    description: 'Curated Cambodian art films in 4K',
    visibility: 'public'
  });
  assert(plPublic.title === 'Phnom Penh Cinema Collection', 'Created public playlist');
  assert(plPublic.visibility === 'public', 'Playlist visibility is public');

  // Create Private Playlist
  const plPrivate = dbService.createPlaylist(testUser.id, {
    title: 'Private Director Drafts',
    description: 'Internal review only',
    visibility: 'private'
  });
  assert(plPrivate.visibility === 'private', 'Playlist visibility is private');
  assert(plPrivate.isPrivate === true, 'isPrivate flag set to true');

  // Add videos to public playlist
  dbService.addVideoToPlaylist(plPublic.id, vid1.id, testUser.id);
  dbService.addVideoToPlaylist(plPublic.id, vid2.id, testUser.id);

  const fetchedPl = dbService.getPlaylistById(plPublic.id, testUser.id);
  assert(fetchedPl?.videoCount === 2, 'Playlist contains 2 videos');
  assert(fetchedPl?.videos[0].id === vid1.id, 'First video is vid1');
  assert(fetchedPl?.videos[1].id === vid2.id, 'Second video is vid2');

  // Reorder videos in playlist
  dbService.reorderPlaylistVideos(plPublic.id, testUser.id, [vid2.id, vid1.id]);
  const reorderedPl = dbService.getPlaylistById(plPublic.id, testUser.id);
  assert(reorderedPl?.videos[0].id === vid2.id, 'Reordered videos: vid2 is now first');
  assert(reorderedPl?.videos[1].id === vid1.id, 'Reordered videos: vid1 is now second');

  // Privacy access rule: visitor cannot access private playlist
  const unauthorizedFetch = dbService.getPlaylistById(plPrivate.id, 'other_random_user');
  assert(unauthorizedFetch === null, 'Unauthorized visitor blocked from private playlist (returns null/403)');

  // Owner can access private playlist
  const ownerFetch = dbService.getPlaylistById(plPrivate.id, testUser.id);
  assert(ownerFetch !== null, 'Owner authorized to view their private playlist');

  // Edit playlist
  const editedPl = dbService.updatePlaylist(plPublic.id, testUser.id, {
    title: 'Phnom Penh Cinema 4K (Updated)',
    visibility: 'unlisted'
  });
  assert(editedPl?.title === 'Phnom Penh Cinema 4K (Updated)', 'Playlist title updated');
  assert(editedPl?.visibility === 'unlisted', 'Playlist visibility updated to unlisted');

  // --- 7. PUBLIC USER PROFILE ---
  console.log('\n--- 7. PUBLIC USER PROFILE ---');
  // With public profile
  dbService.updateUserPreferences(testUser.id, { profileVisibility: 'public' });
  const publicProfile = dbService.getPublicUserProfile(testUser.handle, 'anonymous_guest');
  assert(publicProfile !== null, 'Public user profile resolved by handle');
  assert(publicProfile?.name === 'Sokha Ly (Director)', 'Profile contains display name');
  assert(publicProfile?.handle === 'sokhaly', 'Profile contains handle');
  assert(publicProfile?.isPrivate === false, 'Profile is not private');
  assert((publicProfile?.playlists?.length ?? -1) >= 0, 'Profile includes public playlists list');

  // With private profile
  dbService.updateUserPreferences(testUser.id, { profileVisibility: 'private' });
  const privateProfile = dbService.getPublicUserProfile(testUser.handle, 'anonymous_guest');
  assert(privateProfile?.isPrivate === true, 'Profile visibility set to private is respected');
  assert(privateProfile?.bio === undefined, 'Private profile hides bio');
  assert(privateProfile?.playlists.length === 0, 'Private profile hides playlists');

  // --- 8. ACCOUNT DATA EXPORT ---
  console.log('\n--- 8. ACCOUNT DATA EXPORT ---');
  const exportData = dbService.exportUserData(testUser.id);
  assert(exportData.user.id === testUser.id, 'Export data contains user info');
  assert(exportData.user.email === testUser.email, 'Export data contains email');
  assert(Array.isArray(exportData.playlists), 'Export data contains playlists');
  assert(Array.isArray(exportData.likedVideoIds), 'Export data contains liked videos');
  assert(Array.isArray(exportData.watchHistory), 'Export data contains watch history');
  assert(typeof exportData.exportedAt === 'string', 'Export data has ISO timestamp');

  // --- 9. ACCOUNT DELETION CASCADE ---
  console.log('\n--- 9. ACCOUNT DELETION CASCADE ---');
  const deleteResult = dbService.deleteUser(testUser.id);
  assert(deleteResult === true, 'User account deleted successfully');
  const checkUser = dbService.getUserById(testUser.id);
  assert(checkUser === undefined, 'User no longer exists in database');
  const checkPlaylists = dbService.getUserPlaylists(testUser.id);
  assert((checkPlaylists as any).length === 0, 'User playlists cascaded and deleted');
  const checkHistory = dbService.getUserWatchHistory(testUser.id);
  assert((checkHistory as any).length === 0, 'User watch history cascaded and deleted');

  // --- SUMMARY ---
  console.log('\n====================================================');
  console.log('STEP 9 TEST RESULTS SUMMARY');
  console.log('====================================================');
  console.log(`Total tests: ${passed + failed}`);
  console.log(`Passed:      ${passed}`);
  console.log(`Failed:      ${failed}`);

  if (failed === 0) {
    console.log('ALL STEP 9 USER ACCOUNT, PERSONAL LIBRARY, WATCH HISTORY & PLAYLIST TESTS PASSED SUCCESSFULLY!');
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
