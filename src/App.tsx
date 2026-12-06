import React, { useState, useEffect } from 'react';
import { 
  ActiveTab, 
  Video, 
  Creator, 
  UserProfile, 
  Comment 
} from './types';
import { 
  INITIAL_VIDEOS, 
  INITIAL_CREATORS, 
  INITIAL_USER, 
  CATEGORIES_DATA 
} from './data/mockData';
import { Header } from './components/Header';
import { MobileNavigation } from './components/MobileNavigation';
import { HeroSection } from './components/HeroSection';
import { CategoryScroller } from './components/CategoryScroller';
import { TrendingCarousel } from './components/TrendingCarousel';
import { FeaturedCreators } from './components/FeaturedCreators';
import { ExploreSection } from './components/ExploreSection';
import { VideoGrid } from './components/VideoGrid';
import { FeaturedVideoBanner } from './components/FeaturedVideoBanner';
import { VideoPlayerView } from './components/VideoPlayerView';
import { CreatorProfileView } from './components/CreatorProfileView';
import { SearchPage } from './components/SearchPage';
import { UserAccountView } from './components/UserAccountView';
import { PlaylistView } from './components/PlaylistView';
import { PublicUserProfileView } from './components/PublicUserProfileView';
import { CreatorStudioView } from './components/CreatorStudioView';
import { UploadPageView } from './components/UploadPageView';
import { MyVideosView } from './components/MyVideosView';
import { EditVideoView } from './components/EditVideoView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ShortsView } from './components/ShortsView';
import { UploadModal } from './components/UploadModal';
import { AuthModal } from './components/AuthModal';
import { Footer } from './components/Footer';
import { Flame, Sparkles } from 'lucide-react';
import { api } from './services/api';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [videos, setVideos] = useState<Video[]>(INITIAL_VIDEOS);
  const [creators, setCreators] = useState<Creator[]>(INITIAL_CREATORS);
  const [user, setUser] = useState<UserProfile>(INITIAL_USER);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [uploadInitialFile, setUploadInitialFile] = useState<File | null>(null);
  const [currentVideo, setCurrentVideo] = useState<Video>(INITIAL_VIDEOS[0]);
  const [currentCreator, setCurrentCreator] = useState<Creator>(INITIAL_CREATORS[0]);
  const [studioSubTab, setStudioSubTab] = useState<'overview' | 'analytics' | 'subscribers' | 'settings'>('overview');
  const [unreadNotifications, setUnreadNotifications] = useState(2);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [editingVideo, setEditingVideo] = useState<Video | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [selectedUserProfileHandle, setSelectedUserProfileHandle] = useState<string | null>(null);
  const [accountSubTab, setAccountSubTab] = useState<any>('overview');

  const handleOpenPlaylist = (playlistId: string) => {
    setSelectedPlaylistId(playlistId);
    setActiveTab('playlist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenUserProfile = (handleOrId: string) => {
    setSelectedUserProfileHandle(handleOrId);
    setActiveTab('user-profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  };

  const handleStartEdit = (vid: Video) => {
    setEditingVideo(vid);
    setActiveTab('edit-video');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpgradeToCreator = async () => {
    if (!api.getToken()) {
      setIsAuthModalOpen(true);
      return;
    }
    try {
      const updated = await api.becomeCreator();
      setUser(updated);
      showToast('Congratulations! You are now a CHENLLA Creator.');
      setActiveTab('creator-studio');
    } catch (err: any) {
      showToast(err.message || 'Failed to upgrade to creator.');
    }
  };

  const handleNavigateTab = (tab: ActiveTab, params?: any) => {
    if (tab === ('channel' as any) && params) {
      handleSelectCreator(params);
      return;
    }
    if (tab === 'creator-studio' && params) {
      setStudioSubTab(params);
    }
    if (tab === 'account' && params) {
      setAccountSubTab(params);
    }
    if (['creator-studio', 'upload', 'my-videos', 'edit-video', 'moderation', 'admin'].includes(tab)) {
      if (!api.getToken()) {
        setIsAuthModalOpen(true);
        return;
      }
      if (tab === 'creator-studio' && user.role !== 'creator' && user.role !== 'admin') {
        handleUpgradeToCreator();
        return;
      }
      if ((tab === 'moderation' || tab === 'admin') && user.role !== 'admin') {
        return;
      }
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Initial data loading from real backend
  useEffect(() => {
    // 1. Fetch current authenticated user if token exists
    if (api.getToken()) {
      api.getMe()
        .then((userData) => {
          if (userData) {
            setUser(userData);
          }
        })
        .catch(() => {});
    }

    // 2. Fetch live videos from backend
    api.getVideos()
      .then((vids) => {
        if (vids && vids.length > 0) {
          setVideos(vids);
          setCurrentVideo(vids[0]);
        }
      })
      .catch(() => {});

    // 3. Fetch live creators from backend
    api.getCreators()
      .then((crs) => {
        if (crs && crs.length > 0) {
          setCreators(crs);
          setCurrentCreator(crs[0]);
        }
      })
      .catch(() => {});

    // 4. Fetch notifications
    api.getNotifications()
      .then((res) => {
        if (res && typeof res.unreadCount === 'number') {
          setUnreadNotifications(res.unreadCount);
        }
      })
      .catch(() => {});
  }, []);

  // Watch video handler
  const handleWatchVideo = (video: Video) => {
    setCurrentVideo(video);
    setActiveTab('watch');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Track view in backend
    api.recordView(video.id).catch(() => {});
  };

  // Select creator handler with live channel resolution
  const handleSelectCreator = async (creatorIdOrHandle: string) => {
    const clean = creatorIdOrHandle.replace(/^@/, '');
    const found = creators.find(c => c.id === creatorIdOrHandle || c.handle.replace(/^@/, '') === clean);
    if (found) {
      setCurrentCreator(found);
      setActiveTab('creator-profile');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Dynamic resolution via API
    try {
      const channelData = await api.getChannel(creatorIdOrHandle);
      if (channelData && channelData.channel) {
        setCurrentCreator(channelData.channel);
        setActiveTab('creator-profile');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      console.warn('Channel lookup failed:', err);
    }
  };

  // Toggle follow creator (connected to backend)
  const handleToggleFollow = async (creatorId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    
    if (!api.getToken()) {
      setIsAuthModalOpen(true);
      return;
    }

    try {
      const res = await api.toggleFollowCreator(creatorId);
      showToast(res.isFollowing ? 'Bonded with creator' : 'BOND removed');
      
      setCreators(prev => prev.map(c => {
        if (c.id === creatorId) {
          return {
            ...c,
            isFollowed: res.isFollowing,
            followers: res.followersCount
          };
        }
        return c;
      }));

      setUser(prev => {
        const isSubbed = prev.subscribedCreators.includes(creatorId);
        return {
          ...prev,
          subscribedCreators: res.isFollowing
            ? (isSubbed ? prev.subscribedCreators : [...prev.subscribedCreators, creatorId])
            : prev.subscribedCreators.filter(id => id !== creatorId)
        };
      });
    } catch (err: any) {
      if (err.message && err.message.includes('Authentication')) {
        setIsAuthModalOpen(true);
      } else {
        showToast('Action failed. Please try again.');
      }
    }
  };

  // Like video (connected to backend)
  const handleLikeVideo = async (videoId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    if (!api.getToken()) {
      setIsAuthModalOpen(true);
      return;
    }

    try {
      const res = await api.toggleLikeVideo(videoId);
      showToast(res.isLiked ? 'Added to Liked Videos' : 'Removed from Liked Videos');
      
      setVideos(prev => prev.map(v => {
        if (v.id === videoId) {
          return { ...v, isLiked: res.isLiked, likes: res.totalLikes };
        }
        return v;
      }));

      if (currentVideo?.id === videoId) {
        setCurrentVideo(prev => ({ ...prev, isLiked: res.isLiked, likes: res.totalLikes }));
      }

      setUser(prev => {
        return {
          ...prev,
          likedVideoIds: res.isLiked
            ? (prev.likedVideoIds.includes(videoId) ? prev.likedVideoIds : [...prev.likedVideoIds, videoId])
            : prev.likedVideoIds.filter(id => id !== videoId)
        };
      });
    } catch (err: any) {
      if (err.message && err.message.includes('Authentication')) {
        setIsAuthModalOpen(true);
      } else {
        showToast('Action failed. Please try again.');
      }
    }
  };

  // Save video
  const handleSaveVideo = (videoId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    setVideos(prev => prev.map(v => {
      if (v.id === videoId) {
        const nextSaved = !v.isSaved;
        showToast(nextSaved ? 'Saved to Watch Later' : 'Removed from Saved');
        return { ...v, isSaved: nextSaved };
      }
      return v;
    }));

    if (currentVideo?.id === videoId) {
      setCurrentVideo(prev => ({ ...prev, isSaved: !prev.isSaved }));
    }

    setUser(prev => {
      const isSaved = prev.savedVideoIds.includes(videoId);
      return {
        ...prev,
        savedVideoIds: isSaved 
          ? prev.savedVideoIds.filter(id => id !== videoId)
          : [...prev.savedVideoIds, videoId]
      };
    });

    if (api.getToken()) {
      api.toggleSaveVideo(videoId).catch(err => {
        console.error('Failed to sync save state with server:', err);
      });
    }
  };

  // Add comment to video (connected to backend)
  const handleAddComment = async (videoId: string, text: string) => {
    if (!api.getToken()) {
      setIsAuthModalOpen(true);
      return;
    }

    try {
      const newComment = await api.addComment(videoId, text);
      
      setVideos(prev => prev.map(v => {
        if (v.id === videoId) {
          return {
            ...v,
            commentsCount: v.commentsCount + 1,
            comments: [newComment, ...(v.comments || [])]
          };
        }
        return v;
      }));

      if (currentVideo?.id === videoId) {
        setCurrentVideo(prev => ({
          ...prev,
          commentsCount: prev.commentsCount + 1,
          comments: [newComment, ...(prev.comments || [])]
        }));
      }

      showToast('Comment published!');
    } catch (err: any) {
      if (err.message && err.message.includes('Authentication')) {
        setIsAuthModalOpen(true);
      } else {
        showToast('Failed to post comment.');
      }
    }
  };

  // Like comment (connected to backend)
  const handleLikeComment = async (videoId: string, commentId: string) => {
    if (!api.getToken()) {
      setIsAuthModalOpen(true);
      return;
    }

    try {
      const res = await api.toggleLikeComment(commentId);
      
      setVideos(prev => prev.map(v => {
        if (v.id === videoId && v.comments) {
          const updated = v.comments.map(c => {
            if (c.id === commentId) {
              return {
                ...c,
                isLikedByUser: res.isLikedByUser,
                likes: res.likes
              };
            }
            return c;
          });
          return { ...v, comments: updated };
        }
        return v;
      }));

      if (currentVideo?.id === videoId && currentVideo.comments) {
        setCurrentVideo(prev => ({
          ...prev,
          comments: (prev.comments || []).map(c => {
            if (c.id === commentId) {
              return { ...c, isLikedByUser: res.isLikedByUser, likes: res.likes };
            }
            return c;
          })
        }));
      }
    } catch (err: any) {
      if (err.message && err.message.includes('Authentication')) {
        setIsAuthModalOpen(true);
      }
    }
  };

  // New video published from UploadModal
  const handleVideoPublished = (newVideo: Video) => {
    setVideos(prev => [newVideo, ...prev]);
    showToast('Video published successfully!');
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Auth success handler
  const handleAuthSuccess = (authUser: UserProfile) => {
    setUser(authUser);
    showToast(`Welcome, ${authUser.name}!`);
    // Refresh videos & creators to reflect likes/follows
    api.getVideos().then(vids => vids && setVideos(vids)).catch(() => {});
    api.getCreators().then(crs => crs && setCreators(crs)).catch(() => {});
    if (uploadInitialFile) {
      setIsUploadOpen(true);
    }
  };

  // Logout handler
  const handleLogout = () => {
    api.logout();
    setUser(INITIAL_USER);
    showToast('Signed out successfully');
    setActiveTab('home');
  };

  // Open Upload handler
  const handleOpenUpload = (initialFile?: File) => {
    if (initialFile instanceof File) {
      setUploadInitialFile(initialFile);
    } else {
      setUploadInitialFile(null);
    }

    if (!api.getToken() && (!user || user.id === 'user-guest' || !user.email)) {
      setIsAuthModalOpen(true);
      return;
    }

    setIsUploadOpen(true);
  };

  // Video edited handler
  const handleVideoUpdated = (updated: Video) => {
    setVideos(prev => prev.map(v => v.id === updated.id ? updated : v));
    if (currentVideo?.id === updated.id) setCurrentVideo(updated);
    showToast('Video updated successfully');
  };

  // Video deleted handler
  const handleVideoDeleted = (videoId: string) => {
    setVideos(prev => prev.filter(v => v.id !== videoId));
    showToast('Video deleted');
  };

  // Category select
  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    if (activeTab !== 'categories' && activeTab !== 'explore') {
      setActiveTab('categories');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Filtered by active category
  const activeCategoryData = CATEGORIES_DATA.find(c => c.id === selectedCategory);
  const categoryFilteredVideos = selectedCategory === 'all'
    ? videos
    : videos.filter(v => v.category.toLowerCase() === activeCategoryData?.name.toLowerCase());

  // User uploaded videos
  const userUploadedVideos = videos.filter(
    v => v.creator.id === user.id || v.creator.id === 'current-user' || v.creator.handle === user.handle
  );

  return (
    <div className="min-h-screen w-full max-w-full min-w-0 flex flex-col bg-white text-slate-900 font-sans">
      
      {/* Toast alert */}
      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-8 right-4 sm:right-8 max-w-[calc(100vw-2rem)] z-50 bg-slate-900 text-white px-4 py-2.5 rounded-full shadow-2xl text-xs font-bold flex items-center gap-2 border border-slate-700 animate-in fade-in slide-in-from-bottom-2">
          <Sparkles className="w-4 h-4 text-[#FFC928] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      {/* Modern Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={handleNavigateTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenUpload={handleOpenUpload}
        user={user}
        unreadNotifications={unreadNotifications}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
        onUpgradeCreator={handleUpgradeToCreator}
      />

      {/* Main Content Areas based on ActiveTab */}
      <main className="flex-1 w-full max-w-full min-w-0">
        
        {/* VIEW 1: HOME FEED */}
        {activeTab === 'home' && (
          <div className="w-full max-w-full min-w-0">
            {/* Bold Full-Width Hero Section */}
            <HeroSection
              featuredVideo={videos[0]}
              onWatchVideo={handleWatchVideo}
              onExploreClick={() => setActiveTab('explore')}
              onUploadClick={handleOpenUpload}
              onLikeVideo={handleLikeVideo}
            />

            {/* Category Filter Pills Bar */}
            <CategoryScroller
              selectedCategory={selectedCategory}
              onSelectCategory={handleSelectCategory}
            />

            {/* Trending Visual Carousel */}
            <TrendingCarousel
              videos={videos.filter(v => v.isTrending)}
              onWatchVideo={handleWatchVideo}
              onLikeVideo={handleLikeVideo}
              onSaveVideo={handleSaveVideo}
              onCreatorClick={(cid) => handleSelectCreator(cid)}
            />

            {/* Featured Creators Horizontal Row */}
            <FeaturedCreators
              creators={creators}
              onSelectCreator={handleSelectCreator}
              onToggleFollow={handleToggleFollow}
              onExploreAllCreators={() => setActiveTab('explore')}
            />

            {/* Main Video Grid */}
            <VideoGrid
              videos={categoryFilteredVideos}
              onWatchVideo={handleWatchVideo}
              onLikeVideo={handleLikeVideo}
              onSaveVideo={handleSaveVideo}
              onCreatorClick={(cid) => handleSelectCreator(cid)}
            />

            {/* Mid-page Wide Featured Banner */}
            {videos[1] && (
              <FeaturedVideoBanner
                featuredVideo={videos[1]}
                onWatchVideo={handleWatchVideo}
                onUploadClick={handleOpenUpload}
              />
            )}

            {/* Fresh Drops Grid */}
            <VideoGrid
              videos={videos.slice().reverse()}
              onWatchVideo={handleWatchVideo}
              onLikeVideo={handleLikeVideo}
              onSaveVideo={handleSaveVideo}
              onCreatorClick={(cid) => handleSelectCreator(cid)}
            />
          </div>
        )}

        {/* VIEW 2: EXPLORE / DISCOVER */}
        {activeTab === 'explore' && (
          <ExploreSection
            onSelectCategory={handleSelectCategory}
            onWatchVideo={handleWatchVideo}
            onSelectCreator={handleSelectCreator}
            onToggleFollow={handleToggleFollow}
            onLikeVideo={handleLikeVideo}
            onSaveVideo={handleSaveVideo}
          />
        )}

        {/* VIEW 3: TRENDING */}
        {activeTab === 'trending' && (
          <div className="py-8 sm:py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-12 h-12 rounded-2xl bg-[#F04444] text-white flex items-center justify-center shadow-lg shadow-red-500/20">
                <Flame className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display font-black text-3xl sm:text-4xl text-slate-900 tracking-tight">
                  Trending Now
                </h1>
                <p className="text-sm text-slate-500 font-medium">
                  The most viral videos across the globe today
                </p>
              </div>
            </div>

            <VideoGrid
              videos={videos.filter(v => v.isTrending || v.views > 200000)}
              onWatchVideo={handleWatchVideo}
              onLikeVideo={handleLikeVideo}
              onSaveVideo={handleSaveVideo}
              onCreatorClick={(cid) => handleSelectCreator(cid)}
            />
          </div>
        )}

        {/* VIEW 3.5: SHORTS VERTICAL FEED */}
        {activeTab === 'shorts' && (
          <ShortsView
            user={user}
            onCreatorClick={handleSelectCreator}
            onBackToHome={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        )}

        {/* VIEW 4: CATEGORIES DEDICATED VIEW */}
        {activeTab === 'categories' && (
          <div className="py-8 sm:py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-6">
              <h1 className="font-display font-black text-3xl sm:text-4xl text-slate-900 tracking-tight">
                {selectedCategory === 'all' ? 'All Channels & Categories' : activeCategoryData?.name}
              </h1>
              <p className="text-sm text-slate-500 font-medium mt-1">
                {selectedCategory === 'all'
                  ? 'Explore topics curated by top directors and cinematographers'
                  : `Showing the highest rated videos in ${activeCategoryData?.name}`}
              </p>
            </div>

            <CategoryScroller
              selectedCategory={selectedCategory}
              onSelectCategory={handleSelectCategory}
            />

            <VideoGrid
              videos={categoryFilteredVideos}
              onWatchVideo={handleWatchVideo}
              onLikeVideo={handleLikeVideo}
              onSaveVideo={handleSaveVideo}
              onCreatorClick={(cid) => handleSelectCreator(cid)}
            />
          </div>
        )}

        {/* VIEW 5: DEDICATED VIDEO PLAYER */}
        {activeTab === 'watch' && (
          <VideoPlayerView
            video={currentVideo}
            allVideos={videos}
            user={user}
            onWatchVideo={handleWatchVideo}
            onBack={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onLikeVideo={handleLikeVideo}
            onSaveVideo={handleSaveVideo}
            onSubscribeCreator={handleToggleFollow}
            onAddComment={handleAddComment}
            onLikeComment={handleLikeComment}
            onCreatorClick={handleSelectCreator}
          />
        )}

        {/* VIEW 6: CREATOR PROFILE */}
        {(activeTab === 'creator-profile' || activeTab === 'channel') && (
          <CreatorProfileView
            creator={currentCreator}
            creatorVideos={videos.filter(v => v.creator.id === currentCreator.id || v.creator.name === currentCreator.name)}
            currentUser={user}
            onWatchVideo={handleWatchVideo}
            onToggleFollow={handleToggleFollow}
            onBack={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onLikeVideo={handleLikeVideo}
            onSaveVideo={handleSaveVideo}
            onNavigateToStudioSettings={() => {
              setStudioSubTab('settings');
              handleNavigateTab('creator-studio');
            }}
          />
        )}

        {/* VIEW 7: SEARCH */}
        {activeTab === 'search' && (
          <SearchPage
            initialQuery={searchQuery}
            allVideos={videos}
            allCreators={creators}
            onWatchVideo={handleWatchVideo}
            onSelectCreator={handleSelectCreator}
            onSelectCategory={handleSelectCategory}
            onToggleFollow={handleToggleFollow}
            onLikeVideo={handleLikeVideo}
            onSaveVideo={handleSaveVideo}
          />
        )}

        {/* VIEW 8: USER ACCOUNT / LIBRARY */}
        {activeTab === 'account' && (
          <UserAccountView
            user={user}
            myVideos={userUploadedVideos}
            allVideos={videos}
            initialTab={accountSubTab}
            onOpenUpload={handleOpenUpload}
            onWatchVideo={handleWatchVideo}
            onLikeVideo={handleLikeVideo}
            onSaveVideo={handleSaveVideo}
            onLogout={handleLogout}
            onVideoUpdated={handleVideoUpdated}
            onVideoDeleted={handleVideoDeleted}
            onNavigateTab={handleNavigateTab}
            onCreatorClick={handleSelectCreator}
            onOpenPlaylist={handleOpenPlaylist}
            onUserUpdated={(updated) => setUser(updated)}
          />
        )}

        {/* VIEW 8.5: DEDICATED PLAYLIST VIEW */}
        {activeTab === 'playlist' && selectedPlaylistId && (
          <PlaylistView
            playlistId={selectedPlaylistId}
            currentUser={user}
            onWatchVideo={handleWatchVideo}
            onBack={() => {
              setActiveTab('account');
              setAccountSubTab('playlists');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onCreatorClick={handleSelectCreator}
            onOpenUserProfile={handleOpenUserProfile}
          />
        )}

        {/* VIEW 8.6: PUBLIC USER PROFILE VIEW */}
        {activeTab === 'user-profile' && selectedUserProfileHandle && (
          <PublicUserProfileView
            handleOrId={selectedUserProfileHandle}
            currentUser={user}
            onWatchVideo={handleWatchVideo}
            onOpenPlaylist={handleOpenPlaylist}
            onBack={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onCreatorClick={handleSelectCreator}
          />
        )}

        {/* VIEW 9: CREATOR STUDIO */}
        {activeTab === 'creator-studio' && (
          <CreatorStudioView
            user={user}
            onNavigateTab={handleNavigateTab}
            onOpenUpload={handleOpenUpload}
            onWatchVideo={handleWatchVideo}
            onStartEditVideo={handleStartEdit}
            onVideoDeleted={handleVideoDeleted}
            initialStudioTab={studioSubTab}
          />
        )}

        {/* VIEW 10: UPLOAD PAGE */}
        {activeTab === 'upload' && (
          <UploadPageView
            user={user}
            onVideoPublished={handleVideoPublished}
            onNavigateTab={handleNavigateTab}
            initialFile={uploadInitialFile}
          />
        )}

        {/* VIEW 11: MY VIDEOS */}
        {activeTab === 'my-videos' && (
          <MyVideosView
            user={user}
            onNavigateTab={handleNavigateTab}
            onOpenUpload={handleOpenUpload}
            onWatchVideo={handleWatchVideo}
            onStartEditVideo={handleStartEdit}
            onVideoDeleted={handleVideoDeleted}
          />
        )}

        {/* VIEW 12: EDIT VIDEO */}
        {activeTab === 'edit-video' && editingVideo && (
          <EditVideoView
            video={editingVideo}
            user={user}
            onNavigateTab={handleNavigateTab}
            onVideoUpdated={handleVideoUpdated}
            onVideoDeleted={handleVideoDeleted}
          />
        )}

        {/* VIEW 13: ADMIN DASHBOARD & CONTENT MODERATION */}
        {(activeTab === 'moderation' || activeTab === 'admin') && user.role === 'admin' && (
          <AdminDashboardView
            currentUser={user}
            onNavigateTab={handleNavigateTab}
            onWatchVideo={handleWatchVideo}
          />
        )}

      </main>

      {/* Mobile Sticky Bottom Navigation */}
      <MobileNavigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenUpload={handleOpenUpload}
      />

      {/* Upload Modal (accessible globally) */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => {
          setIsUploadOpen(false);
          setUploadInitialFile(null);
        }}
        onVideoPublished={handleVideoPublished}
        user={user}
        initialFile={uploadInitialFile}
      />

      {/* Auth Modal (Login / Register / Password Reset) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* Colorful Footer (omitted on vertical Shorts view) */}
      {activeTab !== 'shorts' && (
        <Footer onNavigate={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }} />
      )}

    </div>
  );
}
