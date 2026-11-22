import React, { useState, useRef } from 'react';
import { 
  ArrowLeft, 
  Save, 
  Trash2, 
  Upload, 
  Image as ImageIcon, 
  Globe, 
  Lock, 
  EyeOff, 
  AlertTriangle, 
  CheckCircle2, 
  Send, 
  Archive,
  Play,
  X
} from 'lucide-react';
import { Video, VideoVisibility, UserProfile } from '../types';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface EditVideoViewProps {
  video: Video;
  user: UserProfile;
  onNavigateTab: (tab: any) => void;
  onVideoUpdated: (updated: Video) => void;
  onVideoDeleted: (videoId: string) => void;
}

export const EditVideoView: React.FC<EditVideoViewProps> = ({
  video,
  user,
  onNavigateTab,
  onVideoUpdated,
  onVideoDeleted
}) => {
  const { t } = useI18n();

  // Form State
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description || '');
  const [category, setCategory] = useState(video.category || 'Entertainment');
  const [tags, setTags] = useState<string[]>(video.tags || ['CHENLLA']);
  const [tagInput, setTagInput] = useState('');
  const [visibility, setVisibility] = useState<VideoVisibility>(video.visibility || 'public');
  const [thumbnailUrl, setThumbnailUrl] = useState(video.thumbnail || video.thumbnailUrl || '');
  
  // States
  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const thumbInputRef = useRef<HTMLInputElement>(null);

  const isRemoved = video.moderationStatus === 'removed';
  const isDraft = video.status === 'draft';

  const presetThumbnails = [
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80',
  ];

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      const clean = tagInput.trim().replace(/^#/, '');
      if (!tags.includes(clean)) {
        setTags([...tags, clean]);
      }
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const handleCustomThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    
    setUploadingThumb(true);
    setErrorMsg(null);
    try {
      const res = await api.uploadThumbnail(video.id, file);
      setThumbnailUrl(res.thumbnailUrl);
      onVideoUpdated(res.video);
      setSuccessMsg('Thumbnail updated successfully');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to upload thumbnail');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSaveChanges = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Title cannot be empty');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const updated = await api.editVideo(video.id, {
        title: title.trim(),
        description: description.trim(),
        category,
        tags,
        visibility: isRemoved ? 'private' : visibility,
        thumbnail: thumbnailUrl,
        thumbnailUrl
      });
      onVideoUpdated(updated);
      setSuccessMsg(t.savedSuccess);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (isRemoved) {
      setErrorMsg('This video was removed by platform moderation and cannot be published.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.publishVideo(video.id);
      onVideoUpdated(updated);
      setSuccessMsg(t.publishedSuccess);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to publish video');
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublish = async () => {
    if (!window.confirm(t.unpublishConfirm)) return;
    setSaving(true);
    try {
      const updated = await api.unpublishVideo(video.id);
      onVideoUpdated(updated);
      setSuccessMsg('Video moved to drafts');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to unpublish video');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await api.deleteVideo(video.id);
      onVideoDeleted(video.id);
      onNavigateTab('my-videos');
    } catch (err: any) {
      alert(err.message || 'Failed to delete video');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 py-8 sm:py-12 text-slate-900 dark:text-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

        {/* Top Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigateTab('my-videos')}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Back to My Videos"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight">
                  Edit Video Details
                </h1>
                {isDraft ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800">
                    Draft
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800">
                    Published
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Update metadata, replace thumbnail, or adjust video privacy settings.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDelete}
              className="p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/40 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              title={t.actionDelete}
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveChanges()}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#168BE8] hover:bg-[#1377c8] text-white font-bold text-xs shadow-md shadow-blue-500/20 active:scale-95 transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? t.loading : t.actionUpdateVideo}</span>
            </button>
          </div>
        </div>

        {/* Success toast */}
        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Error toast */}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm font-semibold flex items-center gap-2 animate-in fade-in">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Moderation Restriction Notice */}
        {isRemoved && (
          <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-sm text-rose-900 dark:text-rose-200">
                Content Removed by Moderation
              </h4>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5 leading-relaxed">
                This video was flagged and removed by platform administrators. It cannot be published or set to public visibility. You can keep it as a private record or delete it.
              </p>
            </div>
          </div>
        )}

        {/* Main Grid: Form + Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Form: 7 cols */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Title */}
            <div className="space-y-1.5">
              <label htmlFor="edit-title" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.videoTitleLabel}
              </label>
              <input
                id="edit-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label htmlFor="edit-desc" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.videoDescLabel}
              </label>
              <textarea
                id="edit-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            {/* Category & Visibility Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="edit-category" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.categoryLabel}
                </label>
                <select
                  id="edit-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                >
                  <option value="Entertainment">Entertainment</option>
                  <option value="Cinema">Cinema</option>
                  <option value="Music">Music</option>
                  <option value="Technology">Technology</option>
                  <option value="Travel">Travel</option>
                  <option value="Gaming">Gaming</option>
                  <option value="Documentary">Documentary</option>
                  <option value="Education">Education</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-visibility" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.visibilityLabel}
                </label>
                <select
                  id="edit-visibility"
                  disabled={isRemoved}
                  value={isRemoved ? 'private' : visibility}
                  onChange={(e) => setVisibility(e.target.value as VideoVisibility)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#168BE8] disabled:opacity-50"
                >
                  <option value="public">{t.visibilityPublic}</option>
                  <option value="unlisted">{t.visibilityUnlisted}</option>
                  <option value="private">{t.visibilityPrivate}</option>
                </select>
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-1.5">
              <label htmlFor="edit-tag-input" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.tagsLabel}
              </label>
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 min-h-12 items-center">
                {tags.map((tag) => (
                  <span 
                    key={tag} 
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium"
                  >
                    #{tag}
                    <button 
                      type="button" 
                      onClick={() => handleRemoveTag(tag)}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  id="edit-tag-input"
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleAddTag}
                  placeholder={t.tagsPlaceholder}
                  className="flex-1 min-w-32 bg-transparent text-xs text-slate-900 dark:text-white focus:outline-none px-2"
                />
              </div>
            </div>

            {/* Thumbnail Selection & Upload */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.thumbnailLabel}
                </label>
                <button
                  type="button"
                  disabled={uploadingThumb}
                  onClick={() => thumbInputRef.current?.click()}
                  className="text-xs font-bold text-[#168BE8] hover:underline flex items-center gap-1"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{uploadingThumb ? 'Uploading...' : t.thumbnailUpload}</span>
                </button>
                <input
                  ref={thumbInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleCustomThumbnailUpload}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {presetThumbnails.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setThumbnailUrl(preset)}
                    className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all ${
                      thumbnailUrl === preset
                        ? 'border-[#168BE8] ring-2 ring-blue-500/20 scale-105'
                        : 'border-transparent hover:border-slate-300 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img src={preset} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Right Column: Video Preview & Status Controls */}
          <div className="lg:col-span-5 space-y-6">
            <div className="sticky top-24 space-y-5 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Play className="w-4 h-4 text-[#168BE8]" />
                  <span>{t.videoPreview}</span>
                </h3>
                <span className="text-[10px] font-mono text-slate-400">
                  ID: {video.id}
                </span>
              </div>

              {/* Video Player or Thumbnail */}
              <div className="relative aspect-video bg-black rounded-2xl overflow-hidden shadow-inner">
                {video.videoUrl ? (
                  <video
                    src={video.videoUrl}
                    controls
                    poster={thumbnailUrl}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <img
                    src={thumbnailUrl}
                    alt={title}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              {/* Preview info */}
              <div className="space-y-1 text-xs">
                <h4 className="font-bold text-slate-900 dark:text-white line-clamp-2">
                  {title || 'Untitled Video'}
                </h4>
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span>{category}</span>
                  <span>·</span>
                  <span className="capitalize">{visibility}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{video.views.toLocaleString()} views</span>
                </div>
              </div>

              {/* Pipeline Actions: Publish / Unpublish */}
              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {isDraft && !isRemoved && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handlePublish}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>{t.actionPublishDraft}</span>
                  </button>
                )}

                {!isDraft && !isRemoved && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleUnpublish}
                    className="w-full py-2.5 rounded-xl border border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold text-xs transition-colors flex items-center justify-center gap-2"
                  >
                    <Archive className="w-4 h-4" />
                    <span>{t.actionUnpublish}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigateTab('my-videos')}
                  className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold transition-colors"
                >
                  {t.actionBack}
                </button>
              </div>

            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
