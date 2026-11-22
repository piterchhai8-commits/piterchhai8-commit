import { 
  Video, 
  Creator, 
  CreatorChannel,
  ChannelSubscriber,
  ChannelAnalytics,
  UserProfile, 
  Comment, 
  Playlist, 
  WatchHistoryItem, 
  NotificationItem, 
  ReportReason,
  AuthResponse,
  UserPreferences,
  AccountExportData,
  AdminReport,
  AdminUserItem,
  AdminAuditLog,
  PlatformStats,
  DatabaseAuditResult
} from '../types';

const TOKEN_STORAGE_KEY = 'chenlla_auth_token';
const LEGACY_TOKEN_STORAGE_KEY = 'vivora_auth_token';
const USER_STORAGE_KEY = 'chenlla_auth_user';
const LEGACY_USER_STORAGE_KEY = 'vivora_auth_user';

export const tokenStorage = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(LEGACY_TOKEN_STORAGE_KEY);
  },
  setToken(token: string): void {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  },
  clearToken(): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(LEGACY_USER_STORAGE_KEY);
  },
  getCachedUser(): UserProfile | null {
    const raw = localStorage.getItem(USER_STORAGE_KEY) || localStorage.getItem(LEGACY_USER_STORAGE_KEY);
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setCachedUser(user: UserProfile): void {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  }
};

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = tokenStorage.getToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `HTTP error ${response.status}`);
  }

  return response.json();
}

export const api = {
  // Auth
  async register(data: { name: string; email: string; password: string; handle?: string; role?: 'user' | 'creator' }): Promise<AuthResponse> {
    const res = await request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    tokenStorage.setToken(res.token);
    tokenStorage.setCachedUser(res.user);
    return res;
  },

  async login(data: { email: string; password: string }): Promise<AuthResponse> {
    const res = await request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    tokenStorage.setToken(res.token);
    tokenStorage.setCachedUser(res.user);
    return res;
  },

  async logout(): Promise<void> {
    await request('/api/auth/logout', { method: 'POST' }).catch(() => {});
    tokenStorage.clearToken();
  },

  async getMe(): Promise<UserProfile> {
    const res = await request<{ user: UserProfile }>('/api/auth/me');
    tokenStorage.setCachedUser(res.user);
    return res.user;
  },

  async updateProfile(updates: Partial<UserProfile>): Promise<UserProfile> {
    const res = await request<{ user: UserProfile }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
    tokenStorage.setCachedUser(res.user);
    return res.user;
  },

  async forgotPassword(email: string): Promise<{ success: boolean; resetToken?: string; message: string }> {
    return request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword })
    });
  },

  async becomeCreator(): Promise<UserProfile> {
    const res = await request<{ user: UserProfile }>('/api/auth/become-creator', {
      method: 'POST'
    });
    tokenStorage.setCachedUser(res.user);
    return res.user;
  },

  // Videos
  async getVideos(params?: {
    search?: string;
    category?: string;
    duration?: string;
    sort?: string;
    creatorId?: string;
  }): Promise<Video[]> {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.category) query.set('category', params.category);
    if (params?.duration) query.set('duration', params.duration);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.creatorId) query.set('creatorId', params.creatorId);

    const url = `/api/videos${query.toString() ? `?${query.toString()}` : ''}`;
    const res = await request<{ videos: Video[] }>(url);
    return res.videos;
  },

  async getTrendingVideos(): Promise<Video[]> {
    const res = await request<{ videos: Video[] }>('/api/videos/trending');
    return res.videos;
  },

  async getShorts(params?: { page?: number; limit?: number }): Promise<{
    shorts: Video[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', params.page.toString());
    if (params?.limit) query.set('limit', params.limit.toString());
    const url = `/api/shorts${query.toString() ? `?${query.toString()}` : ''}`;
    return await request(url);
  },

  // Global Search API
  async search(params: {
    q?: string;
    category?: string;
    duration?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    query: string;
    videos: Video[];
    creators?: CreatorChannel[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    suggestions: string[];
  }> {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.category && params.category !== 'all') query.set('category', params.category);
    if (params.duration && params.duration !== 'all') query.set('duration', params.duration);
    if (params.sort) query.set('sort', params.sort);
    if (params.page) query.set('page', params.page.toString());
    if (params.limit) query.set('limit', params.limit.toString());

    return await request(`/api/search?${query.toString()}`);
  },

  async searchCreators(q: string): Promise<CreatorChannel[]> {
    if (!q || !q.trim()) return [];
    try {
      const res = await this.search({ q: q.trim(), limit: 10 });
      return res.creators || [];
    } catch {
      return [];
    }
  },

  // Autocomplete Suggestions
  async getSearchSuggestions(q: string): Promise<string[]> {
    if (!q || !q.trim()) return [];
    try {
      const res = await request<{ suggestions: string[] }>(`/api/search/suggestions?q=${encodeURIComponent(q.trim())}`);
      return res.suggestions || [];
    } catch {
      return [];
    }
  },

  // Search History
  async getSearchHistory(): Promise<string[]> {
    const token = tokenStorage.getToken();
    if (token) {
      try {
        const res = await request<{ history: string[] }>('/api/search/history');
        return res.history || [];
      } catch {
        // Fall back to local storage
      }
    }
    try {
      const stored = localStorage.getItem('chenlla_guest_search_history');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  },

  async addSearchHistory(query: string): Promise<string[]> {
    if (!query || !query.trim()) return this.getSearchHistory();
    const token = tokenStorage.getToken();
    if (token) {
      try {
        const res = await request<{ success: boolean; history: string[] }>('/api/search/history', {
          method: 'POST',
          body: JSON.stringify({ query: query.trim() })
        });
        return res.history || [];
      } catch {
        // Fall back to local storage
      }
    }
    try {
      const clean = query.trim().slice(0, 100);
      const stored = localStorage.getItem('chenlla_guest_search_history');
      let list: string[] = stored ? JSON.parse(stored) : [];
      list = [clean, ...list.filter(item => item.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
      localStorage.setItem('chenlla_guest_search_history', JSON.stringify(list));
      return list;
    } catch {
      return [];
    }
  },

  async removeSearchHistoryItem(query: string): Promise<void> {
    const token = tokenStorage.getToken();
    if (token) {
      try {
        await request(`/api/search/history/${encodeURIComponent(query)}`, {
          method: 'DELETE'
        });
        return;
      } catch {
        // Fall back to local
      }
    }
    try {
      const clean = query.toLowerCase().trim();
      const stored = localStorage.getItem('chenlla_guest_search_history');
      if (stored) {
        const list: string[] = JSON.parse(stored);
        const filtered = list.filter(item => item.toLowerCase() !== clean);
        localStorage.setItem('chenlla_guest_search_history', JSON.stringify(filtered));
      }
    } catch {
      // ignore
    }
  },

  async clearSearchHistory(): Promise<void> {
    const token = tokenStorage.getToken();
    if (token) {
      try {
        await request('/api/search/history', {
          method: 'DELETE'
        });
      } catch {
        // ignore
      }
    }
    try {
      localStorage.removeItem('chenlla_guest_search_history');
    } catch {
      // ignore
    }
  },

  // Explore & Recommendations
  async getExploreData(): Promise<{
    trending: Video[];
    newUploads: Video[];
    popularCategories: { id: string; name: string; videoCount: number; totalViews: number }[];
    recommendedCreators: { id: string; name: string; handle: string; avatar: string; subscribersCount: number; videoCount: number; verified: boolean; bio?: string; isFollowed?: boolean }[];
    recommendedVideos: Video[];
  }> {
    return await request('/api/explore');
  },

  async getRecommendations(params?: { currentVideoId?: string; limit?: number }): Promise<Video[]> {
    const query = new URLSearchParams();
    if (params?.currentVideoId) query.set('currentVideoId', params.currentVideoId);
    if (params?.limit) query.set('limit', params.limit.toString());
    const res = await request<{ videos: Video[] }>(`/api/recommendations${query.toString() ? `?${query.toString()}` : ''}`);
    return res.videos;
  },

  async getRelatedVideos(videoId: string, limit?: number): Promise<Video[]> {
    const res = await request<{ videos: Video[] }>(`/api/videos/${videoId}/related${limit ? `?limit=${limit}` : ''}`);
    return res.videos;
  },

  async getVideoById(id: string): Promise<Video> {
    const res = await request<{ video: Video }>(`/api/videos/${id}`);
    return res.video;
  },

  // Real Upload with XHR to report authentic upload progress percentage
  uploadVideo(
    formData: FormData,
    onProgress?: (progress: number) => void
  ): Promise<{ video: Video; message: string }> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/videos/upload');

      const token = tokenStorage.getToken();
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            onProgress(percent);
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText);
            resolve(data);
          } catch (e) {
            reject(new Error('Invalid server response'));
          }
        } else {
          try {
            const err = JSON.parse(xhr.responseText);
            reject(new Error(err.error || `Upload failed (${xhr.status})`));
          } catch {
            reject(new Error(`Upload failed (${xhr.status})`));
          }
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network error during upload'));
      };

      xhr.send(formData);
    });
  },

  async getVideoQualities(videoId: string): Promise<{
    defaultQuality: string;
    qualities: string[];
    hlsAvailable: boolean;
    masterPlaylistUrl: string | null;
  }> {
    return request(`/api/videos/${videoId}/qualities`);
  },

  async getVideoProcessingStatus(videoId: string): Promise<{
    videoId: string;
    processingStatus: string;
    hlsReady: boolean;
    job?: any;
  }> {
    return request(`/api/videos/${videoId}/processing-status`);
  },

  async editVideo(id: string, updates: Partial<Video>): Promise<Video> {
    const res = await request<{ video: Video }>(`/api/videos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
    return res.video;
  },

  async deleteVideo(id: string): Promise<{ success: boolean }> {
    return request(`/api/videos/${id}`, { method: 'DELETE' });
  },

  async recordView(videoId: string): Promise<{ counted: boolean; views: number }> {
    return request(`/api/videos/${videoId}/views`, { method: 'POST' });
  },

  async toggleLikeVideo(videoId: string): Promise<{ isLiked: boolean; totalLikes: number }> {
    return request(`/api/videos/${videoId}/like`, { method: 'POST' });
  },

  async toggleSaveVideo(videoId: string): Promise<{ success: boolean; isSaved: boolean; savedVideoIds: string[] }> {
    return request(`/api/videos/${videoId}/save`, { method: 'POST' });
  },

  async getSavedVideos(): Promise<Video[]> {
    const res = await request<{ videos: Video[] }>('/api/user/saved');
    return res.videos;
  },

  async reportVideo(videoId: string, reason: ReportReason, details?: string): Promise<{ success: boolean; message: string }> {
    return request(`/api/videos/${videoId}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason, details })
    });
  },

  // Creators
  async getCreators(): Promise<Creator[]> {
    const res = await request<{ creators: Creator[] }>('/api/creators');
    return res.creators;
  },

  async getCreatorProfile(id: string): Promise<{ creator: Creator; videos: Video[] }> {
    return request(`/api/creators/${id}`);
  },

  async toggleFollowCreator(creatorId: string): Promise<{ isFollowing: boolean; followersCount: number }> {
    return request(`/api/creators/${creatorId}/follow`, { method: 'POST' });
  },

  // Channels (STEP 8)
  async getChannel(handleOrId: string): Promise<{
    channel: CreatorChannel;
    featuredVideo?: Video;
    latestUploads: Video[];
    popularVideos: Video[];
    playlists: Playlist[];
  }> {
    return request(`/api/channels/${encodeURIComponent(handleOrId)}`);
  },

  async getChannelVideos(handleOrId: string, params?: {
    sort?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    videos: Video[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const searchParams = new URLSearchParams();
    if (params?.sort) searchParams.set('sort', params.sort);
    if (params?.search) searchParams.set('search', params.search);
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.limit) searchParams.set('limit', String(params.limit));

    const qs = searchParams.toString();
    return request(`/api/channels/${encodeURIComponent(handleOrId)}/videos${qs ? `?${qs}` : ''}`);
  },

  async getChannelShorts(handleOrId: string): Promise<{ shorts: Video[] }> {
    return request(`/api/channels/${encodeURIComponent(handleOrId)}/shorts`);
  },

  async getChannelPlaylists(handleOrId: string): Promise<{ playlists: Playlist[] }> {
    return request(`/api/channels/${encodeURIComponent(handleOrId)}/playlists`);
  },

  async subscribeChannel(handleOrId: string): Promise<{
    success: boolean;
    isSubscribed: boolean;
    subscriberCount: number;
  }> {
    return request(`/api/channels/${encodeURIComponent(handleOrId)}/subscribe`, { method: 'POST' });
  },

  async reportChannel(handleOrId: string, reason: string, details?: string): Promise<{ success: boolean; message: string }> {
    return request(`/api/channels/${encodeURIComponent(handleOrId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason, details })
    });
  },

  async getCreatorSubscribers(params?: {
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    subscribers: ChannelSubscriber[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const searchParams = new URLSearchParams();
    if (params?.search) searchParams.set('search', params.search);
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.limit) searchParams.set('limit', String(params.limit));
    const qs = searchParams.toString();
    return request(`/api/creator/subscribers${qs ? `?${qs}` : ''}`);
  },

  async getCreatorChannelAnalytics(): Promise<{ analytics: ChannelAnalytics }> {
    return request('/api/creator/analytics');
  },

  async updateCreatorChannel(data: {
    displayName?: string;
    handle?: string;
    bio?: string;
    category?: string;
    location?: string;
    website?: string;
    socialLinks?: any;
    avatar?: string;
    banner?: string;
    channelVisibility?: 'public' | 'unlisted' | 'private';
  }): Promise<{ success: boolean; channel: CreatorChannel; user: UserProfile }> {
    return request('/api/creator/channel', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  async uploadAvatar(file: File): Promise<{ success: boolean; url: string; filename: string }> {
    const formData = new FormData();
    formData.append('avatar', file);

    const token = tokenStorage.getToken();
    const res = await fetch('/api/creator/upload-avatar', {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to upload avatar');
    }

    return res.json();
  },

  async uploadBanner(file: File): Promise<{ success: boolean; url: string; filename: string }> {
    const formData = new FormData();
    formData.append('banner', file);

    const token = tokenStorage.getToken();
    const res = await fetch('/api/creator/upload-banner', {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to upload banner');
    }

    return res.json();
  },

  async getMySubscriptions(): Promise<{ subscriptions: CreatorChannel[] }> {
    return request('/api/me/subscriptions');
  },

  // Comments
  async getComments(videoId: string, sort: 'top' | 'newest' = 'top'): Promise<Comment[]> {
    const res = await request<{ comments: Comment[] }>(`/api/videos/${videoId}/comments?sort=${sort}`);
    return res.comments;
  },

  async addComment(videoId: string, content: string, parentCommentId?: string): Promise<Comment> {
    const res = await request<{ comment: Comment }>(`/api/videos/${videoId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content, parentCommentId })
    });
    return res.comment;
  },

  async deleteComment(commentId: string): Promise<{ success: boolean }> {
    return request(`/api/comments/${commentId}`, { method: 'DELETE' });
  },

  async toggleLikeComment(commentId: string): Promise<{ likes: number; isLikedByUser: boolean }> {
    return request(`/api/comments/${commentId}/like`, { method: 'POST' });
  },

  // Playlists
  async getPlaylists(): Promise<Playlist[]> {
    const res = await request<{ playlists: Playlist[] }>('/api/playlists');
    return res.playlists;
  },

  async getPlaylist(id: string): Promise<Playlist> {
    const res = await request<{ playlist: Playlist }>(`/api/playlists/${id}`);
    return res.playlist;
  },

  async createPlaylist(data: { title: string; description?: string; isPrivate?: boolean; visibility?: 'public' | 'unlisted' | 'private' }): Promise<Playlist> {
    const res = await request<{ playlist: Playlist }>('/api/playlists', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    return res.playlist;
  },

  async updatePlaylist(id: string, data: { title?: string; description?: string; isPrivate?: boolean; visibility?: 'public' | 'unlisted' | 'private' }): Promise<Playlist> {
    const res = await request<{ playlist: Playlist }>(`/api/playlists/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    return res.playlist;
  },

  async deletePlaylist(id: string): Promise<{ success: boolean }> {
    return request(`/api/playlists/${id}`, { method: 'DELETE' });
  },

  async addVideoToPlaylist(playlistId: string, videoId: string): Promise<{ success: boolean }> {
    return request(`/api/playlists/${playlistId}/videos`, {
      method: 'POST',
      body: JSON.stringify({ videoId })
    });
  },

  async removeVideoFromPlaylist(playlistId: string, videoId: string): Promise<{ success: boolean }> {
    return request(`/api/playlists/${playlistId}/videos/${videoId}`, { method: 'DELETE' });
  },

  async reorderPlaylistVideos(playlistId: string, videoIds: string[]): Promise<{ success: boolean }> {
    return request(`/api/playlists/${playlistId}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ videoIds })
    });
  },

  // Watch History & Continue Watching
  async getWatchHistory(): Promise<WatchHistoryItem[]> {
    const res = await request<{ history: WatchHistoryItem[] }>('/api/history');
    return res.history;
  },

  async getContinueWatching(): Promise<WatchHistoryItem[]> {
    const res = await request<{ items: WatchHistoryItem[] }>('/api/history/continue-watching');
    return res.items;
  },

  async recordWatchProgress(
    videoId: string, 
    progress: number | { progressPercent: number; lastPositionSec?: number; durationSec?: number }
  ): Promise<void> {
    const payload = typeof progress === 'number' 
      ? { videoId, progressPercent: progress } 
      : { videoId, ...progress };
    await request('/api/history', {
      method: 'POST',
      body: JSON.stringify(payload)
    }).catch(() => {});
  },

  async removeWatchHistoryItem(videoId: string): Promise<{ success: boolean }> {
    return request(`/api/history/${videoId}`, { method: 'DELETE' });
  },

  async clearWatchHistory(): Promise<void> {
    await request('/api/history', { method: 'DELETE' });
  },

  async setHistoryPaused(paused: boolean): Promise<{ success: boolean; historyPaused: boolean }> {
    return request('/api/history/pause', {
      method: 'PUT',
      body: JSON.stringify({ paused })
    });
  },

  // Watch Later
  async getWatchLater(): Promise<Video[]> {
    const res = await request<{ videos: Video[] }>('/api/user/watch-later');
    return res.videos;
  },

  async toggleWatchLater(videoId: string): Promise<{ success: boolean; isWatchLater: boolean; watchLaterVideoIds: string[] }> {
    return request(`/api/user/watch-later/${videoId}`, { method: 'POST' });
  },

  async removeWatchLater(videoId: string): Promise<{ success: boolean; watchLaterVideoIds: string[] }> {
    return request(`/api/user/watch-later/${videoId}`, { method: 'DELETE' });
  },

  // Liked Videos
  async getLikedVideos(): Promise<Video[]> {
    const res = await request<{ videos: Video[] }>('/api/user/liked');
    return res.videos;
  },

  // Preferences & Settings
  async updatePreferences(preferences: Partial<UserPreferences>): Promise<UserPreferences> {
    const res = await request<{ success: boolean; preferences: UserPreferences }>('/api/user/preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences)
    });
    return res.preferences;
  },

  // Public User Profile
  async getPublicUserProfile(handleOrId: string): Promise<any> {
    const res = await request<{ profile: any }>(`/api/user/profile/${encodeURIComponent(handleOrId)}`);
    return res.profile;
  },

  // Account Data Export
  async exportAccountData(): Promise<AccountExportData> {
    return request('/api/user/export-data');
  },

  // Account Deletion
  async deleteAccount(options?: { password?: string; confirm?: boolean }): Promise<{ success: boolean; message: string }> {
    return request('/api/user/account', {
      method: 'DELETE',
      body: JSON.stringify(options || { confirm: true })
    });
  },

  // Upload User Avatar
  async uploadUserAvatar(file: File): Promise<{ success: boolean; url: string; user?: UserProfile }> {
    const formData = new FormData();
    formData.append('avatar', file);

    const token = tokenStorage.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch('/api/user/upload-avatar', {
      method: 'POST',
      headers,
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Avatar upload failed' }));
      throw new Error(err.error || 'Avatar upload failed');
    }

    const data = await res.json();
    if (data.user) {
      tokenStorage.setCachedUser(data.user);
    }
    return data;
  },

  // Creator Dashboard & Management
  async getCreatorDashboard(): Promise<{
    analytics: {
      totalVideos: number;
      videoCount: number;
      totalViews: number;
      totalLikes: number;
      totalComments: number;
      watchTimeHours: number;
      subscribers: number;
      followers: number;
      publishedCount: number;
      draftsCount: number;
      removedCount: number;
      avgViewsPerVideo: number;
    };
    videos: Video[];
    publishedVideos?: Video[];
    draftVideos?: Video[];
    removedVideos?: Video[];
    recentUploads?: Video[];
    topPerforming?: Video[];
  }> {
    return request('/api/creator/dashboard');
  },

  async getCreatorDrafts(): Promise<Video[]> {
    const res = await request<{ drafts: Video[] }>('/api/creator/drafts');
    return res.drafts;
  },

  async saveDraft(data: {
    title: string;
    description?: string;
    category?: string;
    tags?: string[];
    visibility?: string;
    presetThumbnail?: string;
  }): Promise<Video> {
    const res = await request<{ video: Video }>('/api/creator/drafts', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    return res.video;
  },

  async publishVideo(id: string): Promise<Video> {
    const res = await request<{ video: Video }>(`/api/videos/${id}/publish`, {
      method: 'POST'
    });
    return res.video;
  },

  async unpublishVideo(id: string): Promise<Video> {
    const res = await request<{ video: Video }>(`/api/videos/${id}/unpublish`, {
      method: 'POST'
    });
    return res.video;
  },

  async uploadThumbnail(id: string, file: File): Promise<{ video: Video; thumbnailUrl: string }> {
    const formData = new FormData();
    formData.append('thumbnail', file);

    const token = tokenStorage.getToken();
    const res = await fetch(`/api/videos/${id}/thumbnail`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to upload thumbnail');
    }

    return res.json();
  },

  // Notifications
  async getNotifications(): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
    return request('/api/notifications');
  },

  async markNotificationRead(id: string): Promise<void> {
    await request(`/api/notifications/${id}/read`, { method: 'PATCH' });
  },

  async markAllNotificationsRead(): Promise<void> {
    await request('/api/notifications/read-all', { method: 'POST' });
  },

  // Moderation / Admin
  async getAdminStats(): Promise<{ success: boolean; stats: PlatformStats }> {
    return request('/api/admin/stats');
  },

  async getAdminReports(filter?: { 
    status?: string; 
    targetType?: string; 
    reason?: string; 
    limit?: number; 
    offset?: number 
  }): Promise<{ success: boolean; reports: AdminReport[]; total: number }> {
    const params = new URLSearchParams();
    if (filter?.status) params.append('status', filter.status);
    if (filter?.targetType) params.append('targetType', filter.targetType);
    if (filter?.reason) params.append('reason', filter.reason);
    if (filter?.limit) params.append('limit', String(filter.limit));
    if (filter?.offset) params.append('offset', String(filter.offset));
    const query = params.toString();
    return request(`/api/admin/reports${query ? `?${query}` : ''}`);
  },

  async resolveReport(
    reportId: string, 
    status: 'pending' | 'under_review' | 'resolved' | 'dismissed', 
    action?: 'restrict' | 'remove' | 'restore' | 'mark_under_review' | 'none',
    notes?: string
  ): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/reports/${reportId}/action`, {
      method: 'POST',
      body: JSON.stringify({ status, action, notes })
    });
  },

  async getAdminVideos(params?: { 
    status?: string; 
    category?: string; 
    search?: string; 
    limit?: number; 
    offset?: number 
  }): Promise<{ success: boolean; videos: Video[]; total: number }> {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    if (params?.category) queryParams.append('category', params.category);
    if (params?.search) queryParams.append('search', params.search);
    if (params?.limit) queryParams.append('limit', String(params.limit));
    if (params?.offset) queryParams.append('offset', String(params.offset));
    const q = queryParams.toString();
    return request(`/api/admin/videos${q ? `?${q}` : ''}`);
  },

  async setVideoModeration(
    videoId: string, 
    status: 'active' | 'under_review' | 'restricted' | 'removed',
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/videos/${videoId}/moderation`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason })
    });
  },

  async getAdminUsers(params?: { 
    search?: string; 
    role?: string; 
    status?: string; 
    limit?: number; 
    offset?: number 
  }): Promise<{ success: boolean; users: AdminUserItem[]; total: number }> {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.role) queryParams.append('role', params.role);
    if (params?.status) queryParams.append('status', params.status);
    if (params?.limit) queryParams.append('limit', String(params.limit));
    if (params?.offset) queryParams.append('offset', String(params.offset));
    const q = queryParams.toString();
    return request(`/api/admin/users${q ? `?${q}` : ''}`);
  },

  async setAdminUserStatus(
    userId: string, 
    status: 'active' | 'suspended', 
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason })
    });
  },

  async setAdminUserRestrictions(
    userId: string, 
    restrictions: { canUpload?: boolean; canComment?: boolean; canCreatePlaylists?: boolean },
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/users/${userId}/restrictions`, {
      method: 'PATCH',
      body: JSON.stringify({ restrictions, reason })
    });
  },

  async deleteAdminUser(userId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/users/${userId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason })
    });
  },

  async setAdminCreatorVerified(
    creatorId: string, 
    verified: boolean, 
    reason?: string
  ): Promise<{ success: boolean; verified: boolean; message: string }> {
    return request(`/api/admin/creators/${creatorId}/verified`, {
      method: 'PATCH',
      body: JSON.stringify({ verified, reason })
    });
  },

  async setAdminChannelPublishing(
    creatorId: string, 
    suspended: boolean, 
    reason?: string
  ): Promise<{ success: boolean; suspended: boolean; message: string }> {
    return request(`/api/admin/creators/${creatorId}/publishing`, {
      method: 'PATCH',
      body: JSON.stringify({ suspended, reason })
    });
  },

  async issueAdminChannelStrike(
    creatorId: string, 
    reason: string
  ): Promise<{ success: boolean; strikes: number; suspended: boolean }> {
    return request(`/api/admin/creators/${creatorId}/strike`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  },

  async removeAdminChannelStrike(
    creatorId: string, 
    strikeId?: string,
    reason?: string
  ): Promise<{ success: boolean; strikes: number }> {
    return request(`/api/admin/creators/${creatorId}/strike`, {
      method: 'DELETE',
      body: JSON.stringify({ strikeId, reason })
    });
  },

  async getAdminComments(params?: { 
    search?: string; 
    limit?: number; 
    offset?: number 
  }): Promise<{ success: boolean; comments: any[]; total: number }> {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.limit) queryParams.append('limit', String(params.limit));
    if (params?.offset) queryParams.append('offset', String(params.offset));
    const q = queryParams.toString();
    return request(`/api/admin/comments${q ? `?${q}` : ''}`);
  },

  async hideAdminComment(
    commentId: string, 
    hidden: boolean, 
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/comments/${commentId}/hide`, {
      method: 'PATCH',
      body: JSON.stringify({ hidden, reason })
    });
  },

  async deleteAdminComment(commentId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/comments/${commentId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason })
    });
  },

  async getAdminPlaylists(params?: { 
    search?: string; 
    limit?: number; 
    offset?: number 
  }): Promise<{ success: boolean; playlists: any[]; total: number }> {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.limit) queryParams.append('limit', String(params.limit));
    if (params?.offset) queryParams.append('offset', String(params.offset));
    const q = queryParams.toString();
    return request(`/api/admin/playlists${q ? `?${q}` : ''}`);
  },

  async setAdminPlaylistVisibility(
    playlistId: string, 
    visibility: 'public' | 'unlisted' | 'private', 
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/playlists/${playlistId}/visibility`, {
      method: 'PATCH',
      body: JSON.stringify({ visibility, reason })
    });
  },

  async deleteAdminPlaylist(playlistId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return request(`/api/admin/playlists/${playlistId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason })
    });
  },

  async getAdminAuditLogs(filter?: { 
    targetType?: string; 
    action?: string; 
    limit?: number; 
    offset?: number 
  }): Promise<{ success: boolean; logs: AdminAuditLog[]; total: number }> {
    const queryParams = new URLSearchParams();
    if (filter?.targetType) queryParams.append('targetType', filter.targetType);
    if (filter?.action) queryParams.append('action', filter.action);
    if (filter?.limit) queryParams.append('limit', String(filter.limit));
    if (filter?.offset) queryParams.append('offset', String(filter.offset));
    const q = queryParams.toString();
    return request(`/api/admin/audit-logs${q ? `?${q}` : ''}`);
  },

  async getDatabaseAudit(): Promise<{ success: boolean; audit: DatabaseAuditResult }> {
    return request('/api/admin/audit');
  },

  async repairDatabaseIntegrity(): Promise<{ success: boolean; repair: DatabaseAuditResult; message: string }> {
    return request('/api/admin/repair', { method: 'POST' });
  },

  async submitGeneralReport(data: {
    targetType?: 'video' | 'channel' | 'comment' | 'playlist';
    videoId?: string;
    channelId?: string;
    commentId?: string;
    playlistId?: string;
    reason: string;
    details?: string;
    copyrightInfo?: {
      claimantName?: string;
      claimantEmail?: string;
      originalWorkUrl?: string;
      statementConfirmed?: boolean;
    };
  }): Promise<{ success: boolean; report: AdminReport; message: string }> {
    return request('/api/reports', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  getToken(): string | null {
    return tokenStorage.getToken();
  },

  setToken(token: string): void {
    tokenStorage.setToken(token);
  },

  getCachedUser(): UserProfile | null {
    return tokenStorage.getCachedUser();
  }
};
