import React, { useState, useEffect, useRef } from 'react';
import { 
  Video as VideoIcon, 
  Search, 
  Upload, 
  Filter, 
  Edit3, 
  Trash2, 
  Play, 
  Globe, 
  Lock, 
  EyeOff, 
  AlertTriangle, 
  CheckCircle2, 
  Send, 
  FileText, 
  Archive,
  ArrowLeft
} from 'lucide-react';
import { Video, UserProfile } from '../types';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface MyVideosViewProps {
  user: UserProfile;
  onNavigateTab: (tab: any) => void;
  onOpenUpload: (initialFile?: File) => void;
  onWatchVideo: (video: Video) => void;
  onStartEditVideo: (video: Video) => void;
  onVideoDeleted?: (videoId: string) => void;
}

export const MyVideosView: React.FC<MyVideosViewProps> = ({
  user,
  onNavigateTab,
  onOpenUpload,
  onWatchVideo,
  onStartEditVideo,
  onVideoDeleted
}) => {
  const { t } = useI18n();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<'all' | 'published' | 'drafts' | 'removed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const handleUploadClick = () => {
    if (!api.getToken() && (!user || user.id === 'user-guest' || !user.email)) {
      onOpenUpload();
      return;
    }
    if (user && user.role !== 'creator' && user.role !== 'admin') {
      showNotice('Creator permissions required to upload videos.');
      return;
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    } else {
      onOpenUpload();
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(file.name);
    if (!isVideo) {
      showNotice('Please select a valid video file (MP4, WebM, MOV).');
      return;
    }
    onOpenUpload(file);
  };

  const fetchVideos = async () => {
    setLoading(true);
    try {
      const data = await api.getCreatorDashboard();
      setVideos(data.videos || []);
    } catch (err: any) {
      console.error('[MyVideos] Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, [user.id]);

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handlePublishDraft = async (id: string) => {
    try {
      await api.publishVideo(id);
      showNotice(t.publishedSuccess);
      fetchVideos();
    } catch (err: any) {
      alert(err.message || 'Failed to publish draft');
    }
  };

  const handleUnpublishVideo = async (id: string) => {
    if (!window.confirm(t.unpublishConfirm)) return;
    try {
      await api.unpublishVideo(id);
      showNotice('Video moved to drafts');
      fetchVideos();
    } catch (err: any) {
      alert(err.message || 'Failed to move video to drafts');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await api.deleteVideo(id);
      showNotice(t.deletedSuccess);
      if (onVideoDeleted) onVideoDeleted(id);
      fetchVideos();
    } catch (err: any) {
      alert(err.message || 'Failed to delete video');
    }
  };

  // Filter videos
  const filteredVideos = videos.filter((v) => {
    // 1. Tab filter
    if (filterTab === 'published') {
      if (v.status === 'draft' || v.moderationStatus === 'removed') return false;
    } else if (filterTab === 'drafts') {
      if (v.status !== 'draft') return false;
    } else if (filterTab === 'removed') {
      if (v.moderationStatus !== 'removed' && v.moderationStatus !== 'restricted') return false;
    }

    // 2. Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = v.title.toLowerCase().includes(q);
      const matchCat = v.category.toLowerCase().includes(q);
      const matchTags = v.tags.some(tag => tag.toLowerCase().includes(q));
      if (!matchTitle && !matchCat && !matchTags) return false;
    }

    return true;
  });

  const publishedCount = videos.filter(v => (v.status === 'published' || !v.status) && v.moderationStatus !== 'removed').length;
  const draftsCount = videos.filter(v => v.status === 'draft').length;
  const removedCount = videos.filter(v => v.moderationStatus === 'removed' || v.moderationStatus === 'restricted').length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 py-6 sm:py-10 text-slate-900 dark:text-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">

        {/* Action toast */}
        {actionNotice && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}

        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigateTab('creator-studio')}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Back to Studio"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight">
                {t.navMyVideos}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Manage, edit, publish, and inspect all content uploaded to your channel.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileInputChange}
            className="hidden"
            id="my-videos-file-input"
            aria-label="Upload video file"
          />

          <button
            type="button"
            onClick={handleUploadClick}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1377c8] hover:to-[#6b31ce] text-white text-xs font-bold shadow-md shadow-blue-500/20 active:scale-95 transition-all self-start sm:self-auto cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{t.actionUpload}</span>
          </button>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          
          {/* Segmented Filter Buttons */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl overflow-x-auto max-w-full">
            <button
              onClick={() => setFilterTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                filterTab === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({videos.length})
            </button>

            <button
              onClick={() => setFilterTab('published')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                filterTab === 'published'
                  ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.publishedVideos} ({publishedCount})
            </button>

            <button
              onClick={() => setFilterTab('drafts')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                filterTab === 'drafts'
                  ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.draftVideos} ({draftsCount})
            </button>

            <button
              onClick={() => setFilterTab('removed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                filterTab === 'removed'
                  ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.removedVideos} ({removedCount})
            </button>
          </div>

          {/* Search Field */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your videos..."
              className="w-full pl-10 pr-4 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
            />
          </div>

        </div>

        {/* Video Table */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-8 h-8 rounded-full border-2 border-[#168BE8] border-t-transparent animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-400">{t.loading}</p>
          </div>
        ) : filteredVideos.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <VideoIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="font-bold text-sm text-slate-700 dark:text-slate-300">
              {t.emptySearch}
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-slate-500 font-semibold">
                    <th className="py-3 px-4">Video</th>
                    <th className="py-3 px-4">Visibility</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Views</th>
                    <th className="py-3 px-4 text-right">Likes</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredVideos.map((v) => {
                    const isDraft = v.status === 'draft';
                    const isRemoved = v.moderationStatus === 'removed' || v.moderationStatus === 'restricted';
                    return (
                      <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-20 h-12 rounded-lg overflow-hidden shrink-0 bg-slate-100">
                              <img
                                src={v.thumbnail || v.thumbnailUrl || ''}
                                alt={v.title}
                                className="w-full h-full object-cover"
                              />
                              {v.duration && (
                                <span className="absolute bottom-1 right-1 bg-black/80 text-white font-mono text-[9px] px-1 rounded">
                                  {v.duration}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 max-w-sm">
                              <p className="font-bold text-slate-900 dark:text-white truncate">
                                {v.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {v.description || 'No description'}
                              </p>
                              <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1">
                                <span>{v.category}</span>
                                <span>·</span>
                                <span>{v.uploadDate}</span>
                              </div>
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
                                title={t.actionViewOnSite}
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {isDraft && !isRemoved && (
                              <button
                                onClick={() => handlePublishDraft(v.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition-colors"
                                title={t.actionPublishDraft}
                              >
                                <Send className="w-3 h-3" />
                                <span>{t.actionPublish}</span>
                              </button>
                            )}

                            {!isDraft && !isRemoved && (
                              <button
                                onClick={() => handleUnpublishVideo(v.id)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                title={t.actionUnpublish}
                              >
                                <Archive className="w-3.5 h-3.5" />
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
                              onClick={() => handleDelete(v.id)}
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

      </div>
    </div>
  );
};
