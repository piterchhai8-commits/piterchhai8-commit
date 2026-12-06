import React from 'react';
import { Home, Film, Plus, Flame, User } from 'lucide-react';
import { ActiveTab } from '../types';
import { useI18n } from '../i18n';

interface MobileNavigationProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenUpload: () => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  activeTab,
  setActiveTab,
  onOpenUpload,
}) => {
  const { t } = useI18n();

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 w-full max-w-full z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200/80 dark:border-slate-800 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom,0px))] pl-[max(0.5rem,env(safe-area-inset-left,0px))] pr-[max(0.5rem,env(safe-area-inset-right,0px))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
      <div className="flex items-center justify-around w-full max-w-lg mx-auto gap-1">
        <button
          id="mobile-nav-home"
          onClick={() => {
            setActiveTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex-1 max-w-[4.5rem] min-w-0 flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
            activeTab === 'home' ? 'text-[#168BE8]' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-1 truncate max-w-full">{t.navHome}</span>
        </button>

        <button
          id="mobile-nav-shorts"
          onClick={() => {
            setActiveTab('shorts');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex-1 max-w-[4.5rem] min-w-0 flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
            activeTab === 'shorts' ? 'text-[#F04444]' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <Film className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-1 truncate max-w-full">{t.navShorts}</span>
        </button>

        {/* Center Quick Upload Button */}
        <button
          id="mobile-nav-upload"
          onClick={onOpenUpload}
          className="relative -top-2 shrink-0 flex items-center justify-center w-11 h-11 min-[360px]:w-12 min-[360px]:h-12 rounded-full bg-gradient-to-tr from-[#168BE8] via-[#7C3AED] to-[#F04444] text-white shadow-lg shadow-blue-500/30 hover:scale-105 active:scale-95 transition-transform"
          aria-label={t.navUpload}
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>

        <button
          id="mobile-nav-trending"
          onClick={() => {
            setActiveTab('trending');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex-1 max-w-[4.5rem] min-w-0 flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
            activeTab === 'trending' ? 'text-[#F04444]' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <Flame className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-1 truncate max-w-full">{t.navTrending}</span>
        </button>

        <button
          id="mobile-nav-account"
          onClick={() => {
            setActiveTab('account');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex-1 max-w-[4.5rem] min-w-0 flex flex-col items-center justify-center py-1 rounded-xl transition-colors ${
            activeTab === 'account' ? 'text-[#168BE8]' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-1 truncate max-w-full">{t.navAccount}</span>
        </button>
      </div>
    </div>
  );
};
