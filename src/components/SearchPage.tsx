import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  SlidersHorizontal, 
  X, 
  CheckCircle2, 
  Flame, 
  Sparkles, 
  LayoutGrid, 
  List, 
  ChevronLeft, 
  ChevronRight, 
  Clock, 
  Trash2, 
  RefreshCw, 
  Eye, 
  ThumbsUp, 
  Bookmark,
  Play
} from 'lucide-react';
import { Video, Creator, CreatorChannel } from '../types';
import { CATEGORIES_DATA } from '../data/mockData';
import { VideoCard } from './VideoCard';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface SearchPageProps {
  initialQuery: string;
  allVideos: Video[];
  allCreators: Creator[];
  onWatchVideo: (video: Video) => void;
  onSelectCreator: (creatorId: string) => void;
  onSelectCategory: (categoryId: string) => void;
  onToggleFollow: (creatorId: string, e: React.MouseEvent) => void;
  onLikeVideo: (videoId: string, e: React.MouseEvent) => void;
  onSaveVideo: (videoId: string, e: React.MouseEvent) => void;
}

export const SearchPage: React.FC<SearchPageProps> = ({
  initialQuery,
  allVideos,
  allCreators,
  onWatchVideo,
  onSelectCreator,
  onSelectCategory,
  onToggleFollow,
  onLikeVideo,
  onSaveVideo,
}) => {
  const { t } = useI18n();

  const [query, setQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<'all' | 'videos' | 'creators' | 'categories'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Filter states
  const [filterDuration, setFilterDuration] = useState<'all' | 'short' | 'medium' | 'long'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterSort, setFilterSort] = useState<'relevance' | 'newest' | 'views' | 'trending'>('relevance');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(12);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  // Backend search results & status
  const [searchedVideos, setSearchedVideos] = useState<Video[]>([]);
  const [serverCreators, setServerCreators] = useState<CreatorChannel[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Synchronize initialQuery if parent changes it
  useEffect(() => {
    if (initialQuery !== query) {
      setQuery(initialQuery);
      setCurrentPage(1);
    }
  }, [initialQuery]);

  // Load recent searches
  const loadRecentSearches = useCallback(async () => {
    try {
      const history = await api.getSearchHistory();
      setRecentSearches(history);
    } catch {
      setRecentSearches([]);
    }
  }, []);

  useEffect(() => {
    loadRecentSearches();
  }, [loadRecentSearches]);

  // Available categories list
  const availableCategories = useMemo(() => {
    const fromMock = CATEGORIES_DATA.filter(c => c.id !== 'all' && c.id !== 'trending').map(c => c.name);
    const fromVideos = Array.from(new Set(allVideos.map(v => v.category).filter(Boolean)));
    return Array.from(new Set([...fromMock, ...fromVideos]));
  }, [allVideos]);

  // Fetch search results from backend API
  const performSearch = useCallback(async (
    searchQ: string,
    cat: string,
    dur: string,
    srt: string,
    pg: number
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.search({
        q: searchQ.trim(),
        category: cat !== 'all' ? cat : undefined,
        duration: dur !== 'all' ? dur : undefined,
        sort: srt,
        page: pg,
        limit: pageSize,
      });

      setSearchedVideos(res.videos || []);
      if (res.creators) setServerCreators(res.creators);
      setTotalResults(res.total ?? (res.videos ? res.videos.length : 0));
      setTotalPages(res.totalPages || Math.max(1, Math.ceil((res.total || 1) / pageSize)));
      setSuggestions(res.suggestions || []);
      loadRecentSearches();
    } catch (err: any) {
      console.warn('[SEARCH FALLBACK]', err);
      // Fallback to client-side filtering if offline
      let list = allVideos.filter(v => {
        const q = searchQ.toLowerCase().trim();
        const matchQuery = !q || 
          v.title.toLowerCase().includes(q) || 
          v.description.toLowerCase().includes(q) || 
          v.creator.name.toLowerCase().includes(q) ||
          v.tags.some(t => t.toLowerCase().includes(q)) ||
          v.category.toLowerCase().includes(q);

        const matchCat = cat === 'all' || v.category.toLowerCase() === cat.toLowerCase();

        let matchDur = true;
        if (dur === 'short') matchDur = v.durationSec < 300;
        else if (dur === 'medium') matchDur = v.durationSec >= 300 && v.durationSec <= 1200;
        else if (dur === 'long') matchDur = v.durationSec > 1200;

        return matchQuery && matchCat && matchDur;
      });

      if (srt === 'views') list.sort((a, b) => b.views - a.views);
      else if (srt === 'newest') list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

      setTotalResults(list.length);
      setTotalPages(Math.max(1, Math.ceil(list.length / pageSize)));
      const start = (pg - 1) * pageSize;
      setSearchedVideos(list.slice(start, start + pageSize));
    } finally {
      setLoading(false);
    }
  }, [allVideos, pageSize, loadRecentSearches]);

  // Trigger search on parameter changes
  useEffect(() => {
    performSearch(query, filterCategory, filterDuration, filterSort, currentPage);
  }, [query, filterCategory, filterDuration, filterSort, currentPage, performSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    performSearch(query, filterCategory, filterDuration, filterSort, 1);
  };

  const handleSelectRecentSearch = (item: string) => {
    setQuery(item);
    setCurrentPage(1);
    performSearch(item, filterCategory, filterDuration, filterSort, 1);
  };

  const handleRemoveRecentSearch = async (item: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await api.removeSearchHistoryItem(item);
    setRecentSearches(prev => prev.filter(s => s.toLowerCase() !== item.toLowerCase()));
  };

  const handleClearHistory = async () => {
    await api.clearSearchHistory();
    setRecentSearches([]);
  };

  const handleResetFilters = () => {
    setFilterCategory('all');
    setFilterDuration('all');
    setFilterSort('relevance');
    setCurrentPage(1);
  };

  // Filtered Creators
  const filteredCreators = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return allCreators;
    return allCreators.filter(c => 
      c.name.toLowerCase().includes(q) || 
      c.handle.toLowerCase().includes(q) || 
      c.bio.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q)
    );
  }, [allCreators, query]);

  // Combined Server + Client matching creators with priority to server search ranking
  const combinedCreators = useMemo(() => {
    const list: (Creator | CreatorChannel)[] = [...serverCreators];
    filteredCreators.forEach(fc => {
      if (!list.some(sc => sc.id === fc.id || (sc as any).channelId === fc.id)) {
        list.push(fc);
      }
    });
    return list;
  }, [serverCreators, filteredCreators]);

  // Filtered Categories
  const filteredCategories = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return CATEGORIES_DATA;
    return CATEGORIES_DATA.filter(c => 
      c.name.toLowerCase().includes(q) || 
      (c.description && c.description.toLowerCase().includes(q))
    );
  }, [query]);

  // Active filter count
  const activeFilterCount = (filterCategory !== 'all' ? 1 : 0) + 
                            (filterDuration !== 'all' ? 1 : 0) + 
                            (filterSort !== 'relevance' ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-6 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Search Bar Input */}
        <div className="max-w-3xl mx-auto mb-6">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-12 pr-12 py-3.5 sm:py-4 rounded-full bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400 font-medium text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-[#168BE8] transition-all"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCurrentPage(1);
                }}
                className="absolute right-4 p-1 rounded-full text-slate-400 hover:text-slate-700"
                aria-label="Clear search input"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Recent Searches Chips */}
          {recentSearches.length > 0 && (
            <div className="mt-3 flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 mr-1">
                <Clock className="w-3.5 h-3.5" />
                {t.searchRecent}:
              </span>
              {recentSearches.slice(0, 6).map((item, idx) => (
                <span
                  key={idx}
                  onClick={() => handleSelectRecentSearch(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:border-[#168BE8] hover:text-[#168BE8] cursor-pointer shadow-xs transition-all"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={(e) => handleRemoveRecentSearch(item, e)}
                    className="text-slate-400 hover:text-red-500 rounded-full"
                    aria-label={`Remove ${item}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={handleClearHistory}
                className="text-xs text-slate-400 hover:text-red-500 font-medium ml-1 transition-colors"
              >
                {t.searchClearHistory}
              </button>
            </div>
          )}
        </div>

        {/* Tabs & View Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6 border-b border-slate-200 pb-4">
          
          {/* Results Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {[
              { id: 'all', label: t.filterAll },
              { id: 'videos', label: `Videos (${totalResults})` },
              { id: 'creators', label: `Creators (${filteredCreators.length})` },
              { id: 'categories', label: `Categories (${filteredCategories.length})` },
            ].map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id as any)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                  activeTab === id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Right Controls: Filter Toggle & Grid/List View */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            
            {/* View Mode Toggle (Grid vs List) */}
            <div className="hidden sm:flex items-center bg-white rounded-full border border-slate-200 p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-full transition-colors ${
                  viewMode === 'grid' ? 'bg-[#168BE8] text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title={t.viewGrid}
                aria-label={t.viewGrid}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-full transition-colors ${
                  viewMode === 'list' ? 'bg-[#168BE8] text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title={t.viewList}
                aria-label={t.viewList}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Toggle Button */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all border ${
                showFilters || activeFilterCount > 0
                  ? 'bg-sky-50 border-[#168BE8] text-[#168BE8]'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{t.filterCategory}</span>
              {activeFilterCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-[#168BE8] text-white text-[10px] flex items-center justify-center font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Filter Panel */}
        {showFilters && (
          <div className="bg-white rounded-2xl p-5 mb-8 border border-slate-200 shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#168BE8]" />
                Filter & Sort
              </h4>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs text-[#168BE8] hover:underline font-semibold"
                >
                  Reset all filters
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              
              {/* Category Filter */}
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t.filterCategory}
                </label>
                <select
                  value={filterCategory}
                  onChange={(e) => {
                    setFilterCategory(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                >
                  <option value="all">{t.filterAll} Categories</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Duration Filter */}
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t.filterDuration}
                </label>
                <select
                  value={filterDuration}
                  onChange={(e) => {
                    setFilterDuration(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                >
                  <option value="all">{t.durationAny}</option>
                  <option value="short">{t.durationShort}</option>
                  <option value="medium">{t.durationMedium}</option>
                  <option value="long">{t.durationLong}</option>
                </select>
              </div>

              {/* Sort Filter */}
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t.filterSort}
                </label>
                <select
                  value={filterSort}
                  onChange={(e) => {
                    setFilterSort(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                >
                  <option value="relevance">{t.sortRelevance}</option>
                  <option value="newest">{t.sortNewest}</option>
                  <option value="views">{t.sortViews}</option>
                  <option value="trending">{t.sortTrending}</option>
                </select>
              </div>

            </div>
          </div>
        )}

        {/* Suggestions Row */}
        {suggestions.length > 0 && query.trim() && (
          <div className="mb-6 flex items-center gap-2 flex-wrap text-xs text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-[#FFC928]" />
            <span className="font-semibold">{t.searchSuggestions}:</span>
            {suggestions.map((sug, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setQuery(sug);
                  setCurrentPage(1);
                  performSearch(sug, filterCategory, filterDuration, filterSort, 1);
                }}
                className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-[#168BE8] text-slate-700 font-medium hover:text-[#168BE8] transition-colors"
              >
                {sug}
              </button>
            ))}
          </div>
        )}

        {/* LOADING STATE */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 py-8">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="animate-pulse bg-white rounded-2xl p-3 border border-slate-100">
                <div className="aspect-video bg-slate-200 rounded-xl mb-3" />
                <div className="h-4 bg-slate-200 rounded w-3/4 mb-2" />
                <div className="h-3 bg-slate-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : error ? (
          /* ERROR STATE */
          <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
            <RefreshCw className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <h3 className="font-display font-black text-xl text-slate-900 mb-2">Search Error</h3>
            <p className="text-slate-500 text-sm mb-4">{error}</p>
            <button
              onClick={() => performSearch(query, filterCategory, filterDuration, filterSort, currentPage)}
              className="px-5 py-2 rounded-full bg-[#168BE8] text-white font-bold text-sm shadow-md"
            >
              Retry Search
            </button>
          </div>
        ) : (
          /* RESULTS CONTENT */
          <>
            {/* 1. VIDEOS TAB / ALL TAB */}
            {(activeTab === 'all' || activeTab === 'videos') && (
              <div className="mb-12">
                {activeTab === 'all' && (
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display font-black text-xl text-slate-900">
                      Videos ({totalResults})
                    </h3>
                  </div>
                )}

                {searchedVideos.length === 0 ? (
                  /* EMPTY STATE */
                  <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
                    <Search className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <h3 className="font-display font-black text-xl text-slate-900 mb-2">
                      {t.searchNoResults}
                    </h3>
                    <p className="text-slate-500 text-sm max-w-md mx-auto mb-6">
                      {t.searchTryDifferent}
                    </p>
                    {activeFilterCount > 0 && (
                      <button
                        onClick={handleResetFilters}
                        className="px-5 py-2 rounded-full bg-[#168BE8] text-white font-bold text-sm shadow-md"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                ) : viewMode === 'grid' ? (
                  /* GRID VIEW */
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {searchedVideos.map((video) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        onWatch={onWatchVideo}
                        onCreatorClick={onSelectCreator}
                        onLike={onLikeVideo}
                        onSave={onSaveVideo}
                      />
                    ))}
                  </div>
                ) : (
                  /* LIST VIEW */
                  <div className="space-y-4">
                    {searchedVideos.map((video) => (
                      <div
                        key={video.id}
                        onClick={() => onWatchVideo(video)}
                        className="group bg-white rounded-2xl p-4 border border-slate-100 hover:border-slate-300 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col sm:flex-row gap-4 sm:gap-6"
                      >
                        {/* Thumbnail */}
                        <div className="relative w-full sm:w-64 aspect-video rounded-xl overflow-hidden shrink-0 bg-slate-900">
                          <img
                            src={video.thumbnail}
                            alt={video.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-white font-mono text-xs font-semibold">
                            {video.duration}
                          </span>
                        </div>

                        {/* Details */}
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2 mb-1.5">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-[#168BE8]">
                                {video.category}
                              </span>
                              <span className="text-xs text-slate-400">
                                {video.uploadDate}
                              </span>
                            </div>

                            <h4 className="font-display font-black text-lg text-slate-900 group-hover:text-[#168BE8] transition-colors line-clamp-2 mb-2">
                              {video.title}
                            </h4>

                            <p className="text-xs sm:text-sm text-slate-500 line-clamp-2 mb-3">
                              {video.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
                            {/* Creator */}
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectCreator(video.creator.id);
                              }}
                              className="flex items-center gap-2 hover:text-[#168BE8]"
                            >
                              <img
                                src={video.creator.avatar}
                                alt={video.creator.name}
                                className="w-6 h-6 rounded-full object-cover"
                              />
                              <span className="font-bold text-slate-800">{video.creator.name}</span>
                              {video.creator.verified && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#168BE8]" />
                              )}
                            </div>

                            {/* Views */}
                            <div className="flex items-center gap-3">
                              <span className="flex items-center gap-1">
                                <Eye className="w-3.5 h-3.5" />
                                {video.views.toLocaleString()} views
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* PAGINATION CONTROLS */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-10">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="px-3.5 py-2 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-sm font-bold flex items-center gap-1 transition-all"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>{t.paginationPrev}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      {[...Array(totalPages)].map((_, i) => {
                        const pageNum = i + 1;
                        // Show first, last, and window around current
                        if (
                          pageNum === 1 || 
                          pageNum === totalPages || 
                          (pageNum >= currentPage - 1 && pageNum <= currentPage + 1)
                        ) {
                          return (
                            <button
                              key={pageNum}
                              onClick={() => setCurrentPage(pageNum)}
                              className={`w-9 h-9 rounded-full text-xs sm:text-sm font-bold transition-all ${
                                currentPage === pageNum
                                  ? 'bg-[#168BE8] text-white shadow-xs'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {pageNum}
                            </button>
                          );
                        }
                        if (pageNum === currentPage - 2 || pageNum === currentPage + 2) {
                          return <span key={pageNum} className="px-1 text-slate-400">...</span>;
                        }
                        return null;
                      })}
                    </div>

                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="px-3.5 py-2 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-sm font-bold flex items-center gap-1 transition-all"
                    >
                      <span>{t.paginationNext}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 2. CREATORS TAB / ALL TAB */}
            {(activeTab === 'all' || activeTab === 'creators') && combinedCreators.length > 0 && (
              <div className="mb-12">
                {activeTab === 'all' && (
                  <h3 className="font-display font-black text-xl text-slate-900 mb-4">
                    Creators & Channels ({combinedCreators.length})
                  </h3>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {combinedCreators.slice(0, activeTab === 'all' ? 3 : 24).map((creator) => (
                    <div
                      key={creator.id}
                      onClick={() => onSelectCreator(creator.handle || creator.id)}
                      className="group bg-white rounded-2xl p-5 border border-slate-100 hover:border-slate-300 shadow-xs hover:shadow-md transition-all cursor-pointer flex items-center justify-between"
                    >
                      <div className="flex items-center gap-4">
                        <img
                          src={creator.avatar}
                          alt={creator.name}
                          className="w-14 h-14 rounded-full object-cover ring-2 ring-slate-100"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-bold text-slate-900 group-hover:text-[#168BE8] transition-colors">
                              {(creator as any).displayName || creator.name}
                            </h4>
                            {creator.verified && (
                              <CheckCircle2 className="w-4 h-4 text-[#168BE8]" />
                            )}
                          </div>
                          <p className="text-xs text-slate-400">@{creator.handle}</p>
                          <p className="text-xs font-semibold text-slate-600 mt-1">
                            {((creator as any).subscriberCount ?? creator.subscribersCount ?? creator.followers ?? 0).toLocaleString()} {t.subscribers}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={(e) => onToggleFollow(creator.id, e)}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                          creator.isFollowed || (creator as any).isSubscribed
                            ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            : 'bg-slate-900 text-white hover:bg-[#168BE8]'
                        }`}
                      >
                        {creator.isFollowed || (creator as any).isSubscribed ? t.followingCreator : t.followCreator}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. CATEGORIES TAB / ALL TAB */}
            {(activeTab === 'all' || activeTab === 'categories') && filteredCategories.length > 0 && (
              <div>
                {activeTab === 'all' && (
                  <h3 className="font-display font-black text-xl text-slate-900 mb-4">
                    Categories ({filteredCategories.length})
                  </h3>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {filteredCategories.slice(0, activeTab === 'all' ? 4 : 16).map((cat) => (
                    <div
                      key={cat.id}
                      onClick={() => onSelectCategory(cat.id)}
                      className="group bg-white rounded-2xl p-4 border border-slate-100 hover:border-[#168BE8] shadow-xs hover:shadow-md transition-all cursor-pointer"
                    >
                      <h4 className="font-bold text-slate-900 group-hover:text-[#168BE8] transition-colors">
                        {cat.name}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">{cat.videoCount} videos</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
};
