import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Search, 
  Upload, 
  Bell, 
  User, 
  Menu, 
  X, 
  Flame, 
  Compass, 
  FolderHeart, 
  Settings, 
  History, 
  ThumbsUp, 
  CheckCircle2,
  Sparkles,
  LogIn,
  LogOut,
  Video as VideoIcon,
  Globe,
  Plus,
  Clock,
  Trash2,
  ShieldAlert
} from 'lucide-react';
import { ActiveTab, UserProfile } from '../types';
import { useI18n, Language } from '../i18n';
import { api } from '../services/api';

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onOpenUpload: () => void;
  user: UserProfile;
  unreadNotifications: number;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  onUpgradeCreator?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  searchQuery,
  setSearchQuery,
  onOpenUpload,
  user,
  unreadNotifications,
  onOpenAuth,
  onLogout,
  onUpgradeCreator,
}) => {
  const { language, setLanguage, t } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [searchOpenMobile, setSearchOpenMobile] = useState(false);

  // Search Autocomplete & History state
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);

  // Load recent searches
  const loadRecentSearches = async () => {
    try {
      const history = await api.getSearchHistory();
      setRecentSearches(history);
    } catch {
      setRecentSearches([]);
    }
  };

  useEffect(() => {
    loadRecentSearches();
  }, [user.id]);

  // Debounced search suggestions
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const results = await api.getSearchSuggestions(searchQuery);
        setSuggestions(results);
      } catch {
        setSuggestions([]);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideDesktop = desktopSearchRef.current?.contains(target);
      const insideMobile = mobileSearchRef.current?.contains(target);
      if (!insideDesktop && !insideMobile) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const executeSearch = (queryToSearch: string) => {
    const q = queryToSearch.trim();
    if (!q) return;
    setSearchQuery(q);
    setShowSuggestions(false);
    setSearchOpenMobile(false);
    api.addSearchHistory(q).then((updated) => setRecentSearches(updated)).catch(() => {});
    if (activeTab !== 'search') {
      setActiveTab('search');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const items = searchQuery.trim() ? suggestions : recentSearches;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIndex >= 0 && items[highlightIndex]) {
        executeSearch(items[highlightIndex]);
      } else {
        executeSearch(searchQuery);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const handleRemoveHistoryItem = async (item: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await api.removeSearchHistoryItem(item);
    setRecentSearches((prev) => prev.filter((s) => s.toLowerCase() !== item.toLowerCase()));
  };

  const handleClearAllHistory = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await api.clearSearchHistory();
    setRecentSearches([]);
  };

  const isCreatorOrAdmin = user.role === 'creator' || user.role === 'admin';

  const languages: { code: Language; label: string; name: string }[] = [
    { code: 'en', label: 'EN', name: 'English' },
    { code: 'km', label: 'KM', name: 'ភាសាខ្មែរ (Khmer)' },
    { code: 'zh', label: 'ZH', name: '中文 (Chinese)' },
    { code: 'fr', label: 'FR', name: 'Français (French)' },
  ];

  const notifications = [
    {
      id: '1',
      title: 'Alex Morgan uploaded a new video',
      time: '15m ago',
      unread: true,
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
    },
    {
      id: '2',
      title: 'Your video hit 5,000 views!',
      time: '2h ago',
      unread: true,
      badge: 'Trending'
    },
    {
      id: '3',
      title: 'Elena Rostova liked your comment',
      time: '1d ago',
      unread: false,
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=100&auto=format&fit=crop&q=80'
    }
  ];

  const handleNavClick = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 w-full max-w-full bg-white/95 backdrop-blur-md border-b border-slate-100 pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] transition-all">
      <div className="w-full max-w-7xl mx-auto px-2.5 min-[375px]:px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-1 sm:gap-2 h-16 sm:h-20 min-w-0">
          
          {/* Left: Mobile hamburger & Logo */}
          <div className="flex items-center gap-1 min-[400px]:gap-2 sm:gap-5 min-w-0">
            <button
              id="mobile-menu-toggle-btn"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 sm:p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
            </button>

            {/* CHENLLA Logo */}
            <button
              id="brand-logo-btn"
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-1 min-[400px]:gap-2 sm:gap-2.5 text-left group min-w-0"
            >
              <div className="relative w-7 h-7 min-[400px]:w-8 min-[400px]:h-8 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-[#168BE8] via-[#7C3AED] to-[#F04444] p-0.5 shadow-md shadow-blue-500/15 group-hover:scale-105 transition-transform shrink-0">
                <div className="w-full h-full bg-white rounded-[10px] sm:rounded-[14px] flex items-center justify-center relative overflow-hidden">
                  <div className="absolute -right-2 -bottom-2 w-6 h-6 rounded-full bg-[#FFC928]/40 blur-sm" />
                  <Play className="w-3.5 h-3.5 min-[400px]:w-4 min-[400px]:h-4 sm:w-5 sm:h-5 text-[#168BE8] fill-[#168BE8] ml-0.5 group-hover:text-[#F04444] group-hover:fill-[#F04444] transition-colors" />
                </div>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-display font-black text-[15px] min-[360px]:text-base min-[390px]:text-lg min-[430px]:text-xl sm:text-2xl tracking-tight text-slate-900 leading-none whitespace-nowrap">
                  CHEN<span className="text-[#168BE8]">L</span><span className="text-[#F04444]">L</span><span className="text-[#FFC928]">A</span>
                </span>
                <span className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase mt-0.5 hidden sm:block">
                  Watch. Create. Share.
                </span>
              </div>
            </button>
          </div>

          {/* Center: Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-0.5 xl:space-x-1.5 min-w-0">
            {[
              { tab: 'home', label: t.navHome },
              { tab: 'shorts', label: t.navShorts },
              { tab: 'explore', label: t.navExplore },
              { tab: 'categories', label: t.navCategories },
              { tab: 'trending', label: t.navTrending },
              { tab: 'creators', label: t.navCreators },
              ...(isCreatorOrAdmin ? [{ tab: 'creator-studio' as ActiveTab, label: t.navStudio }] : []),
            ].map(({ tab, label }) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  id={`nav-link-${tab}`}
                  onClick={() => handleNavClick(tab as ActiveTab)}
                  className={`px-2.5 xl:px-3.5 py-2 rounded-full text-xs xl:text-sm font-semibold whitespace-nowrap transition-all relative ${
                    isActive
                      ? 'text-[#168BE8] bg-sky-50 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {label}
                  {isActive && (
                    <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-[#168BE8] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-0.5 min-[360px]:gap-1 min-[414px]:gap-1.5 sm:gap-3 shrink-0">
            
            {/* Search Input (Desktop) */}
            <div ref={desktopSearchRef} className="hidden lg:flex items-center relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                id="desktop-search-input"
                type="text"
                role="combobox"
                aria-expanded={showSuggestions}
                aria-autocomplete="list"
                aria-controls="desktop-search-suggestions"
                aria-activedescendant={highlightIndex >= 0 ? `desktop-sug-${highlightIndex}` : undefined}
                placeholder={t.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(true);
                  setHighlightIndex(-1);
                }}
                onFocus={() => {
                  setShowSuggestions(true);
                  loadRecentSearches();
                }}
                onKeyDown={handleSearchKeyDown}
                className="w-40 xl:w-64 pl-10 pr-8 py-2 rounded-full text-sm bg-slate-100/90 border border-slate-200/80 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#168BE8] focus:bg-white transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 rounded-full"
                  aria-label="Clear search input"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Suggestions / History Dropdown */}
              {showSuggestions && (
                <div 
                  id="desktop-search-suggestions"
                  role="listbox"
                  className="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-in fade-in"
                >
                  {/* When typing: suggestions */}
                  {searchQuery.trim() ? (
                    suggestions.length > 0 ? (
                      <>
                        <div className="px-3.5 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          {t.searchSuggestions}
                        </div>
                        {suggestions.map((sug, idx) => (
                          <div
                            key={idx}
                            id={`desktop-sug-${idx}`}
                            role="option"
                            aria-selected={highlightIndex === idx}
                            onClick={() => executeSearch(sug)}
                            className={`w-full px-3.5 py-2 text-left text-sm flex items-center gap-2.5 transition-colors cursor-pointer ${
                              highlightIndex === idx ? 'bg-sky-50 text-[#168BE8]' : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{sug}</span>
                          </div>
                        ))}
                      </>
                    ) : (
                      <div 
                        onClick={() => executeSearch(searchQuery)}
                        className="px-3.5 py-2.5 text-sm text-slate-600 hover:bg-slate-50 cursor-pointer flex items-center gap-2"
                      >
                        <Search className="w-3.5 h-3.5 text-[#168BE8]" />
                        <span>Search for &quot;<strong className="text-slate-900">{searchQuery}</strong>&quot;</span>
                      </div>
                    )
                  ) : (
                    /* When query empty: recent searches */
                    recentSearches.length > 0 ? (
                      <>
                        <div className="px-3.5 py-1 flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          <span>{t.searchRecent}</span>
                          <button
                            type="button"
                            onClick={handleClearAllHistory}
                            className="text-[10px] text-slate-400 hover:text-red-500 font-medium normal-case flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{t.searchClearHistory}</span>
                          </button>
                        </div>
                        {recentSearches.map((item, idx) => (
                          <div
                            key={idx}
                            id={`desktop-sug-${idx}`}
                            role="option"
                            aria-selected={highlightIndex === idx}
                            onClick={() => executeSearch(item)}
                            className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between transition-colors cursor-pointer group ${
                              highlightIndex === idx ? 'bg-sky-50 text-[#168BE8]' : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 truncate">
                              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{item}</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleRemoveHistoryItem(item, e)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500 rounded-full transition-opacity"
                              aria-label={`Remove ${item} from search history`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </>
                    ) : (
                      <div className="px-3.5 py-3 text-xs text-slate-400 text-center">
                        Type keywords to search videos and creators
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Mobile Search Toggle Button */}
            <button
              id="mobile-search-btn"
              onClick={() => {
                setSearchOpenMobile(!searchOpenMobile);
                if (activeTab !== 'search') setActiveTab('search');
              }}
              className="lg:hidden p-1.5 sm:p-2 rounded-full text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
              aria-label="Search"
            >
              <Search className="w-4 h-4 min-[414px]:w-5 min-[414px]:h-5" />
            </button>

            {/* Language Selector Dropdown */}
            <div className="relative shrink-0">
              <button
                id="header-lang-btn"
                onClick={() => {
                  setLangMenuOpen(!langMenuOpen);
                  setProfileMenuOpen(false);
                  setNotificationsOpen(false);
                }}
                className="px-1.5 min-[414px]:px-2.5 py-1 sm:py-1.5 rounded-full border border-slate-200 hover:border-slate-300 text-[11px] sm:text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1 sm:gap-1.5"
                aria-label="Change Language"
              >
                <Globe className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#168BE8]" />
                <span className="uppercase">{language}</span>
              </button>

              {langMenuOpen && (
                <div className="absolute right-0 mt-2 w-44 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 px-1.5 z-50 animate-in fade-in">
                  <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Select Language
                  </div>
                  {languages.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => {
                        setLanguage(l.code);
                        setLangMenuOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-xs font-semibold rounded-xl text-left flex items-center justify-between transition-colors ${
                        language === l.code ? 'bg-sky-50 text-[#168BE8]' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{l.name}</span>
                      {language === l.code && <CheckCircle2 className="w-3.5 h-3.5 text-[#168BE8]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Upload Button */}
            <button
              id="header-upload-btn"
              onClick={onOpenUpload}
              className="flex items-center gap-1.5 p-1.5 min-[414px]:px-2.5 min-[414px]:py-1.5 sm:px-4 sm:py-2 rounded-full bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1377c8] hover:to-[#6b31ce] text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0"
              aria-label={t.navUpload}
            >
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">{t.navUpload}</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative shrink-0">
              <button
                id="header-notifications-btn"
                onClick={() => {
                  setNotificationsOpen(!notificationsOpen);
                  setProfileMenuOpen(false);
                }}
                className="p-1.5 sm:p-2 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors relative"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 min-[414px]:w-5 min-[414px]:h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-[414px]:top-1 min-[414px]:right-1 w-2 h-2 min-[414px]:w-2.5 min-[414px]:h-2.5 bg-[#F04444] rounded-full ring-2 ring-white animate-pulse" />
                )}
              </button>

              {/* Notifications Dropdown */}
              {notificationsOpen && (
                <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-3 sm:w-92 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-slate-100 py-3 px-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="flex items-center justify-between px-3 pb-2 border-b border-slate-100">
                    <span className="font-display font-bold text-slate-900 text-sm">Notifications</span>
                    <span className="text-[11px] font-semibold text-[#168BE8] bg-sky-50 px-2 py-0.5 rounded-full">
                      {unreadNotifications} new
                    </span>
                  </div>
                  <div className="divide-y divide-slate-50 max-h-72 overflow-y-auto mt-1">
                    {notifications.map((n) => (
                      <div key={n.id} className="p-2.5 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer flex gap-3 items-start">
                        {n.avatar ? (
                          <img src={n.avatar} alt="User" className="w-9 h-9 rounded-full object-cover shrink-0" />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                            <Sparkles className="w-4 h-4" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800 leading-tight">{n.title}</p>
                          <span className="text-[10px] text-slate-400 mt-1 block">{n.time}</span>
                        </div>
                        {n.unread && <span className="w-2 h-2 rounded-full bg-[#168BE8] shrink-0 mt-1.5" />}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Avatar & Menu */}
            <div className="relative shrink-0">
              <button
                id="header-profile-btn"
                onClick={() => {
                  setProfileMenuOpen(!profileMenuOpen);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-1.5 p-0.5 rounded-full ring-2 ring-transparent hover:ring-slate-200 transition-all"
                aria-label="User profile menu"
              >
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-7 h-7 min-[390px]:w-8 min-[390px]:h-8 sm:w-10 sm:h-10 rounded-full object-cover shadow-xs border border-white"
                />
              </button>

              {/* Profile Dropdown */}
              {profileMenuOpen && (
                <div className="absolute right-0 mt-3 w-64 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-xl border border-slate-100 py-3 px-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="flex items-center gap-3 px-3 py-2 border-b border-slate-100 pb-3">
                    <img src={user.avatar} alt={user.name} className="w-11 h-11 rounded-full object-cover" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
                      <p className="text-xs text-slate-500 truncate">@{user.handle}</p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 mt-0.5">
                        <CheckCircle2 className="w-3 h-3" /> Creator Verified
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 space-y-0.5">
                    {/* Creator Studio & My Videos for Creators/Admins */}
                    {isCreatorOrAdmin ? (
                      <>
                        <button
                          onClick={() => {
                            setActiveTab('creator-studio');
                            setProfileMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-[#168BE8] hover:bg-sky-50 rounded-xl transition-colors text-left"
                        >
                          <Sparkles className="w-4 h-4 text-[#168BE8]" />
                          {t.navStudio}
                        </button>
                        {user.role === 'admin' && (
                          <button
                            onClick={() => {
                              setActiveTab('moderation');
                              setProfileMenuOpen(false);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors text-left"
                          >
                            <ShieldAlert className="w-4 h-4 text-rose-600" />
                            Admin Console
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setActiveTab('my-videos');
                            setProfileMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors text-left"
                        >
                          <VideoIcon className="w-4 h-4 text-slate-400" />
                          {t.navMyVideos}
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => {
                          setProfileMenuOpen(false);
                          if (onUpgradeCreator) onUpgradeCreator();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-xl transition-colors text-left mb-1"
                      >
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        {t.becomeCreator}
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setActiveTab('account');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors text-left"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      Channel & Library
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('account');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors text-left"
                    >
                      <History className="w-4 h-4 text-slate-400" />
                      Watch History
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('account');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors text-left"
                    >
                      <ThumbsUp className="w-4 h-4 text-slate-400" />
                      Liked Videos
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('account');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors text-left"
                    >
                      <FolderHeart className="w-4 h-4 text-slate-400" />
                      Playlists & Saved
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('account');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl transition-colors text-left border-t border-slate-100 mt-1 pt-2"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      Account Settings
                    </button>

                    {onOpenAuth && (
                      <button
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenAuth();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[#168BE8] hover:bg-sky-50 rounded-xl transition-colors text-left"
                      >
                        <LogIn className="w-4 h-4 text-[#168BE8]" />
                        Switch / Sign In
                      </button>
                    )}

                    {onLogout && (
                      <button
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors text-left"
                      >
                        <LogOut className="w-4 h-4 text-rose-500" />
                        Sign Out
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Mobile Search Bar Dropdown */}
        {searchOpenMobile && (
          <div ref={mobileSearchRef} className="lg:hidden pb-3 pt-1 animate-in fade-in duration-150">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="mobile-search-input"
                type="text"
                placeholder={t.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(true);
                  setHighlightIndex(-1);
                }}
                onFocus={() => {
                  setShowSuggestions(true);
                  loadRecentSearches();
                }}
                onKeyDown={handleSearchKeyDown}
                autoFocus
                className="w-full pl-10 pr-10 py-2.5 rounded-full text-sm bg-slate-100 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-full"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Mobile Suggestions/History List */}
            {showSuggestions && (
              <div className="mt-2 bg-white rounded-2xl shadow-lg border border-slate-100 py-2 z-50 max-h-64 overflow-y-auto">
                {searchQuery.trim() ? (
                  suggestions.length > 0 ? (
                    <>
                      <div className="px-3.5 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        {t.searchSuggestions}
                      </div>
                      {suggestions.map((sug, idx) => (
                        <div
                          key={idx}
                          onClick={() => executeSearch(sug)}
                          className="w-full px-3.5 py-2 text-left text-sm flex items-center gap-2.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{sug}</span>
                        </div>
                      ))}
                    </>
                  ) : (
                    <div 
                      onClick={() => executeSearch(searchQuery)}
                      className="px-3.5 py-2 text-sm text-slate-600 hover:bg-slate-50 cursor-pointer flex items-center gap-2"
                    >
                      <Search className="w-3.5 h-3.5 text-[#168BE8]" />
                      <span>Search &quot;<strong>{searchQuery}</strong>&quot;</span>
                    </div>
                  )
                ) : (
                  recentSearches.length > 0 && (
                    <>
                      <div className="px-3.5 py-1 flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        <span>{t.searchRecent}</span>
                        <button
                          type="button"
                          onClick={handleClearAllHistory}
                          className="text-[10px] text-slate-400 hover:text-red-500 font-medium normal-case flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{t.searchClearHistory}</span>
                        </button>
                      </div>
                      {recentSearches.map((item, idx) => (
                        <div
                          key={idx}
                          onClick={() => executeSearch(item)}
                          className="w-full px-3.5 py-2 text-left text-sm flex items-center justify-between text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{item}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleRemoveHistoryItem(item, e)}
                            className="p-1 text-slate-400 hover:text-red-500 rounded-full"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </>
                  )
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile Drawer Navigation Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-16 sm:top-20 bg-black/40 z-30 backdrop-blur-xs">
          <div className="bg-white w-4/5 max-w-sm h-full p-6 shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-left duration-200">
            <div className="space-y-6">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <img src={user.avatar} alt={user.name} className="w-12 h-12 rounded-full object-cover" />
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{user.name}</h4>
                  <p className="text-xs text-slate-500">@{user.handle}</p>
                </div>
              </div>

              <div className="space-y-1">
                {[
                  { tab: 'home', label: t.navHome },
                  { tab: 'shorts', label: t.navShorts },
                  { tab: 'explore', label: t.navExplore },
                  { tab: 'categories', label: t.navCategories },
                  { tab: 'trending', label: t.navTrending },
                  { tab: 'creators', label: t.navCreators },
                  ...(isCreatorOrAdmin ? [
                    { tab: 'creator-studio' as ActiveTab, label: t.navStudio },
                    { tab: 'my-videos' as ActiveTab, label: t.navMyVideos }
                  ] : []),
                  { tab: 'account', label: t.navAccount },
                ].map(({ tab, label }) => (
                  <button
                    key={tab}
                    onClick={() => handleNavClick(tab as ActiveTab)}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                      activeTab === tab
                        ? 'bg-sky-50 text-[#168BE8]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}

                {!isCreatorOrAdmin && (
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (onUpgradeCreator) onUpgradeCreator();
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl text-sm font-bold text-amber-700 bg-amber-50"
                  >
                    {t.becomeCreator}
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <button
                onClick={() => {
                  onOpenUpload();
                  setMobileMenuOpen(false);
                }}
                className="w-full py-3 rounded-full bg-gradient-to-r from-[#168BE8] to-[#7C3AED] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-500/20"
              >
                <Upload className="w-4 h-4" />
                Upload New Video
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
