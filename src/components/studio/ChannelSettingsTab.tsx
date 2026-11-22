import React, { useState, useEffect, useRef } from 'react';
import { 
  User, 
  AtSign, 
  FileText, 
  Layers, 
  MapPin, 
  Globe, 
  Share2, 
  Upload, 
  CheckCircle2, 
  AlertTriangle, 
  Eye, 
  ExternalLink,
  Camera,
  Image as ImageIcon,
  Save,
  Loader2,
  Lock,
  EyeOff
} from 'lucide-react';
import { CreatorChannel, UserProfile } from '../../types';
import { api } from '../../services/api';
import { useI18n } from '../../i18n';

interface ChannelSettingsTabProps {
  user: UserProfile;
  onChannelUpdated?: (channel: CreatorChannel) => void;
  onViewChannel?: (handle: string) => void;
}

export const ChannelSettingsTab: React.FC<ChannelSettingsTabProps> = ({
  user,
  onChannelUpdated,
  onViewChannel,
}) => {
  const { t } = useI18n();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form states
  const [displayName, setDisplayName] = useState(user.name || '');
  const [handle, setHandle] = useState((user.handle || '').replace(/^@/, ''));
  const [bio, setBio] = useState('');
  const [category, setDraftCategory] = useState('Entertainment');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [channelVisibility, setChannelVisibility] = useState<'public' | 'unlisted' | 'private'>('public');

  // Social links
  const [facebook, setFacebook] = useState('');
  const [instagram, setInstagram] = useState('');
  const [tiktok, setTiktok] = useState('');
  const [twitter, setTwitter] = useState('');
  const [youtube, setYoutube] = useState('');

  // Media preview
  const [avatarUrl, setAvatarUrl] = useState(user.avatar || '');
  const [bannerUrl, setBannerUrl] = useState(user.coverImage || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600&auto=format&fit=crop&q=80');

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // Load existing channel metadata
  useEffect(() => {
    let isMounted = true;
    const loadChannel = async () => {
      setLoading(true);
      try {
        const targetHandleOrId = user.handle || user.id || '';
        if (!targetHandleOrId) return;
        const data = await api.getChannel(targetHandleOrId);
        if (isMounted && data && data.channel) {
          const ch = data.channel;
          setDisplayName(ch.displayName || ch.name || user.name);
          setHandle((ch.handle || user.handle || '').replace(/^@/, ''));
          setBio(ch.bio || '');
          setDraftCategory(ch.category || 'Entertainment');
          setLocation(ch.location || '');
          setWebsite(ch.website || ch.socialLinks?.website || '');
          setChannelVisibility(ch.channelVisibility || 'public');
          setAvatarUrl(ch.avatar || user.avatar);
          setBannerUrl(ch.banner || ch.coverImage || 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1600&auto=format&fit=crop&q=80');

          if (ch.socialLinks) {
            setFacebook(ch.socialLinks.facebook || '');
            setInstagram(ch.socialLinks.instagram || '');
            setTiktok(ch.socialLinks.tiktok || '');
            setTwitter(ch.socialLinks.twitter || '');
            setYoutube(ch.socialLinks.youtube || '');
          }
        }
      } catch (err: any) {
        console.warn('[LOAD_CHANNEL_SETTINGS]', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadChannel();
    return () => { isMounted = false; };
  }, [user.handle, user.id, user.name, user.avatar, user.coverImage]);

  // Handle Avatar Upload
  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Avatar file size must not exceed 5MB');
      return;
    }

    // Validate type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setErrorMsg('Please upload a valid JPG, PNG, or WEBP image file');
      return;
    }

    setUploadingAvatar(true);
    setErrorMsg(null);
    try {
      const res = await api.uploadAvatar(file);
      setAvatarUrl(res.url);
      setSuccessMsg('Avatar updated successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to upload avatar image');
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Handle Banner Upload
  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Banner file size must not exceed 10MB');
      return;
    }

    // Validate type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setErrorMsg('Please upload a valid JPG, PNG, or WEBP image file');
      return;
    }

    setUploadingBanner(true);
    setErrorMsg(null);
    try {
      const res = await api.uploadBanner(file);
      setBannerUrl(res.url);
      setSuccessMsg('Channel banner updated successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to upload banner image');
    } finally {
      setUploadingBanner(false);
    }
  };

  // Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Validation
    const cleanDisplay = displayName.trim();
    if (cleanDisplay.length < 2 || cleanDisplay.length > 50) {
      setErrorMsg('Display name must be between 2 and 50 characters');
      return;
    }

    const cleanH = handle.trim().replace(/^@/, '');
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanH)) {
      setErrorMsg('Handle must be 3-30 alphanumeric characters, dots, underscores, or hyphens');
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateCreatorChannel({
        displayName: cleanDisplay,
        handle: cleanH,
        bio: bio.trim(),
        category,
        location: location.trim(),
        website: website.trim(),
        channelVisibility,
        avatar: avatarUrl,
        banner: bannerUrl,
        socialLinks: {
          website: website.trim(),
          facebook: facebook.trim(),
          instagram: instagram.trim(),
          tiktok: tiktok.trim(),
          twitter: twitter.trim(),
          youtube: youtube.trim()
        }
      });

      setSuccessMsg(t.savedSuccess || 'Channel settings saved successfully!');
      if (res.channel && onChannelUpdated) {
        onChannelUpdated(res.channel);
      }
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update channel settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#168BE8] mb-2" />
        <p className="text-xs font-bold">{t.loading}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white">
            {t.channelSettings}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t.editChannelSubtitle || 'Customize your public channel appearance, handle, branding, and links.'}
          </p>
        </div>

        {onViewChannel && (
          <button
            type="button"
            onClick={() => onViewChannel(handle || user.handle)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors shadow-xs"
          >
            <Eye className="w-4 h-4 text-[#168BE8]" />
            <span>{t.viewPublicChannel || 'View Public Channel'}</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </button>
        )}
      </div>

      {/* Success / Error Banners */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-8">
        
        {/* 1. BRANDING & MEDIA SECTION */}
        <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#168BE8]" />
            <span>Channel Branding</span>
          </h3>

          {/* Banner Upload & Preview */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t.bannerUploadLabel || 'Channel Banner Image'}
            </label>
            <div className="relative aspect-[16/5] sm:aspect-[21/6] rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 group">
              <img
                src={bannerUrl}
                alt="Channel Banner"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  disabled={uploadingBanner}
                  className="px-4 py-2 rounded-xl bg-white/90 hover:bg-white text-slate-900 text-xs font-bold flex items-center gap-2 shadow-lg transition-all"
                >
                  <Camera className="w-4 h-4 text-[#168BE8]" />
                  <span>{uploadingBanner ? t.loading : 'Change Banner'}</span>
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Recommended: 2048 x 576 pixels (max 10MB, JPG, PNG, WEBP). Stored securely.
            </p>
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleBannerFileChange}
              className="hidden"
            />
          </div>

          {/* Avatar Upload & Preview */}
          <div className="space-y-2 pt-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t.avatarUploadLabel || 'Profile Avatar'}
            </label>
            <div className="flex items-center gap-5">
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden ring-4 ring-slate-100 dark:ring-slate-800 shadow-md group shrink-0">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold"
                >
                  <Camera className="w-5 h-5 mb-0.5" />
                  <span>{uploadingAvatar ? '...' : 'Upload'}</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors shadow-xs"
                >
                  {uploadingAvatar ? t.loading : 'Upload New Avatar'}
                </button>
                <p className="text-[11px] text-slate-500">
                  Recommended: At least 400 x 400 pixels (max 5MB, JPG, PNG, WEBP).
                </p>
              </div>
            </div>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarFileChange}
              className="hidden"
            />
          </div>

        </section>

        {/* 2. BASIC CHANNEL INFORMATION */}
        <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <User className="w-5 h-5 text-[#168BE8]" />
            <span>Basic Info</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Display Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t.displayNameLabel || 'Display Name'} *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Sophy Visuals"
                  maxLength={50}
                  className="w-full pl-3 pr-8 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">2-50 characters. Visible to all viewers.</p>
            </div>

            {/* Handle */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t.handleLabel || 'Handle'} *
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-slate-400 text-xs font-bold">@</span>
                <input
                  type="text"
                  required
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_.-]/g, ''))}
                  placeholder="channelhandle"
                  maxLength={30}
                  className="w-full pl-7 pr-3 py-2.5 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Your unique URL: /channel/@{handle || 'handle'}
              </p>
            </div>
          </div>

          {/* Bio / Description */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              {t.bioLabel || 'Channel Bio / Description'}
            </label>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell viewers about your channel, original projects, and release schedule..."
              maxLength={1000}
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
            />
            <div className="flex justify-between items-center text-[10px] text-slate-400 mt-1">
              <span>Supports sanitized plain text.</span>
              <span>{bio.length} / 1000</span>
            </div>
          </div>

          {/* Category & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t.categoryLabel || 'Primary Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setDraftCategory(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              >
                <option value="Entertainment">Entertainment</option>
                <option value="Cinema">Cinema</option>
                <option value="Music">Music</option>
                <option value="Technology">Technology</option>
                <option value="Travel">Travel</option>
                <option value="Gaming">Gaming</option>
                <option value="Documentary">Documentary</option>
                <option value="Education">Education</option>
                <option value="Art & Culture">Art & Culture</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t.locationLabel || 'Location / Country'}
              </label>
              <div className="relative flex items-center">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Phnom Penh, Cambodia"
                  maxLength={100}
                  className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </div>
            </div>
          </div>

          {/* Channel Visibility */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Channel Visibility
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'public', label: 'Public', desc: 'Discoverable in search & browse', icon: Globe },
                { id: 'unlisted', label: 'Unlisted', desc: 'Accessible only via direct link', icon: EyeOff },
                { id: 'private', label: 'Private', desc: 'Only visible to you and admins', icon: Lock },
              ].map(item => {
                const Icon = item.icon;
                const isSelected = channelVisibility === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setChannelVisibility(item.id as any)}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#168BE8] bg-sky-50/50 dark:bg-sky-950/30 ring-1 ring-[#168BE8]'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className={`w-4 h-4 ${isSelected ? 'text-[#168BE8]' : 'text-slate-400'}`} />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{item.label}</span>
                    </div>
                    <span className="text-[10px] text-slate-500">{item.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

        </section>

        {/* 3. SOCIAL & EXTERNAL LINKS */}
        <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Share2 className="w-5 h-5 text-[#168BE8]" />
            <span>{t.socialLinksLabel || 'Social & External Links'}</span>
          </h3>
          <p className="text-xs text-slate-500">
            Rendered on your channel header and About tab. Only safe http:// and https:// URLs are allowed.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {t.websiteLabel || 'Website'}
              </label>
              <div className="relative flex items-center">
                <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3" />
                <input
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://yourbrand.com"
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Facebook
              </label>
              <input
                type="url"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                placeholder="https://facebook.com/yourpage"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Instagram
              </label>
              <input
                type="url"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="https://instagram.com/yourhandle"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                TikTok
              </label>
              <input
                type="url"
                value={tiktok}
                onChange={(e) => setTiktok(e.target.value)}
                placeholder="https://tiktok.com/@yourhandle"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                X / Twitter
              </label>
              <input
                type="url"
                value={twitter}
                onChange={(e) => setTwitter(e.target.value)}
                placeholder="https://x.com/yourhandle"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                YouTube Channel
              </label>
              <input
                type="url"
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                placeholder="https://youtube.com/@yourchannel"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#168BE8]"
              />
            </div>
          </div>
        </section>

        {/* Submit Actions Bar */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving || uploadingAvatar || uploadingBanner}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#168BE8] to-[#7C3AED] hover:from-[#1377c8] hover:to-[#6b31ce] disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-blue-500/20 active:scale-95 transition-all"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.loading}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{t.saveChannelSettings || 'Save Channel Settings'}</span>
              </>
            )}
          </button>
        </div>

      </form>
    </div>
  );
};
