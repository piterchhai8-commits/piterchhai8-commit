import React, { useState, useEffect } from 'react';
import { 
  FolderHeart, 
  Play, 
  Shuffle, 
  Share2, 
  Trash2, 
  Edit3, 
  ArrowLeft, 
  Clock, 
  Eye, 
  ChevronUp, 
  ChevronDown, 
  Lock, 
  Globe, 
  Link as LinkIcon,
  Check,
  AlertTriangle,
  Sparkles,
  User
} from 'lucide-react';
import { Playlist, Video, UserProfile } from '../types';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface PlaylistViewProps {
  playlistId: string;
  currentUser: UserProfile;
  onWatchVideo: (video: Video) => void;
  onBack: () => void;
  onCreatorClick?: (creatorIdOrHandle: string) => void;
  onOpenUserProfile?: (handleOrId: string) => void;
}

export const PlaylistView: React.FC<PlaylistViewProps> = ({
  playlistId,
  currentUser,
  onWatchVideo,
  onBack,
  onCreatorClick,
  onOpenUserProfile
}) => {
  const { t } = useI18n();
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit Modal State
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editVisibility, setEditVisibility] = useState<'public' | 'unlisted' | 'private'>('public');
  const [savingEdit, setSavingEdit] = useState(false);

  // Share Toast
  const [copiedShare, setCopiedShare] = useState(false);

  const fetchPlaylist = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPlaylist(playlistId);
      setPlaylist(data);
      setEditTitle(data.title);
      setEditDesc(data.description || '');
      setEditVisibility(data.visibility || (data.isPrivate ? 'private' : 'public'));
    } catch (err: any) {
      setError(err.message || 'Playlist not found or is private');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlaylist();
  }, [playlistId]);

  const isOwner = playlist && currentUser?.id && playlist.userId === currentUser.id;

  const handlePlayAll = () => {
    if (playlist && playlist.videos && playlist.videos.length > 0) {
      onWatchVideo(playlist.videos[0]);
    }
  };

  const handleShuffle = () => {
    if (playlist && playlist.videos && playlist.videos.length > 0) {
      const randomIndex = Math.floor(Math.random() * playlist.videos.length);
      onWatchVideo(playlist.videos[randomIndex]);
    }
  };

  const handleShare = () => {
    const url = window.location.origin + `?playlist=${playlistId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    }).catch(() => {});
  };

  const handleSaveEdit = async () => {
    if (!editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const updated = await api.updatePlaylist(playlistId, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        visibility: editVisibility,
        isPrivate: editVisibility === 'private'
      });
      setPlaylist(updated);
      setIsEditing(false);
    } catch (err: any) {
      alert(err.message || 'Failed to update playlist');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePlaylist = async () => {
    if (!window.confirm('Are you sure you want to delete this playlist? This cannot be undone.')) return;
    try {
      await api.deletePlaylist(playlistId);
      onBack();
    } catch (err: any) {
      alert(err.message || 'Failed to delete playlist');
    }
  };

  const handleRemoveVideo = async (videoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.removeVideoFromPlaylist(playlistId, videoId);
      setPlaylist(prev => {
        if (!prev) return null;
        const newVids = prev.videos.filter(v => v.id !== videoId);
        return {
          ...prev,
          videoCount: newVids.length,
          videos: newVids
        };
      });
    } catch (err: any) {
      alert(err.message || 'Failed to remove video');
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down', e: React.MouseEvent) => {
    e.stopPropagation();
    if (!playlist || !playlist.videos) return;
    const newVideos = [...playlist.videos];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newVideos.length) return;

    const temp = newVideos[index];
    newVideos[index] = newVideos[targetIndex];
    newVideos[targetIndex] = temp;

    const newIds = newVideos.map(v => v.id);
    setPlaylist({ ...playlist, videos: newVideos });

    try {
      await api.reorderPlaylistVideos(playlistId, newIds);
    } catch (err: any) {
      // Revert if failed
      fetchPlaylist();
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center py-20">
        <div className="w-12 h-12 border-4 border-[#168BE8] border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-sm font-medium text-slate-500">Loading playlist...</p>
      </div>
    );
  }

  if (error || !playlist) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Playlist Unavailable</h2>
        <p className="text-slate-500 mb-6">{error || 'This playlist is private or does not exist.'}</p>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go Back</span>
        </button>
      </div>
    );
  }

  const visibility = playlist.visibility || (playlist.isPrivate ? 'private' : 'public');

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Back navigation */}
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Library</span>
        </button>

        {/* Hero Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10 items-start">
          
          {/* Left: Thumbnail & Representative Image */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-inner">
              <img
                src={playlist.thumbnail || playlist.videos[0]?.thumbnail || 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80'}
                alt={playlist.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end p-4">
                <div className="text-white">
                  <span className="text-xs font-bold tracking-wider uppercase opacity-80">Playlist</span>
                  <p className="text-sm font-semibold">{playlist.videoCount} videos</p>
                </div>
              </div>
            </div>

            {/* Play controls */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handlePlayAll}
                disabled={playlist.videoCount === 0}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#168BE8] hover:bg-[#1375c5] text-white font-bold text-sm shadow-md shadow-blue-500/20 active:scale-98 transition-all disabled:opacity-50 disabled:pointer-events-none"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{t.playAllBtn}</span>
              </button>
              <button
                onClick={handleShuffle}
                disabled={playlist.videoCount === 0}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition-all disabled:opacity-50 disabled:pointer-events-none"
              >
                <Shuffle className="w-4 h-4" />
                <span>{t.shufflePlayBtn}</span>
              </button>
            </div>

            {/* Actions: Share & Owner Controls */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 py-2 px-3 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium transition-colors"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-600 font-bold">Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>{t.sharePlaylistBtn}</span>
                  </>
                )}
              </button>

              {isOwner && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsEditing(true)}
                    className="flex items-center gap-1 py-1.5 px-3 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={handleDeletePlaylist}
                    className="flex items-center gap-1 py-1.5 px-3 rounded-lg text-rose-600 hover:bg-rose-50 font-medium transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Playlist Metadata */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm space-y-4">
            
            {/* Header info */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                {visibility === 'public' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Public</span>
                  </span>
                ) : visibility === 'unlisted' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>Unlisted</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Private</span>
                  </span>
                )}
                <span className="text-slate-300">·</span>
                <span className="text-xs text-slate-500 font-medium">{playlist.videoCount} videos</span>
              </div>

              <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900 tracking-tight">
                {playlist.title}
              </h1>

              {playlist.description && (
                <p className="mt-2 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {playlist.description}
                </p>
              )}
            </div>

            {/* Creator / Owner Row */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden ring-2 ring-slate-100">
                  <User className="w-5 h-5 text-slate-400" />
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-medium">Curated by</p>
                  <p className="text-sm font-bold text-slate-900">
                    {playlist.ownerName || 'CHENLLA Member'}
                  </p>
                </div>
              </div>

              <div className="text-right text-xs text-slate-400 font-medium">
                Created {new Date(playlist.createdAt).toLocaleDateString()}
              </div>
            </div>

          </div>
        </div>

        {/* Video List Section */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-slate-900">Videos ({playlist.videoCount})</h2>
            {isOwner && (
              <span className="text-xs text-slate-400 font-medium">
                Use arrows to reorder playlist sequence
              </span>
            )}
          </div>

          {playlist.videos.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <FolderHeart className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-slate-800 text-base mb-1">{t.emptyPlaylistsText}</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Add videos to this playlist while watching or exploring CHENLLA.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {playlist.videos.map((vid, idx) => (
                <div
                  key={vid.id}
                  onClick={() => onWatchVideo(vid)}
                  className="flex items-center gap-4 p-4 hover:bg-slate-50 cursor-pointer transition-colors group"
                >
                  {/* Sequence Number */}
                  <span className="w-6 text-center text-xs font-bold text-slate-400 group-hover:text-slate-900">
                    {idx + 1}
                  </span>

                  {/* Thumbnail */}
                  <div className="relative w-36 aspect-video rounded-xl overflow-hidden bg-slate-900 shrink-0">
                    <img
                      src={vid.thumbnail}
                      alt={vid.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-bold text-white">
                      {vid.duration}
                    </div>
                  </div>

                  {/* Video Metadata */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-sm text-slate-900 truncate group-hover:text-[#168BE8] transition-colors">
                      {vid.title}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                      <span className="font-medium hover:text-slate-900" onClick={(e) => {
                        e.stopPropagation();
                        if (onCreatorClick) onCreatorClick(vid.creator.handle || vid.creator.id);
                      }}>
                        {vid.creator.name}
                      </span>
                      <span>·</span>
                      <span>{vid.views.toLocaleString()} views</span>
                    </div>
                  </div>

                  {/* Owner Controls: Reorder & Remove */}
                  {isOwner && (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={(e) => handleMove(idx, 'up', e)}
                        disabled={idx === 0}
                        title="Move Up"
                        className="p-2 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-20 disabled:pointer-events-none"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => handleMove(idx, 'down', e)}
                        disabled={idx === playlist.videos.length - 1}
                        title="Move Down"
                        className="p-2 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-20 disabled:pointer-events-none"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => handleRemoveVideo(vid.id, e)}
                        title="Remove from playlist"
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <Play className="w-4 h-4 text-slate-300 group-hover:text-[#168BE8] shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Edit Playlist Modal */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-4">
            <h3 className="font-display font-bold text-xl text-slate-900">Edit Playlist</h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {t.playlistTitleLabel}
              </label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                placeholder="My Favorites"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                {t.playlistDescLabel}
              </label>
              <textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={3}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                placeholder="Add a description for this collection..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Privacy
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['public', 'unlisted', 'private'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setEditVisibility(mode)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold capitalize transition-all ${
                      editVisibility === mode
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
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={savingEdit || !editTitle.trim()}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-[#168BE8] hover:bg-[#1375c5] text-white shadow-sm disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : t.saveChanges}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
