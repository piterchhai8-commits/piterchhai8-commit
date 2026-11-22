export type VideoVisibility = 'public' | 'unlisted' | 'private';
export type VideoStatus = 'uploading' | 'processing' | 'ready' | 'failed' | 'published' | 'draft';
export type ModerationStatus = 'active' | 'under_review' | 'restricted' | 'removed';
export type ReportReason = 
  | 'Spam' 
  | 'Copyright' 
  | 'Non-consensual content' 
  | 'Illegal content' 
  | 'Harassment' 
  | 'Impersonation'
  | 'Scam'
  | 'Other';

export interface SocialLinks {
  website?: string;
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  twitter?: string;
  youtube?: string;
}

export interface Creator {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  coverImage?: string;
  banner?: string;
  verified: boolean;
  followers: number;
  subscribersCount?: number;
  following: number;
  bio: string;
  category: string;
  location?: string;
  website?: string;
  socialLinks?: SocialLinks;
  totalViews: number;
  videosCount: number;
  isFollowed?: boolean;
  isSubscribed?: boolean;
  channelVisibility?: 'public' | 'unlisted' | 'private';
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatorChannel extends Creator {
  channelId: string;
  ownerId: string;
  displayName: string;
  banner: string;
  subscriberCount: number;
  totalVideos: number;
  isOwner?: boolean;
}

export interface ChannelSubscriber {
  id: string;
  subscriberId: string;
  name: string;
  handle: string;
  avatar: string;
  subscribedAt: string;
}

export interface SubscriberGrowthPoint {
  date: string;
  count: number;
  newSubscribers: number;
}

export interface ChannelAnalytics {
  subscribers: number;
  subscriberGrowth: {
    last7Days: number;
    last30Days: number;
    last90Days: number;
    growthRatePercent: number;
    timeline: SubscriberGrowthPoint[];
  };
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  totalVideos: number;
  topVideos: Video[];
  recentPerformance: {
    viewsLast30Days: number;
    likesLast30Days: number;
    newUploadsLast30Days: number;
  };
}

export interface Comment {
  id: string;
  videoId: string;
  userId?: string;
  user: {
    id?: string;
    name: string;
    handle: string;
    avatar: string;
    verified?: boolean;
  };
  content: string;
  timestamp: string;
  likes: number;
  isLikedByUser?: boolean;
  parentCommentId?: string;
  replies?: Comment[];
  isHidden?: boolean;
  hiddenReason?: string;
  originalContent?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Video {
  id: string;
  creatorId?: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  duration: string;
  durationSec: number;
  views: number;
  uploadDate: string;
  likes: number;
  dislikes: number;
  videoUrl: string;
  thumbnail: string;
  thumbnailUrl?: string; // alias for compatibility
  creator: Creator;
  visibility: VideoVisibility;
  status?: VideoStatus;
  moderationStatus?: ModerationStatus;
  moderationReason?: string;
  processingStatus?: 'pending' | 'processing' | 'ready' | 'failed' | 'direct_stream';
  hlsUrl?: string;
  hlsMasterUrl?: string;
  hlsStatus?: string;
  hlsError?: string;
  qualities?: string[];
  renditions?: any[];
  isFeatured?: boolean;
  isTrending?: boolean;
  isShort?: boolean;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  commentsCount: number;
  comments?: Comment[];
  isLiked?: boolean;
  isDisliked?: boolean;
  isSaved?: boolean;
  scheduledPublishAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: 'follower' | 'comment' | 'reply' | 'like' | 'video_processed';
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
  actor?: {
    name: string;
    avatar: string;
  };
}

export interface CategoryItem {
  id: string;
  name: string;
  iconName: string;
  color: string;
  bgColor: string;
  badgeColor: string;
  videoCount: string;
  bgImage: string;
  description?: string;
}

export interface WatchHistoryItem {
  id?: string;
  video: Video;
  watchedAt: string;
  progressPercent: number;
  lastPositionSec?: number;
  durationSec?: number;
  completed?: boolean;
}

export interface Playlist {
  id: string;
  userId?: string;
  ownerName?: string;
  ownerHandle?: string;
  title: string;
  description: string;
  videoCount: number;
  thumbnail: string;
  videos: Video[];
  isPrivate?: boolean;
  visibility?: 'public' | 'unlisted' | 'private';
  createdAt: string;
  updatedAt?: string;
}

export interface UserPreferences {
  preferredLanguage?: 'en' | 'km' | 'zh' | 'fr';
  themePreference?: 'light' | 'dark' | 'system';
  historyPaused?: boolean;
  historyVisibility?: 'private' | 'public';
  likedVideosVisibility?: 'private' | 'public';
  savedVideosVisibility?: 'private' | 'public';
  profileVisibility?: 'public' | 'private';
}

export interface UserProfile {
  id?: string;
  name: string;
  handle: string;
  avatar: string;
  coverImage?: string;
  email: string;
  bio?: string;
  role?: 'user' | 'creator' | 'admin';
  subscribers: number;
  subscribedCreators: string[]; // Creator IDs
  likedVideoIds: string[];
  savedVideoIds: string[];
  watchLaterVideoIds?: string[];
  playlists: Playlist[];
  preferences?: UserPreferences;
  createdAt?: string;
}

export interface AccountExportData {
  user: {
    id: string;
    name: string;
    handle: string;
    email: string;
    bio?: string;
    role: string;
    createdAt: string;
    preferences?: UserPreferences;
  };
  watchHistory: {
    videoId: string;
    title: string;
    progressPercent: number;
    lastPositionSec?: number;
    lastWatchedAt: string;
  }[];
  likedVideoIds: string[];
  savedVideoIds: string[];
  watchLaterVideoIds: string[];
  playlists: {
    id: string;
    title: string;
    description: string;
    videoCount: number;
    videoIds: string[];
    visibility?: string;
    createdAt: string;
  }[];
  subscribedCreatorIds: string[];
  exportedAt: string;
}

export interface AuthResponse {
  user: UserProfile;
  token: string;
}

export type ActiveTab = 
  | 'home'
  | 'shorts'
  | 'explore'
  | 'categories'
  | 'trending'
  | 'creators'
  | 'watch'
  | 'creator-profile'
  | 'channel'
  | 'search'
  | 'upload'
  | 'account'
  | 'moderation'
  | 'admin'
  | 'creator-studio'
  | 'my-videos'
  | 'edit-video'
  | 'playlist'
  | 'user-profile';

export interface AdminReport {
  id: string;
  reporterId: string;
  reporterName?: string;
  videoId?: string;
  channelId?: string;
  commentId?: string;
  playlistId?: string;
  targetType: 'video' | 'channel' | 'comment' | 'playlist';
  targetTitle?: string;
  reason: ReportReason | string;
  details: string;
  status: 'pending' | 'under_review' | 'resolved' | 'dismissed';
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  actionTaken?: string;
  copyrightInfo?: {
    claimantName?: string;
    claimantEmail?: string;
    originalWorkUrl?: string;
    statementConfirmed?: boolean;
  };
}

export interface AdminUserItem {
  id: string;
  name: string;
  handle: string;
  email: string;
  avatar: string;
  bio?: string;
  role: 'user' | 'creator' | 'admin';
  status: 'active' | 'suspended';
  suspensionReason?: string;
  publishingSuspended?: boolean;
  restrictions?: {
    canUpload?: boolean;
    canComment?: boolean;
    canCreatePlaylists?: boolean;
  };
  strikes?: number;
  verified?: boolean;
  createdAt: string;
  videosCount?: number;
  reportsCount?: number;
  subscribersCount?: number;
}

export interface AdminAuditLog {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetType: 'user' | 'creator' | 'channel' | 'video' | 'comment' | 'playlist' | 'system';
  targetId: string;
  targetTitle?: string;
  details?: string;
  reason?: string;
  ip?: string;
  createdAt: string;
}

export interface PlatformStats {
  totalUsers: number;
  activeUsers: number;
  totalCreators: number;
  totalVideos: number;
  totalViews: number;
  totalComments: number;
  totalPlaylists: number;
  totalReports: number;
  pendingReports: number;
  videosUnderReview: number;
  videosRestricted: number;
  videosRemoved: number;
  suspendedUsers: number;
  verifiedCreators: number;
}

export interface DatabaseAuditResult {
  cleanedComments: number;
  cleanedLikes: number;
  cleanedPlaylistVideos: number;
  cleanedWatchHistory: number;
  deduplicatedLikes: number;
  deduplicatedFollowers: number;
  orphanedCommentsCount?: number;
  orphanedLikesCount?: number;
  inconsistentPlaylistsCount?: number;
  integrityOk?: boolean;
}

