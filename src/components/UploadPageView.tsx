import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  Film, 
  Image as ImageIcon, 
  CheckCircle2, 
  AlertCircle, 
  Lock, 
  Globe, 
  EyeOff, 
  ArrowLeft,
  Sparkles,
  X,
  Play,
  FileText,
  RotateCcw
} from 'lucide-react';
import { Video, VideoVisibility, UserProfile } from '../types';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface UploadPageViewProps {
  user: UserProfile;
  onVideoPublished: (video: Video) => void;
  onNavigateTab: (tab: any) => void;
  initialFile?: File | null;
}

export const UploadPageView: React.FC<UploadPageViewProps> = ({
  user,
  onVideoPublished,
  onNavigateTab,
  initialFile
}) => {
  const { t } = useI18n();

  // File state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string>('');
  const [customThumbnailFile, setCustomThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string>(
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80'
  );
  const [selectedPresetThumbnail, setSelectedPresetThumbnail] = useState<string>(
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80'
  );

  // Form Fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(['CHENLLA', 'Creator', '4K']);
  const [visibility, setVisibility] = useState<VideoVisibility>('public');

  // Upload Progress & Stages
  const [stage, setStage] = useState<'idle' | 'preparing' | 'uploading' | 'processing' | 'ready' | 'failed'>('idle');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmittingDraft, setIsSubmittingDraft] = useState(false);

  // Drag and drop ref
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const presetThumbnails = [
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80',
  ];

  // Drag handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleValidateAndSetVideo(e.dataTransfer.files[0]);
    }
  };

  const handleValidateAndSetVideo = (file: File) => {
    setUploadError(null);

    // Validate size: 500MB
    const MAX_SIZE = 500 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setUploadError('Video file exceeds maximum allowed size of 500 MB.');
      return;
    }

    // Validate format
    const allowed = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', 'video/ogg'];
    const ext = file.name.split('.').pop()?.toLowerCase();
    const validExts = ['mp4', 'webm', 'mov', 'mkv'];

    if (!allowed.includes(file.type) && (!ext || !validExts.includes(ext))) {
      setUploadError('Unsupported video format. Please upload MP4, WebM, MOV, or MKV.');
      return;
    }

    setSelectedFile(file);
    const preview = URL.createObjectURL(file);
    setVideoPreviewUrl(preview);

    if (!title) {
      const generatedTitle = file.name
        .replace(/\.[^/.]+$/, '')
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());
      setTitle(generatedTitle);
    }
  };

  useEffect(() => {
    if (initialFile) {
      handleValidateAndSetVideo(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
    };
  }, [videoPreviewUrl]);

  const handleThumbnailFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        alert('Please select a JPG, PNG, WEBP, or GIF image for thumbnail.');
        return;
      }
      setCustomThumbnailFile(file);
      const url = URL.createObjectURL(file);
      setThumbnailPreviewUrl(url);
    }
  };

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

  // Upload or Save Draft Execution
  const executeUploadWorkflow = async (asDraft: boolean = false) => {
    if (!title.trim()) {
      setUploadError('Video title is required.');
      return;
    }

    setUploadError(null);
    setStage('preparing');
    setProgressPercent(5);
    setIsSubmittingDraft(asDraft);

    try {
      const formData = new FormData();

      if (selectedFile) {
        formData.append('video', selectedFile);
      } else {
        // Fallback demo container if user wants to create draft/item without file
        const dummyBlob = new Blob(['CHENLLA_DEMO_CONTAINER'], { type: 'video/mp4' });
        const fallback = new File([dummyBlob], 'chenlla_upload.mp4', { type: 'video/mp4' });
        formData.append('video', fallback);
      }

      if (customThumbnailFile) {
        formData.append('thumbnail', customThumbnailFile);
      } else {
        formData.append('presetThumbnail', selectedPresetThumbnail);
      }

      formData.append('title', title.trim());
      formData.append('description', description.trim() || 'Uploaded to CHENLLA.');
      formData.append('category', category);
      formData.append('tags', JSON.stringify(tags));
      formData.append('visibility', visibility);
      formData.append('status', asDraft ? 'draft' : 'published');
      formData.append('isDraft', asDraft ? 'true' : 'false');

      setStage('uploading');

      const res = await api.uploadVideo(formData, (percent) => {
        setProgressPercent(percent);
        if (percent >= 98) {
          setStage('processing');
        }
      });

      setProgressPercent(100);
      setStage('ready');

      setTimeout(() => {
        onVideoPublished(res.video);
        onNavigateTab(asDraft ? 'creator-studio' : 'watch');
      }, 700);

    } catch (err: any) {
      console.error('[Upload Pipeline Failed]', err);
      setStage('failed');
      setUploadError(err.message || t.uploadFailed);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 py-8 sm:py-12 text-slate-900 dark:text-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Top Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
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
                {t.uploadTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {t.uploadSubtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Error notification */}
        {uploadError && (
          <div role="alert" className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs sm:text-sm font-semibold flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{uploadError}</span>
            </div>
            {stage === 'failed' && (
              <button
                onClick={() => executeUploadWorkflow(isSubmittingDraft)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 flex items-center gap-1 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.actionRetry}</span>
              </button>
            )}
          </div>
        )}

        {/* Progress Card during active upload */}
        {(stage === 'preparing' || stage === 'uploading' || stage === 'processing' || stage === 'ready') && (
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-3 animate-in fade-in">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-2">
                {stage === 'ready' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#168BE8] animate-spin" />
                )}
                <span>
                  {stage === 'preparing' && t.stagePreparing}
                  {stage === 'uploading' && `${t.stageUploading} (${progressPercent}%)`}
                  {stage === 'processing' && t.stageProcessing}
                  {stage === 'ready' && t.stageReady}
                </span>
              </span>
              <span className="font-mono tabular-nums">{progressPercent}%</span>
            </div>

            <div 
              role="progressbar" 
              aria-valuenow={progressPercent} 
              aria-valuemin={0} 
              aria-valuemax={100}
              className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
            >
              <div 
                className="h-full bg-gradient-to-r from-[#168BE8] to-[#7C3AED] transition-all duration-300 rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* STEP 1: Video File Selection */}
        {!selectedFile ? (
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-10 sm:p-16 text-center cursor-pointer transition-all duration-200 ${
              dragActive
                ? 'border-[#168BE8] bg-sky-50 dark:bg-sky-950/30 scale-[1.01]'
                : 'border-slate-300 dark:border-slate-700 hover:border-[#168BE8] bg-white dark:bg-slate-900 hover:bg-sky-50/20'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={(e) => e.target.files?.[0] && handleValidateAndSetVideo(e.target.files[0])}
              className="hidden"
            />

            <div className="w-20 h-20 rounded-full bg-slate-100 dark:bg-slate-800 text-[#168BE8] flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform shadow-xs">
              <Film className="w-10 h-10" />
            </div>

            <h3 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
              {t.dragDropTitle}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t.dragDropSubtitle}
            </p>
            <div className="inline-block mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-500">
              {t.supportedFormats}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Metadata Fields */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Selected File Banner */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#168BE8]/10 text-[#168BE8] flex items-center justify-center shrink-0">
                    <Film className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono tabular-nums">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · {selectedFile.type || 'video'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setVideoPreviewUrl('');
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold"
                  title="Change Video"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Title input */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label htmlFor="upload-title" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {t.videoTitleLabel}
                  </label>
                  <span className="text-[11px] text-slate-400">{title.length}/100</span>
                </div>
                <input
                  id="upload-title"
                  type="text"
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.videoTitlePlaceholder}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </div>

              {/* Description input */}
              <div className="space-y-1.5">
                <label htmlFor="upload-desc" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.videoDescLabel}
                </label>
                <textarea
                  id="upload-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.videoDescPlaceholder}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </div>

              {/* Category & Visibility Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="upload-category" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {t.categoryLabel}
                  </label>
                  <select
                    id="upload-category"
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
                  <label htmlFor="upload-visibility" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {t.visibilityLabel}
                  </label>
                  <select
                    id="upload-visibility"
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as VideoVisibility)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                  >
                    <option value="public">{t.visibilityPublic}</option>
                    <option value="unlisted">{t.visibilityUnlisted}</option>
                    <option value="private">{t.visibilityPrivate}</option>
                  </select>
                </div>
              </div>

              {/* Tags Input */}
              <div className="space-y-1.5">
                <label htmlFor="upload-tag-input" className="text-xs font-bold text-slate-700 dark:text-slate-300">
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
                        aria-label={`Remove tag ${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    id="upload-tag-input"
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleAddTag}
                    placeholder={t.tagsPlaceholder}
                    className="flex-1 min-w-32 bg-transparent text-xs text-slate-900 dark:text-white focus:outline-none px-2"
                  />
                </div>
              </div>

              {/* Thumbnail Selection */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {t.thumbnailLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => thumbInputRef.current?.click()}
                    className="text-xs font-bold text-[#168BE8] hover:underline flex items-center gap-1"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{t.thumbnailUpload}</span>
                  </button>
                  <input
                    ref={thumbInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleThumbnailFileSelect}
                    className="hidden"
                  />
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {presetThumbnails.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCustomThumbnailFile(null);
                        setSelectedPresetThumbnail(preset);
                        setThumbnailPreviewUrl(preset);
                      }}
                      className={`relative aspect-video rounded-lg overflow-hidden border-2 transition-all ${
                        !customThumbnailFile && selectedPresetThumbnail === preset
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

            {/* Right Column: Complete Video Preview (Requirement 8) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="sticky top-24 space-y-5 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <Play className="w-4 h-4 text-[#168BE8]" />
                    <span>{t.videoPreview}</span>
                  </h3>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {t.previewNote}
                  </span>
                </div>

                {/* Video Player */}
                <div className="relative aspect-video bg-black rounded-2xl overflow-hidden shadow-inner">
                  {videoPreviewUrl ? (
                    <video
                      src={videoPreviewUrl}
                      controls
                      poster={thumbnailPreviewUrl}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <img
                      src={thumbnailPreviewUrl}
                      alt="Thumbnail Preview"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                {/* Preview Metadata Card */}
                <div className="space-y-2 pt-1 text-xs">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-tight">
                    {title || 'Untitled Video'}
                  </h4>

                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{category}</span>
                    <span>·</span>
                    <span className="capitalize">{visibility}</span>
                    <span>·</span>
                    <span>4K Ultra HD</span>
                  </div>

                  <p className="text-slate-600 dark:text-slate-400 text-xs line-clamp-3 leading-relaxed">
                    {description || 'No description provided.'}
                  </p>

                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {tags.slice(0, 4).map(t => (
                        <span key={t} className="text-[10px] text-[#168BE8] font-medium">#{t}</span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions: Save Draft vs Publish */}
                <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={stage === 'uploading' || stage === 'processing'}
                    onClick={() => executeUploadWorkflow(false)}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1377c8] hover:to-[#6b31ce] text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-500/20 active:scale-98 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{t.actionPublish}</span>
                  </button>

                  <button
                    type="button"
                    disabled={stage === 'uploading' || stage === 'processing'}
                    onClick={() => executeUploadWorkflow(true)}
                    className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4 text-slate-400" />
                    <span>{t.actionSaveAsDraft}</span>
                  </button>
                </div>

              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
