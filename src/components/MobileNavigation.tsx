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
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200/80 dark:border-slate-800 px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
      <div className="flex items-center justify-around max-w-md mx-auto">
        <button
          id="mobile-nav-home"
          onClick={() => {
            setActiveTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center w-14 py-1 rounded-xl transition-colors ${
            activeTab === 'home' ? 'text-[#168BE8]' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-1">{t.navHome}</span>
        </button>

        <button
          id="mobile-nav-shorts"
          onClick={() => {
            setActiveTab('shorts');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center w-14 py-1 rounded-xl transition-colors ${
            activeTab === 'shorts' ? 'text-[#F04444]' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <Film className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-1">{t.navShorts}</span>
        </button>

        {/* Center Quick Upload Button */}
        <button
          id="mobile-nav-upload"
          onClick={onOpenUpload}
          className="relative -top-2 flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-tr from-[#168BE8] via-[#7C3AED] to-[#F04444] text-white shadow-lg shadow-blue-500/30 hover:scale-105 active:scale-95 transition-transform"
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
          className={`flex flex-col items-center justify-center w-14 py-1 rounded-xl transition-colors ${
            activeTab === 'trending' ? 'text-[#F04444]' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <Flame className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-1">{t.navTrending}</span>
        </button>

        <button
          id="mobile-nav-account"
          onClick={() => {
            setActiveTab('account');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center w-14 py-1 rounded-xl transition-colors ${
            activeTab === 'account' ? 'text-[#168BE8]' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
          }`}
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] font-medium mt-1">{t.navAccount}</span>
        </button>
      </div>
    </div>
  );
};
