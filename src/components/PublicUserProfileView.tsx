import React, { useState, useEffect } from 'react';
import { 
  User, 
  Calendar, 
  FolderHeart, 
  Lock, 
  Sparkles, 
  ArrowLeft, 
  CheckCircle2, 
  ExternalLink,
  Shield,
  Play
} from 'lucide-react';
import { UserProfile, Video } from '../types';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface PublicUserProfileViewProps {
  handleOrId: string;
  currentUser: UserProfile;
  onWatchVideo: (video: Video) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onBack: () => void;
  onCreatorClick?: (creatorIdOrHandle: string) => void;
}

export const PublicUserProfileView: React.FC<PublicUserProfileViewProps> = ({
  handleOrId,
  currentUser,
  onWatchVideo,
  onOpenPlaylist,
  onBack,
  onCreatorClick
}) => {
  const { t } = useI18n();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api.getPublicUserProfile(handleOrId)
      .then(data => setProfile(data))
      .catch(err => setError(err.message || 'User profile not found'))
      .finally(() => setLoading(false));
  }, [handleOrId]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center py-20">
        <div className="w-12 h-12 border-4 border-[#168BE8] border-t-transparent rounded-full animate-spin" />
        <p className="mt-4 text-sm font-medium text-slate-500">Loading user profile...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
          <User className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Profile Not Found</h2>
        <p className="text-slate-500 mb-6">{error || 'This user profile could not be located.'}</p>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go Back</span>
        </button>
      </div>
    );
  }

  const isSelf = currentUser && currentUser.id === profile.id;

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 sm:py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Back button */}
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {/* Profile Header Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-sm mb-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
            <img
              src={profile.avatar}
              alt={profile.name}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover ring-4 ring-slate-100 shadow-md shrink-0"
            />
            
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
                <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900 tracking-tight">
                  {profile.name}
                </h1>
                {profile.role === 'admin' && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10px] font-bold uppercase tracking-wider">
                    Staff
                  </span>
                )}
                {profile.isCreator && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#168BE8]/10 text-[#168BE8] text-[10px] font-bold uppercase tracking-wider">
                    Creator
                  </span>
                )}
              </div>

              <p className="text-sm font-semibold text-slate-500 mb-3">@{profile.handle}</p>

              {profile.isPrivate ? (
                <div className="inline-flex items-center gap-2 py-2 px-3 rounded-xl bg-slate-50 text-slate-600 text-xs font-semibold">
                  <Lock className="w-4 h-4 text-slate-400" />
                  <span>This account profile is private.</span>
                </div>
              ) : (
                <>
                  {profile.bio && (
                    <p className="text-sm text-slate-600 mb-4 max-w-2xl leading-relaxed whitespace-pre-line">
                      {profile.bio}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-medium text-slate-500">
                    {profile.createdAt && (
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Joined {new Date(profile.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
                      </span>
                    )}
                    <span>·</span>
                    <span>{profile.playlists?.length || 0} public playlists</span>
                  </div>
                </>
              )}
            </div>

            {/* If user is also a creator, provide jump to their channel */}
            {profile.isCreator && onCreatorClick && (
              <button
                onClick={() => onCreatorClick(profile.handle || profile.id)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1375c5] hover:to-[#682cc9] text-white font-bold text-xs shadow-md shadow-blue-500/10 active:scale-98 transition-all shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FFC928]" />
                <span>Visit Creator Channel</span>
              </button>
            )}
          </div>
        </div>

        {/* Public Playlists Section */}
        {!profile.isPrivate && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-xl text-slate-900">
                Public Playlists ({profile.playlists?.length || 0})
              </h2>
            </div>

            {!profile.playlists || profile.playlists.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto mb-2">
                  <FolderHeart className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-slate-800 text-sm mb-1">No public playlists</h3>
                <p className="text-xs text-slate-500">This user has not shared any public playlists yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                {profile.playlists.map((pl: any) => (
                  <div
                    key={pl.id}
                    onClick={() => onOpenPlaylist(pl.id)}
                    className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs hover:shadow-md cursor-pointer transition-all group"
                  >
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-900 mb-3">
                      <img
                        src={pl.thumbnail}
                        alt={pl.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end justify-between p-3">
                        <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                          {pl.videoCount} videos
                        </span>
                        <Play className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity fill-white" />
                      </div>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 group-hover:text-[#168BE8] transition-colors truncate">
                      {pl.title}
                    </h3>
                    {pl.description && (
                      <p className="text-xs text-slate-500 truncate mt-0.5">{pl.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
