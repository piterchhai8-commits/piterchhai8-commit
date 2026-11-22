import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Eye, 
  ThumbsUp, 
  MessageSquare, 
  Video as VideoIcon, 
  Calendar, 
  ArrowUpRight, 
  Play, 
  Sparkles,
  Loader2,
  AlertTriangle,
  Clock
} from 'lucide-react';
import { ChannelAnalytics, Video } from '../../types';
import { api } from '../../services/api';
import { useI18n } from '../../i18n';

interface ChannelAnalyticsTabProps {
  onWatchVideo?: (video: Video) => void;
}

export const ChannelAnalyticsTab: React.FC<ChannelAnalyticsTabProps> = ({
  onWatchVideo
}) => {
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<ChannelAnalytics | null>(null);
  const [selectedTimelineMetric, setSelectedTimelineMetric] = useState<'total' | 'new'>('new');

  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCreatorChannelAnalytics();
      setAnalytics(data.analytics);
    } catch (err: any) {
      setError(err.message || 'Failed to load channel analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#168BE8] mb-2" />
        <p className="text-xs font-bold">{t.loading}</p>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm font-semibold flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error || 'Unable to load analytics'}</span>
        </div>
        <button
          onClick={fetchAnalytics}
          className="px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
        >
          {t.actionRetry}
        </button>
      </div>
    );
  }

  const {
    subscribers,
    subscriberGrowth,
    totalViews,
    totalLikes,
    totalComments,
    totalVideos,
    topVideos,
    recentPerformance
  } = analytics;

  // Max value for timeline scaling
  const maxTimelineVal = Math.max(
    ...subscriberGrowth.timeline.map(p => selectedTimelineMetric === 'new' ? p.newSubscribers : p.count),
    1
  );

  return (
    <div className="space-y-8">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white">
              {t.channelAnalyticsTab || 'Channel Analytics'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              Live Data
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Persisted audience growth, view counts, and engagement performance across all published content.
          </p>
        </div>

        <button
          onClick={fetchAnalytics}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          Refresh Metrics
        </button>
      </div>

      {/* 1. KEY KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Subscribers */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">{t.subscribers}</span>
            <Users className="w-4 h-4 text-[#168BE8]" />
          </div>
          <div className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {subscribers.toLocaleString()}
          </div>
          <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 pt-1">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>+{subscriberGrowth.last30Days} in 30 days ({subscriberGrowth.growthRatePercent}%)</span>
          </div>
        </div>

        {/* Total Views */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">{t.totalViews}</span>
            <Eye className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <div className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {totalViews.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-slate-400 pt-1">
            {recentPerformance.viewsLast30Days.toLocaleString()} views last 30d
          </div>
        </div>

        {/* Total Likes */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">{t.totalLikes}</span>
            <ThumbsUp className="w-4 h-4 text-rose-500" />
          </div>
          <div className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {totalLikes.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-slate-400 pt-1">
            {recentPerformance.likesLast30Days.toLocaleString()} likes last 30d
          </div>
        </div>

        {/* Total Content Videos */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">{t.totalVideos}</span>
            <VideoIcon className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {totalVideos.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-slate-400 pt-1">
            {recentPerformance.newUploadsLast30Days} uploaded in last 30d
          </div>
        </div>
      </div>

      {/* 2. SUBSCRIBER GROWTH TIMELINE & WINDOW BREAKDOWN */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Timeline Chart */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#168BE8]" />
                <span>{t.subscriberGrowth || 'Subscriber Growth Timeline'}</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Daily TRIBE acquisition trends across the last 14 days
              </p>
            </div>

            {/* Toggle metric */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold self-start">
              <button
                onClick={() => setSelectedTimelineMetric('new')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  selectedTimelineMetric === 'new'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {t.tribeMembers || 'New TRIBE Members'}
              </button>
              <button
                onClick={() => setSelectedTimelineMetric('total')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  selectedTimelineMetric === 'total'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Cumulative
              </button>
            </div>
          </div>

          {/* Bar Chart Representation */}
          <div className="pt-4">
            <div className="h-44 flex items-end gap-1.5 sm:gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              {subscriberGrowth.timeline.map((point, idx) => {
                const val = selectedTimelineMetric === 'new' ? point.newSubscribers : point.count;
                const heightPercent = Math.max(8, Math.round((val / maxTimelineVal) * 100));
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1 group relative">
                    {/* Tooltip on hover */}
                    <div className="absolute bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-slate-900 text-white text-[10px] font-bold px-2 py-1 rounded-md shadow-lg z-20 whitespace-nowrap">
                      {point.date}: {val} {selectedTimelineMetric === 'new' ? 'new' : 'total'}
                    </div>
                    
                    {/* Bar */}
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        selectedTimelineMetric === 'new'
                          ? (point.newSubscribers > 0 ? 'bg-[#168BE8] group-hover:bg-[#1275c5]' : 'bg-slate-200 dark:bg-slate-800')
                          : 'bg-gradient-to-t from-[#168BE8] to-[#7C3AED]'
                      }`}
                    />
                    
                    {/* Date label */}
                    <span className="text-[9px] text-slate-400 truncate max-w-full font-mono">
                      {point.date.slice(8)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Growth Windows & Conversion */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#7C3AED]" />
            <span>Growth Windows</span>
          </h3>

          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">Last 7 Days</p>
                <p className="font-display font-black text-xl text-slate-900 dark:text-white mt-0.5">
                  +{subscriberGrowth.last7Days}
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-full">
                Active
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">Last 30 Days</p>
                <p className="font-display font-black text-xl text-slate-900 dark:text-white mt-0.5">
                  +{subscriberGrowth.last30Days}
                </p>
              </div>
              <span className="text-xs font-bold text-[#168BE8] bg-sky-50 dark:bg-sky-950/50 px-2.5 py-1 rounded-full">
                +{subscriberGrowth.growthRatePercent}%
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium">Last 90 Days</p>
                <p className="font-display font-black text-xl text-slate-900 dark:text-white mt-0.5">
                  +{subscriberGrowth.last90Days}
                </p>
              </div>
              <span className="text-xs font-bold text-purple-600 bg-purple-50 dark:bg-purple-950/50 px-2.5 py-1 rounded-full">
                Quarterly
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* 3. TOP PERFORMING VIDEOS LIST */}
      <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FFC928]" />
            <span>{t.topPerformingVideos || 'Top Performing Videos'}</span>
          </h3>
          <span className="text-xs text-slate-400">Ranked by total views</span>
        </div>

        {topVideos.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <p className="text-xs">{t.noVideosYet || 'No videos published yet.'}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {topVideos.map((video, rank) => (
              <div
                key={video.id}
                className="p-3 sm:p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/60 dark:hover:bg-slate-800/70 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 font-display font-black text-slate-400 text-sm text-center shrink-0">
                    #{rank + 1}
                  </span>
                  <img
                    src={video.thumbnail}
                    alt={video.title}
                    className="w-20 h-12 rounded-lg object-cover shrink-0 cursor-pointer"
                    onClick={() => onWatchVideo && onWatchVideo(video)}
                  />
                  <div className="min-w-0">
                    <h4
                      onClick={() => onWatchVideo && onWatchVideo(video)}
                      className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate hover:text-[#168BE8] cursor-pointer"
                    >
                      {video.title}
                    </h4>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
                      <span>{video.category}</span>
                      <span>•</span>
                      <span>{video.duration}</span>
                      <span>•</span>
                      <span>{video.views.toLocaleString()} views</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300 self-end sm:self-auto shrink-0">
                  <div className="flex items-center gap-1 text-rose-500">
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{video.likes}</span>
                  </div>
                  <div className="flex items-center gap-1 text-sky-500">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{video.commentsCount || 0}</span>
                  </div>
                  {onWatchVideo && (
                    <button
                      onClick={() => onWatchVideo(video)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-[#168BE8] text-white text-[11px] font-bold flex items-center gap-1 transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Watch</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
};
