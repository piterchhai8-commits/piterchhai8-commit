import React, { useState, useEffect, useRef } from 'react';
import { 
  User, 
  Video as VideoIcon, 
  Upload, 
  History, 
  ThumbsUp, 
  Bookmark, 
  FolderHeart, 
  Settings, 
  Plus, 
  Trash2, 
  Eye, 
  CheckCircle2, 
  Clock, 
  Sparkles,
  Shield,
  Bell,
  LogOut,
  Edit2,
  Lock,
  Globe,
  Check,
  AlertTriangle,
  Share2,
  Users,
  ExternalLink,
  Play,
  RotateCcw,
  Pause,
  Download,
  Search,
  Filter,
  Camera,
  Layers,
  ArrowRight
} from 'lucide-react';
import { UserProfile, Video, WatchHistoryItem, Playlist, CreatorChannel, UserPreferences } from '../types';
import { VideoCard } from './VideoCard';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface UserAccountViewProps {
  user: UserProfile;
  myVideos: Video[];
  allVideos: Video[];
  initialTab?: 'overview' | 'history' | 'continue-watching' | 'watch-later' | 'liked' | 'saved' | 'playlists' | 'subscriptions' | 'settings' | 'account-data' | 'moderation' | 'my-videos';
  onOpenUpload: () => void;
  onWatchVideo: (video: Video) => void;
  onLikeVideo: (videoId: string, e: React.MouseEvent) => void;
  onSaveVideo: (videoId: string, e: React.MouseEvent) => void;
  onLogout: () => void;
  onVideoUpdated?: (video: Video) => void;
  onVideoDeleted?: (videoId: string) => void;
  onNavigateTab?: (tab: any, params?: any) => void;
  onCreatorClick?: (creatorIdOrHandle: string) => void;
  onOpenPlaylist?: (playlistId: string) => void;
  onUserUpdated?: (user: UserProfile) => void;
}

export const UserAccountView: React.FC<UserAccountViewProps> = ({
  user,
  myVideos,
  allVideos,
  initialTab = 'overview',
  onOpenUpload,
  onWatchVideo,
  onLikeVideo,
  onSaveVideo,
  onLogout,
  onVideoUpdated,
  onVideoDeleted,
  onNavigateTab,
  onCreatorClick,
  onOpenPlaylist,
  onUserUpdated
}) => {
  const { t, language, setLanguage } = useI18n();

  const [activeTab, setActiveTab] = useState<
    'overview' | 'history' | 'continue-watching' | 'watch-later' | 'liked' | 'saved' | 'playlists' | 'subscriptions' | 'settings' | 'account-data' | 'moderation' | 'my-videos'
  >(initialTab);

  // Sync initialTab when prop changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Real data states
  const [historyItems, setHistoryItems] = useState<WatchHistoryItem[]>([]);
  const [continueWatchingItems, setContinueWatchingItems] = useState<WatchHistoryItem[]>([]);
  const [watchLaterVideos, setWatchLaterVideos] = useState<Video[]>([]);
  const [likedVideos, setLikedVideos] = useState<Video[]>([]);
  const [savedVideos, setSavedVideos] = useState<Video[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>(user.playlists || []);
  const [subscriptions, setSubscriptions] = useState<CreatorChannel[]>([]);
  const [reports, setReports] = useState<any[]>([]);

  // Loading states
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingContinue, setLoadingContinue] = useState(false);
  const [loadingWatchLater, setLoadingWatchLater] = useState(false);
  const [loadingLiked, setLoadingLiked] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [loadingSubscriptions, setLoadingSubscriptions] = useState(false);
  const [loadingReports, setLoadingReports] = useState(false);

  // History search & pause state
  const [historySearch, setHistorySearch] = useState('');
  const [isHistoryPaused, setIsHistoryPaused] = useState(!!user.preferences?.historyPaused);

  // Watch Later sorting
  const [watchLaterSort, setWatchLaterSort] = useState<'recent' | 'title'>('recent');

  // Playlist Create/Edit Modals
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');
  const [newPlaylistVisibility, setNewPlaylistVisibility] = useState<'public' | 'unlisted' | 'private'>('public');
  const [creatingPlaylistLoading, setCreatingPlaylistLoading] = useState(false);

  const [editingPlaylist, setEditingPlaylist] = useState<Playlist | null>(null);
  const [editPlaylistTitle, setEditPlaylistTitle] = useState('');
  const [editPlaylistDesc, setEditPlaylistDesc] = useState('');
  const [editPlaylistVisibility, setEditPlaylistVisibility] = useState<'public' | 'unlisted' | 'private'>('public');

  // User Settings State
  const [settingsName, setSettingsName] = useState(user.name);
  const [settingsHandle, setSettingsHandle] = useState(user.handle);
  const [settingsBio, setSettingsBio] = useState(user.bio || '');
  const [settingsAvatar, setSettingsAvatar] = useState(user.avatar);
  const [settingsLanguage, setSettingsLanguage] = useState<'en' | 'km' | 'zh' | 'fr'>((user.preferences?.preferredLanguage as any) || language);
  const [settingsTheme, setSettingsTheme] = useState<'light' | 'dark' | 'system'>(user.preferences?.themePreference || 'system');
  const [profileVis, setProfileVis] = useState<'public' | 'private'>(user.preferences?.profileVisibility || 'public');
  const [historyVis, setHistoryVis] = useState<'public' | 'private'>(user.preferences?.historyVisibility || 'private');
  const [likedVis, setLikedVis] = useState<'public' | 'private'>(user.preferences?.likedVideosVisibility || 'private');
  const [savedVis, setSavedVis] = useState<'public' | 'private'>(user.preferences?.savedVideosVisibility || 'private');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);

  // Account Data / Deletion State
  const [exportingData, setExportingData] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Fetch data per tab
  useEffect(() => {
    if (activeTab === 'overview') {
      // Load quick summaries
      api.getContinueWatching().then(items => setContinueWatchingItems(items)).catch(() => {});
      api.getWatchHistory().then(items => setHistoryItems(items.slice(0, 4))).catch(() => {});
      api.getPlaylists().then(pls => setPlaylists(pls)).catch(() => {});
      api.getWatchLater().then(vids => setWatchLaterVideos(vids)).catch(() => {});
    } else if (activeTab === 'history') {
      setLoadingHistory(true);
      api.getWatchHistory()
        .then(items => setHistoryItems(items))
        .catch(() => {})
        .finally(() => setLoadingHistory(false));
    } else if (activeTab === 'continue-watching') {
      setLoadingContinue(true);
      api.getContinueWatching()
        .then(items => setContinueWatchingItems(items))
        .catch(() => {})
        .finally(() => setLoadingContinue(false));
    } else if (activeTab === 'watch-later') {
      setLoadingWatchLater(true);
      api.getWatchLater()
        .then(vids => setWatchLaterVideos(vids))
        .catch(() => {})
        .finally(() => setLoadingWatchLater(false));
    } else if (activeTab === 'liked') {
      setLoadingLiked(true);
      api.getLikedVideos()
        .then(vids => setLikedVideos(vids))
        .catch(() => {})
        .finally(() => setLoadingLiked(false));
    } else if (activeTab === 'saved') {
      setLoadingSaved(true);
      api.getSavedVideos()
        .then(vids => setSavedVideos(vids))
        .catch(() => {})
        .finally(() => setLoadingSaved(false));
    } else if (activeTab === 'playlists') {
      api.getPlaylists()
        .then(pls => setPlaylists(pls))
        .catch(() => {});
    } else if (activeTab === 'subscriptions') {
      setLoadingSubscriptions(true);
      api.getMySubscriptions()
        .then(res => setSubscriptions(res.subscriptions || []))
        .catch(() => setSubscriptions([]))
        .finally(() => setLoadingSubscriptions(false));
    } else if (activeTab === 'moderation' && user.role === 'admin') {
      setLoadingReports(true);
      api.getAdminReports()
        .then(res => setReports(res.reports))
        .catch(() => {})
        .finally(() => setLoadingReports(false));
    }
  }, [activeTab, user.role]);

  // Handle Pause / Resume history
  const handleToggleHistoryPause = async () => {
    const nextState = !isHistoryPaused;
    try {
      await api.setHistoryPaused(nextState);
      setIsHistoryPaused(nextState);
      if (onUserUpdated) {
        onUserUpdated({
          ...user,
          preferences: { ...user.preferences, historyPaused: nextState }
        });
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update history tracking preference');
    }
  };

  // Handle Clear History
  const handleClearHistory = async () => {
    if (!window.confirm('Clear your entire watch history? This cannot be undone and will remove all recorded playback points.')) return;
    try {
      await api.clearWatchHistory();
      setHistoryItems([]);
      setContinueWatchingItems([]);
    } catch (err: any) {
      alert(err.message || 'Failed to clear watch history');
    }
  };

  // Handle Remove single history item
  const handleRemoveHistoryItem = async (videoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.removeWatchHistoryItem(videoId);
      setHistoryItems(prev => prev.filter(item => item.video.id !== videoId));
      setContinueWatchingItems(prev => prev.filter(item => item.video.id !== videoId));
    } catch (err: any) {
      alert(err.message || 'Failed to remove history entry');
    }
  };

  // Handle Remove from Watch Later
  const handleRemoveWatchLater = async (videoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.removeWatchLater(videoId);
      setWatchLaterVideos(prev => prev.filter(v => v.id !== videoId));
    } catch (err: any) {
      alert(err.message || 'Failed to remove video from Watch Later');
    }
  };

  // Handle Create Playlist
  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistTitle.trim()) return;
    setCreatingPlaylistLoading(true);
    try {
      const pl = await api.createPlaylist({
        title: newPlaylistTitle.trim(),
        description: newPlaylistDesc.trim(),
        visibility: newPlaylistVisibility,
        isPrivate: newPlaylistVisibility === 'private'
      });
      setPlaylists(prev => [pl, ...prev]);
      setNewPlaylistTitle('');
      setNewPlaylistDesc('');
      setIsCreatingPlaylist(false);
    } catch (err: any) {
      alert(err.message || 'Failed to create playlist');
    } finally {
      setCreatingPlaylistLoading(false);
    }
  };

  // Handle Edit Playlist
  const handleStartEditPlaylist = (pl: Playlist, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPlaylist(pl);
    setEditPlaylistTitle(pl.title);
    setEditPlaylistDesc(pl.description || '');
    setEditPlaylistVisibility(pl.visibility || (pl.isPrivate ? 'private' : 'public'));
  };

  const handleSaveEditPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlaylist || !editPlaylistTitle.trim()) return;
    try {
      const updated = await api.updatePlaylist(editingPlaylist.id, {
        title: editPlaylistTitle.trim(),
        description: editPlaylistDesc.trim(),
        visibility: editPlaylistVisibility,
        isPrivate: editPlaylistVisibility === 'private'
      });
      setPlaylists(prev => prev.map(p => p.id === updated.id ? updated : p));
      setEditingPlaylist(null);
    } catch (err: any) {
      alert(err.message || 'Failed to update playlist');
    }
  };

  // Handle Delete Playlist
  const handleDeletePlaylist = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this playlist?')) return;
    try {
      await api.deletePlaylist(id);
      setPlaylists(prev => prev.filter(p => p.id !== id));
    } catch (err: any) {
      alert(err.message || 'Failed to delete playlist');
    }
  };

  // Handle User Avatar File Upload
  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setSettingsError('Avatar image must be smaller than 5MB.');
      return;
    }

    try {
      setSettingsSaving(true);
      const res = await api.uploadUserAvatar(file);
      setSettingsAvatar(res.url);
      if (res.user && onUserUpdated) {
        onUserUpdated(res.user);
      }
      setSettingsSuccess(true);
      setTimeout(() => setSettingsSuccess(false), 3000);
    } catch (err: any) {
      setSettingsError(err.message || 'Failed to upload avatar image.');
    } finally {
      setSettingsSaving(false);
    }
  };

  // Handle Save User Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    setSettingsError(null);
    setSettingsSuccess(false);

    try {
      // Validate handle format
      const cleanHandle = settingsHandle.toLowerCase().replace(/^@/, '').trim();
      if (!/^[a-z0-9_]{3,30}$/.test(cleanHandle)) {
        throw new Error('Handle must be 3-30 characters with letters, numbers, and underscores only.');
      }

      const updatedUser = await api.updateProfile({
        name: settingsName.trim(),
        handle: cleanHandle,
        bio: settingsBio.trim(),
        avatar: settingsAvatar,
        preferences: {
          preferredLanguage: settingsLanguage,
          themePreference: settingsTheme,
          profileVisibility: profileVis,
          historyVisibility: historyVis,
          likedVideosVisibility: likedVis,
          savedVideosVisibility: savedVis
        }
      });

      if (settingsLanguage !== language) {
        setLanguage(settingsLanguage);
      }

      if (onUserUpdated) {
        onUserUpdated(updatedUser);
      }

      setSettingsSuccess(true);
      setTimeout(() => setSettingsSuccess(false), 3000);
    } catch (err: any) {
      setSettingsError(err.message || 'Failed to update account settings.');
    } finally {
      setSettingsSaving(false);
    }
  };

  // Handle Data Export
  const handleExportData = async () => {
    setExportingData(true);
    try {
      const data = await api.exportAccountData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chenlla_account_export_${user.handle}_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message || 'Failed to export account data');
    } finally {
      setExportingData(false);
    }
  };

  // Handle Delete Account
  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== user.handle) {
      setDeleteError(`Please type your handle "${user.handle}" to confirm.`);
      return;
    }

    setDeletingAccount(true);
    setDeleteError(null);

    try {
      await api.deleteAccount({ password: deletePassword || undefined, confirm: true });
      setShowDeleteModal(false);
      onLogout();
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete account.');
      setDeletingAccount(false);
    }
  };

  // Navigation Items
  const menuItems = [
    { id: 'overview', label: t.libraryOverview, icon: Layers },
    { id: 'history', label: t.watchHistoryTitle, icon: History },
    { id: 'continue-watching', label: t.continueWatchingTitle, icon: RotateCcw, count: continueWatchingItems.length },
    { id: 'watch-later', label: t.watchLaterTitle, icon: Clock, count: user.watchLaterVideoIds?.length || watchLaterVideos.length },
    { id: 'liked', label: t.likedVideosTitle, icon: ThumbsUp, count: user.likedVideoIds?.length || likedVideos.length },
    { id: 'saved', label: t.savedVideosTitle, icon: Bookmark, count: user.savedVideoIds?.length || savedVideos.length },
    { id: 'playlists', label: t.playlistsTitle, icon: FolderHeart, count: playlists.length },
    { id: 'subscriptions', label: t.subscribedChannelsTitle, icon: Users, count: user.subscribedCreators?.length || subscriptions.length },
    { id: 'my-videos', label: `My Uploads (${myVideos.length})`, icon: VideoIcon },
    { id: 'settings', label: t.accountSettingsTitle, icon: Settings },
    { id: 'account-data', label: t.accountDataTitle, icon: Download },
    ...(user.role === 'admin' ? [{ id: 'moderation', label: 'Moderation Console', icon: Shield }] : [])
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* User Hero Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 mb-8 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-[#168BE8]/15 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <img
                src={user.avatar}
                alt={user.name}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover ring-4 ring-white/30 shrink-0 shadow-lg"
              />
              <div>
                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <h1 className="font-display font-black text-2xl sm:text-3xl text-white tracking-tight">
                    {user.name}
                  </h1>
                  <CheckCircle2 className="w-5 h-5 text-[#168BE8] fill-white" />
                  {user.role === 'admin' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10px] font-bold tracking-wider uppercase">
                      Admin
                    </span>
                  )}
                  {user.role === 'creator' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#168BE8]/20 text-[#168BE8] text-[10px] font-bold tracking-wider uppercase border border-[#168BE8]/30">
                      Creator
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-300 font-medium">@{user.handle} · {user.email}</p>
                <div className="flex items-center justify-center sm:justify-start gap-4 text-xs text-slate-300 font-semibold mt-2 flex-wrap">
                  <span className="text-[#FFC928]">{user.subscribers.toLocaleString()} {t.tribeMembers}</span>
                  <span>·</span>
                  <span className="text-purple-300">{t.allyBadge}: {user.subscribedCreators?.length || 0} {t.myBonds}</span>
                  <span>·</span>
                  <span>{myVideos.length} uploaded videos</span>
                  <span>·</span>
                  <span>{playlists.length} playlists</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {onNavigateTab && (user.role === 'creator' || user.role === 'admin') && (
                <button
                  onClick={() => onNavigateTab('creator-studio')}
                  className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-sm backdrop-blur-xs transition-all shadow-md active:scale-98"
                >
                  <Sparkles className="w-4 h-4 text-[#FFC928]" />
                  <span>Creator Studio</span>
                </button>
              )}

              <button
                onClick={onOpenUpload}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1375c5] hover:to-[#682cc9] text-white font-bold text-sm shadow-lg shadow-blue-500/20 active:scale-95 transition-all"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Video</span>
              </button>
              
              <button
                onClick={onLogout}
                className="p-3 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Layout: Sidebar Navigation + Active Tab Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Navigation Bar (Horizontal on Mobile, Vertical on Desktop) */}
          <div className="lg:col-span-3 bg-white rounded-3xl p-3 border border-slate-200/80 shadow-xs space-y-1">
            <div className="px-3 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              {t.libraryOverview}
            </div>
            <div className="flex lg:flex-col overflow-x-auto lg:overflow-visible gap-1 pb-2 lg:pb-0 scrollbar-none">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id as any)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 lg:w-full ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 ${isActive ? 'text-[#FFC928]' : 'text-slate-400'}`} />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </div>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Main Panel */}
          <div className="lg:col-span-9 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs min-h-[600px]">
            
            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-8">
                <div>
                  <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                    {t.libraryOverview}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Your personal watch activity, playlists, and account shortcuts.
                  </p>
                </div>

                {/* Continue Watching Section (if any) */}
                {continueWatchingItems.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <RotateCcw className="w-4 h-4 text-[#168BE8]" />
                        <h3 className="font-bold text-base text-slate-900">{t.continueWatchingTitle}</h3>
                      </div>
                      <button
                        onClick={() => setActiveTab('continue-watching')}
                        className="text-xs font-bold text-[#168BE8] hover:underline"
                      >
                        See All ({continueWatchingItems.length})
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                      {continueWatchingItems.slice(0, 3).map(item => (
                        <div
                          key={item.id || item.video.id}
                          onClick={() => onWatchVideo(item.video)}
                          className="group relative rounded-2xl border border-slate-100 overflow-hidden hover:shadow-md cursor-pointer transition-all bg-slate-50"
                        >
                          <div className="relative aspect-video bg-slate-900">
                            <img
                              src={item.video.thumbnail}
                              alt={item.video.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            {/* Play overlay */}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Play className="w-8 h-8 text-white fill-white" />
                            </div>
                            {/* Progress bar */}
                            <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-slate-700">
                              <div
                                className="h-full bg-[#168BE8]"
                                style={{ width: `${item.progressPercent}%` }}
                              />
                            </div>
                          </div>
                          <div className="p-3">
                            <h4 className="font-bold text-xs text-slate-900 truncate group-hover:text-[#168BE8]">
                              {item.video.title}
                            </h4>
                            <p className="text-[10px] text-slate-500 mt-0.5">{item.progressPercent}% completed</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recent Watch History */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-slate-600" />
                      <h3 className="font-bold text-base text-slate-900">{t.watchHistoryTitle}</h3>
                    </div>
                    <button
                      onClick={() => setActiveTab('history')}
                      className="text-xs font-bold text-[#168BE8] hover:underline"
                    >
                      View Full History
                    </button>
                  </div>

                  {historyItems.length === 0 ? (
                    <div className="p-8 text-center bg-slate-50 rounded-2xl">
                      <p className="text-xs text-slate-500">{t.emptyHistoryText}</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                      {historyItems.slice(0, 4).map(item => (
                        <div
                          key={item.id || item.video.id}
                          onClick={() => onWatchVideo(item.video)}
                          className="group cursor-pointer"
                        >
                          <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-2">
                            <img
                              src={item.video.thumbnail}
                              alt={item.video.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[9px] font-bold text-white">
                              {item.video.duration}
                            </div>
                          </div>
                          <h4 className="font-bold text-xs text-slate-900 line-clamp-1 group-hover:text-[#168BE8]">
                            {item.video.title}
                          </h4>
                          <p className="text-[10px] text-slate-500">{item.video.creator.name}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Shelf: Playlists & Shortcuts */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
                  <div
                    onClick={() => setActiveTab('playlists')}
                    className="p-4 rounded-2xl border border-slate-200/80 hover:border-[#168BE8] cursor-pointer transition-all bg-gradient-to-br from-white to-blue-50/30 group"
                  >
                    <FolderHeart className="w-6 h-6 text-[#168BE8] mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-sm text-slate-900">{t.playlistsTitle}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">{playlists.length} playlists created</p>
                  </div>

                  <div
                    onClick={() => setActiveTab('watch-later')}
                    className="p-4 rounded-2xl border border-slate-200/80 hover:border-[#168BE8] cursor-pointer transition-all bg-gradient-to-br from-white to-amber-50/30 group"
                  >
                    <Clock className="w-6 h-6 text-amber-500 mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-sm text-slate-900">{t.watchLaterTitle}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {user.watchLaterVideoIds?.length || watchLaterVideos.length} videos queued
                    </p>
                  </div>

                  <div
                    onClick={() => setActiveTab('liked')}
                    className="p-4 rounded-2xl border border-slate-200/80 hover:border-[#168BE8] cursor-pointer transition-all bg-gradient-to-br from-white to-rose-50/30 group"
                  >
                    <ThumbsUp className="w-6 h-6 text-rose-500 mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-sm text-slate-900">{t.likedVideosTitle}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {user.likedVideoIds?.length || likedVideos.length} videos liked
                    </p>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 2: WATCH HISTORY */}
            {activeTab === 'history' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                      {t.watchHistoryTitle}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Track and resume videos you have watched across all devices.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleToggleHistoryPause}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                        isHistoryPaused 
                          ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' 
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {isHistoryPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{t.resumeHistoryBtn}</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>{t.pauseHistoryBtn}</span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleClearHistory}
                      disabled={historyItems.length === 0}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 disabled:pointer-events-none transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.clearHistoryBtn}</span>
                    </button>
                  </div>
                </div>

                {/* Paused notice */}
                {isHistoryPaused && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center gap-3 text-xs text-amber-800">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{t.historyPausedNotice}</span>
                  </div>
                )}

                {/* Search in history */}
                {historyItems.length > 0 && (
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search watch history..."
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                    />
                  </div>
                )}

                {loadingHistory ? (
                  <div className="py-16 text-center">
                    <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-slate-500 mt-3">Loading history...</p>
                  </div>
                ) : historyItems.length === 0 ? (
                  <div className="py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <History className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-base mb-1">{t.emptyHistoryText}</h3>
                    <p className="text-xs text-slate-500">Play any video and your progress will be securely saved here.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {historyItems
                      .filter(item => !historySearch || item.video.title.toLowerCase().includes(historySearch.toLowerCase()))
                      .map((item) => (
                        <div
                          key={item.id || item.video.id}
                          onClick={() => onWatchVideo(item.video)}
                          className="flex items-center gap-4 py-3.5 hover:bg-slate-50 px-2 rounded-2xl cursor-pointer group transition-colors"
                        >
                          <div className="relative w-36 aspect-video rounded-xl overflow-hidden bg-slate-900 shrink-0">
                            <img
                              src={item.video.thumbnail}
                              alt={item.video.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            {/* Duration */}
                            <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white">
                              {item.video.duration}
                            </div>
                            {/* Progress bar */}
                            {typeof item.progressPercent === 'number' && (
                              <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-700">
                                <div
                                  className="h-full bg-[#168BE8]"
                                  style={{ width: `${item.progressPercent}%` }}
                                />
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-sm text-slate-900 truncate group-hover:text-[#168BE8] transition-colors">
                              {item.video.title}
                            </h4>
                            <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                              <span className="font-medium hover:text-slate-800" onClick={(e) => {
                                e.stopPropagation();
                                if (onCreatorClick) onCreatorClick(item.video.creator.handle || item.video.creator.id);
                              }}>
                                {item.video.creator.name}
                              </span>
                              <span>·</span>
                              <span>{item.watchedAt || 'Recently watched'}</span>
                              {item.completed && (
                                <>
                                  <span>·</span>
                                  <span className="text-emerald-600 font-semibold">Watched</span>
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            onClick={(e) => handleRemoveHistoryItem(item.video.id, e)}
                            title={t.removeFromHistory}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-0 group-hover:opacity-100 transition-all shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: CONTINUE WATCHING */}
            {activeTab === 'continue-watching' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                    {t.continueWatchingTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Jump right back to where you left off in your unfinished videos.
                  </p>
                </div>

                {loadingContinue ? (
                  <div className="py-16 text-center">
                    <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-slate-500 mt-3">Loading in-progress videos...</p>
                  </div>
                ) : continueWatchingItems.length === 0 ? (
                  <div className="py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <RotateCcw className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-base mb-1">{t.emptyContinueWatchingText}</h3>
                    <p className="text-xs text-slate-500">Any partially watched video will automatically appear here.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    {continueWatchingItems.map((item) => (
                      <div
                        key={item.id || item.video.id}
                        onClick={() => onWatchVideo(item.video)}
                        className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs hover:shadow-md cursor-pointer transition-all group relative flex flex-col justify-between"
                      >
                        <div>
                          <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-3">
                            <img
                              src={item.video.thumbnail}
                              alt={item.video.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Play className="w-10 h-10 text-white fill-white" />
                            </div>
                            <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-slate-800">
                              <div
                                className="h-full bg-[#168BE8]"
                                style={{ width: `${item.progressPercent}%` }}
                              />
                            </div>
                          </div>
                          <h4 className="font-bold text-sm text-slate-900 group-hover:text-[#168BE8] transition-colors truncate">
                            {item.video.title}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">{item.video.creator.name}</p>
                        </div>

                        <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 text-xs">
                          <span className="font-semibold text-[#168BE8]">
                            {item.progressPercent}% watched
                          </span>
                          <button
                            onClick={(e) => handleRemoveHistoryItem(item.video.id, e)}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded-lg"
                            title="Dismiss"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: WATCH LATER */}
            {activeTab === 'watch-later' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                      {t.watchLaterTitle}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Videos you saved to enjoy at a more convenient time.
                    </p>
                  </div>

                  {watchLaterVideos.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">Sort:</span>
                      <select
                        value={watchLaterSort}
                        onChange={(e) => setWatchLaterSort(e.target.value as any)}
                        className="text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="recent">Recently Added</option>
                        <option value="title">Alphabetical</option>
                      </select>
                    </div>
                  )}
                </div>

                {loadingWatchLater ? (
                  <div className="py-16 text-center">
                    <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-slate-500 mt-3">Loading Watch Later library...</p>
                  </div>
                ) : watchLaterVideos.length === 0 ? (
                  <div className="py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <Clock className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-base mb-1">{t.emptyWatchLaterText}</h3>
                    <p className="text-xs text-slate-500">Tap the clock icon or action button on any video to add it here.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    {[...watchLaterVideos]
                      .sort((a, b) => watchLaterSort === 'title' ? a.title.localeCompare(b.title) : 0)
                      .map((video) => (
                        <div
                          key={video.id}
                          onClick={() => onWatchVideo(video)}
                          className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs hover:shadow-md cursor-pointer transition-all group flex flex-col justify-between"
                        >
                          <div>
                            <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-3">
                              <img
                                src={video.thumbnail}
                                alt={video.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white">
                                {video.duration}
                              </div>
                            </div>
                            <h4 className="font-bold text-sm text-slate-900 group-hover:text-[#168BE8] transition-colors truncate">
                              {video.title}
                            </h4>
                            <p className="text-xs text-slate-500 mt-0.5">{video.creator.name}</p>
                          </div>

                          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 text-xs">
                            <span className="text-slate-400 font-medium">{video.views.toLocaleString()} views</span>
                            <button
                              onClick={(e) => handleRemoveWatchLater(video.id, e)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded-lg"
                              title={t.removeFromWatchLater}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: LIKED VIDEOS */}
            {activeTab === 'liked' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                    {t.likedVideosTitle} ({likedVideos.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Every video you have given a thumbs up to on CHENLLA.
                  </p>
                </div>

                {loadingLiked ? (
                  <div className="py-16 text-center">
                    <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-slate-500 mt-3">Loading liked videos...</p>
                  </div>
                ) : likedVideos.length === 0 ? (
                  <div className="py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <ThumbsUp className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-base mb-1">{t.emptyLikedText}</h3>
                    <p className="text-xs text-slate-500">Your favorite content will appear here when you hit like.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    {likedVideos.map((video) => (
                      <div
                        key={video.id}
                        onClick={() => onWatchVideo(video)}
                        className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs hover:shadow-md cursor-pointer transition-all group"
                      >
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-3">
                          <img
                            src={video.thumbnail}
                            alt={video.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white">
                            {video.duration}
                          </div>
                        </div>
                        <h4 className="font-bold text-sm text-slate-900 group-hover:text-[#168BE8] transition-colors truncate">
                          {video.title}
                        </h4>
                        <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                          <span>{video.creator.name}</span>
                          <span className="font-semibold text-rose-500 flex items-center gap-1">
                            <ThumbsUp className="w-3 h-3 fill-rose-500" />
                            {video.likes.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: SAVED VIDEOS */}
            {activeTab === 'saved' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                    {t.savedVideosTitle} ({savedVideos.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Your bookmarked videos stored for quick reference.
                  </p>
                </div>

                {loadingSaved ? (
                  <div className="py-16 text-center">
                    <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-slate-500 mt-3">Loading saved videos...</p>
                  </div>
                ) : savedVideos.length === 0 ? (
                  <div className="py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <Bookmark className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-base mb-1">{t.emptySavedText}</h3>
                    <p className="text-xs text-slate-500">Bookmark videos to access them easily from your personal library.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    {savedVideos.map((video) => (
                      <div
                        key={video.id}
                        onClick={() => onWatchVideo(video)}
                        className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs hover:shadow-md cursor-pointer transition-all group"
                      >
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-3">
                          <img
                            src={video.thumbnail}
                            alt={video.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white">
                            {video.duration}
                          </div>
                        </div>
                        <h4 className="font-bold text-sm text-slate-900 group-hover:text-[#168BE8] transition-colors truncate">
                          {video.title}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">{video.creator.name}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 7: PLAYLISTS */}
            {activeTab === 'playlists' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                      {t.playlistsTitle} ({playlists.length})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Create, organize, and share custom playlists.
                    </p>
                  </div>

                  <button
                    onClick={() => setIsCreatingPlaylist(true)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#168BE8] hover:bg-[#1375c5] text-white font-bold text-xs shadow-md shadow-blue-500/20 active:scale-98 transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t.createPlaylistBtn}</span>
                  </button>
                </div>

                {playlists.length === 0 ? (
                  <div className="py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <FolderHeart className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-base mb-1">{t.emptyPlaylistsText}</h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                      Group your favorite videos by theme, director, mood, or tutorial series.
                    </p>
                    <button
                      onClick={() => setIsCreatingPlaylist(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t.createPlaylistBtn}</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    {playlists.map((pl) => {
                      const visibility = pl.visibility || (pl.isPrivate ? 'private' : 'public');
                      return (
                        <div
                          key={pl.id}
                          onClick={() => onOpenPlaylist ? onOpenPlaylist(pl.id) : null}
                          className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs hover:shadow-md cursor-pointer transition-all group flex flex-col justify-between"
                        >
                          <div>
                            <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-3">
                              <img
                                src={pl.thumbnail || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80'}
                                alt={pl.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end justify-between p-3">
                                <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                                  {pl.videoCount} videos
                                </span>
                                <Play className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity fill-white" />
                              </div>
                            </div>

                            <div className="flex items-center gap-2 mb-1">
                              {visibility === 'public' ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                                  <Globe className="w-3 h-3" />
                                  <span>Public</span>
                                </span>
                              ) : visibility === 'unlisted' ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600">
                                  <Lock className="w-3 h-3" />
                                  <span>Unlisted</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                                  <Lock className="w-3 h-3" />
                                  <span>Private</span>
                                </span>
                              )}
                            </div>

                            <h4 className="font-bold text-sm text-slate-900 group-hover:text-[#168BE8] transition-colors truncate">
                              {pl.title}
                            </h4>
                            {pl.description && (
                              <p className="text-xs text-slate-500 truncate mt-0.5">{pl.description}</p>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100 text-xs">
                            <span className="text-[10px] text-slate-400">
                              {new Date(pl.createdAt).toLocaleDateString()}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) => handleStartEditPlaylist(pl, e)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
                                title="Edit Playlist"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={(e) => handleDeletePlaylist(pl.id, e)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete Playlist"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 8: SUBSCRIBED CHANNELS */}
            {activeTab === 'subscriptions' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                    {t.subscribedChannelsTitle} ({subscriptions.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Creators and cinematographers in your CHENLLA CIRCLE and TRIBES.
                  </p>
                </div>

                {loadingSubscriptions ? (
                  <div className="py-16 text-center">
                    <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-slate-500 mt-3">Loading {t.myTribes}...</p>
                  </div>
                ) : subscriptions.length === 0 ? (
                  <div className="py-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                      <Users className="w-7 h-7" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-base mb-1">{t.noSubscriptionsYet}</h3>
                    <p className="text-xs text-slate-500">Join the TRIBE of your favorite creators to see their updates here.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    {subscriptions.map((creator) => (
                      <div
                        key={creator.id}
                        onClick={() => onCreatorClick ? onCreatorClick(creator.handle || creator.id) : null}
                        className="bg-white rounded-2xl border border-slate-200/80 p-4 hover:shadow-md cursor-pointer transition-all group flex items-center gap-4"
                      >
                        <img
                          src={creator.avatar}
                          alt={creator.name}
                          className="w-14 h-14 rounded-full object-cover ring-2 ring-slate-100 group-hover:scale-105 transition-transform shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-sm text-slate-900 truncate group-hover:text-[#168BE8] transition-colors">
                            {creator.name}
                          </h4>
                          <p className="text-xs text-slate-500 truncate">@{creator.handle}</p>
                          <p className="text-[10px] font-semibold text-slate-400 mt-1">
                            {creator.subscribersCount?.toLocaleString() || 0} {t.tribeMembers}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 9: MY VIDEOS */}
            {activeTab === 'my-videos' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                      My Videos ({myVideos.length})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Videos you have uploaded to CHENLLA.
                    </p>
                  </div>
                  <button
                    onClick={onOpenUpload}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#168BE8] text-white font-bold text-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload New</span>
                  </button>
                </div>

                {myVideos.length === 0 ? (
                  <div className="py-16 text-center">
                    <p className="text-xs text-slate-500">No videos uploaded yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                    {myVideos.map(video => (
                      <div key={video.id} onClick={() => onWatchVideo(video)} className="cursor-pointer group">
                        <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-2">
                          <img src={video.thumbnail} alt={video.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white">
                            {video.duration}
                          </div>
                        </div>
                        <h4 className="font-bold text-sm text-slate-900 truncate group-hover:text-[#168BE8]">{video.title}</h4>
                        <p className="text-xs text-slate-500">{video.views.toLocaleString()} views</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 10: ACCOUNT SETTINGS */}
            {activeTab === 'settings' && (
              <form onSubmit={handleSaveSettings} className="space-y-8 max-w-2xl">
                <div>
                  <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                    {t.accountSettingsTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Manage your personal profile, credentials, and app preferences.
                  </p>
                </div>

                {settingsSuccess && (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Settings updated successfully!</span>
                  </div>
                )}

                {settingsError && (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>{settingsError}</span>
                  </div>
                )}

                {/* Avatar change */}
                <div className="flex items-center gap-5">
                  <div className="relative group">
                    <img
                      src={settingsAvatar}
                      alt={settingsName}
                      className="w-20 h-20 rounded-full object-cover ring-4 ring-slate-100 shadow-md"
                    />
                    <button
                      type="button"
                      onClick={() => avatarFileInputRef.current?.click()}
                      className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white"
                      title="Upload Avatar"
                    >
                      <Camera className="w-5 h-5" />
                    </button>
                    <input
                      ref={avatarFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileSelected}
                      className="hidden"
                    />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">Profile Picture</h4>
                    <p className="text-xs text-slate-500 mb-2">Max 5MB. PNG, JPG or WebP.</p>
                    <button
                      type="button"
                      onClick={() => avatarFileInputRef.current?.click()}
                      className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Upload New Photo
                    </button>
                  </div>
                </div>

                {/* Profile Fields */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={settingsName}
                      onChange={(e) => setSettingsName(e.target.value)}
                      required
                      maxLength={50}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Username / Handle
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">@</span>
                      <input
                        type="text"
                        value={settingsHandle}
                        onChange={(e) => setSettingsHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                        required
                        minLength={3}
                        maxLength={30}
                        className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">3-30 lowercase characters, numbers and underscores only.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Bio
                    </label>
                    <textarea
                      value={settingsBio}
                      onChange={(e) => setSettingsBio(e.target.value)}
                      rows={3}
                      maxLength={500}
                      placeholder="Share a short bio about yourself..."
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                    />
                    <div className="text-right text-[10px] text-slate-400">{settingsBio.length} / 500</div>
                  </div>
                </div>

                {/* Preferred Language & Theme */}
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <h3 className="font-bold text-sm text-slate-900">App Preferences</h3>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      {t.preferredLanguage}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { code: 'en', label: 'English' },
                        { code: 'km', label: 'ភាសាខ្មែរ (Khmer)' },
                        { code: 'zh', label: '中文 (Chinese)' },
                        { code: 'fr', label: 'Français (French)' }
                      ].map(l => (
                        <button
                          key={l.code}
                          type="button"
                          onClick={() => setSettingsLanguage(l.code as any)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                            settingsLanguage === l.code
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      {t.themePreference}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'system', label: t.themeSystem },
                        { id: 'light', label: t.themeLight },
                        { id: 'dark', label: t.themeDark }
                      ].map(thm => (
                        <button
                          key={thm.id}
                          type="button"
                          onClick={() => setSettingsTheme(thm.id as any)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                            settingsTheme === thm.id
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {thm.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Privacy Preferences */}
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <h3 className="font-bold text-sm text-slate-900">{t.privacySettingsTitle}</h3>

                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                      <div>
                        <p className="font-bold text-slate-800">Public Profile Visibility</p>
                        <p className="text-slate-500">Allow visitors to view your public profile.</p>
                      </div>
                      <select
                        value={profileVis}
                        onChange={(e) => setProfileVis(e.target.value as any)}
                        className="font-bold px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="public">Public</option>
                        <option value="private">Private</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                      <div>
                        <p className="font-bold text-slate-800">Watch History Visibility</p>
                        <p className="text-slate-500">Personal watch history privacy status.</p>
                      </div>
                      <span className="font-bold text-slate-500 px-3 py-1 bg-slate-200/60 rounded-lg">
                        Private (Only You)
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                      <div>
                        <p className="font-bold text-slate-800">Liked Videos Visibility</p>
                        <p className="text-slate-500">Liked videos privacy status.</p>
                      </div>
                      <select
                        value={likedVis}
                        onChange={(e) => setLikedVis(e.target.value as any)}
                        className="font-bold px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="private">Private</option>
                        <option value="public">Public</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={settingsSaving}
                    className="px-6 py-2.5 rounded-xl bg-[#168BE8] hover:bg-[#1375c5] text-white font-bold text-sm shadow-md shadow-blue-500/20 active:scale-98 transition-all disabled:opacity-50"
                  >
                    {settingsSaving ? 'Saving Changes...' : t.saveChanges}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 11: ACCOUNT DATA MANAGEMENT & DELETION */}
            {activeTab === 'account-data' && (
              <div className="space-y-8 max-w-2xl">
                <div>
                  <h2 className="font-display font-black text-2xl text-slate-900 tracking-tight">
                    {t.accountDataTitle}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review, download, or permanently remove your CHENLLA data.
                  </p>
                </div>

                {/* Data categories review */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Videos Uploaded</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{myVideos.length}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Playlists Created</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{playlists.length}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t.myTribes}</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{user.subscribedCreators?.length || subscriptions.length}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Watch History Items</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{historyItems.length}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Liked Videos</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{user.likedVideoIds?.length || likedVideos.length}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Watch Later Queued</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{user.watchLaterVideoIds?.length || watchLaterVideos.length}</p>
                  </div>
                </div>

                {/* Export Data */}
                <div className="p-6 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-3">
                  <h3 className="font-bold text-sm text-slate-900">Download Account Archive</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Export a full JSON copy of your profile, watch history, saved content, playlists, and subscriptions.
                  </p>
                  <button
                    onClick={handleExportData}
                    disabled={exportingData}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs active:scale-98 transition-all disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    <span>{exportingData ? 'Generating Archive...' : t.exportDataBtn}</span>
                  </button>
                </div>

                {/* Danger Zone: Account Deletion */}
                <div className="p-6 rounded-2xl border border-rose-200 bg-rose-50/30 space-y-3">
                  <h3 className="font-bold text-sm text-rose-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>{t.dangerZone}</span>
                  </h3>
                  <p className="text-xs text-rose-700/80 leading-relaxed">
                    Permanently delete your account and all associated playlists, watch history, and content. This action is irreversible.
                  </p>
                  <button
                    onClick={() => setShowDeleteModal(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs active:scale-98 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{t.deleteAccountBtn}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 12: MODERATION CONSOLE (ADMIN ONLY) */}
            {activeTab === 'moderation' && user.role === 'admin' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-md">
                  <div>
                    <h2 className="font-display font-black text-xl text-white tracking-tight flex items-center gap-2">
                      <Shield className="w-5 h-5 text-rose-400" />
                      Platform Administration & Moderation Console
                    </h2>
                    <p className="text-xs text-slate-300 mt-1">
                      Full access to live user management, DMCA copyright reports, video review queue, and audit trails.
                    </p>
                  </div>
                  {onNavigateTab && (
                    <button
                      onClick={() => onNavigateTab('moderation')}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[#168BE8] hover:bg-blue-600 text-white shadow-md transition-colors shrink-0"
                    >
                      Open Full Admin Console
                    </button>
                  )}
                </div>

                {loadingReports ? (
                  <div className="py-16 text-center">
                    <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-xs text-slate-500 mt-3">Loading reports...</p>
                  </div>
                ) : reports.length === 0 ? (
                  <div className="py-16 text-center">
                    <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
                    <h3 className="font-bold text-slate-800 text-base">All clear!</h3>
                    <p className="text-xs text-slate-500">There are no pending moderation reports.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {reports.map((report) => (
                      <div key={report.id} className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                              {report.reason}
                            </span>
                            <span className="text-xs text-slate-400">Target: {report.targetType} ({report.videoId || report.channelId})</span>
                          </div>
                          <p className="text-xs text-slate-700">{report.details}</p>
                          <p className="text-[10px] text-slate-400 mt-1">Status: {report.status}</p>
                        </div>
                        {report.status === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                api.resolveReport(report.id, 'resolved', 'remove');
                                setReports(prev => prev.map(r => r.id === report.id ? { ...r, status: 'resolved' } : r));
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white"
                            >
                              Remove Content
                            </button>
                            <button
                              onClick={() => {
                                api.resolveReport(report.id, 'dismissed');
                                setReports(prev => prev.map(r => r.id === report.id ? { ...r, status: 'dismissed' } : r));
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700"
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>

        </div>

      </div>

      {/* Modal: Create Playlist */}
      {isCreatingPlaylist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form onSubmit={handleCreatePlaylist} className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-4">
            <h3 className="font-display font-bold text-xl text-slate-900">{t.createPlaylistBtn}</h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {t.playlistTitleLabel}
              </label>
              <input
                type="text"
                value={newPlaylistTitle}
                onChange={(e) => setNewPlaylistTitle(e.target.value)}
                required
                maxLength={100}
                placeholder="My Cinematography Favorites"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {t.playlistDescLabel}
              </label>
              <textarea
                value={newPlaylistDesc}
                onChange={(e) => setNewPlaylistDesc(e.target.value)}
                rows={3}
                placeholder="Brief description of this video list..."
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Visibility
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['public', 'unlisted', 'private'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setNewPlaylistVisibility(mode)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold capitalize transition-all ${
                      newPlaylistVisibility === mode
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsCreatingPlaylist(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingPlaylistLoading || !newPlaylistTitle.trim()}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-[#168BE8] hover:bg-[#1375c5] text-white shadow-sm disabled:opacity-50"
              >
                {creatingPlaylistLoading ? 'Creating...' : t.createPlaylistBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Edit Playlist */}
      {editingPlaylist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form onSubmit={handleSaveEditPlaylist} className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-4">
            <h3 className="font-display font-bold text-xl text-slate-900">Edit Playlist</h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {t.playlistTitleLabel}
              </label>
              <input
                type="text"
                value={editPlaylistTitle}
                onChange={(e) => setEditPlaylistTitle(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {t.playlistDescLabel}
              </label>
              <textarea
                value={editPlaylistDesc}
                onChange={(e) => setEditPlaylistDesc(e.target.value)}
                rows={3}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Visibility
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['public', 'unlisted', 'private'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setEditPlaylistVisibility(mode)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold capitalize transition-all ${
                      editPlaylistVisibility === mode
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingPlaylist(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!editPlaylistTitle.trim()}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-[#168BE8] text-white shadow-sm"
              >
                {t.saveChanges}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Delete Account Confirmation */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-rose-100 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mb-2">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="font-display font-bold text-xl text-slate-900">{t.confirmDeleteAccount}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              This action cannot be undone. All your playlists, watch history, subscriptions, comments, and uploaded content will be permanently wiped.
            </p>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-50 text-xs font-bold text-rose-700">
                {deleteError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Type your handle <span className="text-rose-600 font-mono">@{user.handle}</span> to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={user.handle}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Password Confirmation (optional if Google Auth)
              </label>
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteError(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deletingAccount || deleteConfirmText !== user.handle}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm disabled:opacity-50"
              >
                {deletingAccount ? 'Deleting...' : 'Permanently Delete Account'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
