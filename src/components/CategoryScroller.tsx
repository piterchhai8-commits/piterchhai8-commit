import React, { useRef } from 'react';
import { 
  Flame, 
  Music, 
  Gamepad2, 
  Film, 
  Trophy, 
  Cpu, 
  Compass, 
  GraduationCap, 
  Coffee, 
  Smile,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { CATEGORIES_DATA } from '../data/mockData';

interface CategoryScrollerProps {
  selectedCategory: string;
  onSelectCategory: (categoryId: string) => void;
}

export const CategoryScroller: React.FC<CategoryScrollerProps> = ({
  selectedCategory,
  onSelectCategory,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'Flame': return <Flame className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'Music': return <Music className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'Gamepad2': return <Gamepad2 className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'Film': return <Film className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'Trophy': return <Trophy className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'Cpu': return <Cpu className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'Compass': return <Compass className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'GraduationCap': return <GraduationCap className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'Coffee': return <Coffee className="w-6 h-6 sm:w-7 sm:h-7" />;
      case 'Smile': return <Smile className="w-6 h-6 sm:w-7 sm:h-7" />;
      default: return <Film className="w-6 h-6 sm:w-7 sm:h-7" />;
    }
  };

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = direction === 'left' ? -320 : 320;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <section className="w-full max-w-full overflow-hidden py-8 sm:py-10 bg-white border-b border-slate-100">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header row with arrows */}
        <div className="flex items-center justify-between gap-3 mb-6 min-w-0">
          <div className="min-w-0">
            <span className="font-hand font-bold text-2xl sm:text-3xl text-[#168BE8]">
              Browse Channels & Genres
            </span>
            <h2 className="font-display font-black text-xl sm:text-2xl text-slate-900 tracking-tight">
              Popular Video Categories
            </h2>
          </div>

          {/* Desktop Left/Right Controls */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              onClick={() => scroll('left')}
              className="p-2 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shadow-xs"
              aria-label="Scroll left"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => scroll('right')}
              className="p-2 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shadow-xs"
              aria-label="Scroll right"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Circular Categories List (horizontal scroll on mobile) */}
        <div
          ref={scrollRef}
          className="w-full min-w-0 flex items-center gap-4 sm:gap-6 lg:gap-8 overflow-x-auto no-scrollbar pb-2 pt-1 scroll-smooth"
        >
          {/* "All" button */}
          <button
            onClick={() => onSelectCategory('all')}
            className="flex flex-col items-center shrink-0 group transition-transform active:scale-95"
          >
            <div
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-all duration-200 shadow-md ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white ring-4 ring-slate-200 scale-105'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 group-hover:scale-105'
              }`}
            >
              <span className="font-display font-black text-sm tracking-wider uppercase">ALL</span>
            </div>
            <span className="mt-2.5 text-xs sm:text-sm font-bold text-slate-800 tracking-tight group-hover:text-[#168BE8] transition-colors">
              Explore All
            </span>
          </button>

          {CATEGORIES_DATA.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                id={`cat-btn-${cat.id}`}
                onClick={() => onSelectCategory(cat.id)}
                className="flex flex-col items-center shrink-0 group transition-transform active:scale-95"
              >
                {/* Circular Icon Pad with vibrant colored background inspired by reference image */}
                <div
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-all duration-200 shadow-md ${
                    isSelected
                      ? 'ring-4 ring-offset-2 ring-slate-900 scale-105 shadow-lg'
                      : 'hover:scale-105 shadow-sm'
                  }`}
                  style={{
                    backgroundColor: cat.color,
                    color: '#FFFFFF'
                  }}
                >
                  <div className="transform group-hover:rotate-6 transition-transform">
                    {getIcon(cat.iconName)}
                  </div>
                </div>

                {/* Title */}
                <span className="mt-2.5 text-xs sm:text-sm font-bold text-slate-800 tracking-tight group-hover:text-[#168BE8] transition-colors whitespace-nowrap">
                  {cat.name}
                </span>
                
                {/* Subtitle count */}
                <span className="text-[11px] font-medium text-slate-400">
                  {cat.videoCount}
                </span>
              </button>
            );
          })}
        </div>

      </div>
    </section>
  );
};
