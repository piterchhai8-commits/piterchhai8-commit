import React from 'react';
import { 
  Play, 
  ArrowRight, 
  Upload, 
  Heart, 
  Eye, 
  Sparkles, 
  CheckCircle2, 
  Film, 
  Radio
} from 'lucide-react';
import { Video } from '../types';

interface HeroSectionProps {
  featuredVideo: Video;
  onWatchVideo: (video: Video) => void;
  onExploreClick: () => void;
  onUploadClick: () => void;
  onLikeVideo: (videoId: string, e: React.MouseEvent) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  featuredVideo,
  onWatchVideo,
  onExploreClick,
  onUploadClick,
  onLikeVideo,
}) => {
  return (
    <section className="relative w-full max-w-full overflow-hidden bg-gradient-to-b from-[#168BE8] via-[#1A91EF] to-[#0E77CD] text-white pt-8 sm:pt-12 md:pt-16 pb-20 sm:pb-24 lg:pb-32">
      
      {/* Decorative organic background geometry inspired by reference image */}
      <div className="absolute top-0 right-0 -mr-24 -mt-24 w-96 h-96 rounded-full bg-[#FFC928]/25 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-0 -ml-24 w-80 h-80 rounded-full bg-[#7C3AED]/20 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-10 right-1/4 w-72 h-72 rounded-full bg-[#F04444]/15 blur-2xl pointer-events-none" />

      {/* Playful Floating Badges */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Left Column: Typography & CTAs */}
          <div className="lg:col-span-6 xl:col-span-7 min-w-0 space-y-6 text-center lg:text-left">
            
            {/* Top pill badge */}
            <div className="inline-flex flex-wrap items-center justify-center gap-2 max-w-full px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[#FFC928] animate-ping" />
              <span className="text-xs font-bold tracking-wider uppercase">
                Watch. Create. Share.
              </span>
              <span className="bg-[#FFC928] text-slate-900 text-[10px] font-black px-1.5 py-0.5 rounded-md ml-1">
                4K HDR
              </span>
            </div>

            {/* Headline with handwriting accent */}
            <div className="space-y-1">
              <h1 className="font-display font-black text-3xl min-[375px]:text-4xl sm:text-5xl md:text-6xl xl:text-7xl tracking-tight leading-[1.05] text-white">
                Discover Videos
                <span className="block font-hand font-bold text-[#FFC928] text-4xl min-[375px]:text-5xl sm:text-6xl md:text-7xl lg:text-8xl mt-1 transform -rotate-1 origin-left max-w-full">
                  Made To Be Watched
                </span>
              </h1>
            </div>

            {/* Subheadline */}
            <p className="text-base sm:text-lg md:text-xl text-sky-100 max-w-xl mx-auto lg:mx-0 font-normal leading-relaxed">
              Watch amazing videos, discover new creators, and share your own story with the world on CHENLLA.
            </p>

            {/* Buttons */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-2">
              <button
                id="hero-explore-btn"
                onClick={onExploreClick}
                className="group flex items-center gap-2 px-6 sm:px-7 py-3.5 rounded-full bg-white text-slate-900 font-bold text-sm sm:text-base shadow-lg shadow-black/10 hover:bg-amber-300 hover:text-slate-950 active:scale-95 transition-all"
              >
                <span>Explore Videos</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                id="hero-upload-btn"
                onClick={onUploadClick}
                className="flex items-center gap-2 px-6 sm:px-7 py-3.5 rounded-full bg-[#F04444] hover:bg-[#d63333] text-white font-bold text-sm sm:text-base shadow-lg shadow-red-600/30 active:scale-95 transition-all"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Video</span>
              </button>

              {/* Watch Featured Quick Action */}
              <button
                id="hero-watch-featured-btn"
                onClick={() => onWatchVideo(featuredVideo)}
                className="hidden sm:flex items-center gap-2 px-4 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition-all"
              >
                <div className="w-6 h-6 rounded-full bg-[#FFC928] text-slate-900 flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </div>
                <span>Watch Featured</span>
              </button>
            </div>

            {/* Stats bar */}
            <div className="pt-4 sm:pt-6 border-t border-white/15 grid grid-cols-3 gap-2 sm:gap-4 max-w-md mx-auto lg:mx-0">
              <div>
                <p className="font-display font-black text-xl min-[375px]:text-2xl sm:text-3xl text-white">100M+</p>
                <p className="text-[11px] sm:text-xs text-sky-100 font-medium">Monthly Views</p>
              </div>
              <div>
                <p className="font-display font-black text-xl min-[375px]:text-2xl sm:text-3xl text-[#FFC928]">500K+</p>
                <p className="text-[11px] sm:text-xs text-sky-100 font-medium">Creators</p>
              </div>
              <div>
                <p className="font-display font-black text-xl min-[375px]:text-2xl sm:text-3xl text-white">100%</p>
                <p className="text-[11px] sm:text-xs text-sky-100 font-medium">Free To Stream</p>
              </div>
            </div>

          </div>

          {/* Right Column: Featured Video Card */}
          <div className="lg:col-span-6 xl:col-span-5 min-w-0 w-full relative mt-4 lg:mt-0">
            
            {/* Top decorative badge */}
            <div className="absolute -top-3 left-2 sm:-top-4 sm:-left-4 z-20 bg-[#FFC928] text-slate-950 font-black text-[11px] sm:text-xs px-3 py-1 sm:py-1.5 rounded-full shadow-md transform -rotate-3 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 fill-slate-950" />
              <span>FEATURED PREMIERE</span>
            </div>

            {/* Live Indicator */}
            <div className="absolute -bottom-3 right-2 sm:-bottom-3 sm:-right-3 z-20 bg-slate-950/90 text-white text-[11px] sm:text-xs font-bold px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full shadow-lg border border-white/20 flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-[#F04444] animate-pulse" />
              <span>Trending #1 Today</span>
            </div>

            {/* Main Featured Video Card with 18px border radius */}
            <div 
              id="hero-featured-video-card"
              onClick={() => onWatchVideo(featuredVideo)}
              className="group relative bg-slate-900 rounded-[22px] overflow-hidden p-2 sm:p-2.5 shadow-2xl shadow-blue-950/40 border-4 border-white cursor-pointer transform hover:-translate-y-1.5 transition-all duration-300"
            >
              <div className="relative aspect-video w-full rounded-[16px] overflow-hidden bg-slate-950">
                <img
                  src={featuredVideo.thumbnail}
                  alt={featuredVideo.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90 group-hover:opacity-100"
                />

                {/* Dark gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                {/* Duration Badge */}
                <span className="absolute bottom-3 right-3 px-2 py-1 rounded-md bg-black/75 backdrop-blur-sm text-white text-xs font-mono font-bold">
                  {featuredVideo.duration}
                </span>

                {/* Big Center Play Button Overlay */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/90 group-hover:bg-[#FFC928] text-slate-900 flex items-center justify-center shadow-xl group-hover:scale-110 active:scale-95 transition-all duration-200">
                    <Play className="w-7 h-7 sm:w-9 sm:h-9 fill-current ml-1 text-slate-900" />
                  </div>
                </div>

                {/* Category Pill */}
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#168BE8]/90 backdrop-blur-sm text-white text-[11px] font-bold flex items-center gap-1">
                  <Film className="w-3 h-3" />
                  <span>{featuredVideo.category}</span>
                </div>
              </div>

              {/* Video Info under thumbnail */}
              <div className="p-3 sm:p-4 text-left">
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={featuredVideo.creator.avatar}
                      alt={featuredVideo.creator.name}
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover ring-2 ring-[#FFC928] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display font-bold text-white text-base sm:text-lg line-clamp-1 group-hover:text-[#FFC928] transition-colors">
                        {featuredVideo.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-300 mt-0.5 min-w-0">
                        <span className="font-medium text-white truncate max-w-full">{featuredVideo.creator.name}</span>
                        {featuredVideo.creator.verified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#168BE8] fill-white shrink-0" />
                        )}
                        <span>•</span>
                        <span className="flex items-center gap-1 shrink-0">
                          <Eye className="w-3 h-3 text-slate-400" />
                          {(featuredVideo.views / 1000).toFixed(0)}K views
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Like Button on card */}
                  <button
                    id="hero-like-btn"
                    onClick={(e) => onLikeVideo(featuredVideo.id, e)}
                    className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white hover:text-[#F04444] transition-colors shrink-0"
                    aria-label="Like video"
                  >
                    <Heart className={`w-4 h-4 ${featuredVideo.isLiked ? 'fill-[#F04444] text-[#F04444]' : ''}`} />
                  </button>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* Bottom Wave Divider into crisp clean section (reminiscent of the reference image wave banner!) */}
      <div className="absolute bottom-0 left-0 right-0 w-full leading-none overflow-hidden pointer-events-none">
        <svg 
          viewBox="0 0 1440 88" 
          preserveAspectRatio="none"
          fill="none" 
          xmlns="http://www.w3.org/2000/svg" 
          className="block w-full h-8 sm:h-14 md:h-20"
        >
          <path 
            d="M0,32 C240,80 480,0 720,40 C960,80 1200,20 1440,48 L1440,90 L0,90 Z" 
            fill="#FFFFFF"
          />
        </svg>
      </div>

    </section>
  );
};
