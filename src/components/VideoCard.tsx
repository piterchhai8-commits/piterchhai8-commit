import React, { useState } from 'react';
import { 
  Play, 
  Heart, 
  MoreVertical, 
  CheckCircle2, 
  Clock, 
  Share2, 
  Bookmark, 
  Copy, 
  Eye
} from 'lucide-react';
import { Video } from '../types';

interface VideoCardProps {
  video: Video;
  onWatch: (video: Video) => void;
  onLike?: (videoId: string, e: React.MouseEvent) => void;
  onSave?: (videoId: string, e: React.MouseEvent) => void;
  onCreatorClick?: (creatorId: string, e: React.MouseEvent) => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  onWatch,
  onLike,
  onSave,
  onCreatorClick,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(window.location.origin + '?v=' + video.id);
    setCopiedToast(true);
    setTimeout(() => {
      setCopiedToast(false);
      setMenuOpen(false);
    }, 1500);
  };

  return (
    <div 
      id={`video-card-${video.id}`}
      onClick={() => onWatch(video)}
      className="group relative w-full min-w-0 max-w-full bg-white rounded-[18px] border border-slate-100/90 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden cursor-pointer transform hover:-translate-y-1"
    >
      {/* Thumbnail Container */}
      <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
        <img
          src={video.thumbnail}
          alt={video.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />

        {/* Subtle dark gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />

        {/* Duration Badge */}
        <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-sm text-white text-[11px] font-mono font-bold flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-400" />
          <span>{video.duration}</span>
        </div>

        {/* Category badge */}
        <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-slate-900/80 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wider">
          {video.category}
        </div>

        {/* Hover Center Play Button */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200">
          <div className="w-12 h-12 rounded-full bg-[#168BE8] text-white flex items-center justify-center shadow-lg transform scale-75 group-hover:scale-100 transition-transform">
            <Play className="w-6 h-6 fill-current ml-0.5 text-white" />
          </div>
        </div>

        {/* Copied Link Toast */}
        {copiedToast && (
          <div className="absolute inset-0 bg-black/85 flex items-center justify-center text-white text-xs font-bold z-20 animate-in fade-in">
            Link copied to clipboard!
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-3.5 sm:p-4 flex-1 min-w-0 flex flex-col justify-between">
        <div className="min-w-0">
          {/* Creator row */}
          <div className="flex items-center justify-between gap-2 mb-2 min-w-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onCreatorClick) onCreatorClick(video.creator.id, e);
              }}
              className="flex-1 min-w-0 flex items-center gap-2 text-left group/creator hover:opacity-90"
            >
              <img
                src={video.creator.avatar}
                alt={video.creator.name}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover ring-1 ring-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate group-hover/creator:text-[#168BE8] flex items-center gap-1">
                  <span className="truncate">{video.creator.name}</span>
                  {video.creator.verified && (
                    <CheckCircle2 className="w-3 h-3 text-[#168BE8] shrink-0" />
                  )}
                </p>
                <p className="text-[10px] text-slate-400 truncate">@{video.creator.handle}</p>
              </div>
            </button>

            {/* Actions: Like & More Menu */}
            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={(e) => onLike && onLike(video.id, e)}
                className={`p-1.5 rounded-full hover:bg-slate-100 transition-colors ${
                  video.isLiked ? 'text-[#F04444]' : 'text-slate-400 hover:text-slate-700'
                }`}
                aria-label="Like video"
              >
                <Heart className={`w-4 h-4 ${video.isLiked ? 'fill-current' : ''}`} />
              </button>

              <div className="relative">
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                  aria-label="More options"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 bottom-full mb-1 w-44 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-30 animate-in fade-in">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onSave) onSave(video.id, e);
                        setMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 text-left"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      {video.isSaved ? 'Saved to Watch Later' : 'Save to Watch Later'}
                    </button>
                    <button
                      onClick={handleCopyLink}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 text-left"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Video Link
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(false);
                        onWatch(video);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 text-left"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Share Video
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Video Title */}
          <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 line-clamp-2 leading-snug group-hover:text-[#168BE8] transition-colors">
            {video.title}
          </h3>
        </div>

        {/* Video Stats */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-2.5 pt-2 border-t border-slate-100">
          <span className="flex items-center gap-1 font-medium">
            <Eye className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {(video.views >= 1000 ? `${(video.views / 1000).toFixed(0)}K` : video.views)} views
          </span>
          <span>•</span>
          <span className="truncate">{video.uploadDate}</span>
        </div>
      </div>
    </div>
  );
};
