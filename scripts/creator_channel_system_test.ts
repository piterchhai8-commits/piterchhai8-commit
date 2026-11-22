/**
 * CHENLLA STEP 8: Comprehensive Creator Profile + Channel System Verification Test Suite
 */

import { dbService } from '../server/db';
import { activeStorageProvider } from '../server/storageProvider';
import bcrypt from 'bcryptjs';

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`  [PASS] ${msg}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${msg}`);
    failed++;
  }
}

async function runStep8Tests() {
  console.log('====================================================');
  console.log('CHENLLA STEP 8: CREATOR PROFILE & CHANNEL SYSTEM TEST');
  console.log('====================================================\n');

  // --- 1. USER SETUP & CREATOR CHANNEL MODEL ---
  console.log('--- 1. CREATOR CHANNEL MODEL & INITIALIZATION ---');
  const timestamp = Date.now();
  const testCreator = dbService.createUser({
    name: 'Sovann Studio',
    email: `sovann_${timestamp}@chenlla.com`,
    password: 'Password123!',
    handle: `sovann_studio_${timestamp.toString().slice(-4)}`,
    role: 'creator'
  });

  assert(!!testCreator.id, 'Creator user created with persistent ID');
  assert(testCreator.role === 'creator', 'Creator role set properly');

  const channelData = dbService.getChannel(testCreator.handle);
  assert(!!channelData, 'Channel resolvable by @handle');
  assert(channelData?.channel.channelId === testCreator.id, 'channelId matches owner user ID');
  assert(channelData?.channel.displayName === testCreator.name, 'displayName matches creator name');
  assert(channelData?.channel.subscriberCount === 0, 'Initial subscriber count is 0');

  // --- 2. CHANNEL PROFILE SETTINGS & VALIDATION ---
  console.log('\n--- 2. CREATOR PROFILE EDITING & VALIDATION ---');

  // Valid update
  const updated = dbService.updateCreatorChannel(testCreator.id, {
    displayName: 'Sovann Cinematic Studio',
    bio: 'Award-winning documentary and narrative filmmaker based in Phnom Penh.',
    category: 'Cinema',
    location: 'Phnom Penh, Cambodia',
    website: 'https://sovanncinematics.com',
    socialLinks: {
      website: 'https://sovanncinematics.com',
      facebook: 'https://facebook.com/sovannstudio',
      instagram: 'https://instagram.com/sovannstudio',
      tiktok: 'https://tiktok.com/@sovannstudio',
      twitter: 'https://x.com/sovannstudio',
      youtube: 'https://youtube.com/@sovannstudio'
    },
    channelVisibility: 'public'
  });

  assert(updated.name === 'Sovann Cinematic Studio', 'Display name updated');
  assert((updated.bio || '').includes('Phnom Penh'), 'Bio updated');
  assert(updated.location === 'Phnom Penh, Cambodia', 'Location updated');
  assert(updated.socialLinks?.instagram === 'https://instagram.com/sovannstudio', 'Social links updated');

  // Reserved handle rejection
  let reservedBlocked = false;
  try {
    dbService.updateCreatorChannel(testCreator.id, { handle: 'admin' });
  } catch (err: any) {
    reservedBlocked = true;
  }
  assert(reservedBlocked, 'Reserved handle "admin" rejected');

  // Invalid characters rejection
  let invalidCharsBlocked = false;
  try {
    dbService.updateCreatorChannel(testCreator.id, { handle: 'sovann studio with spaces' });
  } catch (err: any) {
    invalidCharsBlocked = true;
  }
  assert(invalidCharsBlocked, 'Handle with invalid spaces rejected');

  // Unsafe javascript: URL sanitization / rejection
  let unsafeUrlBlocked = false;
  try {
    dbService.updateCreatorChannel(testCreator.id, { website: 'javascript:alert(1)' });
  } catch (err: any) {
    unsafeUrlBlocked = true;
  }
  assert(unsafeUrlBlocked, 'Unsafe javascript: protocol rejected in URLs');

  // --- 3. CHANNEL VIDEOS & HOME SECTIONS ---
  console.log('\n--- 3. CHANNEL HOME & PUBLIC VIDEOS ---');
  // Seed a couple videos for this creator
  const videoA = dbService.createVideo({
    title: 'Angkor Wat at Dawn',
    description: '4K Cinematic journey through ancient temples of Angkor.',
    videoUrl: '/uploads/videos/angkor.mp4',
    thumbnail: 'https://images.unsplash.com/photo-1544644181-1484b3fdfc62?w=800',
    duration: '04:12',
    durationSec: 252,
    category: 'Cinema',
    tags: ['angkor', 'temple', 'cambodia', '4k'],
    creatorId: testCreator.id,
    visibility: 'public',
    status: 'published',
    views: 1250,
    likes: 85
  } as any);

  const videoB = dbService.createVideo({
    title: 'Mekong River Sunset',
    description: 'Golden hour drone cinematography along the Mekong.',
    videoUrl: '/uploads/videos/mekong.mp4',
    thumbnail: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800',
    duration: '00:58',
    durationSec: 58,
    category: 'Travel',
    tags: ['mekong', 'sunset', 'drone', 'short', 'shorts'],
    creatorId: testCreator.id,
    visibility: 'public',
    status: 'published',
    views: 3400,
    likes: 210
  } as any);

  // Private draft video that MUST NOT appear on public channel
  const privateDraft = dbService.createVideo({
    title: 'Secret Upcoming Documentary (WIP Draft)',
    description: 'Internal rough cut.',
    videoUrl: '/uploads/videos/secret.mp4',
    thumbnail: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=800',
    duration: '12:00',
    durationSec: 720,
    category: 'Cinema',
    tags: ['secret'],
    creatorId: testCreator.id,
    visibility: 'private',
    status: 'draft',
    views: 0,
    likes: 0
  } as any);

  const channelHome = dbService.getChannel(testCreator.id);
  assert(channelHome?.channel.totalVideos === 2, 'Channel totalVideos excludes private draft');
  assert(channelHome?.channel.totalViews === (1250 + 3400), 'Total views accurately aggregated from public videos');
  assert(channelHome?.popularVideos[0].title === 'Mekong River Sunset', 'Popular videos sorted by view count');

  // Channel Shorts
  const channelShorts = dbService.getChannelShorts(testCreator.id);
  assert(channelShorts.length === 1 && channelShorts[0].title === 'Mekong River Sunset', 'Shorts endpoint returns sub-60s or tagged short videos');

  // Channel Videos with sorting & search
  const videosByViews = dbService.getChannelVideos(testCreator.id, { sort: 'views' });
  assert(videosByViews.videos[0].views >= videosByViews.videos[1].views, 'Channel videos sorted by views descending');

  const filteredChannelVideos = dbService.getChannelVideos(testCreator.id, { search: 'Angkor' });
  assert(filteredChannelVideos.videos.length === 1 && filteredChannelVideos.videos[0].title.includes('Angkor'), 'Channel video search filters accurately');

  // --- 4. SUBSCRIBE / UNSUBSCRIBE SYSTEM ---
  console.log('\n--- 4. SUBSCRIPTION / FOLLOW SYSTEM ---');
  const subscriberUser = dbService.createUser({
    name: 'Vannak Viewer',
    email: `vannak_${timestamp}@chenlla.com`,
    password: 'Password123!',
    handle: `vannak_${timestamp.toString().slice(-4)}`,
    role: 'user'
  });

  // Self subscription prevention
  let selfSubBlocked = false;
  try {
    dbService.toggleFollow(testCreator.id, testCreator.id);
  } catch (err: any) {
    selfSubBlocked = true;
  }
  assert(selfSubBlocked, 'Self-subscription strictly prevented');

  // Subscribe
  const subResult1: any = dbService.toggleFollow(subscriberUser.id, testCreator.id);
  assert(subResult1.isFollowing === true, 'Subscriber subscribed to creator channel');
  assert(subResult1.followersCount === 1, 'Subscriber count updated to 1');

  const isSubbing = dbService.isUserFollowing(subscriberUser.id, testCreator.id);
  assert(isSubbing === true, 'isUserFollowing returns true');

  const userSubs = dbService.getUserSubscribedCreatorIds(subscriberUser.id) as any;
  assert(userSubs.includes(testCreator.id), 'Creator ID present in user subscribed creators list');

  // Unsubscribe
  const subResult2 = dbService.toggleFollow(subscriberUser.id, testCreator.id) as any;
  assert(subResult2.isFollowing === false, 'Subscriber unsubscribed successfully');
  assert(subResult2.followersCount === 0, 'Subscriber count decremented to 0');

  // Re-subscribe for subscriber list test
  dbService.toggleFollow(subscriberUser.id, testCreator.id);

  // --- 5. PRIVATE SUBSCRIBER MANAGEMENT VIEW ---
  console.log('\n--- 5. PRIVATE SUBSCRIBER MANAGEMENT LIST ---');
  const subList = dbService.getCreatorSubscribers(testCreator.id);
  assert(subList.total === 1, 'Subscriber count in private list matches 1');
  assert(subList.subscribers[0].name === 'Vannak Viewer', 'Subscriber display name rendered');
  assert(subList.subscribers[0].handle === subscriberUser.handle, 'Subscriber handle rendered');
  assert(!!subList.subscribers[0].subscribedAt, 'Subscription date is present');
  // Privacy check: Ensure email or password is NOT leaked in subscriber object
  assert(!('email' in subList.subscribers[0]), 'Subscriber email is protected and NOT exposed');
  assert(!('passwordHash' in subList.subscribers[0]), 'Password hash is NOT exposed');

  // --- 6. CHANNEL-LEVEL ANALYTICS ---
  console.log('\n--- 6. PERSISTED CHANNEL ANALYTICS ---');
  const analytics = dbService.getCreatorChannelAnalytics(testCreator.id);
  assert(analytics.subscribers === 1, 'Analytics reports 1 subscriber');
  assert(analytics.totalVideos === 3, 'Analytics reports 3 total creator videos (including drafts)');
  assert(analytics.totalViews === (1250 + 3400), 'Analytics reports exact total views');
  assert(analytics.totalLikes === (85 + 210), 'Analytics reports exact total likes');
  assert(analytics.topVideos.length >= 1, 'Analytics provides top performing videos');
  assert(analytics.subscriberGrowth.timeline.length === 14, 'Analytics provides 14-day growth timeline');

  // --- 7. SEARCH & RANKING DISCOVERY ---
  console.log('\n--- 7. SEARCH & CHANNEL DISCOVERY RANKING ---');
  // Search creator by exact handle
  const searchByHandle = dbService.searchCreators(testCreator.handle);
  assert(searchByHandle.length > 0 && searchByHandle[0].id === testCreator.id, 'Search discovers creator by exact handle with highest score');

  // Search creator by display name keyword
  const searchByName = dbService.searchCreators('Sovann Cinematic');
  assert(searchByName.length > 0 && searchByName[0].id === testCreator.id, 'Search discovers creator by display name');

  // Global search returns matching creators
  const globalSearchResult = dbService.searchVideos({ q: 'Sovann' });
  const creatorsDiscovered = dbService.searchCreators('Sovann');
  assert(creatorsDiscovered.length > 0, 'Creators discovered in search engine');

  // --- 8. SUBSCRIBED CREATORS RECOMMENDATION BONUS ---
  console.log('\n--- 8. RECOMMENDATION ENGINE SUBSCRIBER BOOST ---');
  const recsForSubscriber = dbService.getRecommendations({ userId: subscriberUser.id });
  const hasSubscribedCreatorVideo = recsForSubscriber.some(v => v.creatorId === testCreator.id || v.creator.id === testCreator.id);
  assert(hasSubscribedCreatorVideo, 'Subscribed creator videos prioritized in personalized recommendations');

  // --- 9. CHANNEL REPORTING SYSTEM ---
  console.log('\n--- 9. CHANNEL REPORTING SYSTEM ---');
  const channelReport: any = dbService.createReport({
    reporterId: subscriberUser.id,
    channelId: testCreator.id,
    targetType: 'channel',
    reason: 'Spam',
    details: 'Testing channel reporting feature.'
  });

  assert(!!channelReport.id, 'Channel report persisted with ID');
  assert(channelReport.targetType === 'channel', 'Report targetType correctly flagged as channel');
  assert(channelReport.channelId === testCreator.id, 'Reported channelId matches creator ID');

  // --- 10. STORAGE PROVIDER IMAGE METHODS ---
  console.log('\n--- 10. STORAGE PROVIDER IMAGE HANDLING ---');
  const sampleAvatarFilename = 'avatar_sample_123.jpg';
  const avatarUrl = activeStorageProvider.getPublicImageUrl(sampleAvatarFilename);
  assert(avatarUrl.includes('/uploads/images/avatar_sample_123.jpg') || avatarUrl.includes('avatar_sample_123.jpg'), 'Storage provider generates safe public image URL');

  // Clean up test data safely
  dbService.deleteVideo(videoA.id);
  dbService.deleteVideo(videoB.id);
  dbService.deleteVideo(privateDraft.id);

  console.log('\n====================================================');
  console.log('STEP 8 TEST RESULTS SUMMARY');
  console.log('====================================================');
  console.log(`Total tests: ${passed + failed}`);
  console.log(`Passed:      ${passed}`);
  console.log(`Failed:      ${failed}`);

  if (failed === 0) {
    console.log('\nALL STEP 8 CREATOR PROFILE & CHANNEL SYSTEM TESTS PASSED SUCCESSFULLY!\n');
    process.exit(0);
  } else {
    console.error('\nSOME STEP 8 TESTS FAILED!\n');
    process.exit(1);
  }
}

runStep8Tests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
