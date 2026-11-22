import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  UserCheck, 
  UserPlus, 
  Share2, 
  Film, 
  Flame, 
  FolderHeart, 
  Info, 
  ArrowLeft,
  Calendar,
  Globe,
  Eye,
  Flag,
  Search,
  ExternalLink,
  MapPin,
  Clock,
  Sparkles,
  Play,
  Layers,
  ThumbsUp,
  Settings,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { Creator, CreatorChannel, Video, Playlist, UserProfile } from '../types';
import { VideoCard } from './VideoCard';
import { ReportModal } from './ReportModal';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface CreatorProfileViewProps {
  creator: Creator | CreatorChannel;
  creatorVideos?: Video[];
  currentUser?: UserProfile | null;
  onWatchVideo: (video: Video) => void;
  onToggleFollow?: (creatorId: string, e?: React.MouseEvent) => void;
  onBack: () => void;
  onLikeVideo?: (videoId: string, e?: React.MouseEvent) => void;
  onSaveVideo?: (videoId: string, e?: React.MouseEvent) => void;
  onNavigateToStudioSettings?: () => void;
}

export const CreatorProfileView: React.FC<CreatorProfileViewProps> = ({
  creator: initialCreator,
  creatorVideos: initialVideos = [],
  currentUser,
  onWatchVideo,
  onToggleFollow,
  onBack,
  onLikeVideo,
  onSaveVideo,
  onNavigateToStudioSettings
}) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'home' | 'videos' | 'shorts' | 'playlists' | 'about'>('home');
  
  // Live channel state
  const [channel, setChannel] = useState<CreatorChannel>(() => ({
    ...initialCreator,
    channelId: (initialCreator as CreatorChannel).channelId || initialCreator.id,
    ownerId: (initialCreator as CreatorChannel).ownerId || initialCreator.id,
    displayName: (initialCreator as CreatorChannel).displayName || initialCreator.name,
    banner: (initialCreator as CreatorChannel).banner || initialCreator.coverImage || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600&auto=format&fit=crop&q=80',
    subscriberCount: (initialCreator as CreatorChannel).subscriberCount ?? initialCreator.followers ?? 0,
    totalVideos: (initialCreator as CreatorChannel).totalVideos ?? initialVideos.length,
    isSubscribed: (initialCreator as CreatorChannel).isSubscribed ?? initialCreator.isFollowed ?? false
  }));

  const [featuredVideo, setFeaturedVideo] = useState<Video | undefined>(undefined);
  const [latestVideos, setLatestVideos] = useState<Video[]>(initialVideos);
  const [popularVideos, setPopularVideos] = useState<Video[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [shorts, setShorts] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);

  // Videos tab state: search, sort, pagination
  const [videoSearchQuery, setVideoSearchQuery] = useState('');
  const [videoSort, setVideoSort] = useState<'latest' | 'views' | 'likes'>('latest');
  const [videoPage, setVideoPage] = useState(1);
  const [videoTotalPages, setVideoTotalPages] = useState(1);
  const [channelVideosList, setChannelVideosList] = useState<Video[]>(initialVideos);
  const [loadingVideos, setLoadingVideos] = useState(false);

  // Interaction states
  const [copied, setCopied] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  // Canonical handle
  const cleanHandle = (channel.handle || initialCreator.handle || '').replace(/^@/, '');
  const isOwner = currentUser?.id === channel.channelId || currentUser?.id === channel.ownerId;

  // 1. Load comprehensive channel data from real backend
  useEffect(() => {
    let isMounted = true;
    const loadChannelData = async () => {
      setLoading(true);
      try {
        const handleOrId = cleanHandle || channel.id;
        const data = await api.getChannel(handleOrId);
        if (isMounted && data) {
          setChannel(data.channel);
          setFeaturedVideo(data.featuredVideo);
          setLatestVideos(data.latestUploads);
          setPopularVideos(data.popularVideos);
          setPlaylists(data.playlists);
          if (data.latestUploads.length > 0 && channelVideosList.length === 0) {
            setChannelVideosList(data.latestUploads);
          }
        }
      } catch {
        // Fallback to initial provided data
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadChannelData();
    return () => { isMounted = false; };
  }, [cleanHandle, channel.id]);

  // 2. Fetch tab-specific data when active tab changes
  useEffect(() => {
    if (activeTab === 'videos') {
      fetchFilteredVideos();
    } else if (activeTab === 'shorts') {
      api.getChannelShorts(cleanHandle || channel.id)
        .then(res => setShorts(res.shorts))
        .catch(() => {});
    } else if (activeTab === 'playlists') {
      api.getChannelPlaylists(cleanHandle || channel.id)
        .then(res => setPlaylists(res.playlists))
        .catch(() => {});
    }
  }, [activeTab, videoSort, videoPage]);

  const fetchFilteredVideos = async () => {
    setLoadingVideos(true);
    try {
      const res = await api.getChannelVideos(cleanHandle || channel.id, {
        sort: videoSort,
        search: videoSearchQuery.trim() || undefined,
        page: videoPage,
        limit: 12
      });
      setChannelVideosList(res.videos);
      setVideoTotalPages(res.totalPages || 1);
    } catch {
      // Fallback: local filtering of initialVideos
      let list = [...initialVideos];
      if (videoSearchQuery.trim()) {
        const q = videoSearchQuery.toLowerCase().trim();
        list = list.filter(v => v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
      }
      if (videoSort === 'views') {
        list.sort((a, b) => (b.views || 0) - (a.views || 0));
      } else if (videoSort === 'likes') {
        list.sort((a, b) => (b.likes || 0) - (a.likes || 0));
      } else {
        list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      }
      setChannelVideosList(list);
    } finally {
      setLoadingVideos(false);
    }
  };

  const handleVideoSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setVideoPage(1);
    fetchFilteredVideos();
  };

  // Subscribe toggle handler
  const handleSubscribeToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOwner) return;

    if (!api.getToken()) {
      if (onToggleFollow) onToggleFollow(channel.channelId, e);
      return;
    }

    setSubscribing(true);
    try {
      const res = await api.subscribeChannel(cleanHandle || channel.channelId);
      setChannel(prev => ({
        ...prev,
        isSubscribed: res.isSubscribed,
        isFollowed: res.isSubscribed,
        subscriberCount: res.subscriberCount,
        followers: res.subscriberCount,
        subscribersCount: res.subscriberCount
      }));
      if (onToggleFollow) {
        onToggleFollow(channel.channelId, e);
      }
    } catch (err: any) {
      alert(err.message || 'Subscription failed');
    } finally {
      setSubscribing(false);
    }
  };

  // Share handler
  const handleShare = async () => {
    const channelUrl = `${window.location.origin}/channel/${cleanHandle}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${channel.displayName || channel.name} on CHENLLA`,
          text: `Check out ${channel.displayName || channel.name}'s channel on CHENLLA: Watch. Create. Share.`,
          url: channelUrl
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(channelUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  const bannerImg = channel.banner || channel.coverImage || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600&auto=format&fit=crop&q=80';
  const avatarImg = channel.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanHandle}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 pb-20 text-slate-900 dark:text-slate-100">
      
      {/* Top back navigation bar */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 py-3 px-4 sm:px-6 sticky top-0 z-20 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-[#168BE8] transition-colors focus:outline-none focus:ring-2 focus:ring-[#168BE8] rounded-lg px-2 py-1"
            aria-label="Back to previous page"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              @{cleanHandle}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#168BE8]/10 text-[#168BE8]">
              {channel.category || 'Creator'}
            </span>
          </div>
        </div>
      </div>

      {/* 1. Channel Banner */}
      <div className="relative h-44 sm:h-64 md:h-80 w-full overflow-hidden bg-slate-900">
        <img
          src={bannerImg}
          alt={`${channel.displayName || channel.name} banner cover`}
          className="w-full h-full object-cover transition-opacity duration-300"
          loading="eager"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-black/20 to-transparent" />
      </div>

      {/* 2. Creator Channel Header Card */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 sm:-mt-20 relative z-10 mb-8">
        <div className="bg-white dark:bg-slate-900 rounded-[28px] p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-xl flex flex-col md:flex-row md:items-end justify-between gap-6">
          
          {/* Avatar and Details */}
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
            <div className="relative p-1 rounded-full bg-gradient-to-tr from-[#168BE8] via-[#7C3AED] to-[#FFC928] shadow-xl shrink-0">
              <img
                src={avatarImg}
                alt={`${channel.displayName || channel.name} avatar`}
                className="w-24 h-24 sm:w-32 sm:h-32 rounded-full object-cover border-4 border-white dark:border-slate-900"
              />
              {channel.verified && (
                <div 
                  className="absolute bottom-1 right-1 bg-white dark:bg-slate-900 rounded-full p-1 shadow-md"
                  title="Verified Creator Partner"
                >
                  <CheckCircle2 className="w-6 h-6 text-[#168BE8] fill-white dark:fill-slate-900" />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight">
                  {channel.displayName || channel.name}
                </h1>
                {channel.verified && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-[#168BE8] bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-2 py-0.5 rounded-full">
                    Verified
                  </span>
                )}
              </div>

              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                @{cleanHandle}
              </p>
              
              {/* Core Statistics */}
              <div className="flex items-center justify-center sm:justify-start gap-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-semibold pt-1 flex-wrap">
                <span className="font-bold text-slate-900 dark:text-white">
                  {channel.subscriberCount.toLocaleString()} {t.tribeMembers}
                </span>
                <span>•</span>
                <span>{channel.totalVideos} {t.channelVideos.toLowerCase()}</span>
                <span>•</span>
                <span>{channel.totalViews.toLocaleString()} {t.totalViews.toLowerCase()}</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/60 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  <span>{t.allyCommunity}</span>
                </span>
              </div>

              {/* Bio summary */}
              {channel.bio && (
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl line-clamp-2 pt-1 font-normal">
                  {channel.bio}
                </p>
              )}

              {/* Location & Website preview */}
              <div className="flex items-center justify-center sm:justify-start gap-4 text-[11px] text-slate-500 dark:text-slate-400 font-medium pt-1 flex-wrap">
                {channel.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" />
                    {channel.location}
                  </span>
                )}
                {channel.website && (
                  <a 
                    href={channel.website} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[#168BE8] hover:underline"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    {channel.website.replace(/^https?:\/\//, '')}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons: Subscribe / Share / Report / Studio Settings */}
          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            
            {/* Share Channel Button */}
            <button
              onClick={handleShare}
              className="p-3 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors relative focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              title={t.shareChannel}
              aria-label={t.shareChannel}
            >
              <Share2 className="w-5 h-5" />
              {copied && (
                <span className="absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 bg-slate-900 text-white text-[11px] rounded-lg font-bold whitespace-nowrap shadow-lg animate-in fade-in">
                  {t.copiedToClipboard}
                </span>
              )}
            </button>

            {/* Report Channel Button */}
            {!isOwner && (
              <button
                onClick={() => setIsReportOpen(true)}
                className="p-3 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 transition-colors focus:outline-none focus:ring-2 focus:ring-rose-500"
                title={t.reportChannel}
                aria-label={t.reportChannel}
              >
                <Flag className="w-5 h-5" />
              </button>
            )}

            {/* Creator Studio Settings Shortcut if Owner */}
            {isOwner && onNavigateToStudioSettings && (
              <button
                onClick={onNavigateToStudioSettings}
                className="flex items-center gap-2 px-5 py-3 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs shadow-xs transition-all"
              >
                <Settings className="w-4 h-4 text-[#168BE8]" />
                <span>{t.channelSettings}</span>
              </button>
            )}

            {/* Subscribe / Subscribed Toggle Button */}
            {!isOwner ? (
              <button
                id={`channel-subscribe-btn-${cleanHandle}`}
                onClick={handleSubscribeToggle}
                disabled={subscribing}
                className={`flex items-center gap-2 px-7 py-3 rounded-full font-bold text-sm transition-all shadow-md active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#168BE8] ${
                  channel.isSubscribed
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-300 dark:hover:bg-slate-700'
                    : 'bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1375c5] hover:to-[#692ec9] text-white shadow-blue-500/25'
                }`}
                aria-label={channel.isSubscribed ? t.unsubscribe : t.subscribe}
              >
                {channel.isSubscribed ? (
                  <>
                    <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.subscribed}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>{t.subscribe}</span>
                  </>
                )}
              </button>
            ) : (
              <div className="px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-500">
                Your Channel
              </div>
            )}

          </div>

        </div>
      </header>

      {/* 3. Channel Navigation Tabs */}
      <nav aria-label="Channel tabs" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'home', label: t.channelHome, icon: Sparkles },
            { id: 'videos', label: `${t.channelVideos} (${channel.totalVideos})`, icon: Film },
            { id: 'shorts', label: t.channelShorts, icon: Flame },
            { id: 'playlists', label: `${t.channelPlaylists} (${playlists.length})`, icon: FolderHeart },
            { id: 'about', label: t.channelAbout, icon: Info },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as any)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-[#168BE8] ${
                activeTab === id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* 4. Tab Contents */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* ======================================================== */}
        {/* TAB 1: HOME */}
        {/* ======================================================== */}
        {activeTab === 'home' && (
          <div className="space-y-12">
            
            {/* Featured Video Showcase */}
            {featuredVideo && (
              <section aria-labelledby="featured-video-heading" className="bg-white dark:bg-slate-900 rounded-[24px] p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-xs">
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles className="w-4 h-4 text-[#FFC928]" />
                  <h2 id="featured-video-heading" className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {t.featuredVideo}
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div 
                    onClick={() => onWatchVideo(featuredVideo)}
                    className="lg:col-span-7 relative aspect-video rounded-2xl overflow-hidden bg-slate-900 cursor-pointer group shadow-md"
                  >
                    <img 
                      src={featuredVideo.thumbnail} 
                      alt={featuredVideo.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                      <div className="w-14 h-14 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      </div>
                    </div>
                    <span className="absolute bottom-3 right-3 px-2 py-1 bg-black/80 text-white font-mono text-[11px] font-bold rounded-md">
                      {featuredVideo.duration}
                    </span>
                  </div>

                  <div className="lg:col-span-5 space-y-3">
                    <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#168BE8]/10 text-[#168BE8]">
                      {featuredVideo.category}
                    </span>
                    <h3 
                      onClick={() => onWatchVideo(featuredVideo)}
                      className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white hover:text-[#168BE8] cursor-pointer transition-colors"
                    >
                      {featuredVideo.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                      {featuredVideo.description}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-semibold pt-1">
                      <span>{featuredVideo.views.toLocaleString()} views</span>
                      <span>•</span>
                      <span>{featuredVideo.likes.toLocaleString()} likes</span>
                    </div>
                    <button
                      onClick={() => onWatchVideo(featuredVideo)}
                      className="mt-2 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs hover:bg-slate-800 transition-colors shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Watch Featured Video</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Latest Uploads */}
            <section aria-labelledby="latest-uploads-heading" className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 id="latest-uploads-heading" className="font-display font-bold text-xl text-slate-900 dark:text-white">
                  {t.latestUploads}
                </h2>
                <button
                  onClick={() => setActiveTab('videos')}
                  className="text-xs font-bold text-[#168BE8] hover:underline"
                >
                  View All ({channel.totalVideos})
                </button>
              </div>

              {latestVideos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                  {latestVideos.slice(0, 8).map(video => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      onWatch={onWatchVideo}
                      onLike={onLikeVideo}
                      onSave={onSaveVideo}
                    />
                  ))}
                </div>
              ) : (
                <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800">
                  <Film className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-500">{t.noChannelVideos}</p>
                </div>
              )}
            </section>

            {/* Popular Videos Section */}
            {popularVideos.length > 0 && (
              <section aria-labelledby="popular-videos-heading" className="space-y-4">
                <h2 id="popular-videos-heading" className="font-display font-bold text-xl text-slate-900 dark:text-white">
                  {t.popularVideos}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                  {popularVideos.slice(0, 4).map(video => (
                    <VideoCard
                      key={`pop-${video.id}`}
                      video={video}
                      onWatch={onWatchVideo}
                      onLike={onLikeVideo}
                      onSave={onSaveVideo}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Playlists Preview on Home */}
            {playlists.length > 0 && (
              <section aria-labelledby="channel-playlists-heading" className="space-y-4">
                <h2 id="channel-playlists-heading" className="font-display font-bold text-xl text-slate-900 dark:text-white">
                  {t.channelPlaylists}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                  {playlists.slice(0, 3).map(pl => (
                    <div 
                      key={pl.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-xs p-3 space-y-3"
                    >
                      <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900">
                        <img
                          src={pl.thumbnail}
                          alt={pl.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-y-0 right-0 w-1/3 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center text-white">
                          <Layers className="w-5 h-5 mb-1 text-[#FFC928]" />
                          <span className="text-xs font-bold">{pl.videoCount} videos</span>
                        </div>
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">{pl.title}</h4>
                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{pl.description || 'Public playlist'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: VIDEOS (Filter, Search, Sort, Pagination) */}
        {/* ======================================================== */}
        {activeTab === 'videos' && (
          <div className="space-y-6">
            
            {/* Search and Sort Toolbar */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
              
              {/* Channel search input */}
              <form onSubmit={handleVideoSearchSubmit} className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={videoSearchQuery}
                  onChange={(e) => setVideoSearchQuery(e.target.value)}
                  placeholder={t.searchChannelPlaceholder}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </form>

              {/* Sort selector */}
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <span className="text-xs font-semibold text-slate-500">{t.filterSort}:</span>
                {[
                  { id: 'latest', label: t.sortNewest },
                  { id: 'views', label: t.sortViews },
                  { id: 'likes', label: 'Most Liked' },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={() => {
                      setVideoSort(id as any);
                      setVideoPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      videoSort === id
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

            </div>

            {/* Video Grid or Loading */}
            {loadingVideos ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="animate-pulse space-y-3">
                    <div className="aspect-video bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                    <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : channelVideosList.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {channelVideosList.map(video => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    onWatch={onWatchVideo}
                    onLike={onLikeVideo}
                    onSave={onSaveVideo}
                  />
                ))}
              </div>
            ) : (
              <div className="p-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <Film className="w-12 h-12 text-slate-300 mx-auto" />
                <h4 className="font-bold text-slate-800 dark:text-slate-200">
                  {videoSearchQuery ? t.noChannelVideosFound : t.noChannelVideos}
                </h4>
                {videoSearchQuery && (
                  <button
                    onClick={() => {
                      setVideoSearchQuery('');
                      setVideoPage(1);
                      fetchFilteredVideos();
                    }}
                    className="text-xs font-bold text-[#168BE8] hover:underline"
                  >
                    Clear Search Filter
                  </button>
                )}
              </div>
            )}

            {/* Pagination Controls */}
            {videoTotalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-6">
                <button
                  disabled={videoPage <= 1}
                  onClick={() => setVideoPage(p => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
                >
                  <ChevronLeft className="w-4 h-4 inline mr-1" />
                  {t.paginationPrev}
                </button>
                <span className="text-xs font-semibold text-slate-500">
                  {videoPage} / {videoTotalPages}
                </span>
                <button
                  disabled={videoPage >= videoTotalPages}
                  onClick={() => setVideoPage(p => Math.min(videoTotalPages, p + 1))}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
                >
                  {t.paginationNext}
                  <ChevronRight className="w-4 h-4 inline ml-1" />
                </button>
              </div>
            )}

          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: SHORTS */}
        {/* ======================================================== */}
        {activeTab === 'shorts' && (
          <div>
            {shorts.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {shorts.map(video => (
                  <div
                    key={video.id}
                    onClick={() => onWatchVideo(video)}
                    className="group relative aspect-[9/16] rounded-2xl overflow-hidden bg-slate-900 shadow-md cursor-pointer transform hover:scale-[1.02] transition-all"
                  >
                    <img src={video.thumbnail} alt={video.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <p className="font-bold text-xs line-clamp-2">{video.title}</p>
                      <p className="text-[10px] text-slate-300 mt-1 flex items-center gap-1">
                        <Eye className="w-3 h-3" /> {(video.views / 1000).toFixed(0)}K
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <Flame className="w-12 h-12 text-slate-300 mx-auto" />
                <h4 className="font-bold text-slate-800 dark:text-slate-200">{t.noChannelShorts}</h4>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 4: PLAYLISTS */}
        {/* ======================================================== */}
        {activeTab === 'playlists' && (
          <div>
            {playlists.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {playlists.map(pl => (
                  <div 
                    key={pl.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 space-y-3"
                  >
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900">
                      <img
                        src={pl.thumbnail}
                        alt={pl.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-y-0 right-0 w-1/3 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center text-white">
                        <FolderHeart className="w-6 h-6 mb-1 text-[#FFC928]" />
                        <span className="text-xs font-bold">{pl.videoCount} videos</span>
                      </div>
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">{pl.title}</h4>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{pl.description || 'Public playlist'}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
                <FolderHeart className="w-12 h-12 text-slate-300 mx-auto" />
                <h4 className="font-bold text-slate-800 dark:text-slate-200">{t.noChannelPlaylists}</h4>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 5: ABOUT */}
        {/* ======================================================== */}
        {activeTab === 'about' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Bio & Details */}
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-2">
                  Description
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {channel.bio || 'This creator has not added a detailed bio yet.'}
                </p>
              </div>

              {/* Social Links */}
              {channel.socialLinks && Object.keys(channel.socialLinks).length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white mb-3">
                    {t.channelLinks}
                  </h4>
                  <div className="flex flex-wrap gap-2.5">
                    {Object.entries(channel.socialLinks).map(([platform, url]) => {
                      if (!url) return null;
                      return (
                        <a
                          key={platform}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
                        >
                          <Globe className="w-3.5 h-3.5 text-[#168BE8]" />
                          <span className="capitalize">{platform}</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Channel Statistics Card */}
            <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
                {t.channelStats}
              </h3>

              <div className="space-y-3.5 text-xs text-slate-700 dark:text-slate-300 font-semibold">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#168BE8]" />
                    {t.joinedOn}
                  </span>
                  <span>{new Date(channel.createdAt || Date.now()).toLocaleDateString()}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#F04444]" />
                    Total Views
                  </span>
                  <span>{channel.totalViews.toLocaleString()}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-500" />
                    {t.tribeMembers}
                  </span>
                  <span>{channel.subscriberCount.toLocaleString()}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-2">
                    <Film className="w-4 h-4 text-[#7C3AED]" />
                    Videos
                  </span>
                  <span>{channel.totalVideos}</span>
                </div>

                {channel.location && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-amber-500" />
                      Location
                    </span>
                    <span>{channel.location}</span>
                  </div>
                )}
              </div>

              {!isOwner && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => setIsReportOpen(true)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors"
                  >
                    <Flag className="w-4 h-4" />
                    <span>{t.reportChannel}</span>
                  </button>
                </div>
              )}
            </div>

          </div>
        )}

      </main>

      {/* Report Channel Modal */}
      <ReportModal
        isOpen={isReportOpen}
        channelHandle={cleanHandle}
        channelName={channel.displayName || channel.name}
        targetType="channel"
        onClose={() => setIsReportOpen(false)}
      />

    </div>
  );
};
