import React, { useState, useEffect } from 'react';
import { 
  ArrowRight, 
  Compass, 
  Sparkles, 
  Flame, 
  Clock, 
  Users, 
  CheckCircle2, 
  ChevronRight, 
  TrendingUp 
} from 'lucide-react';
import { Video, Creator } from '../types';
import { CATEGORIES_DATA } from '../data/mockData';
import { VideoCard } from './VideoCard';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface ExploreSectionProps {
  onSelectCategory: (categoryId: string) => void;
  onWatchVideo?: (video: Video) => void;
  onSelectCreator?: (creatorId: string) => void;
  onToggleFollow?: (creatorId: string, e: React.MouseEvent) => void;
  onLikeVideo?: (videoId: string, e: React.MouseEvent) => void;
  onSaveVideo?: (videoId: string, e: React.MouseEvent) => void;
}

export const ExploreSection: React.FC<ExploreSectionProps> = ({
  onSelectCategory,
  onWatchVideo,
  onSelectCreator,
  onToggleFollow,
  onLikeVideo,
  onSaveVideo,
}) => {
  const { t } = useI18n();

  const [exploreData, setExploreData] = useState<{
    trending: Video[];
    newUploads: Video[];
    popularCategories: { id: string; name: string; videoCount: number; totalViews: number }[];
    recommendedCreators: { id: string; name: string; handle: string; avatar: string; subscribersCount: number; videoCount: number; verified: boolean; isFollowed?: boolean }[];
    recommendedVideos: Video[];
  } | null>(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    api.getExploreData()
      .then((data) => {
        if (isMounted) {
          setExploreData(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.warn('[EXPLORE FETCH NOTICE]', err);
        if (isMounted) setLoading(false);
      });

    return () => { isMounted = false; };
  }, []);

  const exploreCategories = CATEGORIES_DATA.filter(c => c.id !== 'trending');

  const colorBanners = [
    { bg: 'bg-[#7C3AED]', text: 'text-purple-100', accent: '#7C3AED' },
    { bg: 'bg-[#168BE8]', text: 'text-sky-100', accent: '#168BE8' },
    { bg: 'bg-[#FFC928]', text: 'text-amber-950', accent: '#FFC928' },
    { bg: 'bg-[#059669]', text: 'text-emerald-100', accent: '#059669' },
    { bg: 'bg-[#0284C7]', text: 'text-blue-100', accent: '#0284C7' },
    { bg: 'bg-[#F04444]', text: 'text-rose-100', accent: '#F04444' },
    { bg: 'bg-[#4F46E5]', text: 'text-indigo-100', accent: '#4F46E5' },
    { bg: 'bg-[#DB2777]', text: 'text-pink-100', accent: '#DB2777' },
  ];

  return (
    <div className="py-10 sm:py-16 bg-[#F8FAFC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-sky-100 text-[#168BE8] text-xs font-bold mb-3">
            <Compass className="w-4 h-4" />
            <span>DISCOVERY & EXPLORE</span>
          </div>
          <h2 className="font-display font-black text-3xl sm:text-4xl md:text-5xl text-slate-900 tracking-tight">
            {t.exploreTitle}
          </h2>
          <p className="text-base text-slate-500 mt-2 font-normal">
            {t.exploreSubtitle}
          </p>
        </div>

        {/* 1. Curated Universes Category Cards */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-100 text-[#7C3AED] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <h3 className="font-display font-black text-xl text-slate-900">
                {t.popularCategories}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {exploreCategories.map((cat, idx) => {
              const count = exploreData?.popularCategories.find(
                pc => pc.name.toLowerCase() === cat.name.toLowerCase()
              )?.videoCount || cat.videoCount;

              return (
                <div
                  key={cat.id}
                  id={`explore-card-${cat.id}`}
                  onClick={() => onSelectCategory(cat.id)}
                  className="group relative h-72 sm:h-80 rounded-[22px] overflow-hidden shadow-sm hover:shadow-2xl transition-all duration-300 cursor-pointer transform hover:-translate-y-1.5 flex flex-col justify-between p-6"
                >
                  <img
                    src={cat.bgImage}
                    alt={cat.name}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                  />
                  <div 
                    className="absolute inset-0 opacity-80 group-hover:opacity-85 transition-opacity"
                    style={{
                      background: `linear-gradient(180deg, rgba(17,24,39,0.3) 0%, ${cat.color}E6 100%)`
                    }}
                  />
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white text-xs font-bold shadow-xs">
                      {count} videos
                    </span>
                    <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                      <Sparkles className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="relative z-10">
                    <h3 className="font-display font-black text-2xl sm:text-3xl text-white tracking-tight leading-tight mb-2 group-hover:translate-x-1 transition-transform">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-white/80 line-clamp-2 mb-4 font-medium">
                      {cat.description}
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-white/20">
                      <span className="text-xs font-bold text-white uppercase tracking-wider">
                        Explore Channel
                      </span>
                      <div className="w-9 h-9 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-md group-hover:bg-[#FFC928] group-hover:scale-110 transition-all duration-200">
                        <ArrowRight className="w-4 h-4 text-slate-900" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Trending Now Section */}
        {exploreData && exploreData.trending.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-100 text-[#F04444] flex items-center justify-center">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-black text-xl text-slate-900">
                    {t.trendingTitle}
                  </h3>
                  <p className="text-xs text-slate-500">{t.trendingSubtitle}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {exploreData.trending.slice(0, 4).map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onWatch={(v) => onWatchVideo && onWatchVideo(v)}
                  onCreatorClick={(cid) => onSelectCreator && onSelectCreator(cid)}
                  onLike={(vid, e) => onLikeVideo && onLikeVideo(vid, e)}
                  onSave={(vid, e) => onSaveVideo && onSaveVideo(vid, e)}
                />
              ))}
            </div>
          </div>
        )}

        {/* 3. Recommended Creators Section */}
        {exploreData && exploreData.recommendedCreators.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-[#168BE8] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <h3 className="font-display font-black text-xl text-slate-900">
                  {t.recommendedCreators}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {exploreData.recommendedCreators.slice(0, 4).map((creator) => (
                <div
                  key={creator.id}
                  onClick={() => onSelectCreator && onSelectCreator(creator.id)}
                  className="bg-white rounded-2xl p-5 border border-slate-100 hover:border-slate-300 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col items-center text-center"
                >
                  <img
                    src={creator.avatar}
                    alt={creator.name}
                    className="w-20 h-20 rounded-full object-cover mb-3 ring-4 ring-slate-50"
                  />
                  <div className="flex items-center gap-1.5 mb-1">
                    <h4 className="font-bold text-slate-900 hover:text-[#168BE8] transition-colors">
                      {creator.name}
                    </h4>
                    {creator.verified && (
                      <CheckCircle2 className="w-4 h-4 text-[#168BE8]" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mb-2">@{creator.handle}</p>
                  <p className="text-xs font-semibold text-slate-600 mb-4">
                    {creator.subscribersCount.toLocaleString()} {t.subscribers} • {creator.videoCount} videos
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onToggleFollow) onToggleFollow(creator.id, e);
                    }}
                    className={`w-full py-2 rounded-full text-xs font-bold transition-all ${
                      creator.isFollowed
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'bg-slate-900 text-white hover:bg-[#168BE8]'
                    }`}
                  >
                    {creator.isFollowed ? t.followingCreator : t.followCreator}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. New Uploads Section */}
        {exploreData && exploreData.newUploads.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-[#059669] flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <h3 className="font-display font-black text-xl text-slate-900">
                  {t.newUploads}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {exploreData.newUploads.slice(0, 4).map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onWatch={(v) => onWatchVideo && onWatchVideo(v)}
                  onCreatorClick={(cid) => onSelectCreator && onSelectCreator(cid)}
                  onLike={(vid, e) => onLikeVideo && onLikeVideo(vid, e)}
                  onSave={(vid, e) => onSaveVideo && onSaveVideo(vid, e)}
                />
              ))}
            </div>
          </div>
        )}

        {/* 5. Recommended Videos Section */}
        {exploreData && exploreData.recommendedVideos.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="font-display font-black text-xl text-slate-900">
                  {t.recommendedForYou}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {exploreData.recommendedVideos.slice(0, 8).map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onWatch={(v) => onWatchVideo && onWatchVideo(v)}
                  onCreatorClick={(cid) => onSelectCreator && onSelectCreator(cid)}
                  onLike={(vid, e) => onLikeVideo && onLikeVideo(vid, e)}
                  onSave={(vid, e) => onSaveVideo && onSaveVideo(vid, e)}
                />
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
