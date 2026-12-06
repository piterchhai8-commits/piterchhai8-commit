import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Maximize, 
  Minimize, 
  RotateCcw, 
  Settings, 
  ThumbsUp, 
  ThumbsDown, 
  Share2, 
  Bookmark, 
  CheckCircle2, 
  MessageSquare, 
  Clock, 
  Eye, 
  Heart, 
  Sparkles, 
  Send, 
  Check, 
  ChevronDown, 
  ChevronUp, 
  ArrowLeft,
  Tv,
  Flag
} from 'lucide-react';
import { Video, Comment, UserProfile } from '../types';
import { VideoCard } from './VideoCard';
import { ReportModal } from './ReportModal';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface VideoPlayerViewProps {
  video: Video;
  allVideos: Video[];
  user: UserProfile;
  onWatchVideo: (video: Video) => void;
  onBack: () => void;
  onLikeVideo: (videoId: string) => void;
  onSaveVideo: (videoId: string) => void;
  onSubscribeCreator: (creatorId: string) => void;
  onAddComment: (videoId: string, text: string) => void;
  onLikeComment: (videoId: string, commentId: string) => void;
  onCreatorClick?: (creatorId: string) => void;
}

export const VideoPlayerView: React.FC<VideoPlayerViewProps> = ({
  video,
  allVideos,
  user,
  onWatchVideo,
  onBack,
  onLikeVideo,
  onSaveVideo,
  onSubscribeCreator,
  onAddComment,
  onLikeComment,
  onCreatorClick,
}) => {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);

  // Player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [quality, setQuality] = useState('Auto');
  const [availableQualities, setAvailableQualities] = useState<string[]>(['Auto', '1080p', '720p', '480p', '360p']);
  const [hlsAvailable, setHlsAvailable] = useState<boolean>(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [isControlsVisible, setIsControlsVisible] = useState(true);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  // Comment input
  const [newCommentText, setNewCommentText] = useState('');
  const [commentSort, setCommentSort] = useState<'top' | 'newest'>('top');
  const [shareToast, setShareToast] = useState(false);
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [showReportModal, setShowReportModal] = useState(false);
  const [isWatchLater, setIsWatchLater] = useState(
    user?.watchLaterVideoIds ? user.watchLaterVideoIds.includes(video.id) : false
  );
  const [resumePoint, setResumePoint] = useState<number | null>(null);
  const [showResumeBanner, setShowResumeBanner] = useState(false);

  const hideControlsTimeout = useRef<NodeJS.Timeout | null>(null);
  const lastProgressRecorded = useRef<number>(0);
  const lastSavedTimestamp = useRef<number>(0);

  // Sync Watch Later status
  useEffect(() => {
    if (user?.watchLaterVideoIds) {
      setIsWatchLater(user.watchLaterVideoIds.includes(video.id));
    }
  }, [video.id, user?.watchLaterVideoIds]);

  // Check saved continue watching resume position
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setVideoError(null);
    lastProgressRecorded.current = 0;
    lastSavedTimestamp.current = 0;
    setResumePoint(null);
    setShowResumeBanner(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Track view in backend
    if (video?.id) {
      api.recordView(video.id).catch(() => {});
    }

    // Check if user has an in-progress position for this video
    if (api.getToken() && video?.id) {
      api.getContinueWatching().then(items => {
        const found = items.find(i => i.video.id === video.id);
        if (found && found.lastPositionSec && found.lastPositionSec > 3 && !found.completed) {
          setResumePoint(found.lastPositionSec);
          setShowResumeBanner(true);
        }
      }).catch(() => {});
    }

    // Load available qualities and HLS status
    if (video?.id) {
      api.getVideoQualities(video.id).then(res => {
        if (res?.qualities && res.qualities.length > 0) {
          setAvailableQualities(res.qualities);
          setHlsAvailable(res.hlsAvailable);
        }
      }).catch(() => {});
    }
  }, [video.id]);

  const handleQualityChange = (newQuality: string) => {
    if (newQuality === quality) {
      setShowSettingsMenu(false);
      return;
    }
    const currentPos = videoRef.current ? videoRef.current.currentTime : currentTime;
    const wasPlaying = isPlaying;
    setQuality(newQuality);
    setShowSettingsMenu(false);

    // Retain playback position seamlessly
    if (videoRef.current) {
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.currentTime = currentPos;
          if (wasPlaying) {
            videoRef.current.play().catch(() => {});
          }
        }
      }, 50);
    }
  };

  const handleResumePlayback = () => {
    if (videoRef.current && resumePoint) {
      const dur = videoRef.current.duration || video.durationSec;
      const targetTime = Math.min(resumePoint, dur ? dur - 1 : resumePoint);
      videoRef.current.currentTime = targetTime;
      setCurrentTime(targetTime);
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      setShowResumeBanner(false);
    }
  };

  const handleToggleWatchLater = async () => {
    if (!api.getToken()) return;
    try {
      const res = await api.toggleWatchLater(video.id);
      setIsWatchLater(res.isWatchLater);
    } catch (e) {}
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const cur = videoRef.current.currentTime;
      setCurrentTime(cur);
      const dur = videoRef.current.duration || duration || video.durationSec;
      if (!duration && videoRef.current.duration) {
        setDuration(videoRef.current.duration);
      }

      // Throttled watch progress: record when percent changes by >= 10% or every 10 seconds of playback
      if (dur > 0) {
        const percent = Math.round((cur / dur) * 100);
        const now = Date.now();
        const percentDelta = Math.abs(percent - lastProgressRecorded.current);
        const timeDelta = now - lastSavedTimestamp.current;

        if (percentDelta >= 10 || (timeDelta >= 10000 && percentDelta >= 2)) {
          lastProgressRecorded.current = percent;
          lastSavedTimestamp.current = now;
          api.recordWatchProgress(video.id, {
            progressPercent: percent,
            lastPositionSec: Math.round(cur),
            durationSec: Math.round(dur)
          }).catch(() => {});
        }
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    setIsMuted(newVol === 0);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      if (isMuted) {
        videoRef.current.volume = volume || 0.5;
        setIsMuted(false);
      } else {
        videoRef.current.volume = 0;
        setIsMuted(true);
      }
    }
  };

  const toggleFullscreen = () => {
    if (!playerContainerRef.current) return;

    if (!isFullscreen) {
      if (playerContainerRef.current.requestFullscreen) {
        playerContainerRef.current.requestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSettingsMenu(false);
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleMouseMove = () => {
    setIsControlsVisible(true);
    if (hideControlsTimeout.current) clearTimeout(hideControlsTimeout.current);
    hideControlsTimeout.current = setTimeout(() => {
      if (isPlaying) setIsControlsVisible(false);
    }, 3000);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setShareToast(true);
    setTimeout(() => setShareToast(false), 2000);
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;
    onAddComment(video.id, newCommentText.trim());
    setNewCommentText('');
  };

  const isCreatorFollowed = user.subscribedCreators.includes(video.creator.id) || video.creator.isFollowed;

  // Server-fetched related videos
  const [serverRelated, setServerRelated] = useState<Video[] | null>(null);

  useEffect(() => {
    let isMounted = true;
    api.getRelatedVideos(video.id)
      .then(res => {
        if (isMounted && res && res.length > 0) {
          setServerRelated(res);
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, [video.id]);

  // Client-side multi-signal ranking fallback (Category, Tags, Creator, Engagement)
  const clientRankedRelated = useMemo(() => {
    const sourceTags = new Set((video.tags || []).map(t => t.toLowerCase()));
    const sourceCategory = (video.category || '').toLowerCase();
    const sourceCreatorId = video.creatorId || video.creator?.id;

    return allVideos
      .filter(v => v.id !== video.id && v.status !== 'draft' && v.moderationStatus !== 'removed' && v.visibility === 'public')
      .map(v => {
        let score = 0;
        // 1. Same category (+50)
        if ((v.category || '').toLowerCase() === sourceCategory) score += 50;
        // 2. Same creator (+30)
        const vCreatorId = v.creatorId || v.creator?.id;
        if (vCreatorId === sourceCreatorId) score += 30;
        // 3. Matching tags (+20 per shared tag)
        for (const t of (v.tags || [])) {
          if (sourceTags.has(t.toLowerCase())) score += 20;
        }
        // 4. Popularity / recency tie-breaker
        score += Math.log10((v.views || 0) + 1) * 2 + ((v.likes || 0) * 0.05);

        return { video: v, score };
      })
      .sort((a, b) => b.score - a.score)
      .map(item => item.video);
  }, [allVideos, video]);

  const relatedVideos = serverRelated || clientRankedRelated;

  const sortedComments = [...(video.comments || [])].sort((a, b) => {
    if (commentSort === 'top') return b.likes - a.likes;
    return b.id.localeCompare(a.id);
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      
      {/* Back button header bar */}
      <div className="bg-white border-b border-slate-100 py-2.5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-[#168BE8] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Discovery Feed</span>
          </button>

          <span className="text-xs font-semibold text-slate-400 hidden sm:inline">
            Watching in <span className="text-[#168BE8] font-bold">{quality === 'Auto' ? 'Auto (Adaptive)' : `${quality} • 60 FPS`}</span>
          </span>
        </div>
      </div>

      <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 ${theaterMode ? 'max-w-full px-0 sm:px-4' : ''}`}>
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Main Column: Video Player & Meta & Comments */}
          <div className={`${theaterMode ? 'lg:col-span-12' : 'lg:col-span-8'} min-w-0 space-y-6`}>
            
            {/* Custom Responsive Video Player Container */}
            <div
              ref={playerContainerRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => isPlaying && setIsControlsVisible(false)}
              className="relative w-full aspect-video bg-black rounded-[22px] overflow-hidden shadow-2xl border border-slate-800 select-none group"
            >
              <video
                ref={videoRef}
                src={video.videoUrl}
                poster={video.thumbnail}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={() => setIsPlaying(false)}
                onError={() => setVideoError('This video is currently unavailable or cannot be streamed.')}
                onClick={togglePlay}
                className="w-full h-full object-contain cursor-pointer"
                playsInline
              />

              {/* Resume playback banner */}
              {showResumeBanner && resumePoint && (
                <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between p-3 rounded-2xl bg-slate-900/95 text-white backdrop-blur-md border border-white/20 shadow-xl">
                  <div className="flex items-center gap-2.5">
                    <RotateCcw className="w-4 h-4 text-[#168BE8]" />
                    <span className="text-xs font-semibold">
                      Resume watching from <span className="font-bold text-[#FFC928]">{formatTime(resumePoint)}</span>?
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleResumePlayback}
                      className="px-3 py-1 rounded-xl bg-[#168BE8] hover:bg-[#1375c5] text-white text-xs font-bold shadow-sm"
                    >
                      Resume
                    </button>
                    <button
                      onClick={() => setShowResumeBanner(false)}
                      className="px-2.5 py-1 rounded-xl text-slate-400 hover:text-white text-xs font-semibold"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {/* Video Load/Stream Error State */}
              {videoError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white p-6 text-center z-20">
                  <div className="w-14 h-14 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center mb-3">
                    <Tv className="w-7 h-7" />
                  </div>
                  <h3 className="font-bold text-lg text-white">Video Unavailable</h3>
                  <p className="text-sm text-slate-400 max-w-md mt-1">{videoError}</p>
                  <button
                    onClick={() => {
                      setVideoError(null);
                      if (videoRef.current) {
                        videoRef.current.load();
                        videoRef.current.play().catch(() => {});
                      }
                    }}
                    className="mt-4 px-4 py-2 bg-[#168BE8] hover:bg-[#1272BE] text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Try Again</span>
                  </button>
                </div>
              )}

              {/* Big Center Play Pause icon when paused */}
              {!isPlaying && !videoError && (
                <div 
                  onClick={togglePlay}
                  className="absolute inset-0 flex items-center justify-center bg-black/30 backdrop-blur-xs cursor-pointer"
                >
                  <div className="w-20 h-20 rounded-full bg-[#168BE8] text-white flex items-center justify-center shadow-2xl transform hover:scale-110 active:scale-95 transition-all">
                    <Play className="w-9 h-9 fill-current ml-1 text-white" />
                  </div>
                </div>
              )}

              {/* Player Controls Overlay */}
              <div 
                className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-3 sm:p-4 transition-opacity duration-300 ${
                  isControlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                {/* Timeline Scrubber */}
                <div className="relative mb-2.5 flex items-center group/scrubber">
                  <input
                    type="range"
                    min={0}
                    max={duration || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-1.5 hover:h-2.5 bg-white/30 rounded-lg appearance-none cursor-pointer accent-[#168BE8] transition-all"
                  />
                </div>

                {/* Controls Bar */}
                <div className="flex items-center justify-between text-white text-xs">
                  
                  {/* Left Controls */}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={togglePlay}
                      className="p-1.5 rounded-full hover:bg-white/20 transition-colors"
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                    </button>

                    {/* Volume Slider */}
                    <div className="flex items-center gap-1.5 group/volume">
                      <button
                        onClick={toggleMute}
                        className="p-1.5 rounded-full hover:bg-white/20 transition-colors"
                        aria-label="Volume"
                      >
                        {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={isMuted ? 0 : volume}
                        onChange={handleVolumeChange}
                        className="w-16 sm:w-20 h-1 bg-white/40 rounded-lg appearance-none cursor-pointer accent-[#168BE8]"
                      />
                    </div>

                    {/* Time Counter */}
                    <span className="font-mono text-[11px] text-slate-300 hidden sm:inline">
                      {formatTime(currentTime)} / {formatTime(duration || video.durationSec)}
                    </span>
                  </div>

                  {/* Right Controls: Speed, Quality, Theater, Fullscreen */}
                  <div className="flex items-center gap-2 relative">
                    
                    {/* Settings / Speed Menu Button */}
                    <div className="relative">
                      <button
                        onClick={() => setShowSettingsMenu(!showSettingsMenu)}
                        className="flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/20 font-bold transition-colors"
                      >
                        <Settings className="w-4 h-4" />
                        <span className="text-[11px]">{playbackSpeed}x</span>
                      </button>

                      {showSettingsMenu && (
                        <div className="absolute right-0 bottom-full mb-2 w-44 bg-slate-900 border border-slate-700 rounded-xl p-2 shadow-2xl text-white text-xs z-50 animate-in fade-in">
                          <p className="font-bold text-slate-400 px-2 py-1 uppercase text-[10px]">Speed</p>
                          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                            <button
                              key={s}
                              onClick={() => handleSpeedChange(s)}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between hover:bg-white/10 ${
                                playbackSpeed === s ? 'text-[#FFC928] font-bold' : 'text-slate-300'
                              }`}
                            >
                              <span>{s === 1 ? 'Normal (1x)' : `${s}x`}</span>
                              {playbackSpeed === s && <Check className="w-3.5 h-3.5" />}
                            </button>
                          ))}

                          <div className="flex items-center justify-between border-t border-slate-800 mt-2 pt-1.5 px-2">
                            <p className="font-bold text-slate-400 uppercase text-[10px]">Quality</p>
                            {hlsAvailable && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#168BE8]/20 text-[#168BE8]">HLS</span>
                            )}
                          </div>
                          {availableQualities.map((q) => (
                            <button
                              key={q}
                              onClick={() => handleQualityChange(q)}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between hover:bg-white/10 ${
                                quality === q ? 'text-[#168BE8] font-bold' : 'text-slate-300'
                              }`}
                            >
                              <span>{q === 'Auto' ? 'Auto (Adaptive)' : q}</span>
                              {quality === q && <Check className="w-3.5 h-3.5" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Theater mode toggle */}
                    <button
                      onClick={() => setTheaterMode(!theaterMode)}
                      className="hidden md:block p-1.5 rounded-full hover:bg-white/20 transition-colors"
                      title="Theater mode"
                      aria-label="Toggle theater mode"
                    >
                      <Tv className="w-4 h-4" />
                    </button>

                    {/* Fullscreen */}
                    <button
                      onClick={toggleFullscreen}
                      className="p-1.5 rounded-full hover:bg-white/20 transition-colors"
                      aria-label="Fullscreen"
                    >
                      {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                    </button>
                  </div>

                </div>
              </div>
            </div>

            {/* Video Meta Info */}
            <div className="bg-white rounded-[22px] p-5 sm:p-6 border border-slate-100 shadow-xs space-y-4">
              
              {/* Title */}
              <h1 className="font-display font-black text-xl sm:text-2xl md:text-3xl text-slate-900 tracking-tight leading-snug">
                {video.title}
              </h1>

              {/* Creator & Action Buttons Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-b border-slate-100 pb-4">
                
                {/* Creator Profile */}
                <div className="flex items-center gap-3">
                  <div
                    onClick={() => onCreatorClick && onCreatorClick(video.creator.id)}
                    className="flex items-center gap-3 cursor-pointer group/creator hover:opacity-90 transition-opacity"
                  >
                    <img
                      src={video.creator.avatar}
                      alt={video.creator.name}
                      className="w-12 h-12 rounded-full object-cover ring-2 ring-slate-100 group-hover/creator:ring-[#168BE8] transition-all shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-display font-bold text-slate-900 text-base group-hover/creator:text-[#168BE8] transition-colors">
                          {video.creator.name}
                        </h4>
                        {video.creator.verified && (
                          <CheckCircle2 className="w-4 h-4 text-[#168BE8] fill-white shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {(video.creator.followers / 1000).toFixed(0)}K {t.tribeMembers}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => onSubscribeCreator(video.creator.id)}
                    className={`ml-2 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-xs ${
                      isCreatorFollowed
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'bg-slate-900 hover:bg-[#168BE8] text-white'
                    }`}
                  >
                    {isCreatorFollowed ? t.subscribed : t.subscribe}
                  </button>
                </div>

                {/* Right Actions: Like / Dislike / Share / Save */}
                <div className="flex items-center gap-2 flex-wrap">
                  
                  {/* Like/Dislike Pill */}
                  <div className="flex items-center bg-slate-100 rounded-full p-0.5 text-xs font-bold text-slate-700">
                    <button
                      onClick={() => onLikeVideo(video.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-l-full hover:bg-slate-200 transition-colors ${
                        video.isLiked ? 'text-[#F04444]' : ''
                      }`}
                    >
                      <ThumbsUp className={`w-4 h-4 ${video.isLiked ? 'fill-current' : ''}`} />
                      <span>{video.likes + (video.isLiked ? 1 : 0)}</span>
                    </button>
                    <span className="w-[1px] h-4 bg-slate-300" />
                    <button
                      className="px-2.5 py-1.5 rounded-r-full hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition-colors"
                      aria-label="Dislike"
                    >
                      <ThumbsDown className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Share button */}
                  <button
                    onClick={handleShare}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors relative"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                    {shareToast && (
                      <span className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-slate-900 text-white text-[10px] rounded-md font-bold whitespace-nowrap animate-in fade-in">
                        Link copied!
                      </span>
                    )}
                  </button>

                  {/* Save button */}
                  <button
                    onClick={() => onSaveVideo(video.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors ${
                      video.isSaved
                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${video.isSaved ? 'fill-current text-amber-600' : ''}`} />
                    <span>{video.isSaved ? 'Saved' : 'Save'}</span>
                  </button>

                  {/* Watch Later button */}
                  <button
                    onClick={handleToggleWatchLater}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors ${
                      isWatchLater
                        ? 'bg-blue-100 text-blue-900 hover:bg-blue-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                    title="Watch Later"
                  >
                    <Clock className={`w-4 h-4 ${isWatchLater ? 'text-[#168BE8]' : ''}`} />
                    <span>{isWatchLater ? 'Queued' : 'Watch Later'}</span>
                  </button>

                  {/* Report button */}
                  <button
                    onClick={() => setShowReportModal(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-rose-50 hover:text-[#F04444] text-xs font-bold text-slate-700 transition-colors"
                    title="Report video"
                  >
                    <Flag className="w-4 h-4" />
                    <span className="hidden sm:inline">Report</span>
                  </button>

                </div>

              </div>

              {/* Description Box with expand/collapse */}
              <div className="bg-slate-50 rounded-2xl p-4 text-xs sm:text-sm text-slate-700 space-y-2">
                <div className="flex items-center gap-3 font-bold text-slate-900">
                  <span>{video.views.toLocaleString()} views</span>
                  <span>•</span>
                  <span>Uploaded {video.uploadDate}</span>
                  <span>•</span>
                  <span className="text-[#168BE8]">#{video.category}</span>
                </div>

                <p className={`leading-relaxed ${descriptionExpanded ? '' : 'line-clamp-2'}`}>
                  {video.description}
                </p>

                {/* Tags */}
                {video.tags && video.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {video.tags.map((tag) => (
                      <span key={tag} className="text-[#168BE8] font-semibold hover:underline cursor-pointer">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setDescriptionExpanded(!descriptionExpanded)}
                  className="inline-flex items-center gap-1 text-slate-900 font-bold hover:text-[#168BE8] transition-colors pt-1"
                >
                  <span>{descriptionExpanded ? 'Show less' : 'Show more'}</span>
                  {descriptionExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

            </div>

            {/* Comments Section */}
            <div className="bg-white rounded-[22px] p-5 sm:p-6 border border-slate-100 shadow-xs space-y-6">
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-black text-xl text-slate-900">
                    Comments
                  </h3>
                  <span className="text-xs font-bold text-slate-400 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    {(video.comments || []).length}
                  </span>
                </div>

                {/* Sort selector */}
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-slate-400 font-medium">Sort by:</span>
                  <button
                    onClick={() => setCommentSort('top')}
                    className={`font-bold px-2 py-1 rounded-md ${
                      commentSort === 'top' ? 'text-slate-900 bg-slate-100' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Top
                  </button>
                  <button
                    onClick={() => setCommentSort('newest')}
                    className={`font-bold px-2 py-1 rounded-md ${
                      commentSort === 'newest' ? 'text-slate-900 bg-slate-100' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Newest
                  </button>
                </div>
              </div>

              {/* Write a comment */}
              <form onSubmit={handleSubmitComment} className="flex gap-3 items-start">
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-10 h-10 rounded-full object-cover shrink-0 ring-1 ring-slate-200"
                />
                <div className="flex-1 space-y-2">
                  <textarea
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    placeholder="Add a comment to this video..."
                    rows={2}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#168BE8] resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    {newCommentText && (
                      <button
                        type="button"
                        onClick={() => setNewCommentText('')}
                        className="px-4 py-1.5 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={!newCommentText.trim()}
                      className={`flex items-center gap-1.5 px-5 py-1.5 rounded-full text-xs font-bold text-white transition-all ${
                        newCommentText.trim()
                          ? 'bg-[#168BE8] hover:bg-[#1376c6] shadow-xs'
                          : 'bg-slate-300 cursor-not-allowed'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Comment</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Comment List */}
              <div className="divide-y divide-slate-100 space-y-4">
                {sortedComments.map((comment) => (
                  <div key={comment.id} className="pt-4 first:pt-0 flex gap-3 items-start">
                    <img
                      src={comment.user.avatar}
                      alt={comment.user.name}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900">
                          {comment.user.name}
                        </span>
                        <span className="text-[10px] text-slate-400">@{comment.user.handle}</span>
                        <span className="text-[10px] text-slate-400">• {comment.timestamp}</span>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {comment.content}
                      </p>

                      {/* Comment Actions */}
                      <div className="flex items-center gap-4 pt-1 text-xs text-slate-500">
                        <button
                          onClick={() => onLikeComment(video.id, comment.id)}
                          className={`flex items-center gap-1 hover:text-slate-900 transition-colors ${
                            comment.isLikedByUser ? 'text-[#F04444] font-bold' : ''
                          }`}
                        >
                          <ThumbsUp className={`w-3.5 h-3.5 ${comment.isLikedByUser ? 'fill-current' : ''}`} />
                          <span>{comment.likes}</span>
                        </button>

                        <button
                          onClick={() => setActiveReplyId(activeReplyId === comment.id ? null : comment.id)}
                          className="hover:text-slate-900 font-semibold"
                        >
                          Reply
                        </button>
                      </div>

                      {/* Reply Box */}
                      {activeReplyId === comment.id && (
                        <div className="pt-2 flex gap-2">
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write a reply..."
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-[#168BE8]"
                          />
                          <button
                            onClick={() => {
                              if (replyText.trim()) {
                                onAddComment(video.id, `@${comment.user.handle} ${replyText.trim()}`);
                                setReplyText('');
                                setActiveReplyId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#168BE8] text-white text-xs font-bold"
                          >
                            Send
                          </button>
                        </div>
                      )}

                      {/* Nested replies */}
                      {comment.replies && comment.replies.map((reply) => (
                        <div key={reply.id} className="mt-3 pl-4 border-l-2 border-slate-100 flex gap-2.5 items-start">
                          <img src={reply.user.avatar} alt={reply.user.name} className="w-7 h-7 rounded-full object-cover shrink-0" />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[11px] text-slate-900">{reply.user.name}</span>
                              {reply.user.verified && <CheckCircle2 className="w-3 h-3 text-[#168BE8] fill-white" />}
                              <span className="text-[10px] text-slate-400">• {reply.timestamp}</span>
                            </div>
                            <p className="text-xs text-slate-700 mt-0.5">{reply.content}</p>
                          </div>
                        </div>
                      ))}

                    </div>
                  </div>
                ))}
              </div>

            </div>

          </div>

          {/* Right Column: Up Next / Related Videos Sidebar */}
          <div className={`${theaterMode ? 'lg:col-span-12' : 'lg:col-span-4'} space-y-4`}>
            
            <div className="bg-white rounded-[22px] p-4 sm:p-5 border border-slate-100 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-black text-lg text-slate-900 tracking-tight">
                  Up Next
                </h3>
                <span className="text-[11px] font-bold text-[#168BE8] bg-sky-50 px-2 py-0.5 rounded-full">
                  Autoplay On
                </span>
              </div>

              {/* List of related cards */}
              <div className="space-y-3">
                {relatedVideos.slice(0, 6).map((rel) => (
                  <div
                    key={rel.id}
                    onClick={() => onWatchVideo(rel)}
                    className="group flex gap-3 p-1.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="relative w-28 min-[375px]:w-36 sm:w-40 aspect-video rounded-xl overflow-hidden bg-slate-900 shrink-0">
                      <img
                        src={rel.thumbnail}
                        alt={rel.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono font-bold">
                        {rel.duration}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <h4 className="font-display font-bold text-xs sm:text-sm text-slate-900 line-clamp-2 leading-snug group-hover:text-[#168BE8] transition-colors">
                        {rel.title}
                      </h4>
                      <p
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onCreatorClick) onCreatorClick(rel.creator.id);
                        }}
                        className="text-[11px] text-slate-500 mt-1 truncate hover:text-[#168BE8] cursor-pointer"
                      >
                        {rel.creator.name}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {(rel.views / 1000).toFixed(0)}K views • {rel.uploadDate}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* Report Modal */}
      <ReportModal
        isOpen={showReportModal}
        videoId={video.id}
        videoTitle={video.title}
        onClose={() => setShowReportModal(false)}
      />

    </div>
  );
};
