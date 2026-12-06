import React from 'react';
import { Upload, Play, Sparkles, Video as VideoIcon, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { Video } from '../types';

interface FeaturedVideoBannerProps {
  onUploadClick: () => void;
  onWatchVideo: (video: Video) => void;
  featuredVideo: Video;
}

export const FeaturedVideoBanner: React.FC<FeaturedVideoBannerProps> = ({
  onUploadClick,
  onWatchVideo,
  featuredVideo,
}) => {
  return (
    <section className="w-full max-w-full py-12 sm:py-16 bg-white overflow-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Colorful Container inspired by the red brushed & yellow discount block from reference image */}
        <div className="relative rounded-[28px] sm:rounded-[36px] bg-gradient-to-br from-[#F04444] via-[#ea3838] to-[#d92222] text-white p-5 min-[375px]:p-6 sm:p-10 lg:p-14 overflow-hidden shadow-2xl shadow-red-500/20">
          
          {/* Playful Yellow Brush Splash Background Shape */}
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#FFC928]/30 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full bg-[#7C3AED]/25 blur-3xl pointer-events-none" />

          {/* Decorative Sparkle Badges */}
          <div className="absolute top-6 right-6 hidden md:flex items-center gap-2 bg-[#FFC928] text-slate-950 px-4 py-1.5 rounded-full font-black text-xs shadow-lg transform rotate-2">
            <Zap className="w-4 h-4 fill-slate-950" />
            <span>INSTANT 4K UPLOADS • ZERO COMPRESSION</span>
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            
            {/* Left Column: Promo Text & Actions */}
            <div className="lg:col-span-7 min-w-0 space-y-5 text-center lg:text-left">
              
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-[#FFC928]" />
                <span>FOR CREATORS & VISIONARIES</span>
              </div>

              <h2 className="font-display font-black text-2xl min-[375px]:text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-white tracking-tight leading-[1.08]">
                Your Story Deserves
                <span className="block font-hand font-bold text-[#FFC928] text-3xl min-[375px]:text-4xl sm:text-5xl md:text-6xl lg:text-7xl -mt-1">
                  To Be Seen
                </span>
              </h2>

              <p className="text-base sm:text-lg text-rose-100 max-w-xl mx-auto lg:mx-0 font-normal leading-relaxed">
                Create, upload and share your videos with a growing community. Monetize your craft, engage with loyal subscribers, and broadcast in uncompressed ultra-HD.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
                <button
                  id="promo-upload-btn"
                  onClick={onUploadClick}
                  className="flex items-center gap-2 px-6 sm:px-8 py-3.5 rounded-full bg-[#FFC928] hover:bg-amber-300 text-slate-950 font-black text-sm sm:text-base shadow-xl shadow-amber-500/20 active:scale-95 transition-all"
                >
                  <Upload className="w-5 h-5 stroke-[2.5]" />
                  <span>Upload Your Video</span>
                </button>

                <button
                  id="promo-start-creating-btn"
                  onClick={onUploadClick}
                  className="flex items-center gap-2 px-6 sm:px-7 py-3.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold text-sm sm:text-base backdrop-blur-xs active:scale-95 transition-all"
                >
                  <span>Start Creating</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Creator Perk Chips */}
              <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-4 text-xs font-semibold text-rose-100">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#FFC928]" /> 100% Creator Ownership
                </span>
                <span className="flex items-center gap-1.5">
                  <VideoIcon className="w-4 h-4 text-[#FFC928]" /> 60FPS Video Processing
                </span>
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#FFC928]" /> Global CDN Distribution
                </span>
              </div>

            </div>

            {/* Right Column: Large Video Preview Card */}
            <div className="lg:col-span-5 min-w-0 w-full">
              <div 
                id="promo-preview-card"
                onClick={() => onWatchVideo(featuredVideo)}
                className="group relative bg-slate-950 rounded-[24px] overflow-hidden p-2.5 shadow-2xl border-4 border-white/90 cursor-pointer transform hover:scale-[1.02] transition-all duration-300"
              >
                <div className="relative aspect-video w-full rounded-[18px] overflow-hidden bg-slate-900">
                  <img
                    src={featuredVideo.thumbnail}
                    alt={featuredVideo.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />

                  <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors" />

                  {/* Play Button Overlay */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-[#FFC928] text-slate-900 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                      <Play className="w-7 h-7 fill-current ml-1 text-slate-900" />
                    </div>
                  </div>

                  <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-black/80 text-white font-mono text-xs font-bold">
                    {featuredVideo.duration}
                  </span>
                </div>

                <div className="p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={featuredVideo.creator.avatar}
                      alt={featuredVideo.creator.name}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-[#FFC928] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-bold text-sm truncate">{featuredVideo.title}</p>
                      <p className="text-xs text-slate-300 truncate">By {featuredVideo.creator.name} • {(featuredVideo.views/1000).toFixed(0)}K views</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
};
