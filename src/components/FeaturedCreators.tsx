import React from 'react';
import { UserCheck, UserPlus, CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import { Creator } from '../types';
import { useI18n } from '../i18n';

interface FeaturedCreatorsProps {
  creators: Creator[];
  onSelectCreator: (creatorId: string) => void;
  onToggleFollow: (creatorId: string, e: React.MouseEvent) => void;
  onExploreAllCreators: () => void;
}

export const FeaturedCreators: React.FC<FeaturedCreatorsProps> = ({
  creators,
  onSelectCreator,
  onToggleFollow,
  onExploreAllCreators,
}) => {
  const { t } = useI18n();
  return (
    <section className="w-full max-w-full overflow-hidden py-12 sm:py-16 bg-white border-y border-slate-100">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 text-[#7C3AED] text-xs font-bold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>TALENT SPOTLIGHT</span>
            </div>
            <h2 className="font-display font-black text-2xl sm:text-3xl md:text-4xl text-slate-900 tracking-tight">
              Creators To Discover
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-1">
              Bond with brilliant directors, vloggers, animators and musicians shaping the CHENLLA CIRCLE.
            </p>
          </div>

          <button
            onClick={onExploreAllCreators}
            className="self-start sm:self-auto inline-flex items-center gap-2 text-sm font-bold text-[#168BE8] hover:text-[#1170bd] transition-colors"
          >
            <span>View all creators</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Creator Cards Grid - inspired by circular layout & cards */}
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
          {creators.slice(0, 8).map((creator, index) => {
            // Pick an accent gradient border inspired by blue, red, yellow, purple
            const borderGradients = [
              'from-[#168BE8] to-[#7C3AED]',
              'from-[#FFC928] to-[#F04444]',
              'from-[#7C3AED] to-[#F04444]',
              'from-[#168BE8] to-[#FFC928]',
            ];
            const borderGrad = borderGradients[index % borderGradients.length];

            return (
              <div
                key={creator.id}
                id={`creator-card-${creator.id}`}
                onClick={() => onSelectCreator(creator.id)}
                className="group relative min-w-0 w-full bg-[#F8FAFC] hover:bg-white rounded-[20px] p-4 sm:p-5 border border-slate-100/90 hover:border-slate-200 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center cursor-pointer transform hover:-translate-y-1"
              >
                {/* Large circular avatar with gradient ring inspired by reference image */}
                <div className={`relative p-1 rounded-full bg-gradient-to-tr ${borderGrad} shadow-md group-hover:scale-105 transition-transform duration-300 mb-3`}>
                  <img
                    src={creator.avatar}
                    alt={creator.name}
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-white"
                  />
                  {creator.verified && (
                    <div className="absolute bottom-1 right-1 bg-white rounded-full p-0.5 shadow-sm">
                      <CheckCircle2 className="w-5 h-5 text-[#168BE8] fill-white" />
                    </div>
                  )}
                </div>

                {/* Creator info */}
                <h3 className="font-display font-bold text-base text-slate-900 line-clamp-1 max-w-full group-hover:text-[#168BE8] transition-colors">
                  {creator.name}
                </h3>
                <p className="text-xs text-slate-500 font-medium truncate max-w-full">@{creator.handle}</p>

                {/* Category Pill */}
                <span className="mt-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-white border border-slate-200/80 px-2.5 py-0.5 rounded-full truncate max-w-full">
                  {creator.category}
                </span>

                {/* Followers */}
                <p className="text-xs font-semibold text-slate-700 mt-2">
                  {(creator.followers / 1000).toFixed(0)}K {t.followers}
                </p>

                {/* Follow Button */}
                <button
                  id={`follow-btn-${creator.id}`}
                  onClick={(e) => onToggleFollow(creator.id, e)}
                  className={`mt-4 w-full py-2 px-3 rounded-full text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                    creator.isFollowed
                      ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      : 'bg-slate-900 hover:bg-[#168BE8] text-white shadow-xs'
                  }`}
                >
                  {creator.isFollowed ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t.followingCreator}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{t.followCreator}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
