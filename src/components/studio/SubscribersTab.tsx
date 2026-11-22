import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  Calendar, 
  ChevronLeft, 
  ChevronRight, 
  UserCheck, 
  Loader2, 
  ExternalLink,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { ChannelSubscriber } from '../../types';
import { api } from '../../services/api';
import { useI18n } from '../../i18n';

interface SubscribersTabProps {
  onViewChannel?: (handle: string) => void;
}

export const SubscribersTab: React.FC<SubscribersTabProps> = ({
  onViewChannel
}) => {
  const { t } = useI18n();
  const [subscribers, setSubscribers] = useState<ChannelSubscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Search & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSubscribers, setTotalSubscribers] = useState(0);

  const fetchSubscribers = async (search = searchQuery, pg = page) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCreatorSubscribers({
        search: search.trim() || undefined,
        page: pg,
        limit: 15
      });
      setSubscribers(data.subscribers || []);
      setTotalSubscribers(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setPage(data.page || 1);
    } catch (err: any) {
      setError(err.message || 'Failed to load subscribers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscribers();
  }, [page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchSubscribers(searchQuery, 1);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white">
              {t.subscribersListTab || 'TRIBE Members'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#168BE8]/10 text-[#168BE8]">
              {totalSubscribers} Total
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Private management of authenticated members who joined your TRIBE.
          </p>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="relative sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or handle..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
          />
        </form>
      </div>

      {/* Privacy Guarantee Note */}
      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 flex items-center gap-2.5 text-slate-500 text-xs">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          Privacy protection active: Only public display names, avatars, and handles are shown. Private emails and credentials are never exposed.
        </span>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => fetchSubscribers()}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
          >
            {t.actionRetry}
          </button>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="py-20 text-center text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#168BE8] mb-2" />
          <p className="text-xs font-bold">{t.loading}</p>
        </div>
      ) : subscribers.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-2">
          <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
          <h4 className="font-display font-bold text-sm text-slate-700 dark:text-slate-300">
            {searchQuery ? 'No TRIBE members match your search' : (t.noSubscribersYet || 'No TRIBE members yet')}
          </h4>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {searchQuery 
              ? 'Try searching with a different username or handle.' 
              : 'Share your channel and upload original content to build your CIRCLE on CHENLLA!'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4 sm:px-6">{t.tribeMembers || 'TRIBE Member'}</th>
                  <th className="py-3 px-4">Handle</th>
                  <th className="py-3 px-4">Joined TRIBE</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {subscribers.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    {/* Subscriber Name & Avatar */}
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <img
                          src={sub.avatar}
                          alt={sub.name}
                          className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                        />
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {sub.name}
                          </p>
                          <span className="text-[10px] text-slate-400 sm:hidden">
                            @{sub.handle}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Handle */}
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                      @{sub.handle}
                    </td>

                    {/* Subscribed Date */}
                    <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{new Date(sub.subscribedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                      </div>
                    </td>

                    {/* Action */}
                    <td className="py-3.5 px-4 text-right">
                      {onViewChannel && (
                        <button
                          onClick={() => onViewChannel(sub.handle)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold shadow-2xs transition-colors"
                        >
                          <span>Channel</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination bar */}
          {totalPages > 1 && (
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Page {page} of {totalPages} ({totalSubscribers} {t.tribeMembers || 'TRIBE members'})
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
