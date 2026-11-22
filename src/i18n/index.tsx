import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'en' | 'km' | 'zh' | 'fr';

export interface Translations {
  // Navigation
  navHome: string;
  navShorts: string;
  navExplore: string;
  navTrending: string;
  navCategories: string;
  navCreators: string;
  shortsTitle: string;
  shortsEmpty: string;
  shortsNext: string;
  shortsPrev: string;
  shortsComments: string;
  shortsShare: string;
  shortsLinkCopied: string;
  shortsMute: string;
  shortsUnmute: string;
  shortsFollow: string;
  shortsFollowing: string;
  shortsReport: string;
  navStudio: string;
  navMyVideos: string;
  navUpload: string;
  navAccount: string;
  navSignIn: string;
  navSignOut: string;
  becomeCreator: string;
  creatorProgram: string;

  // Studio Dashboard
  studioTitle: string;
  studioSubtitle: string;
  analyticsOverview: string;
  totalVideos: string;
  totalViews: string;
  totalLikes: string;
  followers: string;
  subscribers: string;
  watchTime: string;
  hours: string;
  avgViewsPerVideo: string;
  recentUploads: string;
  publishedVideos: string;
  draftVideos: string;
  removedVideos: string;
  restrictedVideos: string;
  noVideosYet: string;
  noDraftsYet: string;
  performanceOverview: string;
  topPerformingVideos: string;

  // Upload & Edit
  uploadTitle: string;
  uploadSubtitle: string;
  dragDropTitle: string;
  dragDropSubtitle: string;
  selectVideoFile: string;
  supportedFormats: string;
  videoDetails: string;
  videoTitleLabel: string;
  videoTitlePlaceholder: string;
  videoDescLabel: string;
  videoDescPlaceholder: string;
  categoryLabel: string;
  tagsLabel: string;
  tagsPlaceholder: string;
  addTag: string;
  visibilityLabel: string;
  visibilityPublic: string;
  visibilityPublicDesc: string;
  visibilityUnlisted: string;
  visibilityUnlistedDesc: string;
  visibilityPrivate: string;
  visibilityPrivateDesc: string;
  thumbnailLabel: string;
  thumbnailUpload: string;
  selectPresetThumbnail: string;
  videoPreview: string;
  previewNote: string;
  
  // Statuses & Stages
  stagePreparing: string;
  stageUploading: string;
  stageProcessing: string;
  stageReady: string;
  stageFailed: string;
  statusDraft: string;
  statusPublished: string;
  statusRemoved: string;
  statusRestricted: string;

  // Actions
  actionUpload: string;
  actionPublish: string;
  actionPublishDraft: string;
  actionSaveDraft: string;
  actionSaveAsDraft: string;
  actionUpdateVideo: string;
  actionEdit: string;
  actionDelete: string;
  actionUnpublish: string;
  actionRetry: string;
  actionCancel: string;
  actionBack: string;
  actionContinueEditing: string;
  actionViewOnSite: string;
  actionManageVideos: string;

  // Confirmations & States
  deleteConfirm: string;
  unpublishConfirm: string;
  loading: string;
  savedSuccess: string;
  publishedSuccess: string;
  deletedSuccess: string;
  uploadFailed: string;
  emptySearch: string;
  accessRestricted: string;

  // Search & Discovery
  searchTitle: string;
  searchResultsFor: string;
  searchPlaceholder: string;
  searchRecent: string;
  searchClearHistory: string;
  searchRemoveItem: string;
  searchSuggestions: string;
  searchNoResults: string;
  searchTryDifferent: string;
  filterAll: string;
  filterCategory: string;
  filterDuration: string;
  filterSort: string;
  durationAny: string;
  durationShort: string;
  durationMedium: string;
  durationLong: string;
  sortRelevance: string;
  sortNewest: string;
  sortViews: string;
  sortTrending: string;
  viewGrid: string;
  viewList: string;
  paginationPrev: string;
  paginationNext: string;
  pageOf: string;
  exploreTitle: string;
  exploreSubtitle: string;
  trendingTitle: string;
  trendingSubtitle: string;
  newUploads: string;
  popularCategories: string;
  recommendedCreators: string;
  recommendedForYou: string;
  upNext: string;
  moreLikeThis: string;
  followCreator: string;
  followingCreator: string;

  // Channel & Profile System (STEP 8)
  channelHome: string;
  channelVideos: string;
  channelShorts: string;
  channelPlaylists: string;
  channelAbout: string;
  subscribe: string;
  subscribed: string;
  unsubscribe: string;
  shareChannel: string;
  reportChannel: string;
  channelSettings: string;
  channelAnalyticsTab: string;
  subscribersListTab: string;
  featuredVideo: string;
  latestUploads: string;
  popularVideos: string;
  searchWithinChannel: string;
  searchChannelPlaceholder: string;
  noChannelVideosFound: string;
  noChannelVideos: string;
  noChannelShorts: string;
  noChannelPlaylists: string;
  channelStats: string;
  joinedOn: string;
  channelLinks: string;
  copiedToClipboard: string;
  subscriberGrowth: string;
  recentPerformance: string;
  noSubscribersYet: string;
  editChannelTitle: string;
  editChannelSubtitle: string;
  displayNameLabel: string;
  handleLabel: string;
  bioLabel: string;
  locationLabel: string;
  websiteLabel: string;
  socialLinksLabel: string;
  avatarUploadLabel: string;
  bannerUploadLabel: string;
  saveChannelSettings: string;
  viewPublicChannel: string;
  mySubscriptions: string;
  noSubscriptionsYet: string;
  channelsFound: string;
  libraryOverview: string;
  watchHistoryTitle: string;
  continueWatchingTitle: string;
  watchLaterTitle: string;
  likedVideosTitle: string;
  savedVideosTitle: string;
  playlistsTitle: string;
  subscribedChannelsTitle: string;
  accountSettingsTitle: string;
  privacySettingsTitle: string;
  accountDataTitle: string;
  clearHistoryBtn: string;
  pauseHistoryBtn: string;
  resumeHistoryBtn: string;
  historyPausedNotice: string;
  createPlaylistBtn: string;
  playlistTitleLabel: string;
  playlistDescLabel: string;
  resumeAt: string;
  removeFromHistory: string;
  removeFromWatchLater: string;
  exportDataBtn: string;
  deleteAccountBtn: string;
  dangerZone: string;
  confirmDeleteAccount: string;
  emptyHistoryText: string;
  emptyContinueWatchingText: string;
  emptyWatchLaterText: string;
  emptyPlaylistsText: string;
  emptyLikedText: string;
  emptySavedText: string;
  playAllBtn: string;
  shufflePlayBtn: string;
  sharePlaylistBtn: string;
  saveChanges: string;
  preferredLanguage: string;
  themePreference: string;
  themeDark: string;
  themeLight: string;
  themeSystem: string;
  adminDashboard: string;
  adminModeration: string;
  adminOverview: string;
  moderationQueue: string;
  userManagement: string;
  creatorManagement: string;
  auditTrail: string;
  databaseHealth: string;
  // Brand Terminology (STEP 17)
  explorePulse: string;
  pulseFeed: string;
  createPulse: string;
  bond: string;
  bonded: string;
  myBonds: string;
  bondCount: string;
  unbond: string;
  circle: string;
  myCircle: string;
  circleMembers: string;
  circleCommunity: string;
  joinTribe: string;
  inTribe: string;
  myTribes: string;
  tribeMembers: string;
  leaveTribe: string;
  becomeAlly: string;
  myAllies: string;
  allyCommunity: string;
  allyBadge: string;
  creatorAlly: string;
}

export const translations: Record<Language, Translations> = {
  en: {
    navHome: 'Home',
    navShorts: 'PULSE',
    navExplore: 'Explore',
    navTrending: 'Trending',
    navCategories: 'Categories',
    navCreators: 'Creators',
    shortsTitle: 'PULSE',
    shortsEmpty: 'No PULSE videos available yet.',
    shortsNext: 'Next PULSE',
    shortsPrev: 'Previous PULSE',
    shortsComments: 'Comments',
    shortsShare: 'Share',
    shortsLinkCopied: 'Link copied to clipboard!',
    shortsMute: 'Mute',
    shortsUnmute: 'Unmute',
    shortsFollow: 'BOND',
    shortsFollowing: 'Bonded',
    shortsReport: 'Report',
    navStudio: 'Creator Studio',
    navMyVideos: 'My Videos',
    navUpload: 'Upload',
    navAccount: 'Account',
    navSignIn: 'Sign In',
    navSignOut: 'Sign Out',
    becomeCreator: 'Become a Creator',
    creatorProgram: 'Creator Studio Partner',

    studioTitle: 'Creator Studio',
    studioSubtitle: 'Track performance, manage video library, and publish original cinematic content.',
    analyticsOverview: 'Analytics & Performance Overview',
    totalVideos: 'Total Videos',
    totalViews: 'Total Views',
    totalLikes: 'Total Likes',
    followers: 'BONDS',
    subscribers: 'TRIBE Members',
    watchTime: 'Watch Time',
    hours: 'hrs',
    avgViewsPerVideo: 'Avg Views / Video',
    recentUploads: 'Recent Uploads',
    publishedVideos: 'Published Videos',
    draftVideos: 'Draft Videos',
    removedVideos: 'Removed Content',
    restrictedVideos: 'Restricted Videos',
    noVideosYet: 'No videos uploaded yet. Share your first video with the CHENLLA CIRCLE!',
    noDraftsYet: 'No saved drafts. Start a new draft anytime.',
    performanceOverview: 'Performance Overview',
    topPerformingVideos: 'Top Performing Videos',

    uploadTitle: 'Upload Video',
    uploadSubtitle: 'Publish high-definition media to your CHENLLA channel.',
    dragDropTitle: 'Drag & Drop video file here',
    dragDropSubtitle: 'or click to browse from your device',
    selectVideoFile: 'Select Video File',
    supportedFormats: 'MP4, WebM, MOV, MKV up to 500MB',
    videoDetails: 'Video Details',
    videoTitleLabel: 'Title (required)',
    videoTitlePlaceholder: 'Give your video a compelling title',
    videoDescLabel: 'Description',
    videoDescPlaceholder: 'Tell viewers what your video is about...',
    categoryLabel: 'Category',
    tagsLabel: 'Tags',
    tagsPlaceholder: 'Type a tag and press Enter',
    addTag: 'Add Tag',
    visibilityLabel: 'Visibility',
    visibilityPublic: 'Public',
    visibilityPublicDesc: 'Everyone can search for and view this video',
    visibilityUnlisted: 'Unlisted',
    visibilityUnlistedDesc: 'Anyone with the video link can view',
    visibilityPrivate: 'Private',
    visibilityPrivateDesc: 'Only you and platform administrators can view',
    thumbnailLabel: 'Thumbnail',
    thumbnailUpload: 'Upload Custom Thumbnail',
    selectPresetThumbnail: 'Or pick from curated studio presets',
    videoPreview: 'Video Preview',
    previewNote: 'Review video metadata before publishing',

    stagePreparing: 'Preparing upload...',
    stageUploading: 'Uploading video...',
    stageProcessing: 'Processing 4K media...',
    stageReady: 'Ready to publish!',
    stageFailed: 'Upload failed',
    statusDraft: 'Draft',
    statusPublished: 'Published',
    statusRemoved: 'Removed by Moderation',
    statusRestricted: 'Age Restricted',

    actionUpload: 'Upload Video',
    actionPublish: 'Publish Now',
    actionPublishDraft: 'Publish Draft',
    actionSaveDraft: 'Save Draft',
    actionSaveAsDraft: 'Save as Draft',
    actionUpdateVideo: 'Save Changes',
    actionEdit: 'Edit',
    actionDelete: 'Delete',
    actionUnpublish: 'Move to Drafts',
    actionRetry: 'Try Again',
    actionCancel: 'Cancel',
    actionBack: 'Back to Studio',
    actionContinueEditing: 'Continue Editing',
    actionViewOnSite: 'Watch Video',
    actionManageVideos: 'Manage My Videos',

    deleteConfirm: 'Are you sure you want to permanently delete this video? This action cannot be undone.',
    unpublishConfirm: 'Move this video back to drafts? It will be hidden from public discovery.',
    loading: 'Loading data...',
    savedSuccess: 'Changes saved successfully!',
    publishedSuccess: 'Video published successfully!',
    deletedSuccess: 'Video permanently deleted.',
    uploadFailed: 'Upload failed. Please check file format and network connection.',
    emptySearch: 'No matching videos found.',
    accessRestricted: 'Creator access required. Upgrade your account to access Creator Studio.',

    // Search & Discovery
    searchTitle: 'Search',
    searchResultsFor: 'Results for',
    searchPlaceholder: 'Search videos, creators, topics...',
    searchRecent: 'Recent Searches',
    searchClearHistory: 'Clear History',
    searchRemoveItem: 'Remove',
    searchSuggestions: 'Suggestions',
    searchNoResults: 'No videos found matching your search',
    searchTryDifferent: 'Try different keywords or adjust your filters',
    filterAll: 'All',
    filterCategory: 'Category',
    filterDuration: 'Duration',
    filterSort: 'Sort By',
    durationAny: 'Any Duration',
    durationShort: 'Under 4 min',
    durationMedium: '4 - 20 min',
    durationLong: 'Over 20 min',
    sortRelevance: 'Relevance',
    sortNewest: 'Newest',
    sortViews: 'Most Viewed',
    sortTrending: 'Trending',
    viewGrid: 'Grid View',
    viewList: 'List View',
    paginationPrev: 'Previous',
    paginationNext: 'Next',
    pageOf: 'Page {current} of {total}',
    exploreTitle: 'Explore & Discovery',
    exploreSubtitle: 'Discover trending releases, popular creators, and top categories across CHENLLA.',
    trendingTitle: 'Trending Now',
    trendingSubtitle: 'The most engaging videos across the CHENLLA CIRCLE',
    newUploads: 'New Uploads',
    popularCategories: 'Popular Categories',
    recommendedCreators: 'Recommended Creators',
    recommendedForYou: 'Recommended for You',
    upNext: 'Up Next',
    moreLikeThis: 'More Like This',
    followCreator: 'BOND',
    followingCreator: 'Bonded',

    // Channel & Profile System (STEP 8)
    channelHome: 'Home',
    channelVideos: 'Videos',
    channelShorts: 'PULSE',
    channelPlaylists: 'Playlists',
    channelAbout: 'About',
    subscribe: 'Join TRIBE',
    subscribed: 'In TRIBE',
    unsubscribe: 'Leave TRIBE',
    shareChannel: 'Share Channel',
    reportChannel: 'Report Channel',
    channelSettings: 'Channel Settings',
    channelAnalyticsTab: 'Channel Analytics',
    subscribersListTab: 'TRIBE Members',
    featuredVideo: 'Featured Video',
    latestUploads: 'Latest Uploads',
    popularVideos: 'Popular Videos',
    searchWithinChannel: 'Search channel videos...',
    searchChannelPlaceholder: 'Search within this channel...',
    noChannelVideosFound: 'No videos matched your channel search.',
    noChannelVideos: 'This creator has not uploaded any public videos yet.',
    noChannelShorts: 'No PULSE videos published yet.',
    noChannelPlaylists: 'No public playlists available.',
    channelStats: 'Channel Statistics',
    joinedOn: 'Joined CHENLLA',
    channelLinks: 'Links & Social',
    copiedToClipboard: 'Channel link copied to clipboard!',
    subscriberGrowth: 'TRIBE Growth',
    recentPerformance: 'Recent 30-Day Performance',
    noSubscribersYet: 'No TRIBE members yet. Share your channel to grow your CIRCLE!',
    editChannelTitle: 'Channel Profile Settings',
    editChannelSubtitle: 'Customize your public channel identity, branding, banner, and bio.',
    displayNameLabel: 'Display Name',
    handleLabel: 'Channel Handle (@)',
    bioLabel: 'Channel Bio & Story',
    locationLabel: 'Location',
    websiteLabel: 'Website URL',
    socialLinksLabel: 'Social Media Links',
    avatarUploadLabel: 'Avatar Image (Max 5MB)',
    bannerUploadLabel: 'Channel Banner / Cover (Max 10MB)',
    saveChannelSettings: 'Save Channel Settings',
    viewPublicChannel: 'View Public Channel',
    mySubscriptions: 'My TRIBES',
    noSubscriptionsYet: 'You have not joined any TRIBES yet. Explore creators to join their TRIBE!',
    channelsFound: 'Channels',
    libraryOverview: 'Library Overview',
    watchHistoryTitle: 'Watch History',
    continueWatchingTitle: 'Continue Watching',
    watchLaterTitle: 'Watch Later',
    likedVideosTitle: 'Liked Videos',
    savedVideosTitle: 'Saved Videos',
    playlistsTitle: 'Playlists',
    subscribedChannelsTitle: 'My TRIBES',
    accountSettingsTitle: 'Account Settings',
    privacySettingsTitle: 'Privacy Settings',
    accountDataTitle: 'Account Data Management',
    clearHistoryBtn: 'Clear Watch History',
    pauseHistoryBtn: 'Pause History',
    resumeHistoryBtn: 'Resume History',
    historyPausedNotice: 'Watch history tracking is paused. New playback activity is not recorded.',
    createPlaylistBtn: 'Create Playlist',
    playlistTitleLabel: 'Playlist Title',
    playlistDescLabel: 'Description (optional)',
    resumeAt: 'Resume at',
    removeFromHistory: 'Remove from history',
    removeFromWatchLater: 'Remove from Watch Later',
    exportDataBtn: 'Export My Account Data',
    deleteAccountBtn: 'Delete Account',
    dangerZone: 'Danger Zone',
    confirmDeleteAccount: 'Confirm Account Deletion',
    emptyHistoryText: 'No watch history yet. Start exploring great videos on CHENLLA!',
    emptyContinueWatchingText: 'No unfinished videos. You are all caught up!',
    emptyWatchLaterText: 'Your Watch Later list is empty. Save videos to watch whenever you want.',
    emptyPlaylistsText: 'No playlists created yet. Create a playlist to organize your favorite cinema.',
    emptyLikedText: 'No liked videos yet. Tap thumbs up on videos you love!',
    emptySavedText: 'No saved bookmarks yet. Bookmark videos for quick reference.',
    playAllBtn: 'Play All',
    shufflePlayBtn: 'Shuffle',
    sharePlaylistBtn: 'Share Playlist',
    saveChanges: 'Save Changes',
    preferredLanguage: 'Preferred Language',
    themePreference: 'Theme Preference',
    themeDark: 'Dark Mode',
    themeLight: 'Light Mode',
    themeSystem: 'System Default',
    adminDashboard: 'Admin Dashboard',
    adminModeration: 'Content Moderation',
    adminOverview: 'Platform Overview',
    moderationQueue: 'Moderation Queue',
    userManagement: 'User Management',
    creatorManagement: 'Creator Channels',
    auditTrail: 'Audit Trail',
        databaseHealth: 'Database Health',

    // Brand Terminology (STEP 17)
    explorePulse: 'Explore PULSE',
    pulseFeed: 'PULSE Feed',
    createPulse: 'Create PULSE',
    bond: 'BOND',
    bonded: 'Bonded',
    myBonds: 'My BONDS',
    bondCount: 'BOND Count',
    unbond: 'Unbond',
    circle: 'CIRCLE',
    myCircle: 'My CIRCLE',
    circleMembers: 'CIRCLE Members',
    circleCommunity: 'CIRCLE Community',
    joinTribe: 'Join TRIBE',
    inTribe: 'In TRIBE',
    myTribes: 'My TRIBES',
    tribeMembers: 'TRIBE Members',
    leaveTribe: 'Leave TRIBE',
    becomeAlly: 'Become an ALLY',
    myAllies: 'My ALLIES',
    allyCommunity: 'ALLY Community',
    allyBadge: 'ALLY',
    creatorAlly: 'Creator ALLY'
  },
  km: {
    navHome: 'ទំព័រដើម',
    navShorts: 'PULSE',
    navExplore: 'រុករក',
    navTrending: 'ពេញនិយម',
    navCategories: 'ប្រភេទ',
    navCreators: 'អ្នកបង្កើតមាតិកា',
    shortsTitle: 'PULSE',
    shortsEmpty: 'មិនទាន់មានវីដេអូ PULSE នៅឡើយទេ។',
    shortsNext: 'PULSE បន្ទាប់',
    shortsPrev: 'PULSE មុន',
    shortsComments: 'មតិយោបល់',
    shortsShare: 'ចែករំលែក',
    shortsLinkCopied: 'បានចម្លងតំណភ្ជាប់!',
    shortsMute: 'បិទសំឡេង',
    shortsUnmute: 'បើកសំឡេង',
    shortsFollow: 'BOND',
    shortsFollowing: 'បាន BOND',
    shortsReport: 'រាយការណ៍',
    navStudio: 'ស្ទូឌីយោអ្នកបង្កើត',
    navMyVideos: 'វីដេអូខ្ញុំ',
    navUpload: 'ផ្ទុកឡើង',
    navAccount: 'គណនី',
    navSignIn: 'ចូលគណនី',
    navSignOut: 'ចាកចេញ',
    becomeCreator: 'ក្លាយជាអ្នកបង្កើតមាតិកា',
    creatorProgram: 'ដៃគូស្ទូឌីយោ CHENLLA',

    studioTitle: 'ស្ទូឌីយោអ្នកបង្កើត',
    studioSubtitle: 'តាមដានទិន្នន័យ គ្រប់គ្រងបណ្ណាល័យវីដេអូ និងបោះពុម្ពផ្សាយមាតិកាភាពយន្តដើម។',
    analyticsOverview: 'ទិដ្ឋភាពទូទៅនៃទិន្នន័យ & ការអនុវត្ត',
    totalVideos: 'វីដេអូសរុប',
    totalViews: 'ការទស្សនាសរុប',
    totalLikes: 'ការចូលចិត្តសរុប',
    followers: 'BONDS',
    subscribers: 'សមាជិក TRIBE',
    watchTime: 'ម៉ោងទស្សនា',
    hours: 'ម៉ោង',
    avgViewsPerVideo: 'ទស្សនាជាមធ្យម / វីដេអូ',
    recentUploads: 'ការផ្ទុកឡើងថ្មីៗ',
    publishedVideos: 'វីដេអូបានផ្សាយ',
    draftVideos: 'សេចក្តីព្រាង',
    removedVideos: 'មាតិកាដែលបានដកចេញ',
    restrictedVideos: 'វីដេអូមានការកម្រិត',
    noVideosYet: 'មិនទាន់មានវីដេអូនៅឡើយទេ។ ចែករំលែកវីដេអូដំបូងរបស់អ្នកជាមួយ CHENLLA CIRCLE!',
    noDraftsYet: 'មិនមានសេចក្តីព្រាងទេ។ អ្នកអាចចាប់ផ្តើមបង្កើតសេចក្តីព្រាងថ្មីគ្រប់ពេល។',
    performanceOverview: 'ទិដ្ឋភាពទូទៅនៃការអនុវត្ត',
    topPerformingVideos: 'វីដេអូដែលមានទស្សនាខ្ពស់បំផុត',

    uploadTitle: 'ផ្ទុកឡើងវីដេអូ',
    uploadSubtitle: 'បោះពុម្ពផ្សាយវីដេអូកម្រិតខ្ពស់ទៅកាន់ប៉ុស្តិ៍ CHENLLA របស់អ្នក។',
    dragDropTitle: 'អូស & ទម្លាក់ឯកសារវីដេអូនៅទីនេះ',
    dragDropSubtitle: 'ឬចុចដើម្បីជ្រើសរើសពីឧបករណ៍របស់អ្នក',
    selectVideoFile: 'ជ្រើសរើសឯកសារវីដេអូ',
    supportedFormats: 'MP4, WebM, MOV, MKV រហូតដល់ 500MB',
    videoDetails: 'ព័ត៌មានលម្អិតវីដេអូ',
    videoTitleLabel: 'ចំណងជើង (ទាមទារ)',
    videoTitlePlaceholder: 'បញ្ចូលចំណងជើងដ៏ទាក់ទាញសម្រាប់វីដេអូរបស់អ្នក',
    videoDescLabel: 'ការពិពណ៌នា',
    videoDescPlaceholder: 'រៀបរាប់ប្រាប់អ្នកទស្សនាអំពីខ្លឹមសារវីដេអូរបស់អ្នក...',
    categoryLabel: 'ប្រភេទ',
    tagsLabel: 'ស្លាក (Tags)',
    tagsPlaceholder: 'វាយបញ្ចូលស្លាក រួចចុច Enter',
    addTag: 'បន្ថែមស្លាក',
    visibilityLabel: 'ភាពមើលឃើញ',
    visibilityPublic: 'សាធារណៈ',
    visibilityPublicDesc: 'មនុស្សគ្រប់គ្នាអាចស្វែងរក និងទស្សនាវីដេអូនេះបាន',
    visibilityUnlisted: 'មិនបង្ហាញជាសាធារណៈ',
    visibilityUnlistedDesc: 'អ្នកមានតំណភ្ជាប់អាចទស្សនាបាន',
    visibilityPrivate: 'ឯកជន',
    visibilityPrivateDesc: 'មានតែអ្នក និងអ្នកគ្រប់គ្រងប៉ុណ្ណោះដែលអាចទស្សនាបាន',
    thumbnailLabel: 'រូបភាពតំណាង (Thumbnail)',
    thumbnailUpload: 'ផ្ទុកឡើងរូបភាពផ្ទាល់ខ្លួន',
    selectPresetThumbnail: 'ឬជ្រើសរើសពីរូបភាពគំរូស្ទូឌីយោ',
    videoPreview: 'មើលវីដេអូជាមុន',
    previewNote: 'ពិនិត្យមើលទិន្នន័យវីដេអូមុនពេលបោះពុម្ពផ្សាយ',

    stagePreparing: 'កំពុងរៀបចំ...',
    stageUploading: 'កំពុងផ្ទុកឡើង...',
    stageProcessing: 'កំពុងដំណើរការកម្រិត 4K...',
    stageReady: 'រួចរាល់សម្រាប់ការបោះពុម្ពផ្សាយ!',
    stageFailed: 'ការផ្ទុកឡើងបរាជ័យ',
    statusDraft: 'សេចក្តីព្រាង',
    statusPublished: 'បានផ្សាយ',
    statusRemoved: 'ត្រូវបានដកចេញដោយអ្នកសម្របសម្រួល',
    statusRestricted: 'កម្រិតអាយុ',

    actionUpload: 'ផ្ទុកឡើងវីដេអូ',
    actionPublish: 'បោះពុម្ពផ្សាយឥឡូវនេះ',
    actionPublishDraft: 'បោះពុម្ពផ្សាយសេចក្តីព្រាង',
    actionSaveDraft: 'រក្សាទុកសេចក្តីព្រាង',
    actionSaveAsDraft: 'រក្សាទុកជាសេចក្តីព្រាង',
    actionUpdateVideo: 'រក្សាទុកការផ្លាស់ប្តូរ',
    actionEdit: 'កែសម្រួល',
    actionDelete: 'លុប',
    actionUnpublish: 'ផ្លាស់ទីទៅសេចក្តីព្រាង',
    actionRetry: 'ព្យាយាមម្តងទៀត',
    actionCancel: 'បោះបង់',
    actionBack: 'ត្រឡប់ទៅស្ទូឌីយោ',
    actionContinueEditing: 'បន្តកែសម្រួល',
    actionViewOnSite: 'ទស្សនាវីដេអូ',
    actionManageVideos: 'គ្រប់គ្រងវីដេអូខ្ញុំ',

    deleteConfirm: 'តើអ្នកប្រាកដជាចង់លុបវីដេអូនេះជាអចិន្ត្រៃយ៍មែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។',
    unpublishConfirm: 'ផ្លាស់ទីវីដេអូនេះត្រឡប់ទៅសេចក្តីព្រាងវិញ? វានឹងត្រូវលាក់ពីសាធារណៈ។',
    loading: 'កំពុងផ្ទុកទិន្នន័យ...',
    savedSuccess: 'បានរក្សាទុកការផ្លាស់ប្តូរដោយជោគជ័យ!',
    publishedSuccess: 'បានបោះពុម្ពផ្សាយវីដេអូដោយជោគជ័យ!',
    deletedSuccess: 'វីដេអូត្រូវបានលុបជាអចិន្ត្រៃយ៍។',
    uploadFailed: 'ការផ្ទុកឡើងបានបរាជ័យ។ សូមពិនិត្យទម្រង់ឯកសារ និងការតភ្ជាប់បណ្តាញ។',
    emptySearch: 'រកមិនឃើញវីដេអូដែលត្រូវគ្នានោះទេ។',
    accessRestricted: 'ទាមទារគណនីអ្នកបង្កើតមាតិកា។ សូមដំឡើងគណនីរបស់អ្នកដើម្បីចូលប្រើស្ទូឌីយោ។',

    // Search & Discovery
    searchTitle: 'ស្វែងរក',
    searchResultsFor: 'លទ្ធផលសម្រាប់',
    searchPlaceholder: 'ស្វែងរកវីដេអូ អ្នកបង្កើត ប្រធានបទ...',
    searchRecent: 'ការស្វែងរកថ្មីៗ',
    searchClearHistory: 'សម្អាតប្រវត្តិ',
    searchRemoveItem: 'លុបចេញ',
    searchSuggestions: 'សំណើស្វែងរក',
    searchNoResults: 'រកមិនឃើញវីដេអូដែលត្រូវគ្នានឹងការស្វែងរករបស់អ្នកទេ',
    searchTryDifferent: 'សាកល្បងពាក្យគន្លឹះផ្សេង ឬកែសម្រួលតម្រងរបស់អ្នក',
    filterAll: 'ទាំងអស់',
    filterCategory: 'ប្រភេទ',
    filterDuration: 'ថិរវេលា',
    filterSort: 'តម្រៀបតាម',
    durationAny: 'គ្រប់ថិរវេលា',
    durationShort: 'ក្រោម ៤ នាទី',
    durationMedium: '៤ - ២០ នាទី',
    durationLong: 'លើសពី ២០ នាទី',
    sortRelevance: 'ភាពពាក់ព័ន្ធ',
    sortNewest: 'ថ្មីបំផុត',
    sortViews: 'ទស្សនាច្រើនជាងគេ',
    sortTrending: 'ពេញនិយម',
    viewGrid: 'ទិដ្ឋភាពក្រឡា',
    viewList: 'ទិដ្ឋភាពបញ្ជី',
    paginationPrev: 'មុន',
    paginationNext: 'បន្ទាប់',
    pageOf: 'ទំព័រ {current} នៃ {total}',
    exploreTitle: 'រុករក & ស្វែងយល់',
    exploreSubtitle: 'ស្វែងយល់ពីវីដេអូពេញនិយម អ្នកបង្កើតល្បីៗ និងប្រភេទកំពូលៗនៅលើ CHENLLA',
    trendingTitle: 'កំពុងពេញនិយមឥឡូវនេះ',
    trendingSubtitle: 'វីដេអូដែលមានការចូលរួមច្រើនជាងគេក្នុង CHENLLA CIRCLE',
    newUploads: 'ការផ្ទុកឡើងថ្មីៗ',
    popularCategories: 'ប្រភេទពេញនិយម',
    recommendedCreators: 'អ្នកបង្កើតដែលបានណែនាំ',
    recommendedForYou: 'ណែនាំសម្រាប់អ្នក',
    upNext: 'បន្ទាប់ទៀត',
    moreLikeThis: 'ស្រដៀងគ្នានេះ',
    followCreator: 'ភ្ជាប់ BOND',
    followingCreator: 'បានភ្ជាប់ BOND',

    // Channel & Profile System (STEP 8)
    channelHome: 'ទំព័រដើម',
    channelVideos: 'វីដេអូ',
    channelShorts: 'PULSE',
    channelPlaylists: 'បញ្ជីចាក់',
    channelAbout: 'អំពី',
    subscribe: 'ចូលរួម TRIBE',
    subscribed: 'នៅក្នុង TRIBE',
    unsubscribe: 'ចាកចេញពី TRIBE',
    shareChannel: 'ចែករំលែកឆានែល',
    reportChannel: 'រាយការណ៍ឆានែល',
    channelSettings: 'ការកំណត់ឆានែល',
    channelAnalyticsTab: 'ការវិភាគឆានែល',
    subscribersListTab: 'សមាជិក TRIBE',
    featuredVideo: 'វីដេអូពិសេស',
    latestUploads: 'ការផ្ទុកឡើងចុងក្រោយ',
    popularVideos: 'វីដេអូពេញនិយម',
    searchWithinChannel: 'ស្វែងរកក្នុងឆានែលនេះ...',
    searchChannelPlaceholder: 'ស្វែងរកក្នុងឆានែលនេះ...',
    noChannelVideosFound: 'រកមិនឃើញវីដេអូក្នុងឆានែលនេះទេ។',
    noChannelVideos: 'អ្នកបង្កើតនេះមិនទាន់មានវីដេអូសាធារណៈនៅឡើយទេ។',
    noChannelShorts: 'មិនទាន់មាន PULSE នៅឡើយទេ។',
    noChannelPlaylists: 'មិនមានបញ្ជីចាក់សាធារណៈទេ។',
    channelStats: 'ស្ថិតិឆានែល',
    joinedOn: 'បានចូលរួម CHENLLA',
    channelLinks: 'តំណភ្ជាប់ & បណ្តាញសង្គម',
    copiedToClipboard: 'បានចម្លងតំណភ្ជាប់ឆានែល!',
    subscriberGrowth: 'កំណើន TRIBE',
    recentPerformance: 'ដំណើរការក្នុងរយៈពេល ៣០ ថ្ងៃចុងក្រោយ',
    noSubscribersYet: 'មិនទាន់មានសមាជិក TRIBE នៅឡើយទេ។ ចែករំលែកឆានែលរបស់អ្នកដើម្បីបង្កើន CIRCLE!',
    editChannelTitle: 'ការកំណត់កម្រងព័ត៌មានឆានែល',
    editChannelSubtitle: 'ប្ដូរតាមបំណងនូវរូបតំណាង បដា និងជីវប្រវត្តិឆានែលរបស់អ្នក។',
    displayNameLabel: 'ឈ្មោះបង្ហាញ',
    handleLabel: 'ឈ្មោះសម្គាល់ឆានែល (@)',
    bioLabel: 'ជីវប្រវត្តិ & រឿងរ៉ាវឆានែល',
    locationLabel: 'ទីតាំង',
    websiteLabel: 'គេហទំព័រ',
    socialLinksLabel: 'តំណភ្ជាប់បណ្តាញសង្គម',
    avatarUploadLabel: 'រូបភាពតំណាង (អតិបរមា 5MB)',
    bannerUploadLabel: 'បដាឆានែល / គម្រប (អតិបរមា 10MB)',
    saveChannelSettings: 'រក្សាទុកការកំណត់ឆានែល',
    viewPublicChannel: 'មើលឆានែលសាធារណៈ',
    mySubscriptions: 'TRIBES របស់ខ្ញុំ',
    noSubscriptionsYet: 'អ្នកមិនទាន់បានចូលរួម TRIBE ណាមួយនៅឡើយទេ។',
    channelsFound: 'ឆានែល',
    libraryOverview: 'ទិដ្ឋភាពទូទៅនៃបណ្ណាល័យ',
    watchHistoryTitle: 'ប្រវត្តិនៃការទស្សនា',
    continueWatchingTitle: 'បន្តទស្សនា',
    watchLaterTitle: 'ទស្សនាពេលក្រោយ',
    likedVideosTitle: 'វីដេអូដែលចូលចិត្ត',
    savedVideosTitle: 'វីដេអូដែលបានរក្សាទុក',
    playlistsTitle: 'បញ្ជីចាក់',
    subscribedChannelsTitle: 'TRIBES របស់ខ្ញុំ',
    accountSettingsTitle: 'ការកំណត់គណនី',
    privacySettingsTitle: 'ការកំណត់ភាពឯកជន',
    accountDataTitle: 'ការគ្រប់គ្រងទិន្នន័យគណនី',
    clearHistoryBtn: 'សម្អាតប្រវត្តិនៃការទស្សនា',
    pauseHistoryBtn: 'ផ្អាកប្រវត្តិ',
    resumeHistoryBtn: 'បន្តប្រវត្តិឡើងវិញ',
    historyPausedNotice: 'ការកត់ត្រាប្រវត្តិត្រូវបានផ្អាក។ សកម្មភាពទស្សនាថ្មីៗនឹងមិនត្រូវបានរក្សាទុកទេ។',
    createPlaylistBtn: 'បង្កើតបញ្ជីចាក់',
    playlistTitleLabel: 'ចំណងជើងបញ្ជីចាក់',
    playlistDescLabel: 'ការពិពណ៌នា (ស្រេចចិត្ត)',
    resumeAt: 'បន្តនៅ',
    removeFromHistory: 'លុបចេញពីប្រវត្តិ',
    removeFromWatchLater: 'លុបចេញពីទស្សនាពេលក្រោយ',
    exportDataBtn: 'នាំចេញទិន្នន័យគណនីរបស់ខ្ញុំ',
    deleteAccountBtn: 'លុបគណនី',
    dangerZone: 'តំបន់គ្រោះថ្នាក់',
    confirmDeleteAccount: 'បញ្ជាក់ការលុបគណនី',
    emptyHistoryText: 'មិនទាន់មានប្រវត្តិនៃការទស្សនានៅឡើយទេ។ ចាប់ផ្តើមស្វែងរកវីដេអូល្អៗលើ CHENLLA!',
    emptyContinueWatchingText: 'គ្មានវីដេអូដែលមិនទាន់មើលចប់ទេ។ អ្នកបានមើលចប់ទាំងអស់!',
    emptyWatchLaterText: 'បញ្ជីទស្សនាពេលក្រោយរបស់អ្នកទទេ។ រក្សាទុកវីដេអូដើម្បីមើលនៅពេលក្រោយ។',
    emptyPlaylistsText: 'មិនទាន់មានបញ្ជីចាក់នៅឡើយទេ។ បង្កើតបញ្ជីចាក់ដើម្បីរៀបចំវីដេអូដែលអ្នកចូលចិត្ត។',
    emptyLikedText: 'មិនទាន់មានវីដេអូដែលចូលចិត្តនៅឡើយទេ។ ចុចចូលចិត្តលើវីដេអូដែលអ្នកស្រលាញ់!',
    emptySavedText: 'មិនទាន់មានវីដេអូដែលបានរក្សាទុកនៅឡើយទេ។',
    playAllBtn: 'ចាក់ទាំងអស់',
    shufflePlayBtn: 'ចាក់ច្របល់',
    sharePlaylistBtn: 'ចែករំលែកបញ្ជីចាក់',
    saveChanges: 'រក្សាទុកការផ្លាស់ប្តូរ',
    preferredLanguage: 'ភាសាដែលពេញចិត្ត',
    themePreference: 'រូបរាងដែលពេញចិត្ត',
    themeDark: 'រចនាប័ទ្មងងឹត',
    themeLight: 'រចនាប័ទ្មភ្លឺ',
    themeSystem: 'តាមប្រព័ន្ធ',
    adminDashboard: 'ផ្ទាំងគ្រប់គ្រងអ្នកគ្រប់គ្រង',
    adminModeration: 'ការសម្របសម្រួលខ្លឹមសារ',
    adminOverview: 'ទិដ្ឋភាពទូទៅនៃប្រព័ន្ធ',
    moderationQueue: 'ជួរត្រួតពិនិត្យខ្លឹមសារ',
    userManagement: 'ការគ្រប់គ្រងគណនីអ្នកប្រើប្រាស់',
    creatorManagement: 'ការគ្រប់គ្រងប៉ុស្តិ៍អ្នកបង្កើត',
    auditTrail: 'កំណត់ត្រាសវនកម្ម',
        databaseHealth: 'សុខភាពមូលដ្ឋានទិន្នន័យ',

    // Brand Terminology (STEP 17)
    explorePulse: 'រុករក PULSE',
    pulseFeed: 'មតិព័ត៌មាន PULSE',
    createPulse: 'បង្កើត PULSE',
    bond: 'BOND',
    bonded: 'បានភ្ជាប់ BOND',
    myBonds: 'BONDS របស់ខ្ញុំ',
    bondCount: 'ចំនួន BOND',
    unbond: 'ផ្ដាច់ BOND',
    circle: 'CIRCLE',
    myCircle: 'CIRCLE របស់ខ្ញុំ',
    circleMembers: 'សមាជិក CIRCLE',
    circleCommunity: 'សហគមន៍ CIRCLE',
    joinTribe: 'ចូលរួម TRIBE',
    inTribe: 'នៅក្នុង TRIBE',
    myTribes: 'TRIBES របស់ខ្ញុំ',
    tribeMembers: 'សមាជិក TRIBE',
    leaveTribe: 'ចាកចេញពី TRIBE',
    becomeAlly: 'ក្លាយជា ALLY',
    myAllies: 'ALLIES របស់ខ្ញុំ',
    allyCommunity: 'សហគមន៍ ALLY',
    allyBadge: 'ALLY',
    creatorAlly: 'អ្នកគាំទ្រ ALLY'
  },
  zh: {
    navHome: '首页',
    navShorts: 'PULSE',
    navExplore: '探索',
    navTrending: '热门趋势',
    navCategories: '分类频道',
    navCreators: '创作者',
    shortsTitle: 'PULSE 视界',
    shortsEmpty: '暂无 PULSE 视频。',
    shortsNext: '下一个 PULSE',
    shortsPrev: '上一个 PULSE',
    shortsComments: '评论',
    shortsShare: '分享',
    shortsLinkCopied: '链接已复制到剪贴板！',
    shortsMute: '静音',
    shortsUnmute: '取消静音',
    shortsFollow: 'BOND',
    shortsFollowing: '已 BOND',
    shortsReport: '举报',
    navStudio: '创作工作室',
    navMyVideos: '我的视频',
    navUpload: '上传视频',
    navAccount: '个人中心',
    navSignIn: '登录',
    navSignOut: '退出登录',
    becomeCreator: '加入创作者计划',
    creatorProgram: 'CHENLLA 创作合伙人',

    studioTitle: '创作工作室',
    studioSubtitle: '追踪播放数据、管理视频媒体库，发布高品质原创视听内容。',
    analyticsOverview: '数据分析与表现概览',
    totalVideos: '视频总数',
    totalViews: '总播放量',
    totalLikes: '获赞总数',
    followers: 'BONDS',
    subscribers: 'TRIBE 成员',
    watchTime: '总观看时长',
    hours: '小时',
    avgViewsPerVideo: '平均播放 / 视频',
    recentUploads: '最新上传',
    publishedVideos: '已发布视频',
    draftVideos: '草稿箱',
    removedVideos: '已下架内容',
    restrictedVideos: '受限视频',
    noVideosYet: '暂无上传视频。立即向 CHENLLA CIRCLE 分享您的第一个作品！',
    noDraftsYet: '草稿箱为空。随时可以保存未完成的内容。',
    performanceOverview: '表现概览',
    topPerformingVideos: '最受欢迎视频',

    uploadTitle: '上传视频',
    uploadSubtitle: '将超高清视频发布到您的 CHENLLA 专属频道。',
    dragDropTitle: '拖拽视频文件至此处',
    dragDropSubtitle: '或点击浏览本地文件',
    selectVideoFile: '选择视频文件',
    supportedFormats: '支持 MP4, WebM, MOV, MKV 格式，最大 500MB',
    videoDetails: '视频基本信息',
    videoTitleLabel: '标题（必填）',
    videoTitlePlaceholder: '为视频起一个吸引人的标题',
    videoDescLabel: '视频简介',
    videoDescPlaceholder: '向观众介绍视频的故事与精彩看点...',
    categoryLabel: '分类频道',
    tagsLabel: '标签 Tags',
    tagsPlaceholder: '输入标签后按回车 Enter',
    addTag: '添加标签',
    visibilityLabel: '可见范围',
    visibilityPublic: '公开',
    visibilityPublicDesc: '所有人均可搜索和观看此视频',
    visibilityUnlisted: '不公开列出',
    visibilityUnlistedDesc: '仅拥有链接的用户可观看',
    visibilityPrivate: '仅自己可见',
    visibilityPrivateDesc: '仅您和平台管理员可以访问',
    thumbnailLabel: '视频封面',
    thumbnailUpload: '上传自定义封面',
    selectPresetThumbnail: '或选用官方精选封面预设',
    videoPreview: '视频效果预览',
    previewNote: '发布前请核对视频媒体与元数据',

    stagePreparing: '正在准备上传...',
    stageUploading: '正在上传视频文件...',
    stageProcessing: '正在处理 4K 画质...',
    stageReady: '处理完成，准备就绪！',
    stageFailed: '上传失败',
    statusDraft: '草稿',
    statusPublished: '已公开发布',
    statusRemoved: '因审核下架',
    statusRestricted: '年龄受限',

    actionUpload: '上传视频',
    actionPublish: '立即发布',
    actionPublishDraft: '发布草稿',
    actionSaveDraft: '保存草稿',
    actionSaveAsDraft: '保存为草稿',
    actionUpdateVideo: '保存修改',
    actionEdit: '编辑',
    actionDelete: '删除',
    actionUnpublish: '转入草稿箱',
    actionRetry: '重试',
    actionCancel: '取消',
    actionBack: '返回工作室',
    actionContinueEditing: '继续编辑',
    actionViewOnSite: '前往播放',
    actionManageVideos: '管理我的作品',

    deleteConfirm: '您确定要永久删除此视频吗？此操作无法撤销。',
    unpublishConfirm: '确定将此视频移至草稿箱？它将从公共发现流中隐藏。',
    loading: '加载中...',
    savedSuccess: '更改已成功保存！',
    publishedSuccess: '视频已成功发布！',
    deletedSuccess: '视频已永久删除。',
    uploadFailed: '上传失败，请检查文件格式及网络连接。',
    emptySearch: '未找到符合条件的视频。',
    accessRestricted: '需要创作者权限。请升级您的账户以进入创作工作室。',

    // Search & Discovery
    searchTitle: '搜索',
    searchResultsFor: '搜索结果：',
    searchPlaceholder: '搜索视频、创作者、频道主题...',
    searchRecent: '最近搜索',
    searchClearHistory: '清空搜索历史',
    searchRemoveItem: '删除',
    searchSuggestions: '搜索推荐',
    searchNoResults: '未找到与您搜索匹配的视频',
    searchTryDifferent: '尝试更换关键词或调整筛选条件',
    filterAll: '全部',
    filterCategory: '分类',
    filterDuration: '时长',
    filterSort: '排序方式',
    durationAny: '不限时长',
    durationShort: '4 分钟以内',
    durationMedium: '4 - 20 分钟',
    durationLong: '20 分钟以上',
    sortRelevance: '相关度最高',
    sortNewest: '最新发布',
    sortViews: '最多播放',
    sortTrending: '当前热门',
    viewGrid: '网格视图',
    viewList: '列表视图',
    paginationPrev: '上一页',
    paginationNext: '下一页',
    pageOf: '第 {current} 页 / 共 {total} 页',
    exploreTitle: '发现与探索',
    exploreSubtitle: '在 CHENLLA 探索最新热门发布、卓越创作者和顶尖频道。',
    trendingTitle: '时下热门',
    trendingSubtitle: 'CHENLLA CIRCLE 互动量最高的热门内容',
    newUploads: '最新上传',
    popularCategories: '热门分类',
    recommendedCreators: '推荐创作者',
    recommendedForYou: '为您推荐',
    upNext: '接下来播放',
    moreLikeThis: '类似内容',
    followCreator: 'BOND 关联',
    followingCreator: '已 BOND',

    // Channel & Profile System (STEP 8)
    channelHome: '主页',
    channelVideos: '视频',
    channelShorts: 'PULSE',
    channelPlaylists: '播放列表',
    channelAbout: '简介',
    subscribe: '加入 TRIBE',
    subscribed: '已在 TRIBE',
    unsubscribe: '退出 TRIBE',
    shareChannel: '分享频道',
    reportChannel: '举报频道',
    channelSettings: '频道设置',
    channelAnalyticsTab: '频道分析',
    subscribersListTab: 'TRIBE 成员列表',
    featuredVideo: '精选视频',
    latestUploads: '最新上传',
    popularVideos: '热门视频',
    searchWithinChannel: '在此频道内搜索...',
    searchChannelPlaceholder: '在此频道内搜索...',
    noChannelVideosFound: '未找到符合条件的频道视频。',
    noChannelVideos: '该创作者尚未上传任何公开视频。',
    noChannelShorts: '暂未发布任何 PULSE 视频。',
    noChannelPlaylists: '暂无公开播放列表。',
    channelStats: '频道统计',
    joinedOn: '加入 CHENLLA 时间',
    channelLinks: '链接与社交网络',
    copiedToClipboard: '频道链接已复制到剪贴板！',
    subscriberGrowth: 'TRIBE 增长趋势',
    recentPerformance: '近30天表现',
    noSubscribersYet: '暂无 TRIBE 成员。分享您的频道以壮大您的 CIRCLE！',
    editChannelTitle: '频道与个人资料设置',
    editChannelSubtitle: '自定义您的公开频道形象、品牌视觉、封面横幅和简介。',
    displayNameLabel: '显示名称',
    handleLabel: '频道唯一标识 (@)',
    bioLabel: '频道简介与故事',
    locationLabel: '所在地',
    websiteLabel: '官方网站',
    socialLinksLabel: '社交媒体链接',
    avatarUploadLabel: '头像图片 (最大 5MB)',
    bannerUploadLabel: '频道横幅封面 (最大 10MB)',
    saveChannelSettings: '保存频道设置',
    viewPublicChannel: '查看公开频道',
    mySubscriptions: '我的 TRIBES',
    noSubscriptionsYet: '您尚未加入任何 TRIBE 部落。',
    channelsFound: '创作者频道',
    libraryOverview: '媒体库概览',
    watchHistoryTitle: '观看历史',
    continueWatchingTitle: '继续观看',
    watchLaterTitle: '稍后观看',
    likedVideosTitle: '赞过的视频',
    savedVideosTitle: '已收藏的视频',
    playlistsTitle: '播放列表',
    subscribedChannelsTitle: '已加入的 TRIBES',
    accountSettingsTitle: '账户设置',
    privacySettingsTitle: '隐私设置',
    accountDataTitle: '账户数据管理',
    clearHistoryBtn: '清除全部历史',
    pauseHistoryBtn: '暂停记录历史',
    resumeHistoryBtn: '恢复记录历史',
    historyPausedNotice: '观看历史记录已暂停，后续观看进度将不会被记录。',
    createPlaylistBtn: '创建播放列表',
    playlistTitleLabel: '播放列表标题',
    playlistDescLabel: '描述（可选）',
    resumeAt: '继续播放于',
    removeFromHistory: '从历史记录中移除',
    removeFromWatchLater: '从稍后观看中移除',
    exportDataBtn: '导出我的账户数据',
    deleteAccountBtn: '删除账户',
    dangerZone: '危险区域',
    confirmDeleteAccount: '确认删除账户',
    emptyHistoryText: '暂无观看历史，在 CHENLLA 上探索精彩视频吧！',
    emptyContinueWatchingText: '暂无未看完的视频，您已全部看完！',
    emptyWatchLaterText: '稍后观看列表为空，保存视频以便随时观看。',
    emptyPlaylistsText: '暂无自建播放列表，创建列表以分类收藏您的心仪影像。',
    emptyLikedText: '暂无点赞视频，为您喜欢的视频点个赞吧！',
    emptySavedText: '暂无收藏的视频。',
    playAllBtn: '播放全部',
    shufflePlayBtn: '随机播放',
    sharePlaylistBtn: '分享列表',
    saveChanges: '保存更改',
    preferredLanguage: '首选语言',
    themePreference: '界面外观',
    themeDark: '深色模式',
    themeLight: '浅色模式',
    themeSystem: '跟随系统',
    adminDashboard: '管理控制台',
    adminModeration: '内容审核',
    adminOverview: '平台概览',
    moderationQueue: '审核队列',
    userManagement: '用户管理',
    creatorManagement: '创作者频道管理',
    auditTrail: '审计日志',
        databaseHealth: '数据库完整性',

    // Brand Terminology (STEP 17)
    explorePulse: '探索 PULSE',
    pulseFeed: 'PULSE 动态流',
    createPulse: '创作 PULSE',
    bond: 'BOND 关联',
    bonded: '已结成 BOND',
    myBonds: '我的 BONDS',
    bondCount: 'BOND 关联数',
    unbond: '解除 BOND',
    circle: 'CIRCLE 圈子',
    myCircle: '我的 CIRCLE',
    circleMembers: 'CIRCLE 圈友',
    circleCommunity: 'CIRCLE 社区',
    joinTribe: '加入 TRIBE',
    inTribe: '已在 TRIBE',
    myTribes: '我的 TRIBES',
    tribeMembers: 'TRIBE 成员',
    leaveTribe: '退出 TRIBE',
    becomeAlly: '成为 ALLY',
    myAllies: '我的 ALLIES',
    allyCommunity: 'ALLY 专属圈',
    allyBadge: 'ALLY',
    creatorAlly: '创作者 ALLY'
  },
  fr: {
    navHome: 'Accueil',
    navShorts: 'PULSE',
    navExplore: 'Explorer',
    navTrending: 'Tendances',
    navCategories: 'Catégories',
    navCreators: 'Créateurs',
    shortsTitle: 'PULSE',
    shortsEmpty: 'Aucun PULSE disponible pour le moment.',
    shortsNext: 'PULSE suivant',
    shortsPrev: 'PULSE précédent',
    shortsComments: 'Commentaires',
    shortsShare: 'Partager',
    shortsLinkCopied: 'Lien copié dans le presse-papiers !',
    shortsMute: 'Couper le son',
    shortsUnmute: 'Activer le son',
    shortsFollow: 'BOND',
    shortsFollowing: 'Bonded',
    shortsReport: 'Signaler',
    navStudio: 'Studio Créateur',
    navMyVideos: 'Mes Vidéos',
    navUpload: 'Mettre en ligne',
    navAccount: 'Compte',
    navSignIn: 'Connexion',
    navSignOut: 'Déconnexion',
    becomeCreator: 'Devenir Créateur',
    creatorProgram: 'Partenaire Studio CHENLLA',

    studioTitle: 'Studio Créateur',
    studioSubtitle: 'Analysez vos statistiques, gérez votre vidéothèque et publiez vos créations cinématographiques.',
    analyticsOverview: 'Statistiques & Performances',
    totalVideos: 'Vidéos au total',
    totalViews: 'Vues totales',
    totalLikes: 'Mentions J\'aime',
    followers: 'BONDS',
    subscribers: 'Membres de la TRIBE',
    watchTime: 'Temps de visionnage',
    hours: 'h',
    avgViewsPerVideo: 'Vues moy. / vidéo',
    recentUploads: 'Dernières mises en ligne',
    publishedVideos: 'Vidéos publiées',
    draftVideos: 'Brouillons',
    removedVideos: 'Contenus retirés',
    restrictedVideos: 'Vidéos restreintes',
    noVideosYet: 'Aucune vidéo mise en ligne. Partagez votre premier film avec le CIRCLE CHENLLA !',
    noDraftsYet: 'Aucun brouillon en cours. Commencez une ébauche à tout moment.',
    performanceOverview: 'Aperçu des performances',
    topPerformingVideos: 'Vidéos les plus vues',

    uploadTitle: 'Mettre en ligne une vidéo',
    uploadSubtitle: 'Diffusez des vidéos haute définition sur votre chaîne CHENLLA.',
    dragDropTitle: 'Glissez-déposez votre vidéo ici',
    dragDropSubtitle: 'ou cliquez pour parcourir vos fichiers',
    selectVideoFile: 'Sélectionner un fichier',
    supportedFormats: 'MP4, WebM, MOV, MKV jusqu\'à 500 Mo',
    videoDetails: 'Détails de la vidéo',
    videoTitleLabel: 'Titre (obligatoire)',
    videoTitlePlaceholder: 'Donnez un titre captivant à votre vidéo',
    videoDescLabel: 'Description',
    videoDescPlaceholder: 'Décrivez l\'histoire de votre vidéo...',
    categoryLabel: 'Catégorie',
    tagsLabel: 'Mots-clés (Tags)',
    tagsPlaceholder: 'Tapez un mot-clé et appuyez sur Entrée',
    addTag: 'Ajouter',
    visibilityLabel: 'Visibilité',
    visibilityPublic: 'Publique',
    visibilityPublicDesc: 'Tout le monde peut rechercher et regarder cette vidéo',
    visibilityUnlisted: 'Non répertoriée',
    visibilityUnlistedDesc: 'Seules les personnes disposant du lien peuvent la voir',
    visibilityPrivate: 'Privée',
    visibilityPrivateDesc: 'Visible uniquement par vous et les administrateurs',
    thumbnailLabel: 'Miniature',
    thumbnailUpload: 'Importer une miniature personnalisée',
    selectPresetThumbnail: 'Ou choisir parmi les préréglages du studio',
    videoPreview: 'Aperçu vidéo',
    previewNote: 'Vérifiez les informations avant la publication',

    stagePreparing: 'Préparation...',
    stageUploading: 'Mise en ligne en cours...',
    stageProcessing: 'Traitement 4K en cours...',
    stageReady: 'Prête à être publiée !',
    stageFailed: 'Échec de la mise en ligne',
    statusDraft: 'Brouillon',
    statusPublished: 'Publiée',
    statusRemoved: 'Retirée par la modération',
    statusRestricted: 'Contenu avec limite d\'âge',

    actionUpload: 'Mettre en ligne',
    actionPublish: 'Publier maintenant',
    actionPublishDraft: 'Publier le brouillon',
    actionSaveDraft: 'Enregistrer le brouillon',
    actionSaveAsDraft: 'Enregistrer comme brouillon',
    actionUpdateVideo: 'Enregistrer les modifications',
    actionEdit: 'Modifier',
    actionDelete: 'Supprimer',
    actionUnpublish: 'Passer en brouillon',
    actionRetry: 'Réessayer',
    actionCancel: 'Annuler',
    actionBack: 'Retour au Studio',
    actionContinueEditing: 'Continuer l\'édition',
    actionViewOnSite: 'Regarder la vidéo',
    actionManageVideos: 'Gérer mes vidéos',

    deleteConfirm: 'Voulez-vous vraiment supprimer définitivement cette vidéo ? Cette action est irréversible.',
    unpublishConfirm: 'Déplacer cette vidéo vers les brouillons ? Elle ne sera plus visible publiquement.',
    loading: 'Chargement des données...',
    savedSuccess: 'Modifications enregistrées avec succès !',
    publishedSuccess: 'Vidéo publiée avec succès !',
    deletedSuccess: 'Vidéo définitivement supprimée.',
    uploadFailed: 'Échec de la mise en ligne. Veuillez vérifier le format et votre connexion.',
    emptySearch: 'Aucune vidéo trouvée.',
    accessRestricted: 'Accès créateur requis. Mettez votre compte à niveau pour accéder au studio.',

    // Search & Discovery
    searchTitle: 'Recherche',
    searchResultsFor: 'Résultats pour',
    searchPlaceholder: 'Rechercher vidéos, créateurs, thèmes...',
    searchRecent: 'Recherches récentes',
    searchClearHistory: 'Effacer l\'historique',
    searchRemoveItem: 'Supprimer',
    searchSuggestions: 'Suggestions',
    searchNoResults: 'Aucune vidéo trouvée pour votre recherche',
    searchTryDifferent: 'Essayez d\'autres mots-clés ou ajustez vos filtres',
    filterAll: 'Tout',
    filterCategory: 'Catégorie',
    filterDuration: 'Durée',
    filterSort: 'Trier par',
    durationAny: 'Toutes durées',
    durationShort: 'Moins de 4 min',
    durationMedium: '4 à 20 min',
    durationLong: 'Plus de 20 min',
    sortRelevance: 'Pertinence',
    sortNewest: 'Plus récent',
    sortViews: 'Plus vues',
    sortTrending: 'Tendances',
    viewGrid: 'Grille',
    viewList: 'Liste',
    paginationPrev: 'Précédent',
    paginationNext: 'Suivant',
    pageOf: 'Page {current} sur {total}',
    exploreTitle: 'Explorer & Découvrir',
    exploreSubtitle: 'Découvrez les tendances, créateurs renommés et catégories phares sur CHENLLA.',
    trendingTitle: 'Tendances actuelles',
    trendingSubtitle: 'Les vidéos les plus populaires au sein du CIRCLE CHENLLA',
    newUploads: 'Nouveautés',
    popularCategories: 'Catégories populaires',
    recommendedCreators: 'Créateurs recommandés',
    recommendedForYou: 'Recommandé pour vous',
    upNext: 'À suivre',
    moreLikeThis: 'Vidéos similaires',
    followCreator: 'BOND',
    followingCreator: 'Bonded',

    // Channel & Profile System (STEP 8)
    channelHome: 'Accueil',
    channelVideos: 'Vidéos',
    channelShorts: 'PULSE',
    channelPlaylists: 'Playlists',
    channelAbout: 'À propos',
    subscribe: 'Rejoindre la TRIBE',
    subscribed: 'Dans la TRIBE',
    unsubscribe: 'Quitter la TRIBE',
    shareChannel: 'Partager la chaîne',
    reportChannel: 'Signaler la chaîne',
    channelSettings: 'Paramètres de la chaîne',
    channelAnalyticsTab: 'Statistiques de la chaîne',
    subscribersListTab: 'Membres de la TRIBE',
    featuredVideo: 'Vidéo à la une',
    latestUploads: 'Dernières vidéos',
    popularVideos: 'Vidéos populaires',
    searchWithinChannel: 'Rechercher sur cette chaîne...',
    searchChannelPlaceholder: 'Rechercher sur cette chaîne...',
    noChannelVideosFound: 'Aucune vidéo ne correspond à votre recherche sur cette chaîne.',
    noChannelVideos: 'Ce créateur n\'a pas encore publié de vidéo publique.',
    noChannelShorts: 'Aucun PULSE publié par ce créateur pour le moment.',
    noChannelPlaylists: 'Aucune playlist publique disponible.',
    channelStats: 'Statistiques de la chaîne',
    joinedOn: 'Membre de CHENLLA depuis',
    channelLinks: 'Liens & Réseaux sociaux',
    copiedToClipboard: 'Lien de la chaîne copié dans le presse-papiers !',
    subscriberGrowth: 'Croissance de la TRIBE',
    recentPerformance: 'Performances sur 30 jours',
    noSubscribersYet: 'Aucun membre de TRIBE pour le moment. Partagez votre chaîne pour développer votre CIRCLE !',
    editChannelTitle: 'Paramètres du profil de chaîne',
    editChannelSubtitle: 'Personnalisez votre identité publique, votre bannière, vos liens et votre biographie.',
    displayNameLabel: 'Nom d\'affichage',
    handleLabel: 'Identifiant (@)',
    bioLabel: 'Description & Biographie',
    locationLabel: 'Localisation',
    websiteLabel: 'Site web',
    socialLinksLabel: 'Réseaux sociaux',
    avatarUploadLabel: 'Photo de profil (Max 5Mo)',
    bannerUploadLabel: 'Bannière de chaîne (Max 10Mo)',
    saveChannelSettings: 'Enregistrer les paramètres',
    viewPublicChannel: 'Voir la chaîne publique',
    mySubscriptions: 'Mes TRIBES',
    noSubscriptionsYet: 'Vous n\'avez rejoint aucune TRIBE pour le moment.',
    channelsFound: 'Chaînes créateurs',
    libraryOverview: 'Aperçu de la bibliothèque',
    watchHistoryTitle: 'Historique de visionnage',
    continueWatchingTitle: 'Reprendre la lecture',
    watchLaterTitle: 'À regarder plus tard',
    likedVideosTitle: 'Vidéos « J\'aime »',
    savedVideosTitle: 'Vidéos enregistrées',
    playlistsTitle: 'Playlists',
    subscribedChannelsTitle: 'Mes TRIBES',
    accountSettingsTitle: 'Paramètres du compte',
    privacySettingsTitle: 'Paramètres de confidentialité',
    accountDataTitle: 'Gestion des données du compte',
    clearHistoryBtn: 'Effacer l\'historique',
    pauseHistoryBtn: 'Suspendre l\'historique',
    resumeHistoryBtn: 'Reprendre l\'historique',
    historyPausedNotice: 'L\'enregistrement de l\'historique est suspendu. Vos lectures actuelles ne sont pas mémorisées.',
    createPlaylistBtn: 'Créer une playlist',
    playlistTitleLabel: 'Titre de la playlist',
    playlistDescLabel: 'Description (optionnelle)',
    resumeAt: 'Reprendre à',
    removeFromHistory: 'Supprimer de l\'historique',
    removeFromWatchLater: 'Retirer de « À regarder plus tard »',
    exportDataBtn: 'Exporter mes données',
    deleteAccountBtn: 'Supprimer mon compte',
    dangerZone: 'Zone de danger',
    confirmDeleteAccount: 'Confirmer la suppression',
    emptyHistoryText: 'Aucun historique pour le moment. Explorez de superbes vidéos sur CHENLLA !',
    emptyContinueWatchingText: 'Aucune vidéo en cours. Vous êtes à jour !',
    emptyWatchLaterText: 'Votre liste est vide. Ajoutez des vidéos à regarder quand vous voulez.',
    emptyPlaylistsText: 'Aucune playlist créée. Créez votre première playlist pour organiser vos vidéos favorites.',
    emptyLikedText: 'Aucune vidéo aimée pour le moment. Aimez les créations qui vous inspirent !',
    emptySavedText: 'Aucune vidéo enregistrée pour le moment.',
    playAllBtn: 'Tout lire',
    shufflePlayBtn: 'Lecture aléatoire',
    sharePlaylistBtn: 'Partager la playlist',
    saveChanges: 'Enregistrer',
    preferredLanguage: 'Langue préférée',
    themePreference: 'Thème d\'affichage',
    themeDark: 'Mode sombre',
    themeLight: 'Mode clair',
    themeSystem: 'Système',
    adminDashboard: 'Tableau de bord administrateur',
    adminModeration: 'Modération du contenu',
    adminOverview: 'Aperçu de la plateforme',
    moderationQueue: 'File de modération',
    userManagement: 'Gestion des utilisateurs',
    creatorManagement: 'Gestion des créateurs',
    auditTrail: 'Journal d\'audit',
        databaseHealth: 'Intégrité de la base de données',

    // Brand Terminology (STEP 17)
    explorePulse: 'Explorer PULSE',
    pulseFeed: 'Flux PULSE',
    createPulse: 'Créer un PULSE',
    bond: 'BOND',
    bonded: 'Bonded',
    myBonds: 'Mes BONDS',
    bondCount: 'Nombre de BONDS',
    unbond: 'Rompre le BOND',
    circle: 'CIRCLE',
    myCircle: 'Mon CIRCLE',
    circleMembers: 'Membres du CIRCLE',
    circleCommunity: 'Communauté CIRCLE',
    joinTribe: 'Rejoindre la TRIBE',
    inTribe: 'Dans la TRIBE',
    myTribes: 'Mes TRIBES',
    tribeMembers: 'Membres de la TRIBE',
    leaveTribe: 'Quitter la TRIBE',
    becomeAlly: 'Devenir un ALLY',
    myAllies: 'Mes ALLIES',
    allyCommunity: 'Communauté ALLY',
    allyBadge: 'ALLY',
    creatorAlly: 'ALLY Créateur'
  }
};

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextType>({
  language: 'en',
  setLanguage: () => {},
  t: translations.en
});

const STORAGE_LANG_KEY = 'chenlla_language';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_LANG_KEY) as Language;
      if (stored && ['en', 'km', 'zh', 'fr'].includes(stored)) {
        return stored;
      }
    } catch {}
    return 'en';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {}
  };

  const t = translations[language] || translations.en;

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => useContext(I18nContext);
