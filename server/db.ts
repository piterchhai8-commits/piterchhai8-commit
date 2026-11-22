import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { postgresAdapter, PostgresAdapter } from './database/postgres';
import { VIDEOS_DIR, THUMBNAILS_DIR } from './storage';
import { 
  Video, 
  Creator, 
  CreatorChannel,
  ChannelSubscriber,
  ChannelAnalytics,
  SubscriberGrowthPoint,
  UserProfile, 
  Comment, 
  Playlist, 
  WatchHistoryItem, 
  NotificationItem, 
  ReportReason,
  ModerationStatus,
  VideoStatus,
  UserPreferences,
  AccountExportData,
  AdminReport,
  AdminUserItem,
  AdminAuditLog,
  PlatformStats,
  DatabaseAuditResult
} from '../src/types';

export interface DBUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  handle: string;
  avatar: string;
  coverImage?: string;
  banner?: string;
  bio?: string;
  role: 'user' | 'creator' | 'admin';
  verified: boolean;
  status?: 'active' | 'suspended';
  suspensionReason?: string;
  publishingSuspended?: boolean;
  restrictions?: {
    canUpload?: boolean;
    canComment?: boolean;
    canCreatePlaylists?: boolean;
  };
  strikes?: number;
  strikeHistory?: {
    id: string;
    reason: string;
    date: string;
    issuedBy: string;
  }[];
  subscribersCount: number;
  followingCount: number;
  savedVideoIds?: string[];
  watchLaterVideoIds?: string[];
  preferences?: UserPreferences;
  category?: string;
  location?: string;
  website?: string;
  socialLinks?: {
    website?: string;
    facebook?: string;
    instagram?: string;
    tiktok?: string;
    twitter?: string;
    youtube?: string;
  };
  channelVisibility?: 'public' | 'unlisted' | 'private';
  createdAt: string;
  updatedAt?: string;
}

export interface DBLike {
  id: string;
  userId: string;
  videoId: string;
  createdAt: string;
}

export interface DBFollower {
  id: string;
  followerId: string;
  creatorId: string;
  createdAt: string;
}

export interface DBPlaylist {
  id: string;
  userId: string;
  title: string;
  description: string;
  isPrivate: boolean;
  visibility?: 'public' | 'unlisted' | 'private';
  thumbnailUrl: string;
  videoIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DBWatchHistory {
  id: string;
  userId: string;
  videoId: string;
  progressPercent: number;
  lastPositionSec?: number;
  durationSec?: number;
  completed?: boolean;
  lastWatchedAt: string;
}

export interface DBReport {
  id: string;
  reporterId: string;
  reporterName?: string;
  videoId?: string;
  channelId?: string;
  commentId?: string;
  playlistId?: string;
  targetType?: 'video' | 'channel' | 'comment' | 'playlist';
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

export interface DBAuditLog {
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

export interface DBViewLog {
  id: string;
  videoId: string;
  viewerKey: string;
  timestamp: number;
}

export interface DBSearchHistory {
  id: string;
  userId: string;
  query: string;
  createdAt: string;
}

export interface DatabaseSchema {
  users: DBUser[];
  videos: Video[];
  comments: Comment[];
  likes: DBLike[];
  followers: DBFollower[];
  playlists: DBPlaylist[];
  watchHistory: DBWatchHistory[];
  notifications: NotificationItem[];
  reports: DBReport[];
  viewLogs: DBViewLog[];
  searchHistory: DBSearchHistory[];
  auditLogs: DBAuditLog[];
}

export const DB_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'chenlla_db.json');
const LEGACY_DB_FILE = path.join(DB_DIR, 'vivora_db.json');

// Active database backend provider (defaults safely to local JSON file)
let activeDatabaseProvider: 'json' | 'postgres' = 'json';

// Memory cache
let db: DatabaseSchema = {
  users: [],
  videos: [],
  comments: [],
  likes: [],
  followers: [],
  playlists: [],
  watchHistory: [],
  notifications: [],
  reports: [],
  viewLogs: [],
  searchHistory: [],
  auditLogs: []
};

// Seed initial realistic data
function getInitialSeedData(): DatabaseSchema {
  const adminPasswordHash = bcrypt.hashSync('chenlla2026', 10);
  const userPasswordHash = bcrypt.hashSync('password123', 10);

  const initialUsers: DBUser[] = [
    {
      id: 'usr_admin',
      name: 'CHENLLA Studio',
      email: 'admin@chenlla.com',
      passwordHash: adminPasswordHash,
      handle: 'chenlla',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
      coverImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1600&auto=format&fit=crop&q=80',
      banner: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1600&auto=format&fit=crop&q=80',
      bio: 'Official CHENLLA Studio channel broadcasting 4K original documentaries and creator showcases.',
      category: 'Cinema',
      location: 'Phnom Penh, Cambodia',
      website: 'https://chenlla.com',
      socialLinks: {
        website: 'https://chenlla.com',
        facebook: 'https://facebook.com/chenlla',
        instagram: 'https://instagram.com/chenlla',
        twitter: 'https://x.com/chenlla'
      },
      channelVisibility: 'public',
      role: 'admin',
      verified: true,
      subscribersCount: 245000,
      followingCount: 38,
      createdAt: '2024-01-01T00:00:00.000Z'
    },
    {
      id: 'usr_maya',
      name: 'Maya Chen',
      email: 'maya@chenlla.com',
      passwordHash: userPasswordHash,
      handle: 'mayafilms',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
      coverImage: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1600&auto=format&fit=crop&q=80',
      banner: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1600&auto=format&fit=crop&q=80',
      bio: 'Award-winning travel and cinematic filmmaker capturing neon cities, wilderness, and human stories in 4K 60FPS.',
      category: 'Cinema',
      location: 'Tokyo, Japan',
      website: 'https://mayafilms.studio',
      socialLinks: {
        website: 'https://mayafilms.studio',
        instagram: 'https://instagram.com/mayafilms',
        twitter: 'https://x.com/mayafilms'
      },
      channelVisibility: 'public',
      role: 'creator',
      verified: true,
      subscribersCount: 482000,
      followingCount: 142,
      createdAt: '2024-01-15T00:00:00.000Z'
    },
    {
      id: 'usr_alex',
      name: 'Alex Rivera',
      email: 'alex@chenlla.com',
      passwordHash: userPasswordHash,
      handle: 'alexbeats',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
      coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1600&auto=format&fit=crop&q=80',
      banner: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1600&auto=format&fit=crop&q=80',
      bio: 'Electronic music producer, hardware synth enthusiast, and live audio engineer.',
      category: 'Music',
      location: 'Berlin, Germany',
      website: 'https://alexbeats.audio',
      socialLinks: {
        website: 'https://alexbeats.audio',
        instagram: 'https://instagram.com/alexbeats',
        tiktok: 'https://tiktok.com/@alexbeats'
      },
      channelVisibility: 'public',
      role: 'creator',
      verified: true,
      subscribersCount: 310000,
      followingCount: 95,
      createdAt: '2024-02-01T00:00:00.000Z'
    },
    {
      id: 'usr_elena',
      name: 'Elena Rostova',
      email: 'elena@chenlla.com',
      passwordHash: userPasswordHash,
      handle: 'elenacodes',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80',
      coverImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1600&auto=format&fit=crop&q=80',
      banner: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1600&auto=format&fit=crop&q=80',
      bio: 'Senior AI researcher & web developer demystifying neural networks, agentic systems, and high-performance computing.',
      category: 'Technology',
      location: 'San Francisco, CA',
      website: 'https://elenarostova.dev',
      socialLinks: {
        website: 'https://elenarostova.dev',
        twitter: 'https://x.com/elenacodes'
      },
      channelVisibility: 'public',
      role: 'creator',
      verified: true,
      subscribersCount: 195000,
      followingCount: 64,
      createdAt: '2024-02-10T00:00:00.000Z'
    },
    {
      id: 'usr_current',
      name: 'Jordan Vane',
      email: 'jordan@chenlla.com',
      passwordHash: userPasswordHash,
      handle: 'jordanvane',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=300&auto=format&fit=crop&q=80',
      coverImage: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600&auto=format&fit=crop&q=80',
      banner: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600&auto=format&fit=crop&q=80',
      bio: 'Creator, tech enthusiast, and storyteller exploring visual media and creative engineering.',
      category: 'Creative Arts',
      location: 'Vancouver, Canada',
      website: 'https://jordanvane.com',
      socialLinks: {
        website: 'https://jordanvane.com',
        instagram: 'https://instagram.com/jordanvane'
      },
      channelVisibility: 'public',
      role: 'creator',
      verified: true,
      subscribersCount: 1420,
      followingCount: 65,
      createdAt: '2024-03-01T00:00:00.000Z'
    }
  ];

  const initialVideos: Video[] = [
    {
      id: 'vid-1',
      creatorId: 'usr_maya',
      title: 'Cinematic Tokyo: 4K Midnight Odyssey in Shibuya and Shinjuku',
      description: 'An immersive cinematic journey through Tokyo after twilight. Filmed with anamorphic primes in ProRes 422 HQ. Experience the rain-slicked alleys, neon reflections, and quiet late-night ramen shops.',
      category: 'Cinema',
      tags: ['Tokyo', 'Cinematic', '4K60FPS', 'Travel', 'Anamorphic'],
      duration: '14:28',
      durationSec: 868,
      views: 184500,
      uploadDate: '2 days ago',
      likes: 12400,
      dislikes: 85,
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      thumbnail: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1200&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1200&auto=format&fit=crop&q=80',
      creator: {
        id: 'usr_maya',
        name: 'Maya Chen',
        handle: 'mayafilms',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
        coverImage: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1600&auto=format&fit=crop&q=80',
        verified: true,
        followers: 482000,
        following: 142,
        bio: 'Award-winning travel and cinematic filmmaker capturing neon cities, wilderness, and human stories in 4K 60FPS.',
        category: 'Cinema',
        totalViews: 8450000,
        videosCount: 42,
        isFollowed: true
      },
      visibility: 'public',
      status: 'published',
      moderationStatus: 'active',
      isFeatured: true,
      isTrending: true,
      commentsCount: 24,
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString()
    },
    {
      id: 'vid-2',
      creatorId: 'usr_alex',
      title: 'Analog Synthesizer Jam Live: Ambient Lo-Fi & Modular Textures',
      description: 'Live studio improvisation using vintage Roland Juno-106, Moog Sub 37, and a custom Eurorack generative patch. Put on your headphones and dive into warmth.',
      category: 'Music',
      tags: ['Synth', 'Ambient', 'Modular', 'Electronic', 'StudioLive'],
      duration: '22:15',
      durationSec: 1335,
      views: 92300,
      uploadDate: '3 days ago',
      likes: 8150,
      dislikes: 42,
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
      thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1200&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1200&auto=format&fit=crop&q=80',
      creator: {
        id: 'usr_alex',
        name: 'Alex Rivera',
        handle: 'alexbeats',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
        coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1600&auto=format&fit=crop&q=80',
        verified: true,
        followers: 310000,
        following: 95,
        bio: 'Electronic music producer, hardware synth enthusiast, and live audio engineer.',
        category: 'Music',
        totalViews: 5200000,
        videosCount: 38,
        isFollowed: false
      },
      visibility: 'public',
      status: 'published',
      moderationStatus: 'active',
      isFeatured: true,
      isTrending: true,
      commentsCount: 16,
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 3 * 86400000).toISOString()
    },
    {
      id: 'vid-3',
      creatorId: 'usr_elena',
      title: 'Building Intelligent AI Systems with Next-Gen TypeScript & Gemini 2.5',
      description: 'A comprehensive masterclass on implementing multi-modal AI agents, grounding, tool calling, and high-performance real-time interactions with type safety.',
      category: 'Tech',
      tags: ['TypeScript', 'AI', 'Coding', 'WebDev', 'Gemini'],
      duration: '18:42',
      durationSec: 1122,
      views: 142000,
      uploadDate: '4 days ago',
      likes: 11800,
      dislikes: 60,
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80',
      creator: {
        id: 'usr_elena',
        name: 'Elena Rostova',
        handle: 'elenacodes',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80',
        coverImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1600&auto=format&fit=crop&q=80',
        verified: true,
        followers: 195000,
        following: 64,
        bio: 'Senior AI researcher & web developer demystifying neural networks, agentic systems, and high-performance computing.',
        category: 'Tech',
        totalViews: 3100000,
        videosCount: 29,
        isFollowed: true
      },
      visibility: 'public',
      status: 'published',
      moderationStatus: 'active',
      isFeatured: false,
      isTrending: true,
      commentsCount: 19,
      createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 86400000).toISOString()
    },
    {
      id: 'vid-4',
      creatorId: 'usr_maya',
      title: 'Solo Overland Expeditions: Traversing Iceland’s Glacial Highlands',
      description: 'Deep into the Icelandic interior during summer melt. F-road crossings, basalt canyons, steam vents, and camping beneath the midnight sun.',
      category: 'Education',
      tags: ['Iceland', 'Adventure', 'Highlands', 'Documentary', 'Nature'],
      duration: '26:04',
      durationSec: 1564,
      views: 78500,
      uploadDate: '5 days ago',
      likes: 6420,
      dislikes: 31,
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
      thumbnail: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&auto=format&fit=crop&q=80',
      creator: {
        id: 'usr_maya',
        name: 'Maya Chen',
        handle: 'mayafilms',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
        verified: true,
        followers: 482000,
        following: 142,
        bio: 'Award-winning travel and cinematic filmmaker capturing neon cities, wilderness, and human stories in 4K 60FPS.',
        category: 'Cinema',
        totalViews: 8450000,
        videosCount: 42,
        isFollowed: true
      },
      visibility: 'public',
      status: 'published',
      moderationStatus: 'active',
      isFeatured: false,
      isTrending: true,
      commentsCount: 11,
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString()
    },
    {
      id: 'vid-5',
      creatorId: 'usr_admin',
      title: 'CHENLLA Creator Keynote: 4K HDR Zero-Loss Video Pipeline',
      description: 'Introducing our next-generation media infrastructure engineered for creators: sub-second transcode, global edge distribution, and creator revenue sharing.',
      category: 'Tech',
      tags: ['CHENLLA', 'CreatorStudio', 'Keynote', '4KHDR'],
      duration: '11:50',
      durationSec: 710,
      views: 210000,
      uploadDate: '1 week ago',
      likes: 18900,
      dislikes: 120,
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4',
      thumbnail: 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=1200&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=1200&auto=format&fit=crop&q=80',
      creator: {
        id: 'usr_admin',
        name: 'CHENLLA Studio',
        handle: 'chenlla',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        verified: true,
        followers: 245000,
        following: 38,
        bio: 'Official CHENLLA Studio channel broadcasting 4K original documentaries and creator showcases.',
        category: 'Cinema',
        totalViews: 6500000,
        videosCount: 15,
        isFollowed: true
      },
      visibility: 'public',
      status: 'published',
      moderationStatus: 'active',
      isFeatured: true,
      isTrending: false,
      commentsCount: 35,
      createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 7 * 86400000).toISOString()
    },
    {
      id: 'vid-short-1',
      creatorId: 'usr_maya',
      title: 'Tokyo Neon Rain in 60 FPS ✨',
      description: 'Shinjuku midnight rain puddles reflecting towering neon billboards in buttery 60 FPS! #Shorts #Tokyo #Cinematic',
      category: 'Cinema',
      tags: ['Shorts', 'Tokyo', 'Cinematic', 'Rain', 'Vertical'],
      duration: '0:24',
      durationSec: 24,
      views: 95400,
      uploadDate: '1 day ago',
      likes: 8200,
      dislikes: 12,
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      thumbnail: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600&auto=format&fit=crop&q=80',
      isShort: true,
      aspectRatio: '9:16',
      creator: {
        id: 'usr_maya',
        name: 'Maya Chen',
        handle: 'mayafilms',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
        coverImage: 'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1600&auto=format&fit=crop&q=80',
        verified: true,
        followers: 482000,
        following: 142,
        bio: 'Award-winning travel and cinematic filmmaker capturing neon cities, wilderness, and human stories in 4K 60FPS.',
        category: 'Cinema',
        totalViews: 8450000,
        videosCount: 42,
        isFollowed: true
      },
      visibility: 'public',
      status: 'published',
      moderationStatus: 'active',
      isFeatured: true,
      isTrending: true,
      commentsCount: 68,
      createdAt: new Date(Date.now() - 1 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 1 * 86400000).toISOString()
    },
    {
      id: 'vid-short-2',
      creatorId: 'usr_alex',
      title: 'Analog Synth Drops That Hit Different 🎹',
      description: 'Dialing in that sub bass resonance on the vintage Moog. Volume all the way up! #Shorts #Music #Synthesizer',
      category: 'Music',
      tags: ['Shorts', 'Music', 'Synths', 'Lofi', 'Beats'],
      duration: '0:32',
      durationSec: 32,
      views: 74200,
      uploadDate: '2 days ago',
      likes: 6150,
      dislikes: 19,
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
      isShort: true,
      aspectRatio: '9:16',
      creator: {
        id: 'usr_alex',
        name: 'Alex Rivera',
        handle: 'alexbeats',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
        coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1600&auto=format&fit=crop&q=80',
        verified: true,
        followers: 124000,
        following: 55,
        bio: 'Electronic music producer and audio engineer sharing patch breakdowns, analog synthesizers, and creative sound design.',
        category: 'Music',
        totalViews: 3200000,
        videosCount: 28,
        isFollowed: false
      },
      visibility: 'public',
      status: 'published',
      moderationStatus: 'active',
      isFeatured: false,
      isTrending: true,
      commentsCount: 42,
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString()
    },
    {
      id: 'vid-short-3',
      creatorId: 'usr_elena',
      title: 'Fast AI Pipeline in 30 Seconds ⚡',
      description: 'How to stream real-time embeddings directly to client viewports without lag! #Shorts #Coding #Engineering',
      category: 'Technology',
      tags: ['Shorts', 'Tech', 'Coding', 'Engineering', 'AI'],
      duration: '0:29',
      durationSec: 29,
      views: 112000,
      uploadDate: '3 days ago',
      likes: 9840,
      dislikes: 31,
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
      isShort: true,
      aspectRatio: '9:16',
      creator: {
        id: 'usr_elena',
        name: 'Elena Rostova',
        handle: 'elenacodes',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80',
        coverImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1600&auto=format&fit=crop&q=80',
        verified: true,
        followers: 310000,
        following: 88,
        bio: 'Full-stack software architect & deep tech builder exploring scalable systems, edge computing, and distributed architectures.',
        category: 'Technology',
        totalViews: 7100000,
        videosCount: 56,
        isFollowed: false
      },
      visibility: 'public',
      status: 'published',
      moderationStatus: 'active',
      isFeatured: false,
      isTrending: true,
      commentsCount: 95,
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 3 * 86400000).toISOString()
    }
  ];

  const initialComments: Comment[] = [
    {
      id: 'com-1',
      videoId: 'vid-1',
      userId: 'usr_alex',
      user: {
        name: 'Alex Rivera',
        handle: 'alexbeats',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
        verified: true
      },
      content: 'The color grading on the Shinjuku neon reflections is pure perfection. What anamorphic lens did you use for the 08:42 sequence?',
      timestamp: '1 day ago',
      likes: 142,
      isLikedByUser: false,
      replies: [
        {
          id: 'com-1-r1',
          videoId: 'vid-1',
          userId: 'usr_maya',
          user: {
            name: 'Maya Chen',
            handle: 'mayafilms',
            avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
            verified: true
          },
          content: 'Thank you Alex! That was shot on an Atlas Orion 40mm T2.0 with a 1/8 Black Pro-Mist filter to bloom the neon lights.',
          timestamp: '20 hours ago',
          likes: 89,
          isLikedByUser: false
        }
      ]
    },
    {
      id: 'com-2',
      videoId: 'vid-1',
      userId: 'usr_elena',
      user: {
        name: 'Elena Rostova',
        handle: 'elenacodes',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80',
        verified: true
      },
      content: 'Watching this in full 4K on a high-refresh display feels like teleporting to Tokyo at 2 AM. Incredible sound design too!',
      timestamp: '2 days ago',
      likes: 98,
      isLikedByUser: false
    }
  ];

  const initialPlaylists: DBPlaylist[] = [
    {
      id: 'pl-1',
      userId: 'usr_current',
      title: 'Midnight Cinematic Moods',
      description: 'Atmospheric storytelling and cityscapes after midnight.',
      isPrivate: false,
      thumbnailUrl: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600&auto=format&fit=crop&q=80',
      videoIds: ['vid-1', 'vid-2'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'pl-2',
      userId: 'usr_current',
      title: 'Code & Creative Engineering',
      description: 'Deep technical tutorials and modern web architecture.',
      isPrivate: true,
      thumbnailUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
      videoIds: ['vid-3'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];

  const initialNotifications: NotificationItem[] = [
    {
      id: 'notif-1',
      userId: 'usr_current',
      type: 'follower',
      title: 'New Subscriber',
      message: 'Maya Chen followed your creator channel!',
      link: '/creators/usr_maya',
      read: false,
      createdAt: '1 hour ago',
      actor: {
        name: 'Maya Chen',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80'
      }
    },
    {
      id: 'notif-2',
      userId: 'usr_current',
      type: 'video_processed',
      title: 'Video Published',
      message: 'Your video "Tokyo Midnight Odyssey" has completed 1080p transcode and is live.',
      link: '/watch/vid-1',
      read: true,
      createdAt: '1 day ago'
    }
  ];

  return {
    users: initialUsers,
    videos: initialVideos,
    comments: initialComments,
    likes: [
      { id: 'like-1', userId: 'usr_current', videoId: 'vid-1', createdAt: new Date().toISOString() }
    ],
    followers: [
      { id: 'f-1', followerId: 'usr_current', creatorId: 'usr_maya', createdAt: new Date().toISOString() },
      { id: 'f-2', followerId: 'usr_current', creatorId: 'usr_elena', createdAt: new Date().toISOString() }
    ],
    playlists: initialPlaylists,
    watchHistory: [
      {
        id: 'wh-1',
        userId: 'usr_current',
        videoId: 'vid-1',
        progressPercent: 75,
        lastWatchedAt: '2 hours ago'
      },
      {
        id: 'wh-2',
        userId: 'usr_current',
        videoId: 'vid-3',
        progressPercent: 40,
        lastWatchedAt: 'Yesterday'
      }
    ],
    notifications: initialNotifications,
    reports: [
      {
        id: 'rep-seed-1',
        reporterId: 'usr_maya',
        reporterName: 'Maya Lin',
        videoId: 'vid-4',
        targetType: 'video',
        targetTitle: 'Synthwave Dreams 2026',
        reason: 'Copyright',
        details: 'Potential unlicensed sample in intro sequence pending rights clearance.',
        status: 'pending',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        copyrightInfo: {
          claimantName: 'SoundWave Records',
          claimantEmail: 'licensing@soundwave.io',
          originalWorkUrl: 'https://soundwave.io/track/synth-dream-master',
          statementConfirmed: true
        }
      }
    ],
    viewLogs: [],
    searchHistory: [],
    auditLogs: [
      {
        id: 'aud-seed-1',
        adminId: 'usr_admin',
        adminEmail: 'admin@chenlla.com',
        action: 'system_initialized',
        targetType: 'system',
        targetId: 'chenlla_platform',
        targetTitle: 'CHENLLA Video Platform',
        details: 'Initial system audit and community safety framework established.',
        reason: 'Step 10 platform safety audit initialized',
        ip: '127.0.0.1',
        createdAt: new Date(Date.now() - 86400000).toISOString()
      }
    ]
  };
}

// Ensure database is initialized from file or PostgreSQL
export function initDB(): void {
  try {
    const rawDbType = (process.env.DATABASE_TYPE || 'json').toLowerCase();
    const dbUrl = process.env.DATABASE_URL;

    if (rawDbType === 'postgres') {
      if (!dbUrl) {
        console.error('[CHENLLA DB] DATABASE_TYPE is set to "postgres" but DATABASE_URL is missing. Operating safely in local JSON mode.');
        activeDatabaseProvider = 'json';
      } else {
        try {
          postgresAdapter.initPool(dbUrl);
          activeDatabaseProvider = 'postgres';
          console.log('[CHENLLA DB] PostgreSQL provider configured.');
        } catch (err: any) {
          console.error('[CHENLLA DB] Failed to initialize PostgreSQL pool:', err.message);
          activeDatabaseProvider = 'json';
        }
      }
    } else {
      activeDatabaseProvider = 'json';
    }

    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }

    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      db = JSON.parse(data);
      if (!db.searchHistory) db.searchHistory = [];
      if (!db.reports) db.reports = [];
      if (!db.viewLogs) db.viewLogs = [];
      if (!db.auditLogs) db.auditLogs = [];
      if (!db.videos || db.videos.length === 0) {
        const seed = getInitialSeedData();
        db.videos = seed.videos;
        if (!db.comments || db.comments.length === 0) db.comments = seed.comments;
        if (!db.playlists || db.playlists.length === 0) db.playlists = seed.playlists;
      } else {
        const seed = getInitialSeedData();
        seed.videos.forEach(sv => {
          if (sv.isShort && !db.videos.some(ev => ev.id === sv.id)) {
            db.videos.push(sv);
          }
        });
      }

      let adminUser = db.users.find(u => u.id === 'usr_admin' || u.email === 'admin@chenlla.com');
      if (adminUser) {
        adminUser.role = 'admin';
        adminUser.status = 'active';
        adminUser.verified = true;
        adminUser.passwordHash = bcrypt.hashSync('chenlla2026', 10);
      } else {
        adminUser = {
          id: 'usr_admin',
          name: 'CHENLLA Studio',
          email: 'admin@chenlla.com',
          passwordHash: bcrypt.hashSync('chenlla2026', 10),
          handle: 'chenlla',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
          bio: 'Official CHENLLA Studio channel broadcasting 4K original documentaries and creator showcases.',
          role: 'admin',
          verified: true,
          status: 'active',
          subscribersCount: 24500,
          followingCount: 12,
          createdAt: '2026-01-01T00:00:00.000Z'
        };
        db.users.unshift(adminUser);
      }
      saveDB();
      console.log(`[CHENLLA DB] Loaded ${db.videos.length} videos, ${db.users.length} users (Provider: ${activeDatabaseProvider.toUpperCase()}).`);
    } else if (fs.existsSync(LEGACY_DB_FILE)) {
      const data = fs.readFileSync(LEGACY_DB_FILE, 'utf-8');
      db = JSON.parse(data);
      if (!db.searchHistory) db.searchHistory = [];
      if (!db.reports) db.reports = [];
      if (!db.viewLogs) db.viewLogs = [];
      if (!db.auditLogs) db.auditLogs = [];
      
      // Perform seamless brand migration on existing stored data
      db.users.forEach(u => {
        if (u.id === 'usr_admin') {
          u.name = 'CHENLLA Studio';
          u.email = 'admin@chenlla.com';
          u.handle = 'chenlla';
          u.role = 'admin';
          u.status = 'active';
          u.verified = true;
          u.bio = 'Official CHENLLA Studio channel broadcasting 4K original documentaries and creator showcases.';
        } else if (u.email.endsWith('@vivora.tv')) {
          u.email = u.email.replace('@vivora.tv', '@chenlla.com');
        }
      });
      db.videos.forEach(v => {
        if (v.id === 'vid-5') {
          v.title = 'CHENLLA Creator Keynote: 4K HDR Zero-Loss Video Pipeline';
          v.tags = ['CHENLLA', 'CreatorStudio', 'Keynote', '4KHDR'];
          if (v.creator) {
            v.creator.name = 'CHENLLA Studio';
            v.creator.handle = 'chenlla';
            v.creator.bio = 'Official CHENLLA Studio channel broadcasting 4K original documentaries and creator showcases.';
          }
        }
      });

      saveDB();
      console.log(`[CHENLLA DB] Migrated database from ${path.basename(LEGACY_DB_FILE)} to ${path.basename(DB_FILE)} (${db.videos.length} videos, ${db.users.length} users).`);
    } else {
      db = getInitialSeedData();
      saveDB();
      console.log(`[CHENLLA DB] Seeded initial database with ${db.videos.length} videos and ${db.users.length} users.`);
    }

    if (!db.auditLogs || db.auditLogs.length === 0) {
      db.auditLogs = [
        {
          id: 'aud-seed-1',
          adminId: 'usr_admin',
          adminEmail: 'admin@chenlla.com',
          action: 'system_initialized',
          targetType: 'system',
          targetId: 'chenlla_platform',
          targetTitle: 'CHENLLA Video Platform',
          details: 'Initial system audit and community safety framework established.',
          reason: 'Step 10 platform safety audit initialized',
          ip: '127.0.0.1',
          createdAt: new Date().toISOString()
        }
      ];
      saveDB();
    }
  } catch (err) {
    console.error('[CHENLLA DB] Error initializing DB, seeding fallback:', err);
    db = getInitialSeedData();
  }
}

// Save database to disk with atomic write semantics to prevent data corruption
export function saveDB(): void {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp.${Date.now()}`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);

    // In PostgreSQL mode, granular operations write directly and synchronously/awaitably to PostgreSQL.
    // Background bulk sync is completely decommissioned to prevent write amplification.
  } catch (err) {
    console.error('[CHENLLA DB] Failed to save database to disk:', err);
  }
}

// -------------------------------------------------------------
// Database Accessors & Methods
// -------------------------------------------------------------

export const dbService = {
  // Users
  getUserById(id: string): any {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserById(id).then(u => u || undefined);
    }
    return db.users.find(u => u.id === id);
  },

  getUserByEmail(email: string): any {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserByEmail(email).then(u => u || undefined);
    }
    const normalized = email.toLowerCase().trim();
    const user = db.users.find(u => u.email.toLowerCase() === normalized);
    if (user) return user;
    if (normalized.endsWith('@vivora.tv')) {
      const chenllaEmail = normalized.replace('@vivora.tv', '@chenlla.com');
      return db.users.find(u => u.email.toLowerCase() === chenllaEmail);
    }
    if (normalized.endsWith('@chenlla.com')) {
      const vivoraEmail = normalized.replace('@chenlla.com', '@vivora.tv');
      return db.users.find(u => u.email.toLowerCase() === vivoraEmail);
    }
    return undefined;
  },

  getUserByHandle(handle: string): any {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserByHandle(handle).then(u => u || undefined);
    }
    const clean = handle.toLowerCase().replace('@', '');
    const user = db.users.find(u => u.handle.toLowerCase() === clean);
    if (user) return user;
    if (clean === 'vivora') {
      return db.users.find(u => u.handle.toLowerCase() === 'chenlla');
    }
    if (clean === 'chenlla') {
      return db.users.find(u => u.handle.toLowerCase() === 'vivora');
    }
    return undefined;
  },

  createUser(data: { name: string; email: string; password: string; handle?: string; role?: 'user' | 'creator' }): any {
    const passwordHash = bcrypt.hashSync(data.password, 10);
    const handle = data.handle || data.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const newUser: DBUser = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      name: data.name,
      email: data.email,
      passwordHash,
      handle,
      avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${handle}`,
      role: data.role || 'user',
      verified: false,
      subscribersCount: 0,
      followingCount: 0,
      createdAt: new Date().toISOString()
    };
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.insertUser(newUser);
    }
    db.users.push(newUser);
    saveDB();
    return newUser;
  },

  updateUser(id: string, updates: Partial<DBUser>): any {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.updateUser(id, updates).then(u => u || undefined);
    }
    const index = db.users.findIndex(u => u.id === id);
    if (index === -1) return undefined;
    db.users[index] = { ...db.users[index], ...updates };
    saveDB();
    return db.users[index];
  },

  // -----------------------------------------------------------
  // CREATOR CHANNEL METHODS (STEP 8)
  // -----------------------------------------------------------
  getChannel(handleOrId: string, currentUserId?: string): {
    channel: CreatorChannel;
    featuredVideo?: Video;
    latestUploads: Video[];
    popularVideos: Video[];
    playlists: DBPlaylist[];
  } | null {
    let user = this.getUserByHandle(handleOrId) || this.getUserById(handleOrId);
    
    // Fallback: check videos if creator belongs to seeded video creator
    let publicVideos: Video[] = [];
    if (!user) {
      const cleanHandle = handleOrId.toLowerCase().replace('@', '');
      const matchingVideo = db.videos.find(v => 
        (v.creator.handle || '').toLowerCase().replace('@', '') === cleanHandle ||
        v.creator.id === handleOrId
      );
      if (matchingVideo) {
        user = {
          id: matchingVideo.creator.id,
          name: matchingVideo.creator.name,
          email: `${matchingVideo.creator.handle}@chenlla.com`,
          passwordHash: '',
          handle: matchingVideo.creator.handle.replace('@', ''),
          avatar: matchingVideo.creator.avatar,
          coverImage: matchingVideo.creator.coverImage,
          banner: matchingVideo.creator.coverImage,
          bio: matchingVideo.creator.bio,
          category: matchingVideo.creator.category,
          role: 'creator',
          verified: matchingVideo.creator.verified,
          subscribersCount: matchingVideo.creator.followers,
          followingCount: matchingVideo.creator.following,
          createdAt: matchingVideo.createdAt || new Date().toISOString()
        };
      }
    }

    if (!user) return null;

    // Fetch strictly public, ready, non-removed videos for public channel showcase
    publicVideos = db.videos.filter(v => 
      (v.creatorId === user.id || v.creator.id === user.id) &&
      v.moderationStatus !== 'removed' &&
      v.status !== 'draft' &&
      v.visibility === 'public'
    );

    const actualSubscribers = db.followers.filter(f => f.creatorId === user.id).length;
    const subscribersCount = actualSubscribers > 0 ? actualSubscribers : (user.subscribersCount || 0);
    const totalViews = publicVideos.reduce((sum, v) => sum + (v.views || 0), 0);
    const totalVideos = publicVideos.length;

    // Featured video: highest viewed, or first video with isFeatured, or latest
    const featuredVideo = publicVideos.find(v => v.isFeatured) || 
      [...publicVideos].sort((a, b) => (b.views || 0) - (a.views || 0))[0];

    // Latest uploads
    const latestUploads = [...publicVideos]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 12);

    // Popular videos
    const popularVideos = [...publicVideos]
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 12);

    // Public playlists
    const publicPlaylists = db.playlists.filter(p => p.userId === user.id && !p.isPrivate);

    const isSubscribed: any = currentUserId ? (this.isUserFollowing(currentUserId, user.id) as any) : false;
    const isOwner = currentUserId ? currentUserId === user.id : false;

    const channel: CreatorChannel = {
      id: user.id,
      channelId: user.id,
      ownerId: user.id,
      displayName: user.name,
      name: user.name,
      handle: user.handle,
      avatar: user.avatar,
      coverImage: user.banner || user.coverImage || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600&auto=format&fit=crop&q=80',
      banner: user.banner || user.coverImage || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600&auto=format&fit=crop&q=80',
      bio: user.bio || '',
      category: user.category || publicVideos[0]?.category || 'General',
      location: user.location,
      website: user.website,
      socialLinks: user.socialLinks || {},
      verified: !!user.verified,
      subscriberCount: subscribersCount,
      subscribersCount: subscribersCount,
      followers: subscribersCount,
      following: user.followingCount || 0,
      totalViews,
      totalVideos,
      videosCount: totalVideos,
      channelVisibility: user.channelVisibility || 'public',
      createdAt: user.createdAt,
      updatedAt: user.updatedAt || user.createdAt,
      isFollowed: isSubscribed,
      isSubscribed,
      isOwner
    };

    return {
      channel,
      featuredVideo,
      latestUploads,
      popularVideos,
      playlists: publicPlaylists
    };
  },

  getChannelVideos(channelId: string, options?: { sort?: string; search?: string; page?: number; limit?: number }) {
    const rawLimit = options?.limit ?? 12;
    const limit = Math.min(50, Math.max(1, isNaN(rawLimit) ? 12 : rawLimit));
    const rawPage = options?.page ?? 1;
    const page = Math.max(1, isNaN(rawPage) ? 1 : rawPage);

    // Only public, active, non-removed videos
    let list = db.videos.filter(v => 
      (v.creatorId === channelId || v.creator.id === channelId) &&
      v.moderationStatus !== 'removed' &&
      v.status !== 'draft' &&
      v.visibility === 'public'
    );

    // Filter by channel search query
    if (options?.search && options.search.trim()) {
      const q = options.search.toLowerCase().trim();
      list = list.filter(v => 
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.tags.some(t => t.toLowerCase().includes(q))
      );
    }

    // Sort
    const sort = options?.sort || 'latest';
    if (sort === 'views' || sort === 'most_viewed') {
      list.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else if (sort === 'likes' || sort === 'most_liked') {
      list.sort((a, b) => (b.likes || 0) - (a.likes || 0));
    } else {
      list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    }

    const total = list.length;
    const startIndex = (page - 1) * limit;
    const videos = list.slice(startIndex, startIndex + limit);
    const totalPages = Math.ceil(total / limit);

    return {
      videos,
      total,
      page,
      limit,
      totalPages
    };
  },

  getChannelShorts(channelId: string): Video[] {
    return db.videos.filter(v => 
      (v.creatorId === channelId || v.creator.id === channelId) &&
      v.moderationStatus !== 'removed' &&
      v.status !== 'draft' &&
      v.visibility === 'public' &&
      (v.durationSec <= 60 || v.tags.some(t => t.toLowerCase() === 'short' || t.toLowerCase() === 'shorts'))
    );
  },

  getChannelPlaylists(channelId: string): DBPlaylist[] {
    return db.playlists.filter(p => p.userId === channelId && !p.isPrivate);
  },

  getCreatorSubscribers(creatorId: string, options?: { search?: string; page?: number; limit?: number }) {
    const rawLimit = options?.limit ?? 20;
    const limit = Math.min(100, Math.max(1, isNaN(rawLimit) ? 20 : rawLimit));
    const rawPage = options?.page ?? 1;
    const page = Math.max(1, isNaN(rawPage) ? 1 : rawPage);

    let followerRecords = db.followers
      .filter(f => f.creatorId === creatorId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Map to sanitized subscribers
    let subscribers: ChannelSubscriber[] = followerRecords.map(f => {
      const u = this.getUserById(f.followerId);
      return {
        id: f.id,
        subscriberId: f.followerId,
        name: u ? u.name : 'CHENLLA Member',
        handle: u ? u.handle : 'user',
        avatar: u ? u.avatar : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100',
        subscribedAt: f.createdAt
      };
    });

    if (options?.search && options.search.trim()) {
      const q = options.search.toLowerCase().trim();
      subscribers = subscribers.filter(s => 
        s.name.toLowerCase().includes(q) || s.handle.toLowerCase().includes(q)
      );
    }

    const total = subscribers.length;
    const startIndex = (page - 1) * limit;
    const paginated = subscribers.slice(startIndex, startIndex + limit);
    const totalPages = Math.ceil(total / limit);

    return {
      subscribers: paginated,
      total,
      page,
      limit,
      totalPages
    };
  },

  getCreatorChannelAnalytics(creatorId: string): ChannelAnalytics {
    const creatorUser = this.getUserById(creatorId);
    const followers = db.followers.filter(f => f.creatorId === creatorId);
    const now = Date.now();
    const d7 = now - 7 * 86400000;
    const d30 = now - 30 * 86400000;
    const d90 = now - 90 * 86400000;

    const sub7 = followers.filter(f => new Date(f.createdAt).getTime() >= d7).length;
    const sub30 = followers.filter(f => new Date(f.createdAt).getTime() >= d30).length;
    const sub90 = followers.filter(f => new Date(f.createdAt).getTime() >= d90).length;

    const totalSubscribers = followers.length > 0 ? followers.length : (creatorUser?.subscribersCount || 0);
    const previousSubscribers = Math.max(1, totalSubscribers - sub30);
    const growthRatePercent = Math.round(((totalSubscribers - previousSubscribers) / previousSubscribers) * 100);

    // Build timeline points (last 14 days)
    const timeline: SubscriberGrowthPoint[] = [];
    for (let i = 13; i >= 0; i--) {
      const dayStart = new Date(now - i * 86400000);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart.getTime() + 86400000);
      const newSubs = followers.filter(f => {
        const t = new Date(f.createdAt).getTime();
        return t >= dayStart.getTime() && t < dayEnd.getTime();
      }).length;
      const countUpTo = followers.filter(f => new Date(f.createdAt).getTime() < dayEnd.getTime()).length;
      timeline.push({
        date: dayStart.toISOString().split('T')[0],
        count: Math.max(newSubs, countUpTo || totalSubscribers),
        newSubscribers: newSubs
      });
    }

    const creatorVideos = this.getCreatorVideos(creatorId);
    const totalViews = creatorVideos.reduce((acc, v) => acc + (v.views || 0), 0);
    const totalLikes = creatorVideos.reduce((acc, v) => acc + (v.likes || 0), 0);
    const totalComments = creatorVideos.reduce((acc, v) => acc + (v.commentsCount || 0), 0);

    const topVideos = [...creatorVideos]
      .filter(v => v.moderationStatus !== 'removed' && v.status !== 'draft')
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 5);

    const videosLast30Days = creatorVideos.filter(v => 
      new Date(v.createdAt || 0).getTime() >= d30
    );

    return {
      subscribers: totalSubscribers,
      subscriberGrowth: {
        last7Days: sub7,
        last30Days: sub30,
        last90Days: sub90,
        growthRatePercent,
        timeline
      },
      totalViews,
      totalLikes,
      totalComments,
      totalVideos: creatorVideos.length,
      topVideos,
      recentPerformance: {
        viewsLast30Days: videosLast30Days.reduce((acc, v) => acc + (v.views || 0), 0),
        likesLast30Days: videosLast30Days.reduce((acc, v) => acc + (v.likes || 0), 0),
        newUploadsLast30Days: videosLast30Days.length
      }
    };
  },

  updateCreatorChannel(creatorId: string, data: {
    displayName?: string;
    handle?: string;
    bio?: string;
    category?: string;
    avatar?: string;
    banner?: string;
    location?: string;
    website?: string;
    socialLinks?: {
      website?: string;
      facebook?: string;
      instagram?: string;
      tiktok?: string;
      twitter?: string;
      youtube?: string;
    };
    channelVisibility?: 'public' | 'unlisted' | 'private';
  }): DBUser {
    const user = this.getUserById(creatorId);
    if (!user) {
      throw new Error('User not found');
    }

    // 1. Validate and update handle
    if (data.handle !== undefined) {
      const cleanHandle = data.handle.trim().replace(/^@/, '');
      if (!cleanHandle) {
        throw new Error('Handle cannot be empty');
      }
      if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanHandle)) {
        throw new Error('Handle must be 3-30 characters and contain only letters, numbers, hyphens, underscores, or periods');
      }
      const reserved = ['admin', 'api', 'auth', 'chenlla', 'channel', 'channels', 'studio', 'moderation', 'settings', 'null', 'undefined', 'system', 'root'];
      if (reserved.includes(cleanHandle.toLowerCase()) && user.handle.toLowerCase() !== cleanHandle.toLowerCase()) {
        throw new Error(`The handle "${cleanHandle}" is reserved and cannot be used`);
      }
      const exists = db.users.find(u => u.id !== creatorId && u.handle.toLowerCase() === cleanHandle.toLowerCase());
      if (exists) {
        throw new Error(`Handle "@${cleanHandle}" is already taken by another creator`);
      }
      user.handle = cleanHandle;
      // Sync handle across creator's videos
      db.videos.forEach(v => {
        if (v.creatorId === creatorId || v.creator.id === creatorId) {
          v.creator.handle = cleanHandle;
        }
      });
    }

    // 2. Validate and update display name
    if (data.displayName !== undefined) {
      const cleanName = data.displayName.replace(/<[^>]*>?/gm, '').trim();
      if (!cleanName || cleanName.length < 2 || cleanName.length > 50) {
        throw new Error('Display name must be between 2 and 50 characters');
      }
      user.name = cleanName;
      // Sync name across creator's videos
      db.videos.forEach(v => {
        if (v.creatorId === creatorId || v.creator.id === creatorId) {
          v.creator.name = cleanName;
        }
      });
    }

    // 3. Validate and update bio
    if (data.bio !== undefined) {
      const cleanBio = data.bio.replace(/<[^>]*>?/gm, '').trim();
      if (cleanBio.length > 1000) {
        throw new Error('Bio cannot exceed 1000 characters');
      }
      user.bio = cleanBio;
      db.videos.forEach(v => {
        if (v.creatorId === creatorId || v.creator.id === creatorId) {
          v.creator.bio = cleanBio;
        }
      });
    }

    // 4. Category
    if (data.category !== undefined) {
      user.category = data.category.trim();
    }

    // 5. Avatar & Banner URL
    const validateSafeUrl = (url?: string): string | undefined => {
      if (!url) return undefined;
      const trimmed = url.trim();
      if (!trimmed) return undefined;
      if (trimmed.startsWith('javascript:') || trimmed.startsWith('data:') || trimmed.startsWith('vbscript:')) {
        throw new Error('Invalid URL format');
      }
      if (trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        return trimmed;
      }
      return `https://${trimmed}`;
    };

    if (data.avatar !== undefined) {
      const valid = validateSafeUrl(data.avatar);
      if (valid) {
        user.avatar = valid;
        db.videos.forEach(v => {
          if (v.creatorId === creatorId || v.creator.id === creatorId) {
            v.creator.avatar = valid;
          }
        });
      }
    }

    if (data.banner !== undefined) {
      const valid = validateSafeUrl(data.banner);
      if (valid) {
        user.banner = valid;
        user.coverImage = valid;
        db.videos.forEach(v => {
          if (v.creatorId === creatorId || v.creator.id === creatorId) {
            v.creator.coverImage = valid;
            v.creator.banner = valid;
          }
        });
      }
    }

    // 6. Location
    if (data.location !== undefined) {
      user.location = data.location.replace(/<[^>]*>?/gm, '').trim().slice(0, 100);
    }

    // 7. Website
    if (data.website !== undefined) {
      user.website = validateSafeUrl(data.website);
    }

    // 8. Social links
    if (data.socialLinks !== undefined) {
      const links: Record<string, string> = {};
      for (const [key, val] of Object.entries(data.socialLinks)) {
        if (typeof val === 'string' && val.trim()) {
          const safe = validateSafeUrl(val);
          if (safe) links[key] = safe;
        }
      }
      user.socialLinks = links;
    }

    // 9. Visibility
    if (data.channelVisibility !== undefined) {
      user.channelVisibility = data.channelVisibility;
    }

    user.updatedAt = new Date().toISOString();
    saveDB();
    return user;
  },

  searchCreators(query: string, limit = 10): CreatorChannel[] {
    if (!query || !query.trim()) {
      return db.users
        .filter(u => u.role === 'creator' || u.role === 'admin')
        .sort((a, b) => (b.subscribersCount || 0) - (a.subscribersCount || 0))
        .slice(0, limit)
        .map(u => this.getChannel(u.id)?.channel!)
        .filter(Boolean);
    }

    const q = query.toLowerCase().trim().replace(/^@/, '');
    const candidates = db.users.filter(u => u.role === 'creator' || u.role === 'admin');

    const scored = candidates.map(user => {
      let score = 0;
      const handleLower = user.handle.toLowerCase();
      const nameLower = user.name.toLowerCase();
      const bioLower = (user.bio || '').toLowerCase();
      const catLower = (user.category || '').toLowerCase();

      // 1. Exact handle match
      if (handleLower === q) score += 100;
      // 2. Exact name match
      if (nameLower === q) score += 80;
      // 3. Handle prefix match
      if (handleLower.startsWith(q)) score += 60;
      // 4. Name prefix match
      if (nameLower.startsWith(q)) score += 50;
      // 5. Partial matches
      if (handleLower.includes(q)) score += 30;
      if (nameLower.includes(q)) score += 25;
      if (catLower.includes(q)) score += 20;
      if (bioLower.includes(q)) score += 10;

      // 6. Secondary signal: subscriber count
      if (score > 0) {
        score += Math.log10((user.subscribersCount || 0) + 1) * 5;
      }

      return { user, score };
    });

    return scored
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => this.getChannel(s.user.id)?.channel!)
      .filter(Boolean);
  },

  // Videos
  getVideos(options?: {
    search?: string;
    category?: string;
    duration?: string;
    sort?: string;
    creatorId?: string;
    visibility?: string;
    userId?: string;
    isShort?: boolean;
    includeDrafts?: boolean;
    includeRemoved?: boolean;
  }): Video[] | Promise<Video[]> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getVideos(options as any);
    }
    let list = options?.includeRemoved 
      ? [...db.videos]
      : [...db.videos].filter(v => v.moderationStatus !== 'removed');

    // Draft filter: only show drafts to their creator or when explicitly included
    if (!options?.includeDrafts) {
      list = list.filter(v => v.status !== 'draft' || (options?.userId && (v.creatorId === options.userId || v.creator.id === options.userId)));
    }

    // Visibility filter
    if (options?.visibility && options.visibility !== 'all') {
      list = list.filter(v => v.visibility === options.visibility);
    } else if (!options?.visibility) {
      // By default show public videos, or user's own videos if authenticated
      list = list.filter(v => v.visibility === 'public' || (options?.userId && (v.creatorId === options.userId || v.creator.id === options.userId)));
    }

    if (options?.creatorId) {
      list = list.filter(v => v.creatorId === options.creatorId || v.creator.id === options.creatorId);
    }

    if (options?.category && options.category.toLowerCase() !== 'all') {
      list = list.filter(v => v.category.toLowerCase() === options.category!.toLowerCase());
    }

    if (options?.duration) {
      if (options.duration === 'short') list = list.filter(v => v.durationSec < 300);
      else if (options.duration === 'medium') list = list.filter(v => v.durationSec >= 300 && v.durationSec <= 1200);
      else if (options.duration === 'long') list = list.filter(v => v.durationSec > 1200);
    }

    if (options?.search) {
      const q = options.search.toLowerCase().trim();
      list = list.filter(v => 
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.creator.name.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.tags.some(t => t.toLowerCase().includes(q))
      );
    }

    if (options?.isShort !== undefined) {
      if (options.isShort) {
        list = list.filter(v => 
          v.isShort === true || 
          v.aspectRatio === '9:16' || 
          v.tags.some(t => t.toLowerCase() === 'short' || t.toLowerCase() === 'shorts') ||
          (v.durationSec > 0 && v.durationSec <= 90)
        );
      } else {
        list = list.filter(v => v.isShort !== true && v.aspectRatio !== '9:16');
      }
    }

    // Sorting
    if (options?.sort === 'views') {
      list.sort((a, b) => b.views - a.views);
    } else if (options?.sort === 'newest') {
      list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    } else if (options?.sort === 'trending') {
      list = this.calculateTrendingVideos(list);
    }

    return list;
  },

  getShorts(options?: { userId?: string; page?: number; limit?: number }): {
    shorts: Video[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  } {
    const rawLimit = options?.limit ?? 10;
    const limit = Math.min(50, Math.max(1, isNaN(rawLimit) ? 10 : rawLimit));
    const rawPage = options?.page ?? 1;
    const page = Math.max(1, isNaN(rawPage) ? 1 : rawPage);

    // Filter strictly by safety & moderation rules: exclude removed, drafts (unless own), and private (unless own)
    let candidates = db.videos.filter(v => {
      if (v.moderationStatus === 'removed') return false;
      if (v.status === 'draft') {
        if (!options?.userId) return false;
        const ownerId = v.creatorId || v.creator.id;
        if (ownerId !== options.userId) return false;
      }
      if (v.visibility === 'private') {
        if (!options?.userId) return false;
        const ownerId = v.creatorId || v.creator.id;
        if (ownerId !== options.userId) return false;
      }
      return true;
    });

    // 1. Identify short vertical format videos
    let matchedShorts = candidates.filter(v => 
      v.isShort === true || 
      v.aspectRatio === '9:16' || 
      v.tags.some(t => t.toLowerCase() === 'short' || t.toLowerCase() === 'shorts') ||
      (v.durationSec > 0 && v.durationSec <= 90)
    );

    // If platform has fewer than 4 shorts, adapt engaging public videos to vertical shorts
    if (matchedShorts.length < 4) {
      const remaining = candidates.filter(v => !matchedShorts.some(s => s.id === v.id));
      matchedShorts = [
        ...matchedShorts,
        ...remaining.map(v => ({
          ...v,
          isShort: true,
          aspectRatio: '9:16' as const
        }))
      ];
    }

    // Sort by viral/trending and recency
    matchedShorts.sort((a, b) => {
      const scoreA = (a.likes || 0) * 2 + (a.views || 0) * 0.05 + new Date(a.createdAt || 0).getTime() * 0.00001;
      const scoreB = (b.likes || 0) * 2 + (b.views || 0) * 0.05 + new Date(b.createdAt || 0).getTime() * 0.00001;
      return scoreB - scoreA;
    });

    const total = matchedShorts.length;
    const startIndex = (page - 1) * limit;
    const paginated = matchedShorts.slice(startIndex, startIndex + limit);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      shorts: paginated,
      total,
      page,
      limit,
      totalPages
    };
  },

  // Real Trending Algorithm based on recent views, likes, comments, and age decay
  calculateTrendingVideos(videosList?: Video[]): Video[] {
    const list = videosList 
      ? [...videosList] 
      : [...db.videos].filter(v => v.moderationStatus !== 'removed' && v.status !== 'draft' && v.visibility === 'public');
    const now = Date.now();

    return list.map(video => {
      const createdTime = new Date(video.createdAt || now).getTime();
      const hoursSinceUpload = Math.max(0.5, (now - createdTime) / (1000 * 60 * 60));
      
      // Trending score decay formula: (views * 1 + likes * 4 + comments * 5) / (hoursSinceUpload + 2)^1.25
      const rawScore = (video.views * 1 + video.likes * 4 + (video.commentsCount || 0) * 5);
      const decay = Math.pow(hoursSinceUpload + 2, 1.25);
      const trendingScore = rawScore / decay;

      return { video, score: trendingScore };
    })
    .sort((a, b) => b.score - a.score)
    .map(item => ({ ...item.video, isTrending: true }));
  },

  // Global Search Engine with scoring and authorization checks
  searchVideos(options?: {
    q?: string;
    category?: string;
    duration?: string;
    sort?: string;
    page?: number;
    limit?: number;
    userId?: string;
  }): {
    videos: Video[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    suggestions: string[];
  } {
    const rawLimit = options?.limit ?? 20;
    const limit = Math.min(50, Math.max(1, isNaN(rawLimit) ? 20 : rawLimit));
    const rawPage = options?.page ?? 1;
    const page = Math.max(1, isNaN(rawPage) ? 1 : rawPage);

    // Filter videos by authorization
    let candidates = [...db.videos].filter(v => {
      // Never return removed videos
      if (v.moderationStatus === 'removed') return false;

      // Drafts: only accessible to their owner
      if (v.status === 'draft') {
        if (!options?.userId) return false;
        const ownerId = v.creatorId || v.creator.id;
        if (ownerId !== options.userId) return false;
      }

      // Private videos: only accessible to their owner
      if (v.visibility === 'private') {
        if (!options?.userId) return false;
        const ownerId = v.creatorId || v.creator.id;
        if (ownerId !== options.userId) return false;
      }

      return true;
    });

    // Category filter
    if (options?.category && options.category.toLowerCase() !== 'all') {
      const catLower = options.category.toLowerCase().trim();
      candidates = candidates.filter(v => v.category.toLowerCase() === catLower);
    }

    // Duration filter
    if (options?.duration && options.duration !== 'all') {
      if (options.duration === 'short') {
        candidates = candidates.filter(v => v.durationSec < 300);
      } else if (options.duration === 'medium') {
        candidates = candidates.filter(v => v.durationSec >= 300 && v.durationSec <= 1200);
      } else if (options.duration === 'long') {
        candidates = candidates.filter(v => v.durationSec > 1200);
      }
    }

    // Query scoring & filtering
    const query = options?.q?.trim() || '';
    let scoredList: { video: Video; score: number }[] = [];

    if (query) {
      const qLower = query.toLowerCase();
      const terms = qLower.split(/\s+/).filter(Boolean);

      for (const v of candidates) {
        let score = 0;
        const titleLower = (v.title || '').toLowerCase();
        const descLower = (v.description || '').toLowerCase();
        const creatorNameLower = (v.creator?.name || '').toLowerCase();
        const creatorHandleLower = (v.creator?.handle || '').toLowerCase();
        const categoryLower = (v.category || '').toLowerCase();
        const tagsLower = (v.tags || []).map(t => t.toLowerCase());

        // Exact full title match
        if (titleLower === qLower) {
          score += 500;
        } else if (titleLower.includes(qLower)) {
          score += 200;
        }

        // Exact channel / creator name or handle match
        if (creatorNameLower === qLower || creatorHandleLower === qLower || `@${creatorHandleLower}` === qLower) {
          score += 50;
        } else if (creatorNameLower.includes(qLower) || creatorHandleLower.includes(qLower)) {
          score += 25;
        }

        // Category match
        if (categoryLower === qLower || categoryLower.includes(qLower)) {
          score += 20;
        }

        // Tags matching
        for (const t of tagsLower) {
          if (t === qLower) {
            score += 30;
          } else if (t.includes(qLower)) {
            score += 15;
          }
        }

        // Term-by-term matching
        for (const term of terms) {
          if (titleLower.includes(term)) score += 15;
          if (descLower.includes(term)) score += 8;
          if (tagsLower.some(t => t.includes(term))) score += 10;
          if (creatorNameLower.includes(term) || creatorHandleLower.includes(term)) score += 10;
        }

        if (score > 0) {
          // Add small tie-breakers based on engagement
          score += Math.log10(v.views + 1) * 2 + (v.likes * 0.05);
          scoredList.push({ video: v, score });
        }
      }
    } else {
      // Empty query matches all candidates
      scoredList = candidates.map(v => ({ video: v, score: 1 }));
    }

    // Sorting
    const sort = options?.sort || (query ? 'relevance' : 'newest');
    if (sort === 'relevance') {
      scoredList.sort((a, b) => b.score - a.score);
    } else if (sort === 'newest') {
      scoredList.sort((a, b) => new Date(b.video.createdAt || 0).getTime() - new Date(a.video.createdAt || 0).getTime());
    } else if (sort === 'views' || sort === 'most_viewed') {
      scoredList.sort((a, b) => b.video.views - a.video.views);
    } else if (sort === 'trending') {
      const trendingVideos = this.calculateTrendingVideos(scoredList.map(s => s.video));
      const trendingRankMap = new Map(trendingVideos.map((v, i) => [v.id, i]));
      scoredList.sort((a, b) => (trendingRankMap.get(a.video.id) ?? 999) - (trendingRankMap.get(b.video.id) ?? 999));
    }

    const total = scoredList.length;
    const startIndex = (page - 1) * limit;
    const paginatedVideos = scoredList.slice(startIndex, startIndex + limit).map(s => s.video);
    const totalPages = Math.ceil(total / limit);

    const suggestions = query ? this.getSearchSuggestions(query, 5) : [];

    return {
      videos: paginatedVideos,
      total,
      page,
      limit,
      totalPages,
      suggestions
    };
  },

  // Autocomplete search suggestions (public content only)
  getSearchSuggestions(query: string, limit = 8): string[] {
    if (!query || !query.trim()) return [];
    const q = query.toLowerCase().trim();

    const publicVideos = db.videos.filter(v => 
      v.moderationStatus !== 'removed' && 
      v.status !== 'draft' && 
      v.visibility === 'public'
    );

    const matches = new Set<string>();

    // 1. Matching video titles
    for (const v of publicVideos) {
      if (v.title.toLowerCase().includes(q)) {
        matches.add(v.title);
        if (matches.size >= limit) break;
      }
    }

    // 2. Matching creator names / handles
    if (matches.size < limit) {
      for (const v of publicVideos) {
        if (v.creator.name.toLowerCase().includes(q)) {
          matches.add(v.creator.name);
          if (matches.size >= limit) break;
        }
        if (v.creator.handle && v.creator.handle.toLowerCase().includes(q)) {
          matches.add(`@${v.creator.handle.replace('@', '')}`);
          if (matches.size >= limit) break;
        }
      }
    }

    // 3. Matching tags
    if (matches.size < limit) {
      for (const v of publicVideos) {
        for (const t of v.tags) {
          if (t.toLowerCase().includes(q)) {
            matches.add(t);
            if (matches.size >= limit) break;
          }
        }
        if (matches.size >= limit) break;
      }
    }

    // 4. Matching categories
    if (matches.size < limit) {
      for (const v of publicVideos) {
        if (v.category.toLowerCase().includes(q)) {
          matches.add(v.category);
          if (matches.size >= limit) break;
        }
      }
    }

    return Array.from(matches).slice(0, limit);
  },

  // Search History for authenticated users
  getSearchHistory(userId: string, limit = 10): string[] | Promise<string[]> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserSearchHistory(userId);
    }
    if (!db.searchHistory) db.searchHistory = [];
    const userEntries = db.searchHistory
      .filter(sh => sh.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    const unique = new Set<string>();
    for (const entry of userEntries) {
      unique.add(entry.query);
      if (unique.size >= limit) break;
    }
    return Array.from(unique);
  },

  addSearchHistory(userId: string, query: string): void | Promise<void> {
    if (!query || !query.trim() || !userId) return;
    const trimmed = query.trim().slice(0, 100);
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.insertSearchHistory(userId, trimmed);
    }
    if (!db.searchHistory) db.searchHistory = [];

    // Remove older duplicate if exists
    db.searchHistory = db.searchHistory.filter(
      sh => !(sh.userId === userId && sh.query.toLowerCase() === trimmed.toLowerCase())
    );

    db.searchHistory.unshift({
      id: `sh_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      userId,
      query: trimmed,
      createdAt: new Date().toISOString()
    });

    // Limit to max 50 entries per user
    const userEntries = db.searchHistory.filter(sh => sh.userId === userId);
    if (userEntries.length > 50) {
      const toKeep = new Set(userEntries.slice(0, 50).map(e => e.id));
      db.searchHistory = db.searchHistory.filter(sh => sh.userId !== userId || toKeep.has(sh.id));
    }

    saveDB();
  },

  removeSearchHistoryItem(userId: string, query: string): boolean {
    if (!db.searchHistory) return false;
    const initialLen = db.searchHistory.length;
    const cleanQuery = query.toLowerCase().trim();
    db.searchHistory = db.searchHistory.filter(
      sh => !(sh.userId === userId && (sh.query.toLowerCase() === cleanQuery || sh.id === query))
    );
    if (db.searchHistory.length !== initialLen) {
      saveDB();
      return true;
    }
    return false;
  },

  clearSearchHistory(userId: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.clearUserSearchHistory(userId).then(() => true);
    }
    if (!db.searchHistory) return true;
    db.searchHistory = db.searchHistory.filter(sh => sh.userId !== userId);
    saveDB();
    return true;
  },

  // Safe Recommendations Engine
  getRecommendations(options?: { userId?: string; currentVideoId?: string; limit?: number }): Video[] {
    const limit = options?.limit ? Math.min(50, Math.max(1, options.limit)) : 12;
    const publicVideos = db.videos.filter(v => 
      v.moderationStatus !== 'removed' && 
      v.status !== 'draft' && 
      v.visibility === 'public' &&
      (!options?.currentVideoId || v.id !== options.currentVideoId)
    );

    const now = Date.now();

    // Authenticated user personalization based on watch history, likes, and follows
    if (options?.userId) {
      const userId = options.userId;
      const userWatch = db.watchHistory.filter(w => w.userId === userId);
      const userLikes = db.likes.filter(l => l.userId === userId);
      const userFollows = db.followers.filter(f => f.followerId === userId);

      const followedCreatorIds = new Set(userFollows.map(f => f.creatorId));
      const likedVideoIds = new Set(userLikes.map(l => l.videoId));
      const watchedVideoIds = new Set(userWatch.map(w => w.videoId));

      const categoryScores = new Map<string, number>();
      const tagScores = new Map<string, number>();

      for (const v of db.videos) {
        if (likedVideoIds.has(v.id)) {
          categoryScores.set(v.category.toLowerCase(), (categoryScores.get(v.category.toLowerCase()) || 0) + 3);
          for (const t of v.tags) {
            tagScores.set(t.toLowerCase(), (tagScores.get(t.toLowerCase()) || 0) + 2);
          }
        } else if (watchedVideoIds.has(v.id)) {
          categoryScores.set(v.category.toLowerCase(), (categoryScores.get(v.category.toLowerCase()) || 0) + 1);
          for (const t of v.tags) {
            tagScores.set(t.toLowerCase(), (tagScores.get(t.toLowerCase()) || 0) + 1);
          }
        }
      }

      const scored = publicVideos.map(video => {
        let score = 0;
        // Followed creator boost (+30)
        const cId = video.creatorId || video.creator?.id;
        if (cId && followedCreatorIds.has(cId)) {
          score += 30;
        }
        // Category preference boost
        const catScore = categoryScores.get(video.category.toLowerCase()) || 0;
        score += Math.min(catScore * 4, 30);

        // Tag preference boost
        let tagBoost = 0;
        for (const t of video.tags) {
          tagBoost += tagScores.get(t.toLowerCase()) || 0;
        }
        score += Math.min(tagBoost * 2, 25);

        // Recency bonus and popularity
        const createdTime = new Date(video.createdAt || now).getTime();
        const daysOld = Math.max(0, (now - createdTime) / (1000 * 60 * 60 * 24));
        const recencyBonus = Math.max(0, 15 - daysOld);
        const popularity = Math.log10(video.views + 1) * 3 + (video.likes * 0.2);

        score += recencyBonus + popularity;

        // Slight discount if already watched to introduce fresh discovery
        if (watchedVideoIds.has(video.id)) {
          score -= 10;
        }

        return { video, score };
      });

      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, limit).map(s => s.video);
    }

    // Guest recommendations: blend of trending, engagement, and recency
    const trending = this.calculateTrendingVideos(publicVideos);
    return trending.slice(0, limit);
  },

  // Related Videos ("Up Next" / "More Like This")
  getRelatedVideos(videoId: string, userId?: string, limit = 10): Video[] {
    const sourceVideo = this.getVideoById(videoId);
    if (!sourceVideo) {
      return this.getRecommendations({ userId, limit });
    }

    const publicVideos = db.videos.filter(v => 
      v.id !== videoId && 
      v.moderationStatus !== 'removed' && 
      v.status !== 'draft' && 
      v.visibility === 'public'
    );

    const sourceTags = new Set((sourceVideo.tags || []).map((t: string) => t.toLowerCase()));
    const sourceCategory = sourceVideo.category.toLowerCase();
    const sourceCreatorId = sourceVideo.creatorId || sourceVideo.creator.id;

    const scored = publicVideos.map(v => {
      let score = 0;
      // 1. Same category (+50)
      if (v.category.toLowerCase() === sourceCategory) {
        score += 50;
      }
      // 2. Matching tags (+20 per shared tag)
      let sharedTagsCount = 0;
      for (const t of v.tags) {
        if (sourceTags.has(t.toLowerCase())) {
          sharedTagsCount++;
          score += 20;
        }
      }
      // 3. Same creator (+30)
      const vCreatorId = v.creatorId || v.creator.id;
      if (vCreatorId === sourceCreatorId) {
        score += 30;
      }
      // 4. Popularity / recency tie-breaker
      score += Math.log10(v.views + 1) * 2 + (v.likes * 0.05);

      return { video: v, score, sharedTagsCount };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(s => s.video);
  },

  // Explore & Discovery Feed with Real Persisted Data
  getExploreData(userId?: string): {
    trending: Video[];
    newUploads: Video[];
    popularCategories: { id: string; name: string; videoCount: number; totalViews: number }[];
    recommendedCreators: { id: string; name: string; handle: string; avatar: string; subscribersCount: number; videoCount: number; verified: boolean; bio?: string }[];
    recommendedVideos: Video[];
  } {
    const publicVideos = db.videos.filter(v => 
      v.moderationStatus !== 'removed' && 
      v.status !== 'draft' && 
      v.visibility === 'public'
    );

    // 1. Trending videos
    const trending = this.calculateTrendingVideos(publicVideos).slice(0, 10);

    // 2. New uploads
    const newUploads = [...publicVideos]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 10);

    // 3. Popular categories with real video counts & views
    const categoryMap = new Map<string, { count: number; views: number }>();
    for (const v of publicVideos) {
      const cat = v.category;
      const current = categoryMap.get(cat) || { count: 0, views: 0 };
      current.count += 1;
      current.views += v.views || 0;
      categoryMap.set(cat, current);
    }
    const popularCategories = Array.from(categoryMap.entries()).map(([name, data]) => ({
      id: name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      name,
      videoCount: data.count,
      totalViews: data.views
    })).sort((a, b) => b.totalViews - a.totalViews);

    // 4. Recommended creators with real stats
    const creatorVideoCount = new Map<string, number>();
    for (const v of publicVideos) {
      const cId = v.creatorId || v.creator.id;
      creatorVideoCount.set(cId, (creatorVideoCount.get(cId) || 0) + 1);
    }

    const creators = db.users
      .filter(u => u.role === 'creator' || u.role === 'admin' || (creatorVideoCount.get(u.id) || 0) > 0)
      .map(u => ({
        id: u.id,
        name: u.name,
        handle: u.handle,
        avatar: u.avatar,
        subscribersCount: u.subscribersCount || 0,
        videoCount: creatorVideoCount.get(u.id) || 0,
        verified: !!u.verified,
        bio: u.bio
      }))
      .sort((a, b) => b.subscribersCount - a.subscribersCount)
      .slice(0, 8);

    // 5. Recommended videos
    const recommendedVideos = this.getRecommendations({ userId, limit: 12 });

    return {
      trending,
      newUploads,
      popularCategories,
      recommendedCreators: creators,
      recommendedVideos
    };
  },

  getVideoById(id: string): any {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getVideoById(id).then(v => v || undefined);
    }
    return db.videos.find(v => v.id === id);
  },

  getCreatorVideos(creatorId: string): Video[] {
    return db.videos.filter(v => v.creatorId === creatorId || v.creator.id === creatorId);
  },

  createVideo(video: Video): any {
    if (!video.creator && video.creatorId) {
      const u = this.getUserById(video.creatorId);
      if (u && !(u instanceof Promise)) {
        video.creator = {
          id: u.id,
          name: u.name,
          handle: u.handle,
          avatar: u.avatar,
          coverImage: u.coverImage,
          banner: u.banner,
          verified: u.verified,
          followers: u.subscribersCount,
          subscribersCount: u.subscribersCount,
          following: u.followingCount,
          bio: u.bio || '',
          category: u.category || 'General',
          totalViews: 0,
          videosCount: 1
        };
      }
    }
    if (!video.id) {
      video.id = `vid_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    }
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.insertVideo(video);
    }
    db.videos.unshift(video);
    saveDB();
    return video;
  },

  updateVideo(id: string, updates: Partial<Video>): any {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.updateVideo(id, updates).then(v => v || undefined);
    }
    const index = db.videos.findIndex(v => v.id === id);
    if (index === -1) return undefined;
    db.videos[index] = { ...db.videos[index], ...updates, updatedAt: new Date().toISOString() };
    saveDB();
    return db.videos[index];
  },

  deleteVideo(id: string): any {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.deleteVideo(id);
    }
    const video = this.getVideoById(id);
    if (!video) return false;

    // 1. Remove video record
    db.videos = db.videos.filter(v => v.id !== id);

    // 2. Cascade cleanup: comments and their replies
    db.comments = db.comments.filter(c => c.videoId !== id);

    // 3. Cascade cleanup: likes
    db.likes = db.likes.filter(l => l.videoId !== id);

    // 4. Cascade cleanup: remove from all playlists
    db.playlists.forEach(pl => {
      pl.videoIds = pl.videoIds.filter(vId => vId !== id);
    });

    // 5. Cascade cleanup: remove from watch history
    db.watchHistory = db.watchHistory.filter(w => w.videoId !== id);

    // 6. Cascade cleanup: remove view logs
    db.viewLogs = db.viewLogs.filter(vl => vl.videoId !== id);

    // 7. Cascade cleanup: resolve or dismiss reports for deleted video
    db.reports.forEach(r => {
      if (r.videoId === id) {
        r.status = 'resolved';
      }
    });

    // 8. Cascade cleanup: remove from users' saved videos & watch later videos
    db.users.forEach(u => {
      if (u.savedVideoIds && u.savedVideoIds.includes(id)) {
        u.savedVideoIds = u.savedVideoIds.filter(vId => vId !== id);
      }
      if (u.watchLaterVideoIds && u.watchLaterVideoIds.includes(id)) {
        u.watchLaterVideoIds = u.watchLaterVideoIds.filter(vId => vId !== id);
      }
    });

    // 9. If local physical video file exists, clean it up from configured VIDEOS_DIR
    if (video.videoUrl && video.videoUrl.startsWith('/api/storage/videos/')) {
      try {
        const rawSegment = video.videoUrl.slice('/api/storage/videos/'.length);
        const filename = path.basename(rawSegment);
        const videosBaseDir = path.resolve(VIDEOS_DIR);
        const filePath = path.resolve(videosBaseDir, filename);
        const isSafeFilename =
          !!filename &&
          filename === rawSegment &&
          filename !== '.' &&
          filename !== '..' &&
          !rawSegment.includes('..') &&
          !rawSegment.includes('/') &&
          !rawSegment.includes('\\') &&
          filePath.startsWith(videosBaseDir + path.sep);

        if (isSafeFilename && fs.existsSync(filePath)) {
          const realBase = fs.realpathSync(videosBaseDir);
          const realTarget = fs.realpathSync(filePath);
          if (realTarget.startsWith(realBase + path.sep)) {
            fs.unlinkSync(filePath);
          }
        }
      } catch (err) {
        console.warn('[CHENLLA DB] Video file deletion notice:', err);
      }
    }

    // 10. Clean up uploaded thumbnail file if stored locally in configured THUMBNAILS_DIR
    if (video.thumbnail && video.thumbnail.startsWith('/uploads/thumbnails/')) {
      try {
        const rawSegment = video.thumbnail.slice('/uploads/thumbnails/'.length);
        const thumbName = path.basename(rawSegment);
        const thumbnailsBaseDir = path.resolve(THUMBNAILS_DIR);
        const thumbPath = path.resolve(thumbnailsBaseDir, thumbName);
        const isSafeThumbName =
          !!thumbName &&
          thumbName === rawSegment &&
          thumbName !== '.' &&
          thumbName !== '..' &&
          !rawSegment.includes('..') &&
          !rawSegment.includes('/') &&
          !rawSegment.includes('\\') &&
          thumbPath.startsWith(thumbnailsBaseDir + path.sep);

        if (isSafeThumbName && fs.existsSync(thumbPath)) {
          const realBase = fs.realpathSync(thumbnailsBaseDir);
          const realTarget = fs.realpathSync(thumbPath);
          if (realTarget.startsWith(realBase + path.sep)) {
            fs.unlinkSync(thumbPath);
          }
        }
      } catch (err) {
        console.warn('[CHENLLA DB] Thumbnail file deletion notice:', err);
      }
    }

    saveDB();
    return true;
  },

  deleteUser(userId: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      if (userId === 'usr_admin') return false;
      return postgresAdapter.deleteUser(userId);
    }
    if (userId === 'usr_admin') return false;
    const user = this.getUserById(userId);
    if (!user) return false;

    // 1. Delete all videos uploaded by user (with cascade)
    const userVideos = db.videos.filter(v => v.creatorId === userId || v.creator.id === userId);
    userVideos.forEach(v => {
      this.deleteVideo(v.id);
    });

    // 2. Remove user comments
    db.comments = db.comments.filter(c => c.userId !== userId);

    // 3. Remove user likes
    db.likes = db.likes.filter(l => l.userId !== userId);

    // 4. Remove follower relationships
    db.followers = db.followers.filter(f => f.followerId !== userId && f.creatorId !== userId);

    // 5. Remove playlists
    db.playlists = db.playlists.filter(p => p.userId !== userId);

    // 6. Remove watch history
    db.watchHistory = db.watchHistory.filter(w => w.userId !== userId);

    // 7. Remove notifications
    db.notifications = db.notifications.filter(n => n.userId !== userId);

    // 8. Remove search history
    if (db.searchHistory) {
      db.searchHistory = db.searchHistory.filter(sh => sh.userId !== userId);
    }

    // 9. Remove user
    db.users = db.users.filter(u => u.id !== userId);

    saveDB();
    return true;
  },

  // Saved Videos
  toggleSaveVideo(userId: string, videoId: string): { isSaved: boolean; savedVideoIds: string[] } {
    const user = this.getUserById(userId);
    if (!user) return { isSaved: false, savedVideoIds: [] };

    if (!user.savedVideoIds) {
      user.savedVideoIds = [];
    }

    const index = user.savedVideoIds.indexOf(videoId);
    let isSaved = false;

    if (index > -1) {
      user.savedVideoIds.splice(index, 1);
      isSaved = false;
    } else {
      user.savedVideoIds.push(videoId);
      isSaved = true;
    }

    saveDB();
    return { isSaved, savedVideoIds: user.savedVideoIds };
  },

  getUserSavedVideoIds(userId: string): string[] {
    const user = this.getUserById(userId);
    return user?.savedVideoIds || [];
  },

  isUserSavedVideo(userId: string, videoId: string): boolean {
    const user = this.getUserById(userId);
    return (user?.savedVideoIds || []).includes(videoId);
  },

  // View tracking with abuse prevention cooldown (e.g. 30s per viewerKey per video)
  recordView(videoId: string, viewerKey: string): { counted: boolean; views: number } | Promise<{ counted: boolean; views: number }> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.incrementVideoViews(videoId, viewerKey).then(r => ({
        counted: r.isNewView,
        views: r.views
      }));
    }
    const video = this.getVideoById(videoId);
    if (!video) return { counted: false, views: 0 };

    const now = Date.now();
    const cooldownMs = 30 * 1000; // 30 seconds

    // Periodic prune: keep view logs bounded (remove entries older than 24 hours)
    if (db.viewLogs.length > 500) {
      const oneDayAgo = now - 24 * 60 * 60 * 1000;
      db.viewLogs = db.viewLogs.filter(l => l.timestamp > oneDayAgo);
    }

    const existingLog = db.viewLogs.find(l => l.videoId === videoId && l.viewerKey === viewerKey);

    if (!existingLog || (now - existingLog.timestamp > cooldownMs)) {
      if (existingLog) {
        existingLog.timestamp = now;
      } else {
        db.viewLogs.push({
          id: `vl_${now}_${Math.random().toString(36).substr(2, 4)}`,
          videoId,
          viewerKey,
          timestamp: now
        });
      }

      video.views += 1;
      saveDB();
      return { counted: true, views: video.views };
    }

    return { counted: false, views: video.views };
  },

  // Likes
  toggleLike(userId: string, videoId: string): { isLiked: boolean; totalLikes: number } | Promise<{ isLiked: boolean; totalLikes: number }> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.toggleLike(userId, videoId).then(r => ({
        isLiked: r.liked,
        totalLikes: r.totalLikes
      }));
    }
    const video = this.getVideoById(videoId);
    if (!video) return { isLiked: false, totalLikes: 0 };

    const existingIndex = db.likes.findIndex(l => l.userId === userId && l.videoId === videoId);

    let isLiked = false;
    if (existingIndex > -1) {
      // Remove like
      db.likes.splice(existingIndex, 1);
      video.likes = Math.max(0, video.likes - 1);
      isLiked = false;
    } else {
      // Add like
      db.likes.push({
        id: `like_${Date.now()}`,
        userId,
        videoId,
        createdAt: new Date().toISOString()
      });
      video.likes += 1;
      isLiked = true;

      // Create notification for video creator
      if (video.creatorId && video.creatorId !== userId) {
        const liker = this.getUserById(userId);
        this.addNotification({
          userId: video.creatorId,
          type: 'like',
          title: 'Video Liked',
          message: `${liker ? liker.name : 'Someone'} liked your video "${video.title}"`,
          link: `/watch/${videoId}`,
          actor: liker ? { name: liker.name, avatar: liker.avatar } : undefined
        });
      }
    }

    saveDB();
    return { isLiked, totalLikes: video.likes };
  },

  hasUserLiked(userId: string, videoId: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.hasUserLiked(userId, videoId);
    }
    return db.likes.some(l => l.userId === userId && l.videoId === videoId);
  },

  getUserLikedVideoIds(userId: string): string[] {
    return db.likes.filter(l => l.userId === userId).map(l => l.videoId);
  },

  // Follow / Subscribe
  toggleFollow(followerId: string, creatorId: string): { isFollowing: boolean; followersCount: number } | Promise<{ isFollowing: boolean; followersCount: number }> {
    if (followerId === creatorId) {
      throw new Error('A user cannot subscribe to their own channel');
    }
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.toggleFollow(followerId, creatorId).then(r => ({
        isFollowing: r.following,
        followersCount: r.followersCount
      }));
    }

    const creatorUser = this.getUserById(creatorId);
    const followerUser = this.getUserById(followerId);

    const existingIndex = db.followers.findIndex(f => f.followerId === followerId && f.creatorId === creatorId);

    let isFollowing = false;
    if (existingIndex > -1) {
      db.followers.splice(existingIndex, 1);
      isFollowing = false;
    } else {
      db.followers.push({
        id: `f_${Date.now()}`,
        followerId,
        creatorId,
        createdAt: new Date().toISOString()
      });
      isFollowing = true;

      // Notification
      if (creatorUser) {
        this.addNotification({
          userId: creatorId,
          type: 'follower',
          title: 'New Subscriber',
          message: `${followerUser ? followerUser.name : 'Someone'} subscribed to your channel!`,
          link: `/channel/${followerUser?.handle || followerId}`,
          actor: followerUser ? { name: followerUser.name, avatar: followerUser.avatar } : undefined
        });
      }
    }

    // Always maintain consistent real subscriber counts from persistent relations
    const actualSubscribers = db.followers.filter(f => f.creatorId === creatorId).length;
    if (creatorUser) creatorUser.subscribersCount = actualSubscribers;
    if (followerUser) followerUser.followingCount = db.followers.filter(f => f.followerId === followerId).length;

    saveDB();
    return { 
      isFollowing, 
      followersCount: actualSubscribers 
    };
  },

  isUserFollowing(followerId: string, creatorId: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.isUserFollowing(followerId, creatorId);
    }
    return db.followers.some(f => f.followerId === followerId && f.creatorId === creatorId);
  },

  getUserSubscribedCreatorIds(followerId: string): string[] | Promise<string[]> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserSubscribedCreatorIds(followerId);
    }
    return db.followers.filter(f => f.followerId === followerId).map(f => f.creatorId);
  },

  // Comments
  getCommentsForVideo(videoId: string, sort: 'top' | 'newest' = 'top'): Comment[] | Promise<Comment[]> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getCommentsForVideo(videoId, sort);
    }
    const list = db.comments.filter(c => c.videoId === videoId);
    if (sort === 'top') {
      return [...list].sort((a, b) => b.likes - a.likes);
    }
    return [...list].sort((a, b) => b.id.localeCompare(a.id));
  },

  addComment(videoId: string, userId: string, content: string, parentCommentId?: string): Comment | null | Promise<Comment | null> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserById(userId).then(user => {
        if (!user) return null;
        const newComment: Comment = {
          id: `com_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          videoId,
          userId,
          parentCommentId,
          user: {
            name: user.name,
            handle: user.handle,
            avatar: user.avatar,
            verified: user.verified
          },
          content: content.trim(),
          timestamp: 'Just now',
          likes: 0,
          isLikedByUser: false,
          replies: []
        };
        return postgresAdapter.insertComment(newComment);
      });
    }
    const user = db.users.find(u => u.id === userId);
    const video = db.videos.find(v => v.id === videoId);
    if (!user || !video) return null;

    const newComment: Comment = {
      id: `com_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      videoId,
      userId,
      parentCommentId,
      user: {
        name: user.name,
        handle: user.handle,
        avatar: user.avatar,
        verified: user.verified
      },
      content: content.trim(),
      timestamp: 'Just now',
      likes: 0,
      isLikedByUser: false,
      replies: []
    };

    if (parentCommentId) {
      const parent = db.comments.find(c => c.id === parentCommentId);
      if (parent) {
        if (!parent.replies) parent.replies = [];
        parent.replies.push(newComment);
      } else {
        db.comments.unshift(newComment);
      }
    } else {
      db.comments.unshift(newComment);
    }

    video.commentsCount = (video.commentsCount || 0) + 1;

    // Notification for video creator
    if (video.creatorId && video.creatorId !== userId) {
      this.addNotification({
        userId: video.creatorId,
        type: 'comment',
        title: 'New Comment',
        message: `${user.name} commented on "${video.title}"`,
        link: `/watch/${videoId}`,
        actor: { name: user.name, avatar: user.avatar }
      });
    }

    saveDB();
    return newComment;
  },

  deleteComment(commentId: string, userId: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.deleteComment(commentId, userId);
    }
    const initialLen = db.comments.length;
    const authorUser = db.users.find(u => u.id === userId);
    db.comments = db.comments.filter(c => {
      if (c.id === commentId && (c.userId === userId || c.user.name === authorUser?.name)) {
        return false;
      }
      if (c.replies) {
        c.replies = c.replies.filter(r => !(r.id === commentId && (r.userId === userId || r.user.name === authorUser?.name)));
      }
      return true;
    });

    if (db.comments.length !== initialLen) {
      saveDB();
      return true;
    }
    return false;
  },

  likeComment(commentId: string): { likes: number; isLikedByUser: boolean } | Promise<{ likes: number; isLikedByUser: boolean }> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.likeComment(commentId).then(r => ({ likes: r.likes, isLikedByUser: true }));
    }
    for (const c of db.comments) {
      if (c.id === commentId) {
        c.isLikedByUser = !c.isLikedByUser;
        c.likes += c.isLikedByUser ? 1 : -1;
        saveDB();
        return { likes: c.likes, isLikedByUser: c.isLikedByUser };
      }
      if (c.replies) {
        for (const r of c.replies) {
          if (r.id === commentId) {
            r.isLikedByUser = !r.isLikedByUser;
            r.likes += r.isLikedByUser ? 1 : -1;
            saveDB();
            return { likes: r.likes, isLikedByUser: r.isLikedByUser };
          }
        }
      }
    }
    return { likes: 0, isLikedByUser: false };
  },

  // Playlists
  getUserPlaylists(userId: string): Playlist[] | Promise<any[]> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserPlaylists(userId).then(pls => {
        return pls.map(p => ({
          id: p.id,
          userId: p.userId,
          title: p.title,
          description: p.description,
          videoCount: p.videoIds.length,
          thumbnail: p.thumbnailUrl || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
          videos: [],
          isPrivate: p.isPrivate,
          visibility: p.visibility || (p.isPrivate ? 'private' : 'public'),
          createdAt: p.createdAt,
          updatedAt: p.updatedAt
        }));
      });
    }
    const user = db.users.find(u => u.id === userId);
    return db.playlists
      .filter(p => p.userId === userId)
      .map(p => {
        const fullVideos = p.videoIds
          .map(vid => db.videos.find(v => v.id === vid))
          .filter((v): v is Video => v !== undefined && v.moderationStatus !== 'removed');
        return {
          id: p.id,
          userId: p.userId,
          ownerName: user?.name,
          ownerHandle: user?.handle,
          title: p.title,
          description: p.description,
          videoCount: fullVideos.length,
          thumbnail: p.thumbnailUrl || (fullVideos[0]?.thumbnail || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80'),
          videos: fullVideos,
          isPrivate: p.isPrivate,
          visibility: p.visibility || (p.isPrivate ? 'private' : 'public'),
          createdAt: p.createdAt,
          updatedAt: p.updatedAt
        };
      });
  },

  getPlaylistById(playlistId: string, requesterUserId?: string): any {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getPlaylistById(playlistId, requesterUserId).then(async pl => {
        if (!pl) return null;
        const owner = await postgresAdapter.getUserById(pl.userId);
        const videos = await Promise.all((pl.videoIds || []).map(id => postgresAdapter.getVideoById(id)));
        const fullVideos = videos.filter((v): v is Video => v !== null && (v.moderationStatus !== 'removed' || requesterUserId === pl.userId));
        return {
          id: pl.id,
          userId: pl.userId,
          ownerName: owner?.name,
          ownerHandle: owner?.handle,
          title: pl.title,
          description: pl.description,
          videoCount: fullVideos.length,
          thumbnail: pl.thumbnailUrl || (fullVideos[0]?.thumbnail || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80'),
          videos: fullVideos,
          isPrivate: pl.isPrivate,
          visibility: pl.visibility || (pl.isPrivate ? 'private' : 'public'),
          createdAt: pl.createdAt,
          updatedAt: pl.updatedAt,
          owner: owner ? {
            id: owner.id,
            name: owner.name,
            handle: owner.handle,
            avatar: owner.avatar
          } : undefined
        };
      });
    }
    const pl = db.playlists.find(p => p.id === playlistId);
    if (!pl) return null;

    const isOwner = requesterUserId === pl.userId;
    const visibility = pl.visibility || (pl.isPrivate ? 'private' : 'public');

    // Strict privacy enforcement: private playlists are strictly owner-only
    if ((pl.isPrivate || visibility === 'private') && !isOwner) {
      return null;
    }

    const owner = db.users.find(u => u.id === pl.userId);
    const fullVideos = pl.videoIds
      .map(vid => db.videos.find(v => v.id === vid))
      .filter((v): v is Video => v !== undefined && (v.moderationStatus !== 'removed' || isOwner));

    return {
      id: pl.id,
      userId: pl.userId,
      ownerName: owner?.name,
      ownerHandle: owner?.handle,
      title: pl.title,
      description: pl.description,
      videoCount: fullVideos.length,
      thumbnail: pl.thumbnailUrl || (fullVideos[0]?.thumbnail || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80'),
      videos: fullVideos,
      isPrivate: pl.isPrivate,
      visibility,
      createdAt: pl.createdAt,
      updatedAt: pl.updatedAt,
      owner: owner ? {
        id: owner.id,
        name: owner.name,
        handle: owner.handle,
        avatar: owner.avatar
      } : undefined
    };
  },

  createPlaylist(userId: string, data: { title: string; description?: string; isPrivate?: boolean; visibility?: 'public' | 'unlisted' | 'private' }): any {
    const visibility = data.visibility || (data.isPrivate ? 'private' : 'public');
    const isPrivate = visibility === 'private' || !!data.isPrivate;
    const user = db.users.find(u => u.id === userId);

    const newPl: DBPlaylist = {
      id: `pl_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      userId,
      title: data.title,
      description: data.description || '',
      isPrivate,
      visibility,
      thumbnailUrl: '',
      videoIds: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.insertPlaylist(newPl).then(pl => ({
        id: pl.id,
        userId: pl.userId,
        title: pl.title,
        description: pl.description,
        videoCount: 0,
        thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
        videos: [],
        isPrivate: pl.isPrivate,
        visibility: pl.visibility,
        createdAt: pl.createdAt,
        updatedAt: pl.updatedAt
      }));
    }
    db.playlists.push(newPl);
    saveDB();
    return {
      id: newPl.id,
      userId: newPl.userId,
      ownerName: (user as any)?.name,
      ownerHandle: (user as any)?.handle,
      title: newPl.title,
      description: newPl.description,
      videoCount: 0,
      thumbnail: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
      videos: [],
      isPrivate: newPl.isPrivate,
      visibility: newPl.visibility,
      createdAt: newPl.createdAt,
      updatedAt: newPl.updatedAt
    };
  },

  updatePlaylist(
    playlistId: string, 
    userId: string, 
    data: { title?: string; description?: string; isPrivate?: boolean; visibility?: 'public' | 'unlisted' | 'private' }
  ): Playlist | null {
    const pl = db.playlists.find(p => p.id === playlistId && p.userId === userId);
    if (!pl) return null;

    if (data.title !== undefined && data.title.trim()) {
      pl.title = data.title.trim();
    }
    if (data.description !== undefined) {
      pl.description = data.description;
    }
    if (data.visibility !== undefined) {
      pl.visibility = data.visibility;
      pl.isPrivate = data.visibility === 'private';
    } else if (data.isPrivate !== undefined) {
      pl.isPrivate = data.isPrivate;
      pl.visibility = data.isPrivate ? 'private' : 'public';
    }
    pl.updatedAt = new Date().toISOString();
    saveDB();

    return this.getPlaylistById(playlistId, userId);
  },

  deletePlaylist(playlistId: string, userId: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.deletePlaylist(playlistId, userId);
    }
    const initialLen = db.playlists.length;
    db.playlists = db.playlists.filter(p => !(p.id === playlistId && p.userId === userId));
    if (db.playlists.length !== initialLen) {
      saveDB();
      return true;
    }
    return false;
  },

  addVideoToPlaylist(playlistId: string, videoId: string, userId: string): boolean {
    const pl = db.playlists.find(p => p.id === playlistId && p.userId === userId);
    if (!pl) return false;
    if (!pl.videoIds.includes(videoId)) {
      pl.videoIds.push(videoId);
      pl.updatedAt = new Date().toISOString();
      saveDB();
    }
    return true;
  },

  removeVideoFromPlaylist(playlistId: string, videoId: string, userId: string): boolean {
    const pl = db.playlists.find(p => p.id === playlistId && p.userId === userId);
    if (!pl) return false;
    pl.videoIds = pl.videoIds.filter(id => id !== videoId);
    pl.updatedAt = new Date().toISOString();
    saveDB();
    return true;
  },

  reorderPlaylistVideos(playlistId: string, userId: string, videoIds: string[]): boolean {
    const pl = db.playlists.find(p => p.id === playlistId && p.userId === userId);
    if (!pl) return false;
    // Retain only valid existing videoIds to prevent unauthorized video injection
    const existingSet = new Set(pl.videoIds);
    const validOrdered = videoIds.filter(id => existingSet.has(id));
    // Append any missing videos if not specified in the reorder
    pl.videoIds.forEach(id => {
      if (!validOrdered.includes(id)) {
        validOrdered.push(id);
      }
    });
    pl.videoIds = validOrdered;
    pl.updatedAt = new Date().toISOString();
    saveDB();
    return true;
  },

  // Watch History & Continue Watching
  getUserWatchHistory(userId: string): WatchHistoryItem[] | Promise<any[]> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserWatchHistory(userId);
    }
    const list: WatchHistoryItem[] = [];
    const userHistory = db.watchHistory
      .filter(w => w.userId === userId)
      .sort((a, b) => new Date(b.lastWatchedAt || 0).getTime() - new Date(a.lastWatchedAt || 0).getTime());
    for (const w of userHistory) {
      const video = this.getVideoById(w.videoId);
      if (video && !(video instanceof Promise) && video.moderationStatus !== 'removed') {
        list.push({
          id: w.id,
          video,
          watchedAt: w.lastWatchedAt,
          progressPercent: w.progressPercent,
          lastPositionSec: w.lastPositionSec,
          durationSec: w.durationSec,
          completed: w.completed
        });
      }
    }
    return list;
  },

  getContinueWatching(userId: string): WatchHistoryItem[] | Promise<any[]> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserWatchHistory(userId).then(hist => {
        return hist.filter(h => !h.completed && h.progressPercent < 90 && h.progressPercent > 0);
      });
    }
    const list: WatchHistoryItem[] = [];
    const inProgress = db.watchHistory
      .filter(w => {
        if (w.userId !== userId) return false;
        // Exclude completed or finished videos (completion threshold: >= 90%)
        if (w.completed || w.progressPercent >= 90) return false;
        // Must have recorded some playback progress
        return w.progressPercent > 0 || (w.lastPositionSec !== undefined && w.lastPositionSec > 2);
      })
      .sort((a, b) => new Date(b.lastWatchedAt || 0).getTime() - new Date(a.lastWatchedAt || 0).getTime());
    for (const w of inProgress) {
      const video = this.getVideoById(w.videoId);
      if (video && !(video instanceof Promise) && video.moderationStatus !== 'removed') {
        list.push({
          id: w.id,
          video,
          watchedAt: w.lastWatchedAt,
          progressPercent: w.progressPercent,
          lastPositionSec: w.lastPositionSec,
          durationSec: w.durationSec,
          completed: false
        });
      }
    }
    return list;
  },

  recordWatchProgress(
    userId: string, 
    videoId: string, 
    data: number | { progressPercent: number; lastPositionSec?: number; durationSec?: number }
  ): void | Promise<void> {
    const progressPercent = typeof data === 'number' ? data : (data.progressPercent ?? 0);
    const lastPositionSec = typeof data === 'object' ? data.lastPositionSec : undefined;
    const durationSec = typeof data === 'object' ? data.durationSec : undefined;

    // Sanitize timestamps: avoid negative or beyond-duration values
    const sanitizedPosition = lastPositionSec !== undefined 
      ? Math.max(0, durationSec ? Math.min(lastPositionSec, durationSec) : lastPositionSec)
      : undefined;

    // Calculate completed state: >= 90%
    const isCompleted = progressPercent >= 90 || 
      (durationSec !== undefined && sanitizedPosition !== undefined && sanitizedPosition >= durationSec * 0.9);

    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.recordWatchProgress(userId, videoId, {
        progressPercent: Math.max(0, Math.min(100, Math.round(progressPercent))),
        lastPositionSec: sanitizedPosition,
        durationSec,
        completed: isCompleted
      });
    }

    const user = this.getUserById(userId);
    // Respect history paused preference: do not record if tracking paused
    if ((user as any)?.preferences?.historyPaused) {
      return;
    }

    const nowIso = new Date().toISOString();
    const existingIndex = db.watchHistory.findIndex(w => w.userId === userId && w.videoId === videoId);

    if (existingIndex > -1) {
      const existing = db.watchHistory[existingIndex];
      existing.progressPercent = Math.max(0, Math.min(100, Math.round(progressPercent)));
      if (sanitizedPosition !== undefined) existing.lastPositionSec = sanitizedPosition;
      if (durationSec !== undefined) existing.durationSec = durationSec;
      existing.completed = isCompleted;
      existing.lastWatchedAt = nowIso;
      // Move to top of history
      db.watchHistory.splice(existingIndex, 1);
      db.watchHistory.unshift(existing);
    } else {
      db.watchHistory.unshift({
        id: `wh_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        userId,
        videoId,
        progressPercent: Math.max(0, Math.min(100, Math.round(progressPercent))),
        lastPositionSec: sanitizedPosition,
        durationSec,
        completed: isCompleted,
        lastWatchedAt: nowIso
      });
    }
    saveDB();
  },

  removeWatchHistoryItem(userId: string, videoId: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.removeWatchHistoryItem(userId, videoId);
    }
    const initialLen = db.watchHistory.length;
    db.watchHistory = db.watchHistory.filter(w => !(w.userId === userId && w.videoId === videoId));
    if (db.watchHistory.length !== initialLen) {
      saveDB();
      return true;
    }
    return false;
  },

  clearWatchHistory(userId: string): void | Promise<void> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.clearWatchHistory(userId);
    }
    db.watchHistory = db.watchHistory.filter(w => w.userId !== userId);
    saveDB();
  },

  // Watch Later
  toggleWatchLater(userId: string, videoId: string): { isWatchLater: boolean; watchLaterVideoIds: string[] } {
    const user = db.users.find(u => u.id === userId);
    if (!user) return { isWatchLater: false, watchLaterVideoIds: [] };

    if (!user.watchLaterVideoIds) {
      user.watchLaterVideoIds = [];
    }

    const index = user.watchLaterVideoIds.indexOf(videoId);
    let isWatchLater = false;
    if (index > -1) {
      user.watchLaterVideoIds.splice(index, 1);
      isWatchLater = false;
    } else {
      user.watchLaterVideoIds.unshift(videoId);
      isWatchLater = true;
    }
    saveDB();
    return { isWatchLater, watchLaterVideoIds: user.watchLaterVideoIds };
  },

  getUserWatchLaterVideos(userId: string): Video[] {
    const user = db.users.find(u => u.id === userId);
    if (!user || !user.watchLaterVideoIds) return [];
    return user.watchLaterVideoIds
      .map(id => db.videos.find(v => v.id === id))
      .filter((v): v is Video => v !== undefined && v.moderationStatus !== 'removed');
  },

  removeWatchLater(userId: string, videoId: string): boolean {
    const user = db.users.find(u => u.id === userId);
    if (!user || !user.watchLaterVideoIds) return false;
    const initial = user.watchLaterVideoIds.length;
    user.watchLaterVideoIds = user.watchLaterVideoIds.filter(id => id !== videoId);
    if (user.watchLaterVideoIds.length !== initial) {
      saveDB();
      return true;
    }
    return false;
  },

  // Liked Videos List
  getUserLikedVideos(userId: string): Video[] {
    const likedIds = this.getUserLikedVideoIds(userId);
    return likedIds
      .map(id => db.videos.find(v => v.id === id))
      .filter((v): v is Video => v !== undefined && v.moderationStatus !== 'removed');
  },

  // Preferences & Privacy Settings
  updateUserPreferences(userId: string, prefs: Partial<UserPreferences>): UserPreferences {
    const user = db.users.find(u => u.id === userId);
    if (!user) throw new Error('User not found');
    user.preferences = {
      ...(user.preferences || {}),
      ...prefs
    };
    saveDB();
    return user.preferences;
  },

  // Public User Profile (respects privacy settings, distinct from creator channel)
  getPublicUserProfile(handleOrId: string, requesterUserId?: string) {
    const clean = handleOrId.toLowerCase().replace('@', '');
    const user = db.users.find(u => u.id === handleOrId || u.handle.toLowerCase() === clean);
    if (!user) return null;

    const isSelf = requesterUserId === user.id;
    const isProfilePrivate = user.preferences?.profileVisibility === 'private' && !isSelf;

    // Public playlists only
    const publicPlaylists = db.playlists
      .filter(p => p.userId === user.id && (!p.isPrivate && (p.visibility === 'public' || !p.visibility)))
      .map(p => ({
        id: p.id,
        title: p.title,
        description: p.description,
        videoCount: p.videoIds.length,
        thumbnail: p.thumbnailUrl || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
        createdAt: p.createdAt
      }));

    return {
      id: user.id,
      name: user.name,
      handle: user.handle,
      avatar: user.avatar,
      bio: isProfilePrivate ? undefined : user.bio,
      role: user.role,
      createdAt: user.createdAt,
      isPrivate: isProfilePrivate,
      isCreator: user.role === 'creator',
      playlists: isProfilePrivate ? [] : publicPlaylists,
      subscribersCount: user.subscribersCount,
      followingCount: user.followingCount
    };
  },

  // Account Data Export
  exportUserData(userId: string): AccountExportData {
    const user = db.users.find(u => u.id === userId);
    if (!user) throw new Error('User not found');

    const history = db.watchHistory
      .filter(w => w.userId === userId)
      .map(w => {
        const v = db.videos.find(vid => vid.id === w.videoId);
        return {
          videoId: w.videoId,
          title: v?.title || 'Unknown Video',
          progressPercent: w.progressPercent,
          lastPositionSec: w.lastPositionSec,
          lastWatchedAt: w.lastWatchedAt
        };
      });

    const userPlaylists = db.playlists
      .filter(p => p.userId === userId)
      .map(p => ({
        id: p.id,
        title: p.title,
        description: p.description,
        videoCount: p.videoIds.length,
        videoIds: p.videoIds,
        visibility: p.visibility || (p.isPrivate ? 'private' : 'public'),
        createdAt: p.createdAt
      }));

    return {
      user: {
        id: user.id,
        name: user.name,
        handle: user.handle,
        email: user.email,
        bio: user.bio,
        role: user.role,
        createdAt: user.createdAt,
        preferences: user.preferences
      },
      watchHistory: history,
      likedVideoIds: this.getUserLikedVideoIds(userId),
      savedVideoIds: user.savedVideoIds || [],
      watchLaterVideoIds: user.watchLaterVideoIds || [],
      playlists: userPlaylists,
      subscribedCreatorIds: (this.getUserSubscribedCreatorIds(userId) as string[]) || [],
      exportedAt: new Date().toISOString()
    };
  },

  // Notifications
  getUserNotifications(userId: string): NotificationItem[] | Promise<NotificationItem[]> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserNotifications(userId);
    }
    return db.notifications
      .filter(n => n.userId === userId)
      .sort((a, b) => b.id.localeCompare(a.id));
  },

  addNotification(notif: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>): NotificationItem | Promise<NotificationItem> {
    const newNotif: NotificationItem = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      createdAt: 'Just now',
      read: false,
      ...notif
    };
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.insertNotification(newNotif);
    }
    db.notifications.unshift(newNotif);
    saveDB();
    return newNotif;
  },

  markNotificationAsRead(notifId: string, userId: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.markNotificationAsRead(notifId, userId);
    }
    const n = db.notifications.find(item => item.id === notifId && item.userId === userId);
    if (n) {
      n.read = true;
      saveDB();
      return true;
    }
    return false;
  },

  markAllNotificationsRead(userId: string): void | Promise<void> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.markAllNotificationsRead(userId);
    }
    db.notifications.forEach(n => {
      if (n.userId === userId) n.read = true;
    });
    saveDB();
  },

  // Moderation & Reports
  createReport(data: { 
    reporterId: string; 
    reporterName?: string;
    videoId?: string; 
    channelId?: string; 
    commentId?: string;
    playlistId?: string; 
    targetType?: 'video' | 'channel' | 'comment' | 'playlist'; 
    targetTitle?: string;
    reason: ReportReason | string; 
    details: string;
    copyrightInfo?: {
      claimantName?: string;
      claimantEmail?: string;
      originalWorkUrl?: string;
      statementConfirmed?: boolean;
    };
  }): DBReport | Promise<DBReport> {
    let computedTitle = data.targetTitle;
    let targetType = data.targetType;

    if (!targetType) {
      if (data.commentId) targetType = 'comment';
      else if (data.playlistId) targetType = 'playlist';
      else if (data.channelId) targetType = 'channel';
      else targetType = 'video';
    }

    if (!computedTitle) {
      if (data.videoId) {
        const v = this.getVideoById(data.videoId);
        if (v && !(v instanceof Promise)) computedTitle = v.title;
      } else if (data.channelId) {
        const u = this.getUserById(data.channelId) || this.getUserByHandle(data.channelId);
        if (u && !(u instanceof Promise)) computedTitle = u.name;
      } else if (data.playlistId) {
        const p = this.getPlaylistById(data.playlistId);
        if (p && !(p instanceof Promise)) computedTitle = p.title;
      }
    }

    let reporterName = data.reporterName;
    if (!reporterName) {
      const repUser = this.getUserById(data.reporterId);
      if (repUser && !(repUser instanceof Promise)) reporterName = repUser.name;
    }

    const report: DBReport = {
      id: `rep_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      targetType,
      targetTitle: computedTitle,
      reporterName: reporterName || 'Anonymous User',
      ...data,
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.insertReport(report);
    }

    db.reports.push(report);

    // Automated flag heuristic: If a video receives multiple reports, automatically place under review
    if (data.videoId) {
      const videoReports = db.reports.filter(r => r.videoId === data.videoId && r.status !== 'dismissed');
      if (videoReports.length >= 2) {
        const video = this.getVideoById(data.videoId);
        if (video && !(video instanceof Promise) && video.moderationStatus === 'active') {
          video.moderationStatus = 'under_review';
          video.updatedAt = new Date().toISOString();
        }
      }
    }

    saveDB();
    return report;
  },

  getReports(filter?: { 
    status?: string; 
    targetType?: string; 
    reason?: string; 
    limit?: number; 
    offset?: number 
  }): { reports: DBReport[]; total: number } | Promise<{ reports: DBReport[]; total: number }> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getReports(filter).then(reports => ({
        reports,
        total: reports.length
      }));
    }
    let list = [...db.reports];

    if (filter?.status && filter.status !== 'all') {
      list = list.filter(r => r.status === filter.status);
    }
    if (filter?.targetType && filter.targetType !== 'all') {
      list = list.filter(r => r.targetType === filter.targetType);
    }
    if (filter?.reason && filter.reason !== 'all') {
      list = list.filter(r => r.reason.toLowerCase() === filter.reason?.toLowerCase());
    }

    // Sort newest first
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = list.length;
    const offset = filter?.offset || 0;
    const limit = filter?.limit || 50;
    const paginated = list.slice(offset, offset + limit);

    return { reports: paginated, total };
  },

  updateReportStatus(
    reportId: string, 
    status: 'pending' | 'under_review' | 'resolved' | 'dismissed', 
    action?: 'restrict' | 'remove' | 'restore' | 'mark_under_review' | 'none',
    notes?: string,
    adminId?: string
  ): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.updateReportStatus(reportId, status, { resolvedBy: adminId, actionTaken: action });
    }
    const rep = db.reports.find(r => r.id === reportId);
    if (!rep) return false;
    rep.status = status;
    rep.resolvedAt = new Date().toISOString();
    rep.actionTaken = action && action !== 'none' ? action : status;
    if (adminId) rep.resolvedBy = adminId;

    if (action && action !== 'none' && rep.videoId) {
      const video = db.videos.find(v => v.id === rep.videoId);
      if (video) {
        if (action === 'remove') video.moderationStatus = 'removed';
        if (action === 'restrict') video.moderationStatus = 'restricted';
        if (action === 'restore') video.moderationStatus = 'active';
        if (action === 'mark_under_review') video.moderationStatus = 'under_review';
        video.updatedAt = new Date().toISOString();
      }
    }

    saveDB();
    return true;
  },

  // Video Moderation Management
  getModerationVideos(params?: { 
    status?: ModerationStatus | 'all'; 
    category?: string; 
    search?: string; 
    limit?: number; 
    offset?: number 
  }): { videos: Video[]; total: number } {
    let list = [...db.videos];

    if (params?.status && params.status !== 'all') {
      list = list.filter(v => v.moderationStatus === params.status);
    }

    if (params?.category && params.category !== 'all') {
      list = list.filter(v => v.category.toLowerCase() === params.category?.toLowerCase());
    }

    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      list = list.filter(v => 
        v.title.toLowerCase().includes(q) || 
        v.description.toLowerCase().includes(q) ||
        v.creator.name.toLowerCase().includes(q) ||
        v.creator.handle.toLowerCase().includes(q)
      );
    }

    // Sort newest updated / created first
    list.sort((a, b) => {
      const tA = new Date(a.updatedAt || a.createdAt || a.uploadDate).getTime();
      const tB = new Date(b.updatedAt || b.createdAt || b.uploadDate).getTime();
      return tB - tA;
    });

    const total = list.length;
    const offset = params?.offset || 0;
    const limit = params?.limit || 50;
    const paginated = list.slice(offset, offset + limit);

    return { videos: paginated, total };
  },

  setVideoModerationStatus(videoId: string, status: ModerationStatus, reason?: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.updateVideo(videoId, { moderationStatus: status } as any).then(v => !!v);
    }
    const video = db.videos.find(v => v.id === videoId);
    if (!video) return false;
    video.moderationStatus = status;
    video.updatedAt = new Date().toISOString();
    saveDB();
    return true;
  },

  // Audit Logging
  logAdminAction(data: {
    adminId: string;
    adminEmail: string;
    action: string;
    targetType: DBAuditLog['targetType'];
    targetId: string;
    targetTitle?: string;
    details?: string;
    reason?: string;
    ip?: string;
  }): DBAuditLog | Promise<DBAuditLog> {
    const log: DBAuditLog = {
      id: `aud_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      createdAt: new Date().toISOString(),
      ...data
    };
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.insertAuditLog(log);
    }
    if (!db.auditLogs) db.auditLogs = [];
    db.auditLogs.unshift(log);
    // Keep max 2000 logs in storage
    if (db.auditLogs.length > 2000) {
      db.auditLogs = db.auditLogs.slice(0, 2000);
    }
    saveDB();
    return log;
  },

  getAuditLogs(filter?: { 
    targetType?: string; 
    action?: string; 
    limit?: number; 
    offset?: number 
  }): { logs: DBAuditLog[]; total: number } | Promise<{ logs: DBAuditLog[]; total: number }> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getAuditLogs(filter).then(logs => ({
        logs,
        total: logs.length
      }));
    }
    let list = db.auditLogs ? [...db.auditLogs] : [];

    if (filter?.targetType && filter.targetType !== 'all') {
      list = list.filter(l => l.targetType === filter.targetType);
    }
    if (filter?.action && filter.action !== 'all') {
      list = list.filter(l => l.action.toLowerCase() === filter.action?.toLowerCase());
    }

    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = list.length;
    const offset = filter?.offset || 0;
    const limit = filter?.limit || 50;
    const paginated = list.slice(offset, offset + limit);

    return { logs: paginated, total };
  },

  // Platform Statistics
  getPlatformStats(): PlatformStats {
    const totalUsers = db.users.length;
    
    // Active users: users with watch history, likes, or logins within last 30 days
    const recentActivityUserIds = new Set<string>();
    const thirtyDaysAgo = Date.now() - 30 * 24 * 3600 * 1000;
    
    db.watchHistory.forEach(w => {
      const t = new Date(w.lastWatchedAt).getTime();
      if (!isNaN(t) && t > thirtyDaysAgo) {
        recentActivityUserIds.add(w.userId);
      }
    });
    db.likes.forEach(l => {
      const t = new Date(l.createdAt).getTime();
      if (!isNaN(t) && t > thirtyDaysAgo) {
        recentActivityUserIds.add(l.userId);
      }
    });
    const activeUsers = Math.max(recentActivityUserIds.size, totalUsers > 0 ? 1 : 0);

    const videoCountByCreator = new Map<string, number>();
    db.videos.forEach(v => {
      if (v.creatorId) {
        videoCountByCreator.set(v.creatorId, (videoCountByCreator.get(v.creatorId) || 0) + 1);
      }
    });

    const totalCreators = db.users.filter(u => 
      u.role === 'creator' || u.role === 'admin' || (videoCountByCreator.get(u.id) || 0) > 0
    ).length;

    const totalVideos = db.videos.length;
    const totalViews = db.videos.reduce((sum, v) => sum + (v.views || 0), 0);
    const totalComments = db.comments.length;
    const totalPlaylists = db.playlists.length;
    const totalReports = db.reports.length;
    const pendingReports = db.reports.filter(r => r.status === 'pending').length;
    const videosUnderReview = db.videos.filter(v => v.moderationStatus === 'under_review').length;
    const videosRestricted = db.videos.filter(v => v.moderationStatus === 'restricted').length;
    const videosRemoved = db.videos.filter(v => v.moderationStatus === 'removed').length;
    const suspendedUsers = db.users.filter(u => u.status === 'suspended').length;
    const verifiedCreators = db.users.filter(u => u.verified).length;

    return {
      totalUsers,
      activeUsers,
      totalCreators,
      totalVideos,
      totalViews,
      totalComments,
      totalPlaylists,
      totalReports,
      pendingReports,
      videosUnderReview,
      videosRestricted,
      videosRemoved,
      suspendedUsers,
      verifiedCreators
    };
  },

  // User Management
  getAdminUsers(params?: { 
    search?: string; 
    role?: string; 
    status?: string; 
    limit?: number; 
    offset?: number 
  }): { users: AdminUserItem[]; total: number } {
    let list = [...db.users];

    if (params?.role && params.role !== 'all') {
      list = list.filter(u => u.role === params.role);
    }
    if (params?.status && params.status !== 'all') {
      list = list.filter(u => (u.status || 'active') === params.status);
    }
    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      list = list.filter(u => 
        u.name.toLowerCase().includes(q) || 
        u.handle.toLowerCase().includes(q) || 
        u.email.toLowerCase().includes(q)
      );
    }

    const videoCountByCreator = new Map<string, number>();
    db.videos.forEach(v => {
      if (v.creatorId) {
        videoCountByCreator.set(v.creatorId, (videoCountByCreator.get(v.creatorId) || 0) + 1);
      }
    });

    const reportCountByUser = new Map<string, number>();
    db.reports.forEach(r => {
      if (r.channelId) {
        reportCountByUser.set(r.channelId, (reportCountByUser.get(r.channelId) || 0) + 1);
      }
    });

    const mapped: AdminUserItem[] = list.map(u => ({
      id: u.id,
      name: u.name,
      handle: u.handle,
      email: u.email,
      avatar: u.avatar,
      bio: u.bio,
      role: u.role,
      status: u.status || 'active',
      suspensionReason: u.suspensionReason,
      publishingSuspended: u.publishingSuspended,
      restrictions: u.restrictions || { canUpload: true, canComment: true, canCreatePlaylists: true },
      strikes: u.strikes || 0,
      verified: u.verified,
      createdAt: u.createdAt,
      videosCount: videoCountByCreator.get(u.id) || 0,
      reportsCount: reportCountByUser.get(u.id) || reportCountByUser.get(u.handle) || 0,
      subscribersCount: u.subscribersCount || 0
    }));

    mapped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = mapped.length;
    const offset = params?.offset || 0;
    const limit = params?.limit || 50;
    const paginated = mapped.slice(offset, offset + limit);

    return { users: paginated, total };
  },

  updateUserStatus(userId: string, status: 'active' | 'suspended', reason?: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.updateUser(userId, {
        status,
        suspensionReason: status === 'suspended' ? reason || 'Policy violation' : undefined
      }).then(u => !!u);
    }
    const user = db.users.find(u => u.id === userId);
    if (!user) return false;
    user.status = status;
    user.suspensionReason = status === 'suspended' ? reason || 'Policy violation' : undefined;
    user.updatedAt = new Date().toISOString();
    saveDB();
    return true;
  },

  updateUserRestrictions(
    userId: string, 
    restrictions: { canUpload?: boolean; canComment?: boolean; canCreatePlaylists?: boolean }
  ): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserById(userId).then(u => {
        if (!u) return false;
        const updated = {
          ...(u.restrictions || { canUpload: true, canComment: true, canCreatePlaylists: true }),
          ...restrictions
        };
        return postgresAdapter.updateUser(userId, { restrictions: updated }).then(res => !!res);
      });
    }
    const user = db.users.find(u => u.id === userId);
    if (!user) return false;
    user.restrictions = {
      ...(user.restrictions || { canUpload: true, canComment: true, canCreatePlaylists: true }),
      ...restrictions
    };
    user.updatedAt = new Date().toISOString();
    saveDB();
    return true;
  },

  // Creator & Channel Moderation
  setCreatorVerified(creatorId: string, verified: boolean): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.updateUser(creatorId, { verified }).then(u => !!u);
    }
    const user = db.users.find(u => u.id === creatorId);
    if (!user) return false;
    user.verified = verified;
    user.updatedAt = new Date().toISOString();

    // Sync verified flag to videos uploaded by this creator
    db.videos.forEach(v => {
      if (v.creatorId === user.id || v.creator.id === user.id || v.creator.handle === user.handle) {
        v.creator.verified = verified;
      }
    });

    saveDB();
    return true;
  },

  setChannelPublishingSuspended(creatorId: string, suspended: boolean, reason?: string): boolean | Promise<boolean> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.updateUser(creatorId, {
        publishingSuspended: suspended,
        suspensionReason: suspended && reason ? reason : undefined
      }).then(u => !!u);
    }
    const user = db.users.find(u => u.id === creatorId);
    if (!user) return false;
    user.publishingSuspended = suspended;
    if (suspended && reason) {
      user.suspensionReason = reason;
    }
    user.updatedAt = new Date().toISOString();
    saveDB();
    return true;
  },

  issueChannelStrike(creatorId: string, strike: { reason: string; issuedBy: string }): { strikes: number; suspended: boolean } | Promise<{ strikes: number; suspended: boolean }> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserById(creatorId).then(u => {
        if (!u) return { strikes: 0, suspended: false };
        const history = [...(u.strikeHistory || [])];
        history.push({
          id: `str_${Date.now()}`,
          reason: strike.reason,
          date: new Date().toISOString(),
          issuedBy: strike.issuedBy
        });
        const newStrikes = (u.strikes || 0) + 1;
        const autoSuspended = newStrikes >= 3;
        return postgresAdapter.updateUser(creatorId, {
          strikes: newStrikes,
          strikeHistory: history,
          publishingSuspended: autoSuspended || u.publishingSuspended,
          suspensionReason: autoSuspended ? 'Accumulated 3 community guideline strikes' : u.suspensionReason
        }).then(() => ({ strikes: newStrikes, suspended: autoSuspended }));
      });
    }
    const user = db.users.find(u => u.id === creatorId);
    if (!user) return { strikes: 0, suspended: false };
    
    if (!user.strikeHistory) user.strikeHistory = [];
    user.strikeHistory.push({
      id: `str_${Date.now()}`,
      reason: strike.reason,
      date: new Date().toISOString(),
      issuedBy: strike.issuedBy
    });
    user.strikes = (user.strikes || 0) + 1;

    // Automatic policy escalation: 3 strikes suspend channel publishing
    let autoSuspended = false;
    if (user.strikes >= 3) {
      user.publishingSuspended = true;
      user.suspensionReason = 'Accumulated 3 community guideline strikes';
      autoSuspended = true;
    }

    user.updatedAt = new Date().toISOString();
    saveDB();
    return { strikes: user.strikes, suspended: autoSuspended };
  },

  removeChannelStrike(creatorId: string, strikeId?: string): { strikes: number } | Promise<{ strikes: number }> {
    if (activeDatabaseProvider === 'postgres') {
      return postgresAdapter.getUserById(creatorId).then(u => {
        if (!u) return { strikes: 0 };
        let history = [...(u.strikeHistory || [])];
        if (strikeId) {
          history = history.filter(s => s.id !== strikeId);
        }
        const newStrikes = Math.max(0, (u.strikes || 1) - 1);
        const shouldUnsuspend = newStrikes < 3 && u.publishingSuspended && u.suspensionReason?.includes('3 community guideline strikes');
        return postgresAdapter.updateUser(creatorId, {
          strikes: newStrikes,
          strikeHistory: history,
          publishingSuspended: shouldUnsuspend ? false : u.publishingSuspended,
          suspensionReason: shouldUnsuspend ? undefined : u.suspensionReason
        }).then(() => ({ strikes: newStrikes }));
      });
    }
    const user = db.users.find(u => u.id === creatorId);
    if (!user) return { strikes: 0 };

    if (strikeId && user.strikeHistory) {
      user.strikeHistory = user.strikeHistory.filter(s => s.id !== strikeId);
    }
    user.strikes = Math.max(0, (user.strikes || 1) - 1);
    if (user.strikes < 3 && user.publishingSuspended && user.suspensionReason?.includes('3 community guideline strikes')) {
      user.publishingSuspended = false;
      user.suspensionReason = undefined;
    }
    user.updatedAt = new Date().toISOString();
    saveDB();
    return { strikes: user.strikes };
  },

  // Comment Moderation
  getAdminComments(params?: { search?: string; limit?: number; offset?: number }): { comments: any[]; total: number } {
    let list = [...db.comments];

    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      list = list.filter(c => 
        c.content.toLowerCase().includes(q) || 
        c.user.name.toLowerCase().includes(q) || 
        c.user.handle.toLowerCase().includes(q)
      );
    }

    // Attach video title to comment for easy administrative review
    const videoMap = new Map(db.videos.map(v => [v.id, v.title]));
    const mapped = list.map(c => ({
      ...c,
      videoTitle: videoMap.get(c.videoId) || 'Unknown Video'
    }));

    mapped.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const total = mapped.length;
    const offset = params?.offset || 0;
    const limit = params?.limit || 50;
    const paginated = mapped.slice(offset, offset + limit);

    return { comments: paginated, total };
  },

  hideCommentAdmin(commentId: string, hidden: boolean, reason?: string): boolean {
    const comment = db.comments.find(c => c.id === commentId);
    if (!comment) return false;
    
    // Soft moderation: when hidden, mask text with moderation notice
    if (hidden) {
      (comment as any).originalContent = comment.content;
      (comment as any).isHidden = true;
      (comment as any).hiddenReason = reason || 'Hidden by moderation';
      comment.content = '[This comment was hidden by platform moderation for violating community guidelines]';
    } else {
      if ((comment as any).originalContent) {
        comment.content = (comment as any).originalContent;
      }
      (comment as any).isHidden = false;
      (comment as any).hiddenReason = undefined;
    }
    saveDB();
    return true;
  },

  deleteCommentAdmin(commentId: string): boolean {
    const initialLen = db.comments.length;
    db.comments = db.comments.filter(c => c.id !== commentId && c.parentCommentId !== commentId);
    const deleted = initialLen !== db.comments.length;
    if (deleted) saveDB();
    return deleted;
  },

  // Playlist Moderation
  getAdminPlaylists(params?: { search?: string; limit?: number; offset?: number }): { playlists: any[]; total: number } {
    let list = [...db.playlists];

    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      list = list.filter(p => 
        p.title.toLowerCase().includes(q) || 
        p.description.toLowerCase().includes(q)
      );
    }

    const userMap = new Map(db.users.map(u => [u.id, u]));
    const mapped = list.map(p => {
      const u = userMap.get(p.userId);
      return {
        ...p,
        ownerName: u ? u.name : 'Unknown User',
        ownerHandle: u ? u.handle : 'unknown',
        videoCount: p.videoIds.length
      };
    });

    mapped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = mapped.length;
    const offset = params?.offset || 0;
    const limit = params?.limit || 50;
    const paginated = mapped.slice(offset, offset + limit);

    return { playlists: paginated, total };
  },

  setPlaylistVisibilityAdmin(playlistId: string, visibility: 'public' | 'unlisted' | 'private'): boolean {
    const playlist = db.playlists.find(p => p.id === playlistId);
    if (!playlist) return false;
    playlist.visibility = visibility;
    playlist.updatedAt = new Date().toISOString();
    saveDB();
    return true;
  },

  deletePlaylistAdmin(playlistId: string): boolean {
    const initialLen = db.playlists.length;
    db.playlists = db.playlists.filter(p => p.id !== playlistId);
    const deleted = initialLen !== db.playlists.length;
    if (deleted) saveDB();
    return deleted;
  },

  // Abuse & Spam Detection Heuristics
  scanContentForSpam(text: string): { isSpam: boolean; reason?: string } {
    if (!text || typeof text !== 'string') return { isSpam: false };

    const lower = text.toLowerCase();
    
    // 1. Phishing & scam links
    const scamPhrases = [
      'free crypto', 'free bitcoin', 'airdrop claim', 'telegram @', 'whatsapp +',
      'double your investment', 'earn $5000 fast', 'binance gift', 'click here for bonus',
      'cash app flip', 'send btc to', 'seed phrase'
    ];
    for (const phrase of scamPhrases) {
      if (lower.includes(phrase)) {
        return { isSpam: true, reason: `Contains potential scam phrase: "${phrase}"` };
      }
    }

    // 2. Repetitive character flooding (e.g. "aaaaaa!!!!!")
    if (/(.)\1{12,}/.test(text)) {
      return { isSpam: true, reason: 'Contains excessive character repetition' };
    }

    // 3. Excessive URLs
    const urlMatches = text.match(/https?:\/\/[^\s]+/g);
    if (urlMatches && urlMatches.length > 4) {
      return { isSpam: true, reason: 'Contains excessive outbound links' };
    }

    return { isSpam: false };
  },

  // Audit and repair referential integrity without deleting legitimate user data
  auditDatabaseIntegrity(): DatabaseAuditResult {
    const validVideoIds = new Set(db.videos.map(v => v.id));
    const validUserIds = new Set(db.users.map(u => u.id));

    // 1. Clean orphan comments (where video no longer exists)
    const initialComments = db.comments.length;
    db.comments = db.comments.filter(c => validVideoIds.has(c.videoId));
    const cleanedComments = initialComments - db.comments.length;

    // 2. Clean orphan likes (where video or user no longer exists)
    const initialLikes = db.likes.length;
    db.likes = db.likes.filter(l => validVideoIds.has(l.videoId) && validUserIds.has(l.userId));
    const cleanedLikes = initialLikes - db.likes.length;

    // 3. Deduplicate likes: composite (userId, videoId)
    const seenLikes = new Set<string>();
    const deduplicatedLikesList: DBLike[] = [];
    let deduplicatedLikes = 0;
    for (const like of db.likes) {
      const key = `${like.userId}::${like.videoId}`;
      if (!seenLikes.has(key)) {
        seenLikes.add(key);
        deduplicatedLikesList.push(like);
      } else {
        deduplicatedLikes++;
      }
    }
    db.likes = deduplicatedLikesList;

    // 4. Deduplicate followers: composite (followerId, creatorId)
    const seenFollowers = new Set<string>();
    const deduplicatedFollowersList: DBFollower[] = [];
    let deduplicatedFollowers = 0;
    for (const f of db.followers) {
      const key = `${f.followerId}::${f.creatorId}`;
      if (!seenFollowers.has(key)) {
        seenFollowers.add(key);
        deduplicatedFollowersList.push(f);
      } else {
        deduplicatedFollowers++;
      }
    }
    db.followers = deduplicatedFollowersList;

    // 5. Clean playlist video IDs where video no longer exists
    let cleanedPlaylistVideos = 0;
    db.playlists.forEach(p => {
      const origCount = p.videoIds.length;
      p.videoIds = p.videoIds.filter(vid => validVideoIds.has(vid));
      cleanedPlaylistVideos += (origCount - p.videoIds.length);
    });

    // 6. Clean watch history where video no longer exists
    const initialHistory = db.watchHistory.length;
    db.watchHistory = db.watchHistory.filter(w => validVideoIds.has(w.videoId) && validUserIds.has(w.userId));
    const cleanedWatchHistory = initialHistory - db.watchHistory.length;

    // 7. Clean reports referencing deleted videos
    db.reports.forEach(r => {
      if (r.videoId && !validVideoIds.has(r.videoId) && r.status === 'pending') {
        r.status = 'resolved';
      }
    });

    // 8. Clean search history referencing deleted users
    if (db.searchHistory) {
      db.searchHistory = db.searchHistory.filter(sh => validUserIds.has(sh.userId));
    }

    saveDB();
    return {
      cleanedComments,
      cleanedLikes,
      cleanedPlaylistVideos,
      cleanedWatchHistory,
      deduplicatedLikes,
      deduplicatedFollowers,
      integrityOk: true
    };
  },

  // -------------------------------------------------------------
  // PRODUCTION BACKUP & DISASTER RECOVERY METHODS
  // -------------------------------------------------------------
  backupDatabase(customPath?: string): { success: boolean; backupFile: string; timestamp: string; totalRecords: number } {
    const backupsDir = path.join(DB_DIR, 'backups');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true });
    }

    const timestamp = new Date().toISOString();
    const safeDateStr = timestamp.replace(/[:.]/g, '-');
    const targetFile = customPath || path.join(backupsDir, `chenlla_backup_${safeDateStr}.json`);

    const totalRecords = db.users.length + db.videos.length + db.comments.length + 
      db.playlists.length + db.likes.length + db.reports.length + db.auditLogs.length;

    // Write snapshot atomically
    const tmpBackup = `${targetFile}.tmp`;
    fs.writeFileSync(tmpBackup, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpBackup, targetFile);

    // Prune old backups beyond retention policy (keep 10 most recent)
    try {
      const files = fs.readdirSync(backupsDir)
        .filter(f => f.startsWith('chenlla_backup_') && f.endsWith('.json'))
        .map(f => ({ name: f, time: fs.statSync(path.join(backupsDir, f)).mtime.getTime() }))
        .sort((a, b) => b.time - a.time);

      if (files.length > 10) {
        files.slice(10).forEach(f => {
          try { fs.unlinkSync(path.join(backupsDir, f.name)); } catch {}
        });
      }
    } catch {}

    return {
      success: true,
      backupFile: path.basename(targetFile),
      timestamp,
      totalRecords
    };
  },

  restoreDatabase(backupPath: string): { success: boolean; restoredRecords: number; timestamp: string } {
    const resolvedPath = path.resolve(backupPath);
    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`Backup file does not exist: ${path.basename(resolvedPath)}`);
    }

    const raw = fs.readFileSync(resolvedPath, 'utf-8');
    const parsed = JSON.parse(raw);

    // Schema sanity check
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.videos)) {
      throw new Error('Invalid backup schema: missing core users or videos arrays');
    }

    // Assign restored schema
    db = {
      users: parsed.users || [],
      videos: parsed.videos || [],
      comments: parsed.comments || [],
      likes: parsed.likes || [],
      followers: parsed.followers || [],
      playlists: parsed.playlists || [],
      watchHistory: parsed.watchHistory || [],
      notifications: parsed.notifications || [],
      reports: parsed.reports || [],
      viewLogs: parsed.viewLogs || [],
      searchHistory: parsed.searchHistory || [],
      auditLogs: parsed.auditLogs || []
    };

    saveDB();
    this.auditDatabaseIntegrity();

    const restoredRecords = db.users.length + db.videos.length + db.comments.length + 
      db.playlists.length + db.likes.length + db.reports.length + db.auditLogs.length;

    return {
      success: true,
      restoredRecords,
      timestamp: new Date().toISOString()
    };
  },

  listBackups(): Array<{ filename: string; sizeBytes: number; createdAt: string }> {
    const backupsDir = path.join(DB_DIR, 'backups');
    if (!fs.existsSync(backupsDir)) return [];

    try {
      return fs.readdirSync(backupsDir)
        .filter(f => f.endsWith('.json'))
        .map(f => {
          const stat = fs.statSync(path.join(backupsDir, f));
          return {
            filename: f,
            sizeBytes: stat.size,
            createdAt: stat.mtime.toISOString()
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch {
      return [];
    }
  },

  // -------------------------------------------------------------
  // DUAL-MODE ADAPTER ACCESSORS (STEP 19B)
  // -------------------------------------------------------------
  getProviderName(): 'json' | 'postgres' {
    return activeDatabaseProvider;
  },

  getDatabaseProviderName(): 'json' | 'postgres' {
    return activeDatabaseProvider;
  },

  getPostgresAdapter(): PostgresAdapter {
    return postgresAdapter;
  },

  setProviderForTesting(provider: 'json' | 'postgres'): void {
    activeDatabaseProvider = provider;
  }
};

