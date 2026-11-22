import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Heart, 
  ThumbsUp, 
  ThumbsDown, 
  MessageSquare, 
  Share2, 
  Bookmark, 
  Volume2, 
  VolumeX, 
  Play, 
  Pause, 
  ChevronUp, 
  ChevronDown, 
  CheckCircle2, 
  Music, 
  Flag, 
  X, 
  Send, 
  Sparkles,
  ArrowLeft,
  RotateCcw
} from 'lucide-react';
import { Video, UserProfile, Comment } from '../types';
import { useI18n } from '../i18n';
import { api } from '../services/api';
import { ReportModal } from './ReportModal';

interface ShortsViewProps {
  user: UserProfile;
  onCreatorClick?: (creatorId: string) => void;
  onBackToHome?: () => void;
  onOpenAuth?: () => void;
}

export const ShortsView: React.FC<ShortsViewProps> = ({
  user,
  onCreatorClick,
  onBackToHome,
  onOpenAuth
}) => {
  const { t } = useI18n();

  const [shorts, setShorts] = useState<Video[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true); // Default muted for browser autoplay policy
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  // Comments Sheet state
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [commentsList, setCommentsList] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Engagement state overrides per short
  const [likedShorts, setLikedShorts] = useState<Record<string, { isLiked: boolean; count: number }>>({});
  const [dislikedShorts, setDislikedShorts] = useState<Record<string, boolean>>({});
  const [savedShorts, setSavedShorts] = useState<Record<string, boolean>>({});
  const [followedCreators, setFollowedCreators] = useState<Record<string, boolean>>({});

  // UI helpers
  const [showPlayPauseAnim, setShowPlayPauseAnim] = useState<boolean | null>(null);
  const [showShareToast, setShowShareToast] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [reportingVideo, setReportingVideo] = useState<Video | null>(null);

  // Reduced motion preference
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const viewTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recordedViews = useRef<Set<string>>(new Set());

  // Check prefers-reduced-motion
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Fetch Shorts from API
  const loadShorts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getShorts({ page: 1, limit: 20 });
      if (res && res.shorts && res.shorts.length > 0) {
        setShorts(res.shorts);
        // Initialize engagement maps
        const likesMap: Record<string, { isLiked: boolean; count: number }> = {};
        const savedMap: Record<string, boolean> = {};
        const followsMap: Record<string, boolean> = {};

        res.shorts.forEach(s => {
          likesMap[s.id] = { isLiked: !!s.isLiked, count: s.likes || 0 };
          savedMap[s.id] = !!s.isSaved;
          const cId = s.creatorId || s.creator.id;
          followsMap[cId] = !!s.creator.isFollowed;
        });

        setLikedShorts(likesMap);
        setSavedShorts(savedMap);
        setFollowedCreators(followsMap);
      } else {
        setShorts([]);
      }
    } catch (err: any) {
      console.error('[Shorts Load Error]', err);
      setError(err.message || 'Failed to load Shorts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShorts();
  }, [loadShorts]);

  // Handle active video playback & pause others
  useEffect(() => {
    if (shorts.length === 0) return;

    // Reset progress and description toggle
    setProgress(0);
    setDescExpanded(false);
    setIsPlaying(true);

    // Pause all non-active videos, play active video
    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (idx === activeIndex) {
        vid.currentTime = 0;
        vid.muted = isMuted;
        const playPromise = vid.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => setIsPlaying(true))
            .catch(() => {
              // Browser autoplay policy might require user gesture or muted
              vid.muted = true;
              setIsMuted(true);
              vid.play().catch(() => setIsPlaying(false));
            });
        }
      } else {
        vid.pause();
        vid.currentTime = 0;
      }
    });

    // Deduplicated view counting: only count after 3.5 seconds of sustained watch time
    if (viewTimerRef.current) {
      clearTimeout(viewTimerRef.current);
    }

    const currentShort = shorts[activeIndex];
    if (currentShort && !recordedViews.current.has(currentShort.id)) {
      viewTimerRef.current = setTimeout(() => {
        api.recordView(currentShort.id).catch(() => {});
        recordedViews.current.add(currentShort.id);
      }, 3500);
    }

    // Load comments for active short if comments drawer is open
    if (isCommentsOpen && currentShort) {
      loadComments(currentShort.id);
    }

    return () => {
      if (viewTimerRef.current) {
        clearTimeout(viewTimerRef.current);
      }
    };
  }, [activeIndex, shorts, isCommentsOpen]);

  // Sync mute state across active video
  useEffect(() => {
    const activeVideo = videoRefs.current[activeIndex];
    if (activeVideo) {
      activeVideo.muted = isMuted;
    }
  }, [isMuted, activeIndex]);

  // Scroll to index
  const scrollToShort = (index: number) => {
    if (index < 0 || index >= shorts.length || !containerRef.current) return;
    const container = containerRef.current;
    const targetChild = container.children[index] as HTMLElement;
    if (targetChild) {
      targetChild.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start'
      });
      setActiveIndex(index);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when user is typing in comment input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToShort(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToShort(activeIndex - 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMuted(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, shorts.length, prefersReducedMotion]);

  // Observer on scroll
  const handleScroll = () => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const scrollPos = container.scrollTop;
    const height = container.clientHeight;
    if (height > 0) {
      const newIndex = Math.round(scrollPos / height);
      if (newIndex !== activeIndex && newIndex >= 0 && newIndex < shorts.length) {
        setActiveIndex(newIndex);
      }
    }
  };

  // Play / Pause toggle
  const togglePlayPause = () => {
    const activeVideo = videoRefs.current[activeIndex];
    if (!activeVideo) return;

    if (activeVideo.paused) {
      activeVideo.play().then(() => setIsPlaying(true)).catch(() => {});
      setShowPlayPauseAnim(true);
    } else {
      activeVideo.pause();
      setIsPlaying(false);
      setShowPlayPauseAnim(false);
    }

    setTimeout(() => {
      setShowPlayPauseAnim(null);
    }, 600);
  };

  // Progress update
  const handleTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const vid = e.currentTarget;
    if (vid.duration) {
      setProgress((vid.currentTime / vid.duration) * 100);
    }
  };

  // Like action
  const handleToggleLike = async (videoId: string) => {
    if (!api.getToken() && onOpenAuth) {
      onOpenAuth();
      return;
    }

    const current = likedShorts[videoId] || { isLiked: false, count: 0 };
    const nextLiked = !current.isLiked;
    const nextCount = Math.max(0, current.count + (nextLiked ? 1 : -1));

    // Optimistic UI update
    setLikedShorts(prev => ({
      ...prev,
      [videoId]: { isLiked: nextLiked, count: nextCount }
    }));

    if (nextLiked) {
      // Dislike is mutually exclusive
      setDislikedShorts(prev => ({ ...prev, [videoId]: false }));
    }

    try {
      const res = await api.toggleLikeVideo(videoId);
      setLikedShorts(prev => ({
        ...prev,
        [videoId]: { isLiked: res.isLiked, count: res.totalLikes }
      }));
    } catch {
      // Revert on error
      setLikedShorts(prev => ({
        ...prev,
        [videoId]: current
      }));
    }
  };

  // Dislike action
  const handleToggleDislike = (videoId: string) => {
    setDislikedShorts(prev => {
      const next = !prev[videoId];
      if (next) {
        // If disliked, clear like
        const current = likedShorts[videoId];
        if (current?.isLiked) {
          handleToggleLike(videoId);
        }
      }
      return { ...prev, [videoId]: next };
    });
  };

  // Save / Bookmark action
  const handleToggleSave = async (videoId: string) => {
    if (!api.getToken() && onOpenAuth) {
      onOpenAuth();
      return;
    }

    const isCurrentlySaved = !!savedShorts[videoId];
    setSavedShorts(prev => ({ ...prev, [videoId]: !isCurrentlySaved }));

    try {
      const res = await api.toggleSaveVideo(videoId);
      setSavedShorts(prev => ({ ...prev, [videoId]: res.isSaved }));
    } catch {
      setSavedShorts(prev => ({ ...prev, [videoId]: isCurrentlySaved }));
    }
  };

  // Follow Creator action
  const handleToggleFollow = async (creatorId: string) => {
    if (!api.getToken() && onOpenAuth) {
      onOpenAuth();
      return;
    }

    const isCurrentlyFollowing = !!followedCreators[creatorId];
    setFollowedCreators(prev => ({ ...prev, [creatorId]: !isCurrentlyFollowing }));

    try {
      const res = await api.toggleFollowCreator(creatorId);
      setFollowedCreators(prev => ({ ...prev, [creatorId]: res.isFollowing }));
    } catch {
      setFollowedCreators(prev => ({ ...prev, [creatorId]: isCurrentlyFollowing }));
    }
  };

  // Share action
  const handleShare = async (short: Video) => {
    const url = `${window.location.origin}/watch/${short.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: short.title,
          text: `Watch "${short.title}" on CHENLLA PULSE`,
          url
        });
        return;
      } catch {}
    }

    try {
      await navigator.clipboard.writeText(url);
      setShowShareToast(true);
      setTimeout(() => setShowShareToast(false), 2400);
    } catch {}
  };

  // Load comments
  const loadComments = async (videoId: string) => {
    setCommentsLoading(true);
    try {
      const res = await api.getComments(videoId);
      setCommentsList(res || []);
    } catch {
      setCommentsList([]);
    } finally {
      setCommentsLoading(false);
    }
  };

  // Add comment
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    if (!api.getToken() && onOpenAuth) {
      onOpenAuth();
      return;
    }

    const currentShort = shorts[activeIndex];
    if (!currentShort) return;

    setSubmittingComment(true);
    try {
      const created = await api.addComment(currentShort.id, newComment.trim());
      if (created) {
        setCommentsList(prev => [created, ...prev]);
        setNewComment('');
        // Update short comment count locally
        setShorts(prev => prev.map((s, idx) => 
          idx === activeIndex ? { ...s, commentsCount: (s.commentsCount || 0) + 1 } : s
        ));
      }
    } catch (err: any) {
      console.error('[Add Comment Error]', err);
    } finally {
      setSubmittingComment(false);
    }
  };

  // Loading State
  if (loading) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-[420px] aspect-[9/16] bg-slate-900 rounded-3xl animate-pulse flex flex-col items-center justify-center border border-slate-800">
          <div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center text-[#168BE8] mb-3">
            <Sparkles className="w-7 h-7 animate-spin" />
          </div>
          <p className="text-sm font-semibold text-slate-400">Loading CHENLLA PULSE...</p>
        </div>
      </div>
    );
  }

  // Error State
  if (error || shorts.length === 0) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-white">
        <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mb-4">
          <Play className="w-8 h-8 fill-current ml-0.5" />
        </div>
        <h2 className="text-xl font-bold tracking-tight mb-2">
          {error ? 'Failed to Load PULSE' : t.shortsEmpty}
        </h2>
        <p className="text-sm text-slate-400 max-w-sm mb-6">
          {error || 'No PULSE videos have been published yet. Be the first creator to share a PULSE!'}
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={loadShorts}
            className="px-5 py-2.5 rounded-xl bg-[#168BE8] hover:bg-[#1272BE] text-white text-xs font-bold transition-all shadow-md flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all"
            >
              Back to Home
            </button>
          )}
        </div>
      </div>
    );
  }

  const currentShort = shorts[activeIndex];
  const activeLikes = currentShort ? (likedShorts[currentShort.id] || { isLiked: false, count: currentShort.likes || 0 }) : { isLiked: false, count: 0 };
  const isDisliked = currentShort ? !!dislikedShorts[currentShort.id] : false;
  const isSaved = currentShort ? !!savedShorts[currentShort.id] : false;
  const creatorId = currentShort ? (currentShort.creatorId || currentShort.creator.id) : '';
  const isFollowingCreator = !!followedCreators[creatorId];

  return (
    <div className="min-h-[calc(100vh-4.5rem)] md:min-h-[calc(100vh-5rem)] bg-slate-950 flex justify-center items-center relative overflow-hidden select-none py-2 md:py-4">
      
      {/* Toast Notification for Link Copied */}
      {showShareToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#168BE8] text-white px-4 py-2 rounded-full text-xs font-bold shadow-xl animate-in fade-in slide-in-from-top-2">
          {t.shortsLinkCopied}
        </div>
      )}

      {/* Main 9:16 Vertical Stage Container */}
      <div className="w-full max-w-[420px] h-[calc(100vh-5rem)] max-h-[820px] rounded-2xl md:rounded-3xl overflow-hidden relative shadow-2xl border border-slate-800/80 bg-black flex flex-col">
        
        {/* Scrollable vertical carousel */}
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="w-full h-full overflow-y-scroll snap-y snap-mandatory scroll-smooth no-scrollbar relative flex-1"
          style={{ scrollSnapType: 'y mandatory' }}
        >
          {shorts.map((short, index) => {
            const isNear = Math.abs(index - activeIndex) <= 1;
            const isCurrent = index === activeIndex;

            return (
              <div
                key={short.id}
                className="snap-start w-full h-full relative flex items-center justify-center bg-black overflow-hidden"
                style={{ scrollSnapAlign: 'start', flex: '0 0 100%' }}
              >
                {/* Video element or Poster */}
                {isNear ? (
                  <video
                    ref={el => { videoRefs.current[index] = el; }}
                    src={short.videoUrl}
                    poster={short.thumbnail}
                    loop
                    playsInline
                    muted={isMuted}
                    onTimeUpdate={isCurrent ? handleTimeUpdate : undefined}
                    onClick={togglePlayPause}
                    className="w-full h-full object-cover cursor-pointer"
                  />
                ) : (
                  <img
                    src={short.thumbnail}
                    alt={short.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                )}

                {/* Dark Vignette Gradients for Text Readability */}
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/85 via-transparent to-black/40" />

                {/* Animated Play/Pause Center Indicator */}
                {isCurrent && showPlayPauseAnim !== null && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                    <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center scale-110 animate-out fade-out zoom-out duration-500 shadow-2xl">
                      {showPlayPauseAnim ? <Play className="w-8 h-8 fill-current ml-1" /> : <Pause className="w-8 h-8 fill-current" />}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Top Header Floating Controls inside Stage */}
        <div className="absolute top-3 inset-x-3 z-30 flex items-center justify-between text-white pointer-events-auto">
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="p-2 rounded-full bg-black/40 backdrop-blur-md hover:bg-black/70 transition-colors text-white"
              aria-label="Back to Home"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40 backdrop-blur-md text-xs font-bold tracking-wider uppercase text-white/90">
            <span className="w-2 h-2 rounded-full bg-[#F04444] animate-ping" />
            <span>{t.shortsTitle || 'PULSE'}</span>
          </div>

          <button
            onClick={() => setIsMuted(prev => !prev)}
            className="p-2 rounded-full bg-black/40 backdrop-blur-md hover:bg-black/70 transition-colors text-white"
            aria-label={isMuted ? t.shortsUnmute : t.shortsMute}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-[#168BE8]" />}
          </button>
        </div>

        {/* Right-Hand Engagement Actions Sidebar */}
        <div className="absolute right-2 bottom-16 z-30 flex flex-col items-center gap-4 text-white pointer-events-auto">
          
          {/* Creator Profile Avatar with Follow Plus badge */}
          <div className="relative group cursor-pointer mb-1">
            <img
              src={currentShort.creator.avatar}
              alt={currentShort.creator.name}
              onClick={() => onCreatorClick && onCreatorClick(creatorId)}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-white/80 shadow-md group-hover:scale-105 transition-transform"
            />
            {!isFollowingCreator && (
              <button
                onClick={() => handleToggleFollow(creatorId)}
                className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#F04444] text-white flex items-center justify-center shadow-md hover:scale-110 active:scale-95 transition-transform"
                title={t.shortsFollow}
                aria-label={t.shortsFollow}
              >
                <span className="text-xs font-bold leading-none">+</span>
              </button>
            )}
          </div>

          {/* Like Button */}
          <button
            onClick={() => handleToggleLike(currentShort.id)}
            className="flex flex-col items-center group"
            aria-label="Like video"
          >
            <div className={`p-2.5 rounded-full backdrop-blur-md transition-all ${
              activeLikes.isLiked 
                ? 'bg-[#168BE8] text-white scale-110' 
                : 'bg-black/40 text-white hover:bg-black/70 group-hover:scale-105'
            }`}>
              <ThumbsUp className={`w-5 h-5 ${activeLikes.isLiked ? 'fill-current' : ''}`} />
            </div>
            <span className="text-[11px] font-bold mt-1 drop-shadow-md">
              {activeLikes.count > 0 ? (activeLikes.count > 999 ? `${(activeLikes.count / 1000).toFixed(1)}k` : activeLikes.count) : 'Like'}
            </span>
          </button>

          {/* Dislike Button */}
          <button
            onClick={() => handleToggleDislike(currentShort.id)}
            className="flex flex-col items-center group"
            aria-label="Dislike video"
          >
            <div className={`p-2.5 rounded-full backdrop-blur-md transition-all ${
              isDisliked 
                ? 'bg-[#F04444] text-white scale-110' 
                : 'bg-black/40 text-white hover:bg-black/70 group-hover:scale-105'
            }`}>
              <ThumbsDown className={`w-5 h-5 ${isDisliked ? 'fill-current' : ''}`} />
            </div>
            <span className="text-[11px] font-bold mt-1 drop-shadow-md">
              Dislike
            </span>
          </button>

          {/* Comments Button */}
          <button
            onClick={() => {
              setIsCommentsOpen(true);
              loadComments(currentShort.id);
            }}
            className="flex flex-col items-center group"
            aria-label={t.shortsComments}
          >
            <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md text-white hover:bg-black/70 group-hover:scale-105 transition-all">
              <MessageSquare className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold mt-1 drop-shadow-md">
              {currentShort.commentsCount || 0}
            </span>
          </button>

          {/* Share Button */}
          <button
            onClick={() => handleShare(currentShort)}
            className="flex flex-col items-center group"
            aria-label={t.shortsShare}
          >
            <div className="p-2.5 rounded-full bg-black/40 backdrop-blur-md text-white hover:bg-black/70 group-hover:scale-105 transition-all">
              <Share2 className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold mt-1 drop-shadow-md">
              Share
            </span>
          </button>

          {/* Save / Bookmark Button */}
          <button
            onClick={() => handleToggleSave(currentShort.id)}
            className="flex flex-col items-center group"
            aria-label="Save to library"
          >
            <div className={`p-2.5 rounded-full backdrop-blur-md transition-all ${
              isSaved 
                ? 'bg-[#FFC928] text-slate-950 scale-110' 
                : 'bg-black/40 text-white hover:bg-black/70 group-hover:scale-105'
            }`}>
              <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
            </div>
            <span className="text-[11px] font-bold mt-1 drop-shadow-md">
              Save
            </span>
          </button>

          {/* Report Button */}
          <button
            onClick={() => setReportingVideo(currentShort)}
            className="flex flex-col items-center group opacity-80 hover:opacity-100"
            aria-label={t.shortsReport}
            title={t.shortsReport}
          >
            <div className="p-2 rounded-full bg-black/30 backdrop-blur-xs text-white/80 hover:text-red-400 transition-colors">
              <Flag className="w-4 h-4" />
            </div>
          </button>
        </div>

        {/* Bottom Left Creator Identity, Title & Audio Track */}
        <div className="absolute left-3 right-16 bottom-3 z-30 text-white pointer-events-auto">
          
          {/* Creator handle, verification & Follow button */}
          <div className="flex items-center gap-2 mb-1.5">
            <span 
              onClick={() => onCreatorClick && onCreatorClick(creatorId)}
              className="font-bold text-sm text-white hover:text-[#168BE8] cursor-pointer flex items-center gap-1 drop-shadow-md"
            >
              @{currentShort.creator.handle || currentShort.creator.name}
              {currentShort.creator.verified && (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#168BE8] fill-white" />
              )}
            </span>

            <button
              onClick={() => handleToggleFollow(creatorId)}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all shadow-xs ${
                isFollowingCreator
                  ? 'bg-white/20 text-white/90 hover:bg-white/30'
                  : 'bg-[#168BE8] text-white hover:bg-[#1272BE]'
              }`}
            >
              {isFollowingCreator ? t.shortsFollowing : t.shortsFollow}
            </button>
          </div>

          {/* Title & Description with Expand */}
          <div className="mb-2">
            <p className="text-xs text-white/95 leading-relaxed drop-shadow-md font-medium line-clamp-2">
              {currentShort.title}
            </p>
            {currentShort.description && (
              <div className="text-[11px] text-white/80 mt-0.5">
                {descExpanded ? (
                  <span>
                    {currentShort.description}{' '}
                    <button
                      onClick={() => setDescExpanded(false)}
                      className="font-bold text-white underline ml-1"
                    >
                      less
                    </button>
                  </span>
                ) : (
                  currentShort.description.length > 50 && (
                    <button
                      onClick={() => setDescExpanded(true)}
                      className="font-bold text-white underline"
                    >
                      ...more
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {/* Sound / Music marquee badge */}
          <div className="flex items-center gap-1.5 text-[10px] text-white/80 font-medium">
            <Music className="w-3 h-3 text-[#FFC928]" />
            <span className="truncate">
              Original sound • {currentShort.creator.name}
            </span>
          </div>
        </div>

        {/* Video Scrubber Timeline Progress Bar */}
        <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20 z-40">
          <div
            className="h-full bg-gradient-to-r from-[#168BE8] via-[#7C3AED] to-[#F04444] transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Comments Slide-Over Sheet */}
        {isCommentsOpen && (
          <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end animate-in slide-in-from-bottom duration-250">
            <div className="bg-slate-900 border-t border-slate-700/80 rounded-t-3xl max-h-[70%] flex flex-col p-4 shadow-2xl">
              
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-white">{t.shortsComments}</h3>
                  <span className="text-xs text-slate-400">({commentsList.length})</span>
                </div>
                <button
                  onClick={() => setIsCommentsOpen(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-white transition-colors"
                  aria-label="Close comments"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Comments List */}
              <div className="flex-1 overflow-y-auto py-3 space-y-3 no-scrollbar max-h-72">
                {commentsLoading ? (
                  <p className="text-center text-xs text-slate-400 py-6">Loading comments...</p>
                ) : commentsList.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-6">No comments yet. Start the conversation!</p>
                ) : (
                  commentsList.map(comment => (
                    <div key={comment.id} className="flex gap-2.5 text-xs">
                      <img
                        src={comment.user.avatar}
                        alt={comment.user.name}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-200">@{comment.user.handle}</span>
                          <span className="text-[10px] text-slate-500">{comment.timestamp}</span>
                        </div>
                        <p className="text-slate-300 mt-0.5 leading-relaxed">{comment.content}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Add Comment Input */}
              <form onSubmit={handleAddComment} className="pt-2 border-t border-slate-800 flex items-center gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  placeholder="Add a comment..."
                  className="flex-1 bg-slate-800/80 border border-slate-700 rounded-full px-3.5 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#168BE8]"
                />
                <button
                  type="submit"
                  disabled={!newComment.trim() || submittingComment}
                  className="p-2 rounded-full bg-[#168BE8] hover:bg-[#1272BE] disabled:opacity-40 text-white transition-colors"
                  aria-label="Post comment"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        )}

      </div>

      {/* Desktop Up / Down Float Navigation Controls */}
      <div className="hidden lg:flex flex-col gap-3 ml-4 pointer-events-auto">
        <button
          onClick={() => scrollToShort(activeIndex - 1)}
          disabled={activeIndex === 0}
          className="p-3 rounded-full bg-slate-900 border border-slate-800 text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-all shadow-xl"
          aria-label={t.shortsPrev}
          title={t.shortsPrev}
        >
          <ChevronUp className="w-5 h-5" />
        </button>
        <button
          onClick={() => scrollToShort(activeIndex + 1)}
          disabled={activeIndex === shorts.length - 1}
          className="p-3 rounded-full bg-slate-900 border border-slate-800 text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-all shadow-xl"
          aria-label={t.shortsNext}
          title={t.shortsNext}
        >
          <ChevronDown className="w-5 h-5" />
        </button>
      </div>

      {/* Community Report Modal */}
      {reportingVideo && (
        <ReportModal
          isOpen={true}
          videoId={reportingVideo.id}
          videoTitle={reportingVideo.title}
          targetType="video"
          onClose={() => setReportingVideo(null)}
          onReportSubmitted={() => {
            setReportingVideo(null);
            setShowShareToast(true);
            setTimeout(() => setShowShareToast(false), 2400);
          }}
        />
      )}

    </div>
  );
};
