import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Upload,
  Film,
  Image as ImageIcon,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  Lock,
  Globe,
  EyeOff,
  ArrowRight,
  Play,
  Pause,
  Trash2,
  RefreshCw,
  Loader2,
  Smartphone
} from 'lucide-react';
import { Video, VideoVisibility, UserProfile } from '../types';
import { CATEGORIES_DATA } from '../data/mockData';
import { api } from '../services/api';
import {
  GeneratedVideoFrame,
  extractVideoFrameThumbnails,
  formatFileSizeMB,
  formatMediaDuration,
  resolveEffectiveThumbnail,
  revokeGeneratedFrameUrls,
  validateThumbnailFile,
  validateVideoFile
} from '../utils/uploadMedia';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVideoPublished: (newVideo: Video) => void;
  user: UserProfile;
  initialFile?: File | null;
}

const PRESET_THUMBNAILS = [
  'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80'
];

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  onClose,
  onVideoPublished,
  user,
  initialFile,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string>('');
  const [videoPreviewLoading, setVideoPreviewLoading] = useState(false);
  const [videoPreviewError, setVideoPreviewError] = useState<string | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState<number>(0);
  const [videoResolution, setVideoResolution] = useState<string>('');
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);

  // Generated video-frame thumbnails + fallback presets
  const [generatedFrames, setGeneratedFrames] = useState<GeneratedVideoFrame[]>([]);
  const [generatingFrames, setGeneratingFrames] = useState(false);
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const [preferPreset, setPreferPreset] = useState(false);

  // Custom phone/computer thumbnail state
  const [customThumbnailFile, setCustomThumbnailFile] = useState<File | null>(null);
  const [customThumbnailPreviewUrl, setCustomThumbnailPreviewUrl] = useState<string>('');
  const [thumbnailError, setThumbnailError] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(['CHENLLA', 'Creator']);
  const [thumbnailUrl, setThumbnailUrl] = useState<string>(PRESET_THUMBNAILS[0]);
  const [visibility, setVisibility] = useState<VideoVisibility>('public');

  // Upload Progress
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<'idle' | 'uploading' | 'processing' | 'ready'>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const changeVideoInputRef = useRef<HTMLInputElement>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const videoPlayerRef = useRef<HTMLVideoElement>(null);

  const effectiveThumbnail = useMemo(
    () =>
      resolveEffectiveThumbnail({
        customFile: customThumbnailFile,
        customPreviewUrl: customThumbnailPreviewUrl,
        generatedFrames,
        selectedFrameId,
        presetThumbnailUrl: thumbnailUrl,
        preferPreset
      }),
    [
      customThumbnailFile,
      customThumbnailPreviewUrl,
      generatedFrames,
      selectedFrameId,
      thumbnailUrl,
      preferPreset
    ]
  );

  // Auto-populate when pre-selected file is provided
  useEffect(() => {
    if (isOpen && initialFile) {
      const validation = validateVideoFile(initialFile);
      if (!validation.valid) {
        setUploadError(validation.error || 'Unsupported video file.');
        return;
      }
      setUploadError(null);
      setVideoPreviewError(null);
      setVideoPreviewLoading(true);
      setVideoDurationSec(0);
      setVideoResolution('');
      setIsVideoPlaying(false);
      setSelectedFile(initialFile);
      const objectUrl = URL.createObjectURL(initialFile);
      setVideoPreviewUrl(objectUrl);
      setTitle(initialFile.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
    }
  }, [isOpen, initialFile]);

  // Clean up video object URL on change or unmount
  useEffect(() => {
    return () => {
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
    };
  }, [videoPreviewUrl]);

  // Clean up custom thumbnail object URL on change or unmount
  useEffect(() => {
    return () => {
      if (customThumbnailPreviewUrl) {
        URL.revokeObjectURL(customThumbnailPreviewUrl);
      }
    };
  }, [customThumbnailPreviewUrl]);

  // Clean up generated video-frame object URLs on change or unmount
  useEffect(() => {
    return () => {
      revokeGeneratedFrameUrls(generatedFrames);
    };
  }, [generatedFrames]);

  // Extract video-frame thumbnails whenever videoPreviewUrl changes
  useEffect(() => {
    if (!isOpen || !videoPreviewUrl) {
      setGeneratedFrames([]);
      setSelectedFrameId(null);
      setGeneratingFrames(false);
      return;
    }

    const controller = new AbortController();
    setGeneratingFrames(true);

    extractVideoFrameThumbnails(videoPreviewUrl, {
      count: 4,
      signal: controller.signal
    })
      .then((frames) => {
        if (controller.signal.aborted) {
          revokeGeneratedFrameUrls(frames);
          return;
        }
        setGeneratedFrames(frames);
        if (frames.length > 0) {
          setSelectedFrameId(frames[0].id);
          setPreferPreset(false);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setGeneratingFrames(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [isOpen, videoPreviewUrl]);

  // Reset transient preview & object URLs when modal closes
  useEffect(() => {
    if (!isOpen) {
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
      if (customThumbnailPreviewUrl) {
        URL.revokeObjectURL(customThumbnailPreviewUrl);
      }
      revokeGeneratedFrameUrls(generatedFrames);

      setSelectedFile(null);
      setVideoPreviewUrl('');
      setVideoPreviewLoading(false);
      setVideoPreviewError(null);
      setVideoDurationSec(0);
      setVideoResolution('');
      setIsVideoPlaying(false);
      setGeneratedFrames([]);
      setGeneratingFrames(false);
      setSelectedFrameId(null);
      setPreferPreset(false);
      setCustomThumbnailFile(null);
      setCustomThumbnailPreviewUrl('');
      setThumbnailError(null);
      setUploadError(null);
      setUploading(false);
      setProgress(0);
      setStage('idle');
      setTitle('');
      setDescription('');
      setCategory('Entertainment');
      setTagInput('');
      setTags(['CHENLLA', 'Creator']);
      setThumbnailUrl(PRESET_THUMBNAILS[0]);
      setVisibility('public');
    }
  }, [isOpen]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  const handleFile = (file: File) => {
    const validation = validateVideoFile(file);
    if (!validation.valid) {
      setUploadError(validation.error || 'Unsupported video file.');
      return;
    }

    setUploadError(null);
    setVideoPreviewError(null);
    setVideoPreviewLoading(true);
    setVideoDurationSec(0);
    setVideoResolution('');
    setIsVideoPlaying(false);
    setPreferPreset(false);

    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setVideoPreviewUrl(objectUrl);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
    }
  };

  const handleClearVideo = () => {
    setSelectedFile(null);
    setVideoPreviewUrl('');
    setVideoPreviewLoading(false);
    setVideoPreviewError(null);
    setVideoDurationSec(0);
    setVideoResolution('');
    setIsVideoPlaying(false);
    setGeneratedFrames([]);
    setSelectedFrameId(null);
  };

  const togglePlayPreview = () => {
    const videoEl = videoPlayerRef.current;
    if (!videoEl) return;
    if (videoEl.paused || videoEl.ended) {
      videoEl.play().catch(() => {});
    } else {
      videoEl.pause();
    }
  };

  const handleThumbnailSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = validateThumbnailFile(file);
    if (!validation.valid) {
      setThumbnailError(validation.error || 'Invalid thumbnail image.');
      return;
    }

    setThumbnailError(null);
    const objectUrl = URL.createObjectURL(file);
    setCustomThumbnailFile(file);
    setCustomThumbnailPreviewUrl(objectUrl);
    setPreferPreset(false);
  };

  const handleRemoveCustomThumbnail = () => {
    setCustomThumbnailFile(null);
    setCustomThumbnailPreviewUrl('');
    setThumbnailError(null);
    if (generatedFrames.length > 0 && !selectedFrameId) {
      setSelectedFrameId(generatedFrames[0].id);
    }
  };

  const handleSelectGeneratedFrame = (frameId: string) => {
    // Selecting an automatically generated frame switches back from custom thumbnail if desired
    setCustomThumbnailFile(null);
    setCustomThumbnailPreviewUrl('');
    setThumbnailError(null);
    setPreferPreset(false);
    setSelectedFrameId(frameId);
  };

  const handleSelectPresetThumbnail = (thumb: string) => {
    setCustomThumbnailFile(null);
    setCustomThumbnailPreviewUrl('');
    setThumbnailError(null);
    setPreferPreset(true);
    setThumbnailUrl(thumb);
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      if (!tags.includes(tagInput.trim())) {
        setTags([...tags, tagInput.trim()]);
      }
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handlePublish = async (asDraft: boolean = false) => {
    if (!title.trim()) return;

    setUploading(true);
    setUploadError(null);
    setStage('uploading');
    setProgress(5);

    try {
      const formData = new FormData();

      if (selectedFile) {
        formData.append('video', selectedFile);
      } else {
        // Provide sample video payload if user did not pick a local file
        const dummyBlob = new Blob(['sample-video-content'], { type: 'video/mp4' });
        const demoFile = new File([dummyBlob], 'sample_upload.mp4', { type: 'video/mp4' });
        formData.append('video', demoFile);
      }

      formData.append('title', title.trim());
      formData.append('description', description.trim() || 'Uploaded to CHENLLA.');
      formData.append('category', category);
      formData.append('tags', JSON.stringify(tags.length > 0 ? tags : ['Creator', 'CHENLLA']));
      formData.append('visibility', visibility);

      // Priority: Custom Thumbnail > Selected Generated Frame > Preset URL
      if (effectiveThumbnail.uploadFile) {
        formData.append('thumbnail', effectiveThumbnail.uploadFile);
      } else {
        formData.append('presetThumbnail', effectiveThumbnail.presetUrl || thumbnailUrl);
      }

      formData.append('status', asDraft ? 'draft' : 'published');
      formData.append('isDraft', asDraft ? 'true' : 'false');

      const res = await api.uploadVideo(formData, (percent) => {
        setProgress(percent);
        if (percent >= 98) {
          setStage('processing');
        }
      });

      setProgress(100);
      setStage('ready');

      setTimeout(() => {
        onVideoPublished(res.video);
        onClose();
      }, 600);
    } catch (err: any) {
      console.error('[Upload Error]', err);
      setUploading(false);
      setStage('idle');
      setUploadError(err.message || 'Failed to upload video to CHENLLA server. Please try again.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="relative w-full max-w-3xl max-h-[100dvh] sm:max-h-[90dvh] flex flex-col bg-white rounded-t-[24px] sm:rounded-[24px] shadow-2xl border border-slate-100 overflow-hidden pt-[env(safe-area-inset-top)] sm:pt-0">
        {/* Hidden Inputs */}
        <input
          ref={changeVideoInputRef}
          type="file"
          accept="video/*,.mp4,.webm,.mov,.mkv"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Replace selected video"
        />
        <input
          ref={thumbnailInputRef}
          id="custom-thumbnail-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleThumbnailSelect}
          className="hidden"
          aria-label="Choose thumbnail image from device"
        />

        {/* Modal Header */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-5 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#168BE8] to-[#7C3AED] text-white flex items-center justify-center shadow-xs shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="upload-modal-title"
                className="font-display font-black text-lg sm:text-xl text-slate-900 tracking-tight truncate"
              >
                Share Your Video
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Publish high-definition videos to your CHENLLA audience
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content (Scrollable inside viewport) */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-8 space-y-5 sm:space-y-6">
          {/* 1. Video Picker OR Full HTML5 Video Preview */}
          {!selectedFile ? (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-[20px] p-6 sm:p-12 text-center cursor-pointer transition-all duration-200 ${
                dragActive
                  ? 'border-[#168BE8] bg-sky-50/80 scale-[1.01]'
                  : 'border-slate-300 hover:border-[#168BE8] bg-slate-50/60 hover:bg-sky-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,.mp4,.webm,.mov,.mkv"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white shadow-md text-[#168BE8] flex items-center justify-center mx-auto mb-3 sm:mb-4">
                <Film className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>

              <h4 className="font-display font-bold text-base sm:text-lg text-slate-800">
                Drag & Drop video here
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                or <span className="text-[#168BE8] font-bold underline">Select Video</span> from your device
              </p>
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 mt-3 sm:mt-4 text-[11px] text-slate-400 font-medium">
                <span>MP4, WebM, MOV, MKV</span>
                <span>•</span>
                <span>Up to 4K 60FPS</span>
                <span>•</span>
                <span>Max 500MB</span>
              </div>
            </div>
          ) : (
            <div
              data-testid="video-preview-container"
              className="w-full max-w-full bg-slate-950 rounded-[18px] overflow-hidden border border-slate-800 shadow-lg"
            >
              {/* Playable Video Player Frame */}
              <div className="relative w-full bg-black flex items-center justify-center min-h-[180px] max-h-[320px]">
                {videoPreviewLoading && !videoPreviewError && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/70 text-white gap-2 pointer-events-none">
                    <Loader2 className="w-7 h-7 animate-spin text-[#168BE8]" />
                    <span className="text-xs font-medium text-slate-200">Loading video preview...</span>
                  </div>
                )}

                {videoPreviewError ? (
                  <div className="w-full px-4 py-8 text-center text-slate-200 space-y-3">
                    <div className="w-11 h-11 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <p className="text-xs sm:text-sm font-medium max-w-md mx-auto leading-relaxed">
                      {videoPreviewError}
                    </p>
                    <button
                      type="button"
                      onClick={() => changeVideoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Choose Another Video
                    </button>
                  </div>
                ) : (
                  <video
                    ref={videoPlayerRef}
                    src={videoPreviewUrl}
                    controls
                    playsInline
                    preload="metadata"
                    onLoadStart={() => {
                      setVideoPreviewLoading(true);
                      setVideoPreviewError(null);
                    }}
                    onLoadedMetadata={(e) => {
                      const el = e.currentTarget;
                      setVideoDurationSec(Number.isFinite(el.duration) ? el.duration : 0);
                      if (el.videoWidth && el.videoHeight) {
                        setVideoResolution(`${el.videoWidth}×${el.videoHeight}`);
                      }
                      setVideoPreviewLoading(false);
                    }}
                    onLoadedData={() => setVideoPreviewLoading(false)}
                    onCanPlay={() => setVideoPreviewLoading(false)}
                    onPlay={() => setIsVideoPlaying(true)}
                    onPause={() => setIsVideoPlaying(false)}
                    onEnded={() => setIsVideoPlaying(false)}
                    onError={() => {
                      setVideoPreviewLoading(false);
                      setVideoPreviewError(
                        'Unable to play this video preview in your browser. You can still upload it for server processing or choose another file.'
                      );
                    }}
                    className="w-full max-h-[320px] object-contain rounded-t-[18px] bg-black block"
                  />
                )}
              </div>

              {/* Compact Video Metadata & Quick Actions Bar */}
              <div className="px-3.5 py-3 sm:px-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {!videoPreviewError && (
                    <button
                      type="button"
                      onClick={togglePlayPreview}
                      aria-label={isVideoPlaying ? 'Pause video preview' : 'Play video preview'}
                      className="w-9 h-9 rounded-full bg-[#168BE8] hover:bg-[#1479cb] text-white flex items-center justify-center shrink-0 transition-colors"
                    >
                      {isVideoPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold truncate">{selectedFile.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono truncate">
                      {formatFileSizeMB(selectedFile.size)}
                      {videoDurationSec > 0 ? ` • ${formatMediaDuration(videoDurationSec)}` : ''}
                      {videoResolution ? ` • ${videoResolution}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => changeVideoInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={handleClearVideo}
                    aria-label="Remove selected video"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/80 text-slate-300 hover:text-white transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {uploadError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Form Fields */}
          <div className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Video Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. My First Cinematic Travel Documentary in 4K"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8] transition-all"
                required
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell viewers about your video, gear used, music credits..."
                rows={3}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8] transition-all resize-none"
              />
            </div>

            {/* Category & Visibility Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8] bg-white transition-all"
                >
                  {CATEGORIES_DATA.filter((c) => c.id !== 'trending').map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Visibility
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  {[
                    { id: 'public', label: 'Public', icon: Globe },
                    { id: 'unlisted', label: 'Unlisted', icon: EyeOff },
                    { id: 'private', label: 'Private', icon: Lock },
                  ].map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setVisibility(id as VideoVisibility)}
                      className={`flex items-center justify-center gap-1 py-2 rounded-lg text-xs font-bold transition-all ${
                        visibility === id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. Thumbnail Preview & Phone Gallery Selection */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Thumbnail Preview
                </label>
                <button
                  type="button"
                  id="choose-thumbnail-btn"
                  onClick={() => thumbnailInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#168BE8] border border-sky-200 text-xs font-bold transition-colors"
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                  <span>{customThumbnailFile ? 'Change Thumbnail' : 'Choose Thumbnail'}</span>
                </button>
              </div>

              {/* Active Thumbnail Main Preview */}
              <div
                data-testid="active-thumbnail-preview"
                className={`relative w-full max-w-md aspect-video rounded-2xl overflow-hidden border-2 bg-slate-100 transition-all ${
                  effectiveThumbnail.source === 'custom'
                    ? 'border-[#168BE8] ring-3 ring-[#168BE8]/20 shadow-md'
                    : 'border-slate-200'
                }`}
              >
                <img
                  src={effectiveThumbnail.previewUrl}
                  alt={effectiveThumbnail.badgeLabel}
                  className="w-full h-full object-cover"
                />

                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shadow-sm ${
                      effectiveThumbnail.source === 'custom'
                        ? 'bg-[#168BE8] text-white'
                        : 'bg-slate-900/80 text-white backdrop-blur-xs'
                    }`}
                  >
                    {effectiveThumbnail.badgeLabel}
                  </span>
                </div>

                {effectiveThumbnail.source === 'custom' && (
                  <div className="absolute bottom-2.5 right-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => thumbnailInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-semibold backdrop-blur-xs transition-colors"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveCustomThumbnail}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-semibold backdrop-blur-xs transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {thumbnailError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{thumbnailError}</span>
                </div>
              )}

              {/* Horizontal Scrollable Thumbnail Gallery (Generated Frames + Presets + Upload From Phone) */}
              <div
                data-testid="thumbnail-gallery-scroll"
                className="flex items-center gap-3 overflow-x-auto pb-2 pt-1 snap-x"
              >
                {/* + Choose From Phone tile */}
                <button
                  type="button"
                  onClick={() => thumbnailInputRef.current?.click()}
                  className={`relative w-28 h-16 rounded-xl border-2 border-dashed shrink-0 snap-start flex flex-col items-center justify-center gap-1 px-2 text-center transition-all ${
                    effectiveThumbnail.source === 'custom'
                      ? 'border-[#168BE8] bg-sky-50 text-[#168BE8]'
                      : 'border-slate-300 hover:border-[#168BE8] bg-slate-50 hover:bg-sky-50/40 text-slate-600'
                  }`}
                >
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-bold leading-tight">
                    {customThumbnailFile ? 'Replace Photo' : '+ Choose From Phone'}
                  </span>
                </button>

                {/* Active Custom Thumbnail quick card if selected */}
                {customThumbnailFile && customThumbnailPreviewUrl && (
                  <div className="relative w-28 h-16 rounded-xl overflow-hidden shrink-0 snap-start ring-3 ring-[#168BE8] shadow-md">
                    <img
                      src={customThumbnailPreviewUrl}
                      alt="Custom Thumbnail"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 py-0.5">
                      <span className="text-[9px] font-bold text-white block truncate">
                        Custom Thumbnail
                      </span>
                    </div>
                  </div>
                )}

                {/* Generating frames loading placeholders */}
                {generatingFrames &&
                  [1, 2, 3, 4].map((slot) => (
                    <div
                      key={`gen-loading-${slot}`}
                      className="w-28 h-16 rounded-xl bg-slate-100 border border-slate-200 shrink-0 flex flex-col items-center justify-center gap-1 text-slate-400 animate-pulse"
                    >
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-[9px] font-semibold">Frame {slot}</span>
                    </div>
                  ))}

                {/* Auto-generated Video Frame Thumbnails */}
                {!generatingFrames &&
                  generatedFrames.map((frame) => {
                    const isSelected =
                      effectiveThumbnail.source === 'generated' && selectedFrameId === frame.id;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() => handleSelectGeneratedFrame(frame.id)}
                        className={`relative w-28 h-16 rounded-xl overflow-hidden shrink-0 snap-start transition-all ${
                          isSelected
                            ? 'ring-3 ring-[#168BE8] scale-[1.03] shadow-md'
                            : 'opacity-80 hover:opacity-100 border border-slate-200'
                        }`}
                      >
                        <img
                          src={frame.previewUrl}
                          alt={frame.label}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 py-0.5 flex items-center justify-between">
                          <span className="text-[9px] font-bold text-white truncate">
                            {frame.label.replace('Generated ', '')}
                          </span>
                          <span className="text-[9px] font-mono text-slate-200">
                            {formatMediaDuration(frame.timestampSec)}
                          </span>
                        </div>
                        {isSelected && (
                          <div className="absolute top-1 right-1 bg-[#168BE8] text-white rounded-full p-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </button>
                    );
                  })}

                {/* Fallback Preset Thumbnails (always available when no frames or if user wants presets) */}
                {PRESET_THUMBNAILS.map((thumb, idx) => {
                  const isSelected =
                    effectiveThumbnail.source === 'preset' && thumbnailUrl === thumb;
                  return (
                    <button
                      key={`preset-${idx}`}
                      type="button"
                      onClick={() => handleSelectPresetThumbnail(thumb)}
                      className={`relative w-28 h-16 rounded-xl overflow-hidden shrink-0 snap-start transition-all ${
                        isSelected
                          ? 'ring-3 ring-[#168BE8] scale-[1.03] shadow-md'
                          : 'opacity-70 hover:opacity-100 border border-slate-200'
                      }`}
                    >
                      <img src={thumb} alt={`Preset ${idx + 1}`} className="w-full h-full object-cover" />
                      {isSelected && (
                        <div className="absolute inset-0 bg-[#168BE8]/30 flex items-center justify-center text-white">
                          <CheckCircle2 className="w-5 h-5 fill-current" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-slate-500">
                Upload from phone (JPG, PNG, WebP up to 10MB) or pick an auto-generated video frame.
              </p>
            </div>

            {/* Tags */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Tags (Press Enter to add)
              </label>
              <div className="flex flex-wrap items-center gap-2 p-2 rounded-xl border border-slate-200 bg-white">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-[#168BE8] text-xs font-bold"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:text-rose-500"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleAddTag}
                  placeholder="Add tags..."
                  className="flex-1 min-w-[120px] text-xs text-slate-800 focus:outline-none px-1 py-1"
                />
              </div>
            </div>
          </div>

          {/* Upload Progress Indicator */}
          {uploading && (
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#168BE8] animate-spin" />
                  {stage === 'uploading' && 'Uploading video data...'}
                  {stage === 'processing' && 'Processing 1080p 60FPS video stream...'}
                  {stage === 'ready' && 'Ready! Publishing to CHENLLA...'}
                </span>
                <span className="font-mono text-[#168BE8]">{progress}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#168BE8] via-[#7C3AED] to-[#F04444] transition-all duration-300 rounded-full"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-full text-slate-600 hover:text-slate-900 text-xs sm:text-sm font-semibold hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={uploading || !title.trim()}
              onClick={() => handlePublish(true)}
              className="px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-full border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold transition-colors disabled:opacity-50"
            >
              Save as Draft
            </button>

            <button
              id="publish-video-submit-btn"
              type="button"
              disabled={uploading || !title.trim()}
              onClick={() => handlePublish(false)}
              className={`flex items-center gap-1.5 sm:gap-2 px-4 py-2 sm:px-6 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm text-white shadow-lg transition-all ${
                uploading || !title.trim()
                  ? 'bg-slate-300 cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1479cb] hover:to-[#6d30d1] shadow-blue-500/25 active:scale-95'
              }`}
            >
              <span>{uploading ? 'Processing...' : 'Publish Video'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
