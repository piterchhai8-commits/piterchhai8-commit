import React, { useState, useRef, useEffect } from 'react';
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
  Plus
} from 'lucide-react';
import { Video, VideoVisibility, UserProfile } from '../types';
import { CATEGORIES_DATA } from '../data/mockData';
import { api } from '../services/api';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVideoPublished: (newVideo: Video) => void;
  user: UserProfile;
  initialFile?: File | null;
}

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
  
  // Form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(['CHENLLA', 'Creator']);
  const [thumbnailUrl, setThumbnailUrl] = useState(
    'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=1200&auto=format&fit=crop&q=80'
  );
  const [visibility, setVisibility] = useState<VideoVisibility>('public');

  // Upload Progress Simulation
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<'idle' | 'uploading' | 'processing' | 'ready'>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-populate when pre-selected file is provided
  useEffect(() => {
    if (isOpen && initialFile) {
      setSelectedFile(initialFile);
      const objectUrl = URL.createObjectURL(initialFile);
      setVideoPreviewUrl(objectUrl);
      setTitle(initialFile.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
    }
  }, [isOpen, initialFile]);

  // Clean up object URL on unmount or preview change
  useEffect(() => {
    return () => {
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
    };
  }, [videoPreviewUrl]);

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
  };

  const handleFile = (file: File) => {
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setVideoPreviewUrl(objectUrl);
    if (!title) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
    }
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
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const presetThumbnails = [
    'https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80',
  ];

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
      formData.append('presetThumbnail', thumbnailUrl);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-white rounded-[24px] shadow-2xl border border-slate-100 overflow-hidden my-8">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#168BE8] to-[#7C3AED] text-white flex items-center justify-center shadow-xs">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-black text-xl text-slate-900 tracking-tight">
                Share Your Video
              </h3>
              <p className="text-xs text-slate-500">
                Publish high-definition videos to your CHENLLA audience
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 sm:p-8 space-y-6 max-h-[80vh] overflow-y-auto">
          
          {/* 1. Drag & Drop Upload Zone */}
          {!selectedFile ? (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-[20px] p-8 sm:p-12 text-center cursor-pointer transition-all duration-200 ${
                dragActive
                  ? 'border-[#168BE8] bg-sky-50/80 scale-[1.01]'
                  : 'border-slate-300 hover:border-[#168BE8] bg-slate-50/60 hover:bg-sky-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="w-16 h-16 rounded-full bg-white shadow-md text-[#168BE8] flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <Film className="w-8 h-8" />
              </div>

              <h4 className="font-display font-bold text-base sm:text-lg text-slate-800">
                Drag & Drop video here
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                or <span className="text-[#168BE8] font-bold underline">Select Video</span> from your device
              </p>
              <div className="flex items-center justify-center gap-3 mt-4 text-[11px] text-slate-400 font-medium">
                <span>MP4, WebM, MOV</span>
                <span>•</span>
                <span>Up to 4K 60FPS</span>
                <span>•</span>
                <span>Max 2GB</span>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 rounded-[18px] p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#168BE8]/30 text-[#168BE8] flex items-center justify-center shrink-0">
                  <Film className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{selectedFile.name}</p>
                  <p className="text-xs text-slate-400 font-mono">
                    {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB • Video ready for transcode
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedFile(null)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
              >
                Change
              </button>
            </div>
          )}

          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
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
                  {CATEGORIES_DATA.filter(c => c.id !== 'trending').map((cat) => (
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
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Thumbnail Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Thumbnail Preview
              </label>
              <div className="flex items-center gap-3 overflow-x-auto pb-2">
                {presetThumbnails.map((thumb, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setThumbnailUrl(thumb)}
                    className={`relative w-24 h-16 rounded-xl overflow-hidden shrink-0 transition-all ${
                      thumbnailUrl === thumb
                        ? 'ring-3 ring-[#168BE8] scale-105 shadow-md'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={thumb} alt="Preset" className="w-full h-full object-cover" />
                    {thumbnailUrl === thumb && (
                      <div className="absolute inset-0 bg-[#168BE8]/30 flex items-center justify-center text-white">
                        <CheckCircle2 className="w-5 h-5 fill-current" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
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
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-full text-slate-600 hover:text-slate-900 text-xs sm:text-sm font-semibold hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={uploading || !title.trim()}
              onClick={() => handlePublish(true)}
              className="px-4 py-2.5 rounded-full border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold transition-colors disabled:opacity-50"
            >
              Save as Draft
            </button>

            <button
              id="publish-video-submit-btn"
              type="button"
              disabled={uploading || !title.trim()}
              onClick={() => handlePublish(false)}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-full font-bold text-xs sm:text-sm text-white shadow-lg transition-all ${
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
