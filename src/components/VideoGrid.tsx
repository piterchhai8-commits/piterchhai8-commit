import React, { useState } from 'react';
import { Sparkles, Clock, Flame, Award, Filter } from 'lucide-react';
import { Video } from '../types';
import { VideoCard } from './VideoCard';

interface VideoGridProps {
  videos: Video[];
  onWatchVideo: (video: Video) => void;
  onLikeVideo: (videoId: string, e: React.MouseEvent) => void;
  onSaveVideo: (videoId: string, e: React.MouseEvent) => void;
  onCreatorClick: (creatorId: string, e: React.MouseEvent) => void;
}

export const VideoGrid: React.FC<VideoGridProps> = ({
  videos,
  onWatchVideo,
  onLikeVideo,
  onSaveVideo,
  onCreatorClick,
}) => {
  const [filter, setFilter] = useState<'all' | 'recent' | 'popular' | 'picks'>('all');

  const filteredVideos = [...videos].sort((a, b) => {
    if (filter === 'recent') {
      return b.id.localeCompare(a.id);
    }
    if (filter === 'popular') {
      return b.views - a.views;
    }
    if (filter === 'picks') {
      return (b.likes || 0) - (a.likes || 0);
    }
    return 0;
  });

  return (
    <section className="w-full max-w-full overflow-hidden py-12 sm:py-16 bg-[#F8FAFC]">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header & Filter Controls */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-[#168BE8] text-xs font-bold mb-2">
              <Clock className="w-3.5 h-3.5" />
              <span>FRESH RELEASES</span>
            </div>
            <h2 className="font-display font-black text-2xl sm:text-3xl md:text-4xl text-slate-900 tracking-tight">
              Just Uploaded
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-1">
              Fresh stories, tutorials, and broadcasts posted by the community
            </p>
          </div>

          {/* Filter Pills */}
          <div className="w-full max-w-full min-w-0 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: 'all', label: 'All Videos', icon: Filter },
              { id: 'recent', label: 'Newest', icon: Clock },
              { id: 'popular', label: 'Most Viewed', icon: Flame },
              { id: 'picks', label: 'Top Rated', icon: Award },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setFilter(id as any)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 ${
                  filter === id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Responsive Video Grid or Empty State */}
        {filteredVideos.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-2xl border border-slate-200/80 p-8 shadow-xs">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <Filter className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-800 text-lg">No videos found</h3>
            <p className="text-slate-500 text-sm mt-1 max-w-sm mx-auto">
              There are no videos matching this selection right now. Try switching categories or checking back soon.
            </p>
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
            {filteredVideos.map((video) => (
              <VideoCard
                key={video.id}
                video={video}
                onWatch={onWatchVideo}
                onLike={onLikeVideo}
                onSave={onSaveVideo}
                onCreatorClick={onCreatorClick}
              />
            ))}
          </div>
        )}

      </div>
    </section>
  );
};
