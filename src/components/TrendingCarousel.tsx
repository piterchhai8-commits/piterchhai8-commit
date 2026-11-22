import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, Flame, Sparkles } from 'lucide-react';
import { Video } from '../types';
import { VideoCard } from './VideoCard';

interface TrendingCarouselProps {
  videos: Video[];
  onWatchVideo: (video: Video) => void;
  onLikeVideo: (videoId: string, e: React.MouseEvent) => void;
  onSaveVideo: (videoId: string, e: React.MouseEvent) => void;
  onCreatorClick: (creatorId: string, e: React.MouseEvent) => void;
}

export const TrendingCarousel: React.FC<TrendingCarouselProps> = ({
  videos,
  onWatchVideo,
  onLikeVideo,
  onSaveVideo,
  onCreatorClick,
}) => {
  const carouselRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    if (carouselRef.current) {
      const scrollDistance = direction === 'left' ? -360 : 360;
      carouselRef.current.scrollBy({ left: scrollDistance, behavior: 'smooth' });
    }
  };

  return (
    <section className="py-10 sm:py-14 bg-[#F8FAFC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex items-end justify-between mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-[#F04444] text-xs font-bold mb-2">
              <Flame className="w-4 h-4 fill-current" />
              <span>HOT RIGHT NOW</span>
            </div>
            <h2 className="font-display font-black text-2xl sm:text-3xl md:text-4xl text-slate-900 tracking-tight flex items-center gap-2">
              Trending Now
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-1">
              Videos everyone is watching
            </p>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => scroll('left')}
              className="p-2.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-all shadow-xs active:scale-95"
              aria-label="Previous trending videos"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={() => scroll('right')}
              className="p-2.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-all shadow-xs active:scale-95"
              aria-label="Next trending videos"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Carousel Tracks */}
        <div
          ref={carouselRef}
          className="flex gap-5 sm:gap-6 overflow-x-auto no-scrollbar pb-4 pt-1 -mx-4 px-4 sm:mx-0 sm:px-0 scroll-smooth snap-x"
        >
          {videos.map((video, idx) => (
            <div 
              key={video.id} 
              className="w-[280px] sm:w-[320px] md:w-[350px] shrink-0 snap-start"
            >
              <div className="relative">
                {/* Number ranking badge */}
                <div className="absolute -top-3 -left-2 z-10 w-7 h-7 rounded-full bg-slate-950 text-[#FFC928] font-display font-black text-xs flex items-center justify-center shadow-md border-2 border-white">
                  #{idx + 1}
                </div>
                <VideoCard
                  video={video}
                  onWatch={onWatchVideo}
                  onLike={onLikeVideo}
                  onSave={onSaveVideo}
                  onCreatorClick={onCreatorClick}
                />
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};
