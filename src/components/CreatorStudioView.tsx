import React, { useState, useEffect, useRef } from 'react';
import { 
  BarChart3, 
  Video as VideoIcon, 
  Upload, 
  FileText, 
  Eye, 
  ThumbsUp, 
  Users, 
  Clock, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle2, 
  Sparkles, 
  Edit3, 
  Trash2, 
  Send, 
  ArrowRight, 
  ChevronRight,
  Plus,
  Play,
  Lock,
  Globe,
  EyeOff,
  Filter,
  Settings
} from 'lucide-react';
import { Video, UserProfile, VideoVisibility } from '../types';
import { api } from '../services/api';
import { useI18n } from '../i18n';
import { ChannelSettingsTab } from './studio/ChannelSettingsTab';
import { ChannelAnalyticsTab } from './studio/ChannelAnalyticsTab';
import { SubscribersTab } from './studio/SubscribersTab';

interface CreatorStudioViewProps {
  user: UserProfile;
  onNavigateTab: (tab: any, params?: any) => void;
  onOpenUpload: (initialFile?: File) => void;
  onWatchVideo: (video: Video) => void;
  onStartEditVideo: (video: Video) => void;
  onVideoDeleted?: (videoId: string) => void;
  initialStudioTab?: 'overview' | 'analytics' | 'subscribers' | 'settings';
}

export const CreatorStudioView: React.FC<CreatorStudioViewProps> = ({
  user,
  onNavigateTab,
  onOpenUpload,
  onWatchVideo,
  onStartEditVideo,
  onVideoDeleted,
  initialStudioTab = 'overview'
}) => {
  const { t } = useI18n();
  const [studioTab, setStudioTab] = useState<'overview' | 'analytics' | 'subscribers' | 'settings'>(initialStudioTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // File upload input ref connected directly to the studio upload buttons
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Upload button click handler: triggers native file picker or auth/permission errors
  const handleUploadClick = () => {
    // If not authenticated, open auth modal
    if (!api.getToken() && (!user || user.id === 'user-guest' || !user.email)) {
      onOpenUpload();
      return;
    }

    // Role check: Only creators and platform admins can publish videos
    if (user && user.role !== 'creator' && user.role !== 'admin') {
      setError('Creator permissions required to upload videos. Please become a creator first.');
      return;
    }

    setError(null);
    setUploadError(null);

    // Trigger native file picker
    if (fileInputRef.current) {
      fileInputRef.current.value = ''; // Reset to allow re-selecting same file
      fileInputRef.current.click();
    } else {
      onOpenUpload();
    }
  };

  // Video file selection handler: validates file and forwards to upload modal workflow
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate MIME type & file extension
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(file.name);
    if (!isVideo) {
      setUploadError('Invalid file type. Please select a supported video file (MP4, WebM, MOV).');
      return;
    }

    // Validate file size (500 MB limit matching platform ceiling)
    const MAX_FILE_SIZE = 500 * 1024 * 1024;
    if (file.size > MAX_FILE_SIZE) {
      setUploadError('Video file exceeds maximum allowed size of 500 MB.');
      return;
    }

    setUploadError(null);
    onOpenUpload(file);
  };
  
  // Dashboard real metrics & categorized videos
  const [analytics, setAnalytics] = useState({
    totalVideos: 0,
    videoCount: 0,
    totalViews: 0,
    totalLikes: 0,
    totalComments: 0,
    watchTimeHours: 0,
    subscribers: user.subscribers || 0,
    followers: user.subscribers || 0,
    publishedCount: 0,
    draftsCount: 0,
    removedCount: 0,
    avgViewsPerVideo: 0
  });

  const [allVideos, setAllVideos] = useState<Video[]>([]);
  const [publishedVideos, setPublishedVideos] = useState<Video[]>([]);
  const [draftVideos, setDraftVideos] = useState<Video[]>([]);
  const [removedVideos, setRemovedVideos] = useState<Video[]>([]);
  const [recentUploads, setRecentUploads] = useState<Video[]>([]);
  const [topPerforming, setTopPerforming] = useState<Video[]>([]);
  
  // Quick draft creation modal state
  const [quickDraftOpen, setQuickDraftOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftCategory, setDraftCategory] = useState('Entertainment');
  const [savingDraft, setSavingDraft] = useState(false);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCreatorDashboard();
      if (data.analytics) {
        setAnalytics({
          ...data.analytics,
          subscribers: data.analytics.subscribers || user.subscribers || 0,
          followers: data.analytics.followers || user.subscribers || 0
        });
      }
      setAllVideos(data.videos || []);
      
      const published = data.publishedVideos || (data.videos || []).filter(
        v => (v.status === 'published' || v.status === 'ready' || !v.status) && v.moderationStatus !== 'removed'
      );
      setPublishedVideos(published);

      const drafts = data.draftVideos || (data.videos || []).filter(v => v.status === 'draft');
      setDraftVideos(drafts);

      const removed = data.removedVideos || (data.videos || []).filter(
        v => v.moderationStatus === 'removed' || v.moderationStatus === 'restricted'
      );
      setRemovedVideos(removed);

      const recents = data.recentUploads || (data.videos || []).slice(0, 5);
      setRecentUploads(recents);

      const top = data.topPerforming || [...published].sort((a, b) => b.views - a.views).slice(0, 5);
      setTopPerforming(top);
    } catch (err: any) {
      console.error('[CreatorStudio] Load error:', err);
      setError(err.message || 'Failed to load creator analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user.id]);

  const showNotification = (msg: string) => {
    setActionSuccessMsg(msg);
    setTimeout(() => setActionSuccessMsg(null), 3000);
  };

  const handlePublishDraft = async (draftId: string) => {
    try {
      await api.publishVideo(draftId);
      showNotification(t.publishedSuccess);
      fetchDashboardData();
    } catch (err: any) {
      alert(err.message || 'Failed to publish draft');
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await api.deleteVideo(videoId);
      showNotification(t.deletedSuccess);
      if (onVideoDeleted) onVideoDeleted(videoId);
      fetchDashboardData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete video');
    }
  };

  const handleCreateQuickDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) return;
    setSavingDraft(true);
    try {
      await api.saveDraft({
        title: draftTitle.trim(),
        description: draftDesc.trim(),
        category: draftCategory,
        visibility: 'private'
      });
      setDraftTitle('');
      setDraftDesc('');
      setQuickDraftOpen(false);
      showNotification(t.savedSuccess);
      fetchDashboardData();
    } catch (err: any) {
      alert(err.message || 'Failed to create draft');
    } finally {
      setSavingDraft(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-slate-900">
        <div className="w-12 h-12 rounded-full border-4 border-[#168BE8] border-t-transparent animate-spin mb-4" />
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{t.loading}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 py-6 sm:py-10 text-slate-900 dark:text-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

        {/* Studio Alert message */}
        {actionSuccessMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm font-semibold flex items-center justify-between shadow-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{actionSuccessMsg}</span>
            </div>
            <button onClick={() => setActionSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800 text-xs font-bold">
              Dismiss
            </button>
          </div>
        )}

        {/* Error banner */}
        {(error || uploadError) && (
          <div role="alert" className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{uploadError || error}</span>
            </div>
            <div className="flex items-center gap-2">
              {error && (
                <button onClick={fetchDashboardData} className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700">
                  {t.actionRetry}
                </button>
              )}
              {uploadError && (
                <button onClick={() => setUploadError(null)} className="text-xs font-bold text-rose-600 dark:text-rose-300 hover:underline">
                  Dismiss
                </button>
              )}
            </div>
          </div>
        )}

        {/* Removed / Restricted Content Warning Banner */}
        {removedVideos.length > 0 && (
          <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                  {removedVideos.length} {t.restrictedVideos} / {t.removedVideos}
                </h4>
                <p className="text-xs text-amber-700 dark:text-amber-300/80 mt-0.5">
                  Content removed by platform moderation cannot be published to public feeds. You may inspect or delete these items.
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigateTab('my-videos')}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 transition-colors"
            >
              Review Flagged Videos
            </button>
          </div>
        )}

        {/* Header & Quick Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight">
                {t.studioTitle}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#168BE8]/10 text-[#168BE8]">
                {t.creatorProgram}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t.studioSubtitle}
            </p>
          </div>

          {/* Quick Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Native Video File Input connected to the Upload button */}
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleFileInputChange}
              className="hidden"
              id="studio-video-file-input"
              data-testid="studio-video-file-input"
              aria-label="Upload video file"
            />

            <button
              id="studio-quick-draft-btn"
              onClick={() => setQuickDraftOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs transition-colors"
            >
              <FileText className="w-4 h-4 text-slate-400" />
              <span>{t.actionSaveDraft}</span>
            </button>

            <button
              id="studio-manage-videos-btn"
              onClick={() => onNavigateTab('my-videos')}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs transition-colors"
            >
              <VideoIcon className="w-4 h-4 text-[#168BE8]" />
              <span>{t.actionManageVideos} ({allVideos.length})</span>
            </button>

            <button
              id="studio-upload-btn"
              type="button"
              onClick={handleUploadClick}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1377c8] hover:to-[#6b31ce] text-white text-xs font-bold shadow-md shadow-blue-500/20 active:scale-95 transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{t.actionUpload}</span>
            </button>
          </div>
        </div>

        {/* Studio Sub-Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setStudioTab('overview')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              studioTab === 'overview'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-[#168BE8]" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setStudioTab('analytics')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              studioTab === 'analytics'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-[#7C3AED]" />
            <span>{t.channelAnalyticsTab || 'Channel Analytics'}</span>
          </button>

          <button
            onClick={() => setStudioTab('subscribers')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              studioTab === 'subscribers'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
            }`}
          >
            <Users className="w-4 h-4 text-emerald-500" />
            <span>{t.subscribersListTab || 'Subscribers'}</span>
          </button>

          <button
            onClick={() => setStudioTab('settings')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              studioTab === 'settings'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
            }`}
          >
            <Settings className="w-4 h-4 text-amber-500" />
            <span>{t.channelSettings || 'Channel Settings'}</span>
          </button>
        </div>

        {/* 1. Overview Dashboard Tab */}
        {studioTab === 'overview' && (
          <div className="space-y-10">
            {/* Real Analytics Metric Grid */}
            <section aria-labelledby="analytics-overview-heading" className="space-y-4">
          <h2 id="analytics-overview-heading" className="font-display font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#168BE8]" />
            <span>{t.analyticsOverview}</span>
          </h2>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Metric 1: Total Views */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">{t.totalViews}</span>
                <Eye className="w-4 h-4 text-[#168BE8]" />
              </div>
              <p className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                {analytics.totalViews.toLocaleString()}
              </p>
              <span className="text-[11px] text-slate-400 block pt-1">
                Across {analytics.totalVideos} videos
              </span>
            </div>

            {/* Metric 2: Total Likes */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">{t.totalLikes}</span>
                <ThumbsUp className="w-4 h-4 text-[#F04444]" />
              </div>
              <p className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                {analytics.totalLikes.toLocaleString()}
              </p>
              <span className="text-[11px] text-slate-400 block pt-1">
                Audience reactions
              </span>
            </div>

            {/* Metric 3: Followers / Subscribers */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">{t.subscribers}</span>
                <Users className="w-4 h-4 text-[#7C3AED]" />
              </div>
              <p className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                {analytics.subscribers.toLocaleString()}
              </p>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold block pt-1">
                Active audience
              </span>
            </div>

            {/* Metric 4: Estimated Watch Time */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span className="text-xs font-medium">{t.watchTime}</span>
                <Clock className="w-4 h-4 text-[#FFC928]" />
              </div>
              <p className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                {analytics.watchTimeHours.toLocaleString()} <span className="text-sm font-normal text-slate-500">{t.hours}</span>
              </p>
              <span className="text-[11px] text-slate-400 block pt-1">
                ~{analytics.avgViewsPerVideo.toLocaleString()} avg views / video
              </span>
            </div>
          </div>
        </section>

        {/* 2. Content Pipeline Status Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div 
            onClick={() => onNavigateTab('my-videos')} 
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#168BE8] transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.publishedVideos}</span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            </div>
            <p className="font-mono text-3xl font-black text-slate-900 dark:text-white tabular-nums">
              {publishedVideos.length}
            </p>
            <p className="text-xs text-slate-500 mt-2 flex items-center gap-1 group-hover:text-[#168BE8]">
              <span>View live videos</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </p>
          </div>

          <div 
            onClick={() => onNavigateTab('my-videos')} 
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.draftVideos}</span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            </div>
            <p className="font-mono text-3xl font-black text-slate-900 dark:text-white tabular-nums">
              {draftVideos.length}
            </p>
            <p className="text-xs text-slate-500 mt-2 flex items-center gap-1 group-hover:text-amber-500">
              <span>Continue editing drafts</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </p>
          </div>

          <div 
            onClick={() => onNavigateTab('my-videos')} 
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-400 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t.removedVideos}</span>
              <span className={`w-2.5 h-2.5 rounded-full ${removedVideos.length > 0 ? 'bg-rose-500' : 'bg-slate-300'}`} />
            </div>
            <p className="font-mono text-3xl font-black text-slate-900 dark:text-white tabular-nums">
              {removedVideos.length}
            </p>
            <p className="text-xs text-slate-500 mt-2 flex items-center gap-1 group-hover:text-rose-500">
              <span>{removedVideos.length > 0 ? 'Review moderation notices' : 'Zero violations'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </p>
          </div>
        </div>

        {/* 3. Draft Videos Section (if any drafts exist) */}
        {draftVideos.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-500" />
                <span>{t.draftVideos} ({draftVideos.length})</span>
              </h2>
              <button 
                onClick={() => onNavigateTab('my-videos')}
                className="text-xs font-bold text-[#168BE8] hover:underline"
              >
                View all drafts
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {draftVideos.map((draft) => (
                <div 
                  key={draft.id}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-3 shadow-xs"
                >
                  <div className="flex gap-3 items-start">
                    <img
                      src={draft.thumbnail || draft.thumbnailUrl || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=400&auto=format&fit=crop&q=80'}
                      alt={draft.title}
                      className="w-24 h-16 rounded-xl object-cover shrink-0 bg-slate-100"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                        {t.statusDraft}
                      </span>
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate mt-1">
                        {draft.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                        {draft.description || 'No description provided.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onStartEditVideo(draft)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t.actionEdit}</span>
                      </button>
                      <button
                        onClick={() => handleDeleteVideo(draft.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title={t.actionDelete}
                        aria-label={t.actionDelete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      onClick={() => handlePublishDraft(draft.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t.actionPublish}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. Recent Uploads & Management Table */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <VideoIcon className="w-5 h-5 text-[#168BE8]" />
              <span>{t.recentUploads}</span>
            </h2>

            <button
              onClick={() => onNavigateTab('my-videos')}
              className="text-xs font-bold text-[#168BE8] hover:underline flex items-center gap-1"
            >
              <span>{t.actionManageVideos}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentUploads.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <VideoIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="font-bold text-base text-slate-800 dark:text-slate-200">
                {t.noVideosYet}
              </h3>
              <button
                type="button"
                onClick={handleUploadClick}
                className="mt-4 px-5 py-2.5 rounded-xl bg-[#168BE8] hover:bg-[#1377c8] text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-all"
              >
                <Upload className="w-4 h-4" />
                <span>{t.actionUpload}</span>
              </button>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-500 font-semibold">
                      <th className="py-3 px-4">Video</th>
                      <th className="py-3 px-4">Visibility</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Views</th>
                      <th className="py-3 px-4 text-right">Likes</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {recentUploads.map((v) => {
                      const isDraft = v.status === 'draft';
                      const isRemoved = v.moderationStatus === 'removed';
                      return (
                        <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="relative w-16 h-10 rounded-lg overflow-hidden shrink-0 bg-slate-100">
                                <img
                                  src={v.thumbnail || v.thumbnailUrl || ''}
                                  alt={v.title}
                                  className="w-full h-full object-cover"
                                />
                                {v.duration && (
                                  <span className="absolute bottom-0.5 right-0.5 bg-black/80 text-white font-mono text-[9px] px-1 rounded">
                                    {v.duration}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 max-w-xs">
                                <p className="font-bold text-slate-900 dark:text-white truncate">
                                  {v.title}
                                </p>
                                <span className="text-[11px] text-slate-400">
                                  {v.category} · {v.uploadDate}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium capitalize">
                              {v.visibility === 'public' && <Globe className="w-3.5 h-3.5 text-emerald-500" />}
                              {v.visibility === 'unlisted' && <EyeOff className="w-3.5 h-3.5 text-amber-500" />}
                              {v.visibility === 'private' && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                              <span>{v.visibility}</span>
                            </span>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            {isRemoved ? (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 text-[10px] font-bold">
                                {t.statusRemoved}
                              </span>
                            ) : isDraft ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 text-[10px] font-bold">
                                {t.statusDraft}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 text-[10px] font-bold">
                                {t.statusPublished}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {v.views.toLocaleString()}
                          </td>

                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {v.likes.toLocaleString()}
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {!isDraft && !isRemoved && (
                                <button
                                  onClick={() => onWatchVideo(v)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-[#168BE8] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                  title="Watch Video"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => onStartEditVideo(v)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                title={t.actionEdit}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteVideo(v.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                title={t.actionDelete}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

          </div>
        )}

        {/* 2. Channel Analytics Tab */}
        {studioTab === 'analytics' && (
          <ChannelAnalyticsTab onWatchVideo={onWatchVideo} />
        )}

        {/* 3. Subscribers Tab */}
        {studioTab === 'subscribers' && (
          <SubscribersTab onViewChannel={(handle) => onNavigateTab('channel', handle)} />
        )}

        {/* 4. Channel Settings Tab */}
        {studioTab === 'settings' && (
          <ChannelSettingsTab
            user={user}
            onViewChannel={(handle) => onNavigateTab('channel', handle)}
          />
        )}

      </div>

      {/* Quick Draft Modal */}
      {quickDraftOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              {t.actionSaveDraft}
            </h3>
            <p className="text-xs text-slate-500">
              Start working on metadata now. You can upload media and publish whenever you are ready.
            </p>

            <form onSubmit={handleCreateQuickDraft} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {t.videoTitleLabel}
                </label>
                <input
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder={t.videoTitlePlaceholder}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {t.videoDescLabel}
                </label>
                <textarea
                  rows={3}
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  placeholder={t.videoDescPlaceholder}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {t.categoryLabel}
                </label>
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                >
                  <option value="Entertainment">Entertainment</option>
                  <option value="Cinema">Cinema</option>
                  <option value="Music">Music</option>
                  <option value="Technology">Technology</option>
                  <option value="Travel">Travel</option>
                  <option value="Gaming">Gaming</option>
                  <option value="Documentary">Documentary</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setQuickDraftOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 rounded-xl"
                >
                  {t.actionCancel}
                </button>
                <button
                  type="submit"
                  disabled={savingDraft || !draftTitle.trim()}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#168BE8] hover:bg-[#1377c8] disabled:opacity-50 rounded-xl shadow-xs"
                >
                  {savingDraft ? t.loading : t.actionSaveDraft}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
