import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  ShieldAlert, 
  Users, 
  Video as VideoIcon, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Trash2, 
  Eye, 
  RefreshCw, 
  FileText, 
  Check, 
  X, 
  BadgeCheck, 
  Ban, 
  Lock, 
  Unlock, 
  MessageSquare, 
  ListMusic, 
  BarChart3,
  ExternalLink,
  ChevronRight,
  Filter,
  Flame,
  Info
} from 'lucide-react';
import { 
  UserProfile, 
  Video, 
  AdminReport, 
  AdminUserItem, 
  AdminAuditLog, 
  PlatformStats, 
  DatabaseAuditResult,
  ModerationStatus,
  ActiveTab
} from '../types';
import { api } from '../services/api';
import { useI18n } from '../i18n';

interface AdminDashboardViewProps {
  currentUser: UserProfile;
  onNavigateTab: (tab: ActiveTab) => void;
  onWatchVideo?: (video: Video) => void;
}

type AdminSubTab = 
  | 'overview' 
  | 'videos' 
  | 'reports' 
  | 'users' 
  | 'creators' 
  | 'comments' 
  | 'playlists' 
  | 'audit' 
  | 'integrity';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  currentUser,
  onNavigateTab,
  onWatchVideo
}) => {
  const { t, language } = useI18n();
  const [subTab, setSubTab] = useState<AdminSubTab>('overview');

  // Overview Stats
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Video Moderation Queue
  const [videos, setVideos] = useState<Video[]>([]);
  const [videoStatusFilter, setVideoStatusFilter] = useState<string>('all');
  const [videoSearch, setVideoSearch] = useState('');
  const [loadingVideos, setLoadingVideos] = useState(false);

  // Reports
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [reportStatusFilter, setReportStatusFilter] = useState<string>('all');
  const [reportTypeFilter, setReportTypeFilter] = useState<string>('all');
  const [loadingReports, setLoadingReports] = useState(false);

  // Users
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<string>('all');
  const [userSearch, setUserSearch] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Comments
  const [comments, setComments] = useState<any[]>([]);
  const [commentSearch, setCommentSearch] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  // Playlists
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [playlistSearch, setPlaylistSearch] = useState('');
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [auditTypeFilter, setAuditTypeFilter] = useState<string>('all');
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Database Integrity
  const [integrityAudit, setIntegrityAudit] = useState<DatabaseAuditResult | null>(null);
  const [loadingIntegrity, setLoadingIntegrity] = useState(false);
  const [repairSuccessMessage, setRepairSuccessMessage] = useState<string | null>(null);

  // Action Modals / Dialogs
  const [actionReason, setActionReason] = useState('');
  const [activeModal, setActiveModal] = useState<{
    type: 'suspend_user' | 'restrictions' | 'delete_user' | 'issue_strike' | 'video_remove' | 'preview_video' | null;
    targetId?: string;
    targetData?: any;
  }>({ type: null });

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showNotification = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3500);
  };

  // Fetch Stats
  const fetchStats = async () => {
    setLoadingStats(true);
    try {
      const res = await api.getAdminStats();
      if (res.success) setStats(res.stats);
    } catch (err: any) {
      showNotification(err.message || 'Failed to load platform stats', 'error');
    } finally {
      setLoadingStats(false);
    }
  };

  // Fetch Reports
  const fetchReports = async () => {
    setLoadingReports(true);
    try {
      const res = await api.getAdminReports({
        status: reportStatusFilter !== 'all' ? reportStatusFilter : undefined,
        targetType: reportTypeFilter !== 'all' ? reportTypeFilter : undefined
      });
      if (res.success) setReports(res.reports);
    } catch (err: any) {
      showNotification(err.message || 'Failed to load reports', 'error');
    } finally {
      setLoadingReports(false);
    }
  };

  // Fetch Moderation Videos
  const fetchVideos = async () => {
    setLoadingVideos(true);
    try {
      const res = await api.getAdminVideos({
        status: videoStatusFilter !== 'all' ? videoStatusFilter : undefined,
        search: videoSearch.trim() || undefined
      });
      if (res.success) setVideos(res.videos);
    } catch (err: any) {
      showNotification(err.message || 'Failed to load videos', 'error');
    } finally {
      setLoadingVideos(false);
    }
  };

  // Fetch Users
  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await api.getAdminUsers({
        role: userRoleFilter !== 'all' ? userRoleFilter : undefined,
        status: userStatusFilter !== 'all' ? userStatusFilter : undefined,
        search: userSearch.trim() || undefined
      });
      if (res.success) setUsers(res.users);
    } catch (err: any) {
      showNotification(err.message || 'Failed to load users', 'error');
    } finally {
      setLoadingUsers(false);
    }
  };

  // Fetch Comments
  const fetchComments = async () => {
    setLoadingComments(true);
    try {
      const res = await api.getAdminComments({ search: commentSearch.trim() || undefined });
      if (res.success) setComments(res.comments);
    } catch (err: any) {
      showNotification(err.message || 'Failed to load comments', 'error');
    } finally {
      setLoadingComments(false);
    }
  };

  // Fetch Playlists
  const fetchPlaylists = async () => {
    setLoadingPlaylists(true);
    try {
      const res = await api.getAdminPlaylists({ search: playlistSearch.trim() || undefined });
      if (res.success) setPlaylists(res.playlists);
    } catch (err: any) {
      showNotification(err.message || 'Failed to load playlists', 'error');
    } finally {
      setLoadingPlaylists(false);
    }
  };

  // Fetch Audit Logs
  const fetchAuditLogs = async () => {
    setLoadingAudit(true);
    try {
      const res = await api.getAdminAuditLogs({
        targetType: auditTypeFilter !== 'all' ? auditTypeFilter : undefined
      });
      if (res.success) setAuditLogs(res.logs);
    } catch (err: any) {
      showNotification(err.message || 'Failed to load audit logs', 'error');
    } finally {
      setLoadingAudit(false);
    }
  };

  // Fetch Integrity
  const fetchIntegrity = async () => {
    setLoadingIntegrity(true);
    try {
      const res = await api.getDatabaseAudit();
      if (res.success) setIntegrityAudit(res.audit);
    } catch (err: any) {
      showNotification(err.message || 'Failed to audit database integrity', 'error');
    } finally {
      setLoadingIntegrity(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    if (subTab === 'overview') {
      fetchStats();
      fetchAuditLogs();
    } else if (subTab === 'videos') {
      fetchVideos();
    } else if (subTab === 'reports') {
      fetchReports();
    } else if (subTab === 'users' || subTab === 'creators') {
      fetchUsers();
    } else if (subTab === 'comments') {
      fetchComments();
    } else if (subTab === 'playlists') {
      fetchPlaylists();
    } else if (subTab === 'audit') {
      fetchAuditLogs();
    } else if (subTab === 'integrity') {
      fetchIntegrity();
    }
  }, [subTab, videoStatusFilter, reportStatusFilter, reportTypeFilter, userRoleFilter, userStatusFilter, auditTypeFilter]);

  // Video Action
  const handleUpdateVideoModeration = async (videoId: string, status: ModerationStatus, reason?: string) => {
    try {
      const res = await api.setVideoModeration(videoId, status, reason);
      if (res.success) {
        showNotification(res.message);
        fetchVideos();
        fetchStats();
      }
    } catch (err: any) {
      showNotification(err.message || 'Action failed', 'error');
    }
  };

  // Report Action
  const handleResolveReport = async (
    reportId: string, 
    status: 'pending' | 'under_review' | 'resolved' | 'dismissed', 
    action?: 'restrict' | 'remove' | 'restore' | 'mark_under_review' | 'none',
    notes?: string
  ) => {
    try {
      const res = await api.resolveReport(reportId, status, action, notes);
      if (res.success) {
        showNotification(res.message);
        fetchReports();
        fetchStats();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to resolve report', 'error');
    }
  };

  // User Suspension Action
  const handleToggleUserStatus = async (user: AdminUserItem) => {
    const nextStatus = user.status === 'suspended' ? 'active' : 'suspended';
    try {
      const res = await api.setAdminUserStatus(user.id, nextStatus, actionReason || 'Admin console action');
      if (res.success) {
        showNotification(res.message);
        setActiveModal({ type: null });
        setActionReason('');
        fetchUsers();
        fetchStats();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to update user status', 'error');
    }
  };

  // User Restrictions
  const handleSaveRestrictions = async (userId: string, restrictions: any) => {
    try {
      const res = await api.setAdminUserRestrictions(userId, restrictions, 'Admin permissions update');
      if (res.success) {
        showNotification(res.message);
        setActiveModal({ type: null });
        fetchUsers();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to update restrictions', 'error');
    }
  };

  // User Deletion
  const handleDeleteUser = async (userId: string) => {
    try {
      const res = await api.deleteAdminUser(userId, actionReason || 'Admin permanent deletion');
      if (res.success) {
        showNotification(res.message);
        setActiveModal({ type: null });
        setActionReason('');
        fetchUsers();
        fetchStats();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to delete user', 'error');
    }
  };

  // Creator Verification
  const handleToggleVerification = async (user: AdminUserItem) => {
    const nextVerified = !user.verified;
    try {
      const res = await api.setAdminCreatorVerified(user.id, nextVerified, nextVerified ? 'Verified creator status granted' : 'Verification badge revoked');
      if (res.success) {
        showNotification(res.message);
        fetchUsers();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to update verification', 'error');
    }
  };

  // Creator Publishing Suspension
  const handleTogglePublishing = async (user: AdminUserItem) => {
    const nextSuspended = !user.publishingSuspended;
    try {
      const res = await api.setAdminChannelPublishing(user.id, nextSuspended, nextSuspended ? 'Publishing suspended by admin' : 'Publishing restored');
      if (res.success) {
        showNotification(res.message);
        fetchUsers();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to toggle publishing privileges', 'error');
    }
  };

  // Issue Strike
  const handleIssueStrike = async (creatorId: string) => {
    if (!actionReason.trim()) {
      showNotification('Strike reason is required', 'error');
      return;
    }
    try {
      const res = await api.issueAdminChannelStrike(creatorId, actionReason.trim());
      if (res.success) {
        showNotification(`Strike issued (Total: ${res.strikes})${res.suspended ? ' - Channel publishing auto-suspended' : ''}`);
        setActiveModal({ type: null });
        setActionReason('');
        fetchUsers();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to issue strike', 'error');
    }
  };

  // Comment Moderation Actions
  const handleHideComment = async (commentId: string, hidden: boolean) => {
    try {
      const res = await api.hideAdminComment(commentId, hidden, 'Comment moderation');
      if (res.success) {
        showNotification(res.message);
        fetchComments();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to update comment', 'error');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const res = await api.deleteAdminComment(commentId, 'Deleted by administrator');
      if (res.success) {
        showNotification(res.message);
        fetchComments();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to delete comment', 'error');
    }
  };

  // Playlist Moderation Actions
  const handleSetPlaylistVisibility = async (playlistId: string, visibility: 'public' | 'unlisted' | 'private') => {
    try {
      const res = await api.setAdminPlaylistVisibility(playlistId, visibility, 'Playlist moderation');
      if (res.success) {
        showNotification(res.message);
        fetchPlaylists();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to update playlist', 'error');
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    try {
      const res = await api.deleteAdminPlaylist(playlistId, 'Offensive playlist removed');
      if (res.success) {
        showNotification(res.message);
        fetchPlaylists();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to delete playlist', 'error');
    }
  };

  // Database Repair
  const handleRepairDatabase = async () => {
    setLoadingIntegrity(true);
    setRepairSuccessMessage(null);
    try {
      const res = await api.repairDatabaseIntegrity();
      if (res.success) {
        setIntegrityAudit(res.repair);
        setRepairSuccessMessage(`Referential integrity verified and repaired: ${res.repair.cleanedComments} orphan comments cleaned, ${res.repair.cleanedLikes} orphan likes removed, ${res.repair.deduplicatedLikes} duplicate entries cleaned.`);
        showNotification('Database integrity scan and repair complete');
        fetchStats();
      }
    } catch (err: any) {
      showNotification(err.message || 'Failed to repair database', 'error');
    } finally {
      setLoadingIntegrity(false);
    }
  };

  const subTabNav = [
    { id: 'overview', label: 'Platform Overview', icon: BarChart3 },
    { id: 'videos', label: 'Video Moderation', icon: VideoIcon, badge: stats?.videosUnderReview || 0 },
    { id: 'reports', label: 'Reports & DMCA', icon: ShieldAlert, badge: stats?.pendingReports || 0 },
    { id: 'users', label: 'User Accounts', icon: Users },
    { id: 'creators', label: 'Creator Channels', icon: BadgeCheck },
    { id: 'comments', label: 'Comments', icon: MessageSquare },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
    { id: 'audit', label: 'Audit Trail', icon: FileText },
    { id: 'integrity', label: 'Database Health', icon: RefreshCw },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 text-slate-900">
      {/* Toast Notification */}
      {notification && (
        <div 
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-3 transition-all animate-in slide-in-from-bottom-3 duration-200 ${
            notification.type === 'success' 
              ? 'bg-slate-900 text-white border-slate-800' 
              : 'bg-rose-600 text-white border-rose-700'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
          )}
          <span className="text-xs font-semibold">{notification.message}</span>
        </div>
      )}

      {/* Top Banner Header */}
      <div className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-500 via-amber-500 to-[#168BE8] p-0.5 shadow-lg shadow-rose-500/20">
                <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                  <Shield className="w-6 h-6 text-rose-400" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-white">
                    Platform Safety & Administration
                  </h1>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    Admin Root
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Content Moderation · User Management · DMCA Copyright · Platform Audit Logs
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  fetchStats();
                  if (subTab === 'reports') fetchReports();
                  if (subTab === 'videos') fetchVideos();
                  if (subTab === 'users') fetchUsers();
                  if (subTab === 'audit') fetchAuditLogs();
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-slate-700"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
              <button
                onClick={() => onNavigateTab('home')}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
              >
                Exit to App
              </button>
            </div>
          </div>

          {/* Sub Navigation Bar */}
          <div className="flex items-center gap-1.5 mt-6 overflow-x-auto pb-1 scrollbar-none border-t border-slate-800 pt-4">
            {subTabNav.map(item => {
              const Icon = item.icon;
              const isActive = subTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSubTab(item.id as AdminSubTab)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
                    isActive 
                      ? 'bg-[#168BE8] text-white shadow-md shadow-blue-500/20' 
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      isActive ? 'bg-white text-[#168BE8]' : 'bg-rose-500 text-white'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">

        {/* 1. OVERVIEW SUBTAB */}
        {subTab === 'overview' && (
          <div className="space-y-8 animate-in fade-in duration-150">
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
              {[
                { label: 'Total Users', value: stats?.totalUsers ?? '...', icon: Users, color: 'text-blue-600 bg-blue-50' },
                { label: 'Active (30d)', value: stats?.activeUsers ?? '...', icon: Flame, color: 'text-amber-600 bg-amber-50' },
                { label: 'Creators', value: stats?.totalCreators ?? '...', icon: BadgeCheck, color: 'text-purple-600 bg-purple-50' },
                { label: 'Published Videos', value: stats?.totalVideos ?? '...', icon: VideoIcon, color: 'text-emerald-600 bg-emerald-50' },
                { label: 'Pending Reports', value: stats?.pendingReports ?? '...', icon: AlertTriangle, color: 'text-rose-600 bg-rose-50' },
                { label: 'Under Review', value: stats?.videosUnderReview ?? '...', icon: ShieldAlert, color: 'text-indigo-600 bg-indigo-50' }
              ].map((card, i) => {
                const CardIcon = card.icon;
                return (
                  <div key={i} className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{card.label}</span>
                      <div className={`p-1.5 rounded-lg ${card.color}`}>
                        <CardIcon className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    <p className="font-display font-black text-2xl text-slate-900 tracking-tight">
                      {card.value}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Quick Actions & Moderation Alerts */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-rose-500" />
                    <h3 className="font-display font-bold text-base text-slate-900">Moderation Priority Action Items</h3>
                  </div>
                  <button 
                    onClick={() => setSubTab('reports')}
                    className="text-xs font-bold text-[#168BE8] hover:underline flex items-center gap-1"
                  >
                    View All Reports <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {reports.filter(r => r.status === 'pending').length === 0 ? (
                  <div className="py-12 text-center">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                    <p className="font-bold text-slate-800 text-sm">All Clear in Priority Queue</p>
                    <p className="text-xs text-slate-400 mt-0.5">No flagged videos or channels require urgent moderation at this moment.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {reports.filter(r => r.status === 'pending').slice(0, 4).map(report => (
                      <div key={report.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-100 text-rose-700">
                              {report.reason}
                            </span>
                            <span className="text-xs font-semibold text-slate-700 truncate max-w-[280px]">
                              {report.targetTitle || report.videoId || report.channelId}
                            </span>
                            <span className="text-[11px] text-slate-400">· {report.targetType}</span>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-1">{report.details || 'No additional details provided'}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleResolveReport(report.id, 'resolved', 'remove')}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
                          >
                            Remove
                          </button>
                          <button
                            onClick={() => handleResolveReport(report.id, 'dismissed')}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-200 hover:bg-slate-300 text-slate-700 transition-colors"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* System Security & Integrity Widget */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <RefreshCw className="w-5 h-5 text-[#168BE8]" />
                    <h3 className="font-display font-bold text-base text-slate-900">Database Integrity Health</h3>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed mb-4">
                    Audits database referential integrity across videos, comments, followers, likes, playlists, and user accounts.
                  </p>

                  <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Security Model:</span>
                      <span className="font-bold text-slate-800">Server-Side RBAC (Strict)</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Foreign Key Checks:</span>
                      <span className="font-bold text-emerald-600 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Enforced
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Automated Heuristics:</span>
                      <span className="font-bold text-blue-600">Active</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100">
                  <button
                    onClick={() => setSubTab('integrity')}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors text-center"
                  >
                    Run Integrity Audit Console
                  </button>
                </div>
              </div>
            </div>

            {/* Live Administrative Audit Trail Stream */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-slate-600" />
                  <h3 className="font-display font-bold text-base text-slate-900">Recent Administrative Actions</h3>
                </div>
                <button 
                  onClick={() => setSubTab('audit')}
                  className="text-xs font-bold text-[#168BE8] hover:underline flex items-center gap-1"
                >
                  Full Audit Log <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {auditLogs.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No recent administrative actions recorded.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {auditLogs.slice(0, 5).map(log => (
                    <div key={log.id} className="py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                            {log.action}
                          </span>
                          <span className="font-bold text-slate-900">{log.targetTitle || log.targetId}</span>
                          <span className="text-slate-400">· {log.targetType}</span>
                        </div>
                        <p className="text-slate-500 mt-0.5">{log.details}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[11px] font-medium text-slate-400">
                          {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {new Date(log.createdAt).toLocaleDateString()}
                        </span>
                        <p className="text-[10px] text-slate-400">{log.adminEmail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. VIDEOS MODERATION SUBTAB */}
        {subTab === 'videos' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* Filter Toolbar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={videoSearch}
                    onChange={(e) => setVideoSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchVideos()}
                    placeholder="Search video or creator..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#168BE8]"
                  />
                </div>
                <button
                  onClick={fetchVideos}
                  className="px-3 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-xl"
                >
                  Search
                </button>
              </div>

              {/* Status Segmented Buttons */}
              <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto">
                {['all', 'under_review', 'restricted', 'removed', 'active'].map(st => (
                  <button
                    key={st}
                    onClick={() => setVideoStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      videoStatusFilter === st
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'under_review' ? 'Under Review' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Video List */}
            {loadingVideos ? (
              <div className="py-20 text-center">
                <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs text-slate-500">Loading videos queue...</p>
              </div>
            ) : videos.length === 0 ? (
              <div className="py-20 text-center bg-white rounded-2xl border border-slate-200/80">
                <VideoIcon className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                <h4 className="font-bold text-slate-800 text-base">No Videos Found</h4>
                <p className="text-xs text-slate-400">No videos match the selected moderation status or search criteria.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {videos.map(video => {
                  const isRemoved = video.moderationStatus === 'removed';
                  const isUnderReview = video.moderationStatus === 'under_review';
                  const isRestricted = video.moderationStatus === 'restricted';

                  return (
                    <div 
                      key={video.id} 
                      className={`bg-white rounded-2xl border p-4 shadow-xs transition-all flex flex-col justify-between ${
                        isRemoved 
                          ? 'border-rose-200 bg-rose-50/20' 
                          : isUnderReview 
                          ? 'border-amber-200 bg-amber-50/20' 
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="flex gap-4">
                        <div className="relative w-28 h-20 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                          <img src={video.thumbnail} alt={video.title} className="w-full h-full object-cover" />
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[9px] font-mono">
                            {video.duration || '04:15'}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              isRemoved ? 'bg-rose-100 text-rose-700' :
                              isUnderReview ? 'bg-amber-100 text-amber-700' :
                              isRestricted ? 'bg-purple-100 text-purple-700' :
                              'bg-emerald-100 text-emerald-700'
                            }`}>
                              {video.moderationStatus || 'active'}
                            </span>
                            <span className="text-[11px] text-slate-400">{video.category}</span>
                            <span className="text-[11px] text-slate-400">· {video.visibility}</span>
                          </div>
                          <h4 className="font-bold text-sm text-slate-900 line-clamp-1">{video.title}</h4>
                          <p className="text-xs text-slate-500 mt-0.5">By {video.creator.name} (@{video.creator.handle})</p>
                          <p className="text-[11px] text-slate-400 mt-1">{video.views.toLocaleString()} views · {video.likes} likes</p>
                        </div>
                      </div>

                      {/* Administrative Moderation Controls */}
                      <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100">
                        <button
                          onClick={() => {
                            if (onWatchVideo) onWatchVideo(video);
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect
                        </button>

                        <div className="flex items-center gap-1.5">
                          {video.moderationStatus !== 'active' && (
                            <button
                              onClick={() => handleUpdateVideoModeration(video.id, 'active', 'Restored by admin')}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                            >
                              Approve / Restore
                            </button>
                          )}

                          {video.moderationStatus !== 'under_review' && (
                            <button
                              onClick={() => handleUpdateVideoModeration(video.id, 'under_review', 'Placed under review by admin')}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors"
                            >
                              Review
                            </button>
                          )}

                          {video.moderationStatus !== 'restricted' && (
                            <button
                              onClick={() => handleUpdateVideoModeration(video.id, 'restricted', 'Policy restriction applied')}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white transition-colors"
                            >
                              Restrict
                            </button>
                          )}

                          {video.moderationStatus !== 'removed' && (
                            <button
                              onClick={() => handleUpdateVideoModeration(video.id, 'removed', 'Violates community guidelines')}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 3. REPORTS & DMCA SUBTAB */}
        {subTab === 'reports' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* Filter Toolbar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Status:</span>
                {['all', 'pending', 'under_review', 'resolved', 'dismissed'].map(st => (
                  <button
                    key={st}
                    onClick={() => setReportStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      reportStatusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'under_review' ? 'Under Review' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Target:</span>
                {['all', 'video', 'channel', 'comment', 'playlist'].map(tt => (
                  <button
                    key={tt}
                    onClick={() => setReportTypeFilter(tt)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      reportTypeFilter === tt
                        ? 'bg-[#168BE8] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tt.charAt(0).toUpperCase() + tt.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Reports List */}
            {loadingReports ? (
              <div className="py-20 text-center">
                <div className="w-8 h-8 border-2 border-[#168BE8] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs text-slate-500">Loading reports...</p>
              </div>
            ) : reports.length === 0 ? (
              <div className="py-20 text-center bg-white rounded-2xl border border-slate-200/80">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
                <h4 className="font-bold text-slate-800 text-base">No Reports in this Queue</h4>
                <p className="text-xs text-slate-400">All reports have been reviewed and resolved.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {reports.map(report => (
                  <div key={report.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase ${
                          report.reason === 'Copyright' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                          report.reason === 'Spam' ? 'bg-blue-100 text-blue-800' :
                          'bg-rose-100 text-rose-800'
                        }`}>
                          {report.reason}
                        </span>
                        <span className="text-xs font-bold text-slate-800">{report.targetType.toUpperCase()}</span>
                        <span className="text-xs text-slate-500">· Target: <strong className="text-slate-900">{report.targetTitle || report.videoId || report.channelId}</strong></span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          report.status === 'pending' ? 'bg-rose-100 text-rose-700' :
                          report.status === 'under_review' ? 'bg-amber-100 text-amber-700' :
                          report.status === 'resolved' ? 'bg-emerald-100 text-emerald-700' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {report.status}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(report.createdAt).toLocaleDateString()} {new Date(report.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 mb-3">
                      {report.details}
                    </p>

                    {/* Copyright Specific Details */}
                    {report.copyrightInfo && (
                      <div className="mb-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
                        <p className="font-bold mb-1 flex items-center gap-1.5">
                          <ShieldAlert className="w-4 h-4 text-amber-600" />
                          DMCA Copyright Claimant Information:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                          <div>Claimant: <strong>{report.copyrightInfo.claimantName || 'Not specified'}</strong></div>
                          <div>Contact Email: <strong>{report.copyrightInfo.claimantEmail || 'Not specified'}</strong></div>
                          {report.copyrightInfo.originalWorkUrl && (
                            <div className="col-span-2">
                              Original Work Reference: <a href={report.copyrightInfo.originalWorkUrl} target="_blank" rel="noreferrer" className="underline text-blue-600">{report.copyrightInfo.originalWorkUrl}</a>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                      <span className="text-slate-400 text-[11px]">Reporter: {report.reporterName || report.reporterId}</span>

                      {report.status === 'pending' || report.status === 'under_review' ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleResolveReport(report.id, 'resolved', 'remove', 'Enforced content removal')}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
                          >
                            Resolve & Remove Content
                          </button>
                          <button
                            onClick={() => handleResolveReport(report.id, 'resolved', 'restrict', 'Enforced policy restriction')}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white transition-colors"
                          >
                            Resolve & Restrict
                          </button>
                          <button
                            onClick={() => handleResolveReport(report.id, 'under_review', 'mark_under_review')}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-800 transition-colors"
                          >
                            Mark Under Review
                          </button>
                          <button
                            onClick={() => handleResolveReport(report.id, 'dismissed', 'none', 'Report dismissed after evaluation')}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500">
                          Resolved: {report.actionTaken || report.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 4. USER MANAGEMENT SUBTAB */}
        {subTab === 'users' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* User Search & Filter */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
                    placeholder="Search name, handle, email..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#168BE8]"
                  />
                </div>
                <button
                  onClick={fetchUsers}
                  className="px-3 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-xl"
                >
                  Search
                </button>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none"
                >
                  <option value="all">All Roles</option>
                  <option value="user">Standard Users</option>
                  <option value="creator">Creators</option>
                  <option value="admin">Administrators</option>
                </select>

                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Accounts</option>
                  <option value="suspended">Suspended Accounts</option>
                </select>
              </div>
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px] font-bold">
                    <tr>
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Restrictions</th>
                      <th className="py-3 px-4">Videos</th>
                      <th className="py-3 px-4">Registered</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {users.map(u => {
                      const isSuspended = u.status === 'suspended';
                      const isSelf = u.id === currentUser.id;

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img src={u.avatar} alt={u.name} className="w-9 h-9 rounded-full object-cover shrink-0" />
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate flex items-center gap-1">
                                  {u.name}
                                  {u.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#168BE8] shrink-0" />}
                                </p>
                                <p className="text-[11px] text-slate-400">@{u.handle} · {u.email}</p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              u.role === 'admin' ? 'bg-rose-100 text-rose-800' :
                              u.role === 'creator' ? 'bg-purple-100 text-purple-800' :
                              'bg-slate-100 text-slate-700'
                            }`}>
                              {u.role}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              isSuspended ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                            }`}>
                              {u.status}
                            </span>
                            {u.strikes && u.strikes > 0 ? (
                              <span className="ml-1 text-[10px] font-bold text-rose-600">({u.strikes} strikes)</span>
                            ) : null}
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1 text-[10px]">
                              <span className={`px-1.5 py-0.5 rounded ${u.restrictions?.canUpload !== false ? 'bg-slate-100 text-slate-600' : 'bg-rose-100 text-rose-700 font-bold'}`}>
                                Upload: {u.restrictions?.canUpload !== false ? 'OK' : 'Restricted'}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded ${u.restrictions?.canComment !== false ? 'bg-slate-100 text-slate-600' : 'bg-rose-100 text-rose-700 font-bold'}`}>
                                Comment: {u.restrictions?.canComment !== false ? 'OK' : 'Restricted'}
                              </span>
                            </div>
                          </td>

                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {u.videosCount || 0}
                          </td>

                          <td className="py-3 px-4 text-slate-400 text-[11px]">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Suspend / Reactivate */}
                              {!isSelf && (
                                <button
                                  onClick={() => handleToggleUserStatus(u)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                                    isSuspended
                                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                      : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  }`}
                                >
                                  {isSuspended ? 'Reactivate' : 'Suspend'}
                                </button>
                              )}

                              {/* Restrictions Modal Trigger */}
                              <button
                                onClick={() => setActiveModal({ type: 'restrictions', targetId: u.id, targetData: u })}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                title="Manage Restrictions"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete Account */}
                              {!isSelf && (
                                <button
                                  onClick={() => setActiveModal({ type: 'delete_user', targetId: u.id, targetData: u })}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700 transition-colors"
                                  title="Permanently Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. CREATOR & CHANNEL MANAGEMENT SUBTAB */}
        {subTab === 'creators' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
              <h3 className="font-display font-bold text-base text-slate-900 mb-1">Creator Channel Publishing Controls</h3>
              <p className="text-xs text-slate-500 mb-6">
                Manage channel verification badges, channel strike violations, and publishing suspension privileges.
              </p>

              <div className="divide-y divide-slate-100">
                {users.filter(u => u.role === 'creator' || u.role === 'admin' || (u.videosCount || 0) > 0).map(creator => (
                  <div key={creator.id} className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <img src={creator.avatar} alt={creator.name} className="w-11 h-11 rounded-full object-cover shrink-0" />
                      <div>
                        <p className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                          {creator.name}
                          {creator.verified && <BadgeCheck className="w-4 h-4 text-[#168BE8]" />}
                        </p>
                        <p className="text-xs text-slate-400">
                          @{creator.handle} · {creator.subscribersCount || 0} TRIBE members · {creator.videosCount || 0} videos
                        </p>
                        {creator.publishingSuspended && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                            Publishing Privileges Suspended
                          </span>
                        )}
                        {creator.strikes && creator.strikes > 0 ? (
                          <span className="inline-block mt-1 ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            {creator.strikes} Strikes
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggleVerification(creator)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          creator.verified 
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' 
                            : 'bg-blue-50 text-[#168BE8] hover:bg-blue-100 border border-blue-200'
                        }`}
                      >
                        {creator.verified ? 'Revoke Verified' : 'Grant Verified'}
                      </button>

                      <button
                        onClick={() => handleTogglePublishing(creator)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          creator.publishingSuspended
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-amber-100 hover:bg-amber-200 text-amber-800'
                        }`}
                      >
                        {creator.publishingSuspended ? 'Restore Publishing' : 'Suspend Publishing'}
                      </button>

                      <button
                        onClick={() => setActiveModal({ type: 'issue_strike', targetId: creator.id, targetData: creator })}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors"
                      >
                        Issue Strike
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. COMMENT MODERATION SUBTAB */}
        {subTab === 'comments' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={commentSearch}
                  onChange={(e) => setCommentSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchComments()}
                  placeholder="Search comment text or author..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
              <button
                onClick={fetchComments}
                className="px-3 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-xl"
              >
                Search
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100">
              {comments.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-xs">No comments found matching your query.</div>
              ) : (
                comments.map(c => {
                  const isHidden = (c as any).isHidden;
                  return (
                    <div key={c.id} className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-slate-900">{c.user.name}</span>
                          <span className="text-slate-400">@{c.user.handle}</span>
                          <span className="text-slate-400">· On video: <strong>{c.videoTitle}</strong></span>
                          {isHidden && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Hidden
                            </span>
                          )}
                        </div>
                        <p className={`text-slate-700 ${isHidden ? 'italic text-slate-400' : ''}`}>{c.content}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleHideComment(c.id, !isHidden)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
                        >
                          {isHidden ? 'Restore Comment' : 'Hide Comment'}
                        </button>
                        <button
                          onClick={() => handleDeleteComment(c.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 7. PLAYLIST MODERATION SUBTAB */}
        {subTab === 'playlists' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={playlistSearch}
                  onChange={(e) => setPlaylistSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchPlaylists()}
                  placeholder="Search playlist title..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
              <button
                onClick={fetchPlaylists}
                className="px-3 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-xl"
              >
                Search
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100">
              {playlists.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-xs">No playlists found.</div>
              ) : (
                playlists.map(pl => (
                  <div key={pl.id} className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-slate-900 text-sm">{pl.title}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                          {pl.visibility}
                        </span>
                        <span className="text-slate-400">· {pl.videoCount} videos</span>
                      </div>
                      <p className="text-slate-500">{pl.description || 'No description'}</p>
                      <p className="text-[11px] text-slate-400 mt-1">Owner: {pl.ownerName} (@{pl.ownerHandle})</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {pl.visibility !== 'private' ? (
                        <button
                          onClick={() => handleSetPlaylistVisibility(pl.id, 'private')}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-800"
                        >
                          Make Private
                        </button>
                      ) : (
                        <button
                          onClick={() => handleSetPlaylistVisibility(pl.id, 'public')}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-800"
                        >
                          Make Public
                        </button>
                      )}

                      <button
                        onClick={() => handleDeletePlaylist(pl.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 8. AUDIT LOGS SUBTAB */}
        {subTab === 'audit' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Target Filter:</span>
                {['all', 'user', 'creator', 'channel', 'video', 'comment', 'playlist', 'system'].map(tt => (
                  <button
                    key={tt}
                    onClick={() => setAuditTypeFilter(tt)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      auditTypeFilter === tt ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tt.charAt(0).toUpperCase() + tt.slice(1)}
                  </button>
                ))}
              </div>

              <button
                onClick={fetchAuditLogs}
                className="px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reload Logs
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-400 uppercase tracking-wider text-[10px] font-bold">
                  <tr>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Details</th>
                    <th className="py-3 px-4">Admin</th>
                    <th className="py-3 px-4">IP</th>
                    <th className="py-3 px-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {auditLogs.map(log => (
                    <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900">{log.targetTitle || log.targetId}</span>
                        <span className="text-slate-400 block text-[10px]">{log.targetType}</span>
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate text-slate-600">
                        {log.details}
                        {log.reason && <span className="block text-[10px] text-slate-400">Reason: {log.reason}</span>}
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {log.adminEmail}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                        {log.ip || '127.0.0.1'}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-400 text-[11px]">
                        {new Date(log.createdAt).toLocaleDateString()} {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 9. DATABASE HEALTH & INTEGRITY SUBTAB */}
        {subTab === 'integrity' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="font-display font-bold text-lg text-slate-900">Database Referential Integrity Monitor</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Detects dangling foreign keys, orphan comments, orphan likes, and duplicate composite relations.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={fetchIntegrity}
                    disabled={loadingIntegrity}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingIntegrity ? 'animate-spin' : ''}`} />
                    Inspect Integrity
                  </button>

                  <button
                    onClick={handleRepairDatabase}
                    disabled={loadingIntegrity}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#168BE8] hover:bg-blue-600 text-white shadow-md shadow-blue-500/20 transition-all flex items-center gap-1.5"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Verify & Repair Integrity
                  </button>
                </div>
              </div>

              {repairSuccessMessage && (
                <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>{repairSuccessMessage}</span>
                </div>
              )}

              {integrityAudit ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Orphan Comments Cleaned</span>
                    <p className="font-display font-black text-2xl text-slate-900 mt-1">{integrityAudit.cleanedComments}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Orphan Likes Cleaned</span>
                    <p className="font-display font-black text-2xl text-slate-900 mt-1">{integrityAudit.cleanedLikes}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Deduplicated Likes</span>
                    <p className="font-display font-black text-2xl text-slate-900 mt-1">{integrityAudit.deduplicatedLikes}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Deduplicated BONDS</span>
                    <p className="font-display font-black text-2xl text-slate-900 mt-1">{integrityAudit.deduplicatedFollowers}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Playlist Videos Cleaned</span>
                    <p className="font-display font-black text-2xl text-slate-900 mt-1">{integrityAudit.cleanedPlaylistVideos}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Watch History Cleaned</span>
                    <p className="font-display font-black text-2xl text-slate-900 mt-1">{integrityAudit.cleanedWatchHistory}</p>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Click &ldquo;Inspect Integrity&rdquo; to scan the database referential structure.
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* CONFIRMATION / ACTION MODALS */}
      {activeModal.type && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            
            {/* Modal: Issue Strike */}
            {activeModal.type === 'issue_strike' && (
              <>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h4 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                    Issue CIRCLE Guideline Strike
                  </h4>
                  <button onClick={() => setActiveModal({ type: null })} className="text-slate-400 hover:text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  Issuing a strike to <strong>{activeModal.targetData?.name}</strong> (@{activeModal.targetData?.handle}). 3 strikes automatically suspend channel publishing privileges.
                </p>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Violation Reason</label>
                  <textarea
                    rows={3}
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    placeholder="Document violation details (e.g., repeated copyright infringement, community abuse)..."
                    className="w-full text-xs p-3 border border-slate-200 rounded-xl focus:outline-none focus:border-[#168BE8]"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setActiveModal({ type: null })}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleIssueStrike(activeModal.targetId!)}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700"
                  >
                    Issue Strike
                  </button>
                </div>
              </>
            )}

            {/* Modal: Manage Restrictions */}
            {activeModal.type === 'restrictions' && (
              <>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h4 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <Lock className="w-5 h-5 text-[#168BE8]" />
                    Manage Account Restrictions
                  </h4>
                  <button onClick={() => setActiveModal({ type: null })} className="text-slate-400 hover:text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  Customize granular activity permissions for <strong>{activeModal.targetData?.name}</strong> (@{activeModal.targetData?.handle}).
                </p>
                
                <div className="space-y-3 pt-2">
                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Can Upload Videos</p>
                      <p className="text-[11px] text-slate-400">Allows video publishing and draft creations</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={activeModal.targetData?.restrictions?.canUpload !== false}
                      onChange={(e) => {
                        const updated = {
                          ...activeModal.targetData.restrictions,
                          canUpload: e.target.checked
                        };
                        setActiveModal(prev => ({
                          ...prev,
                          targetData: { ...prev.targetData, restrictions: updated }
                        }));
                      }}
                      className="w-4 h-4 text-[#168BE8] rounded"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Can Post Comments</p>
                      <p className="text-[11px] text-slate-400">Allows comments and replies on platform videos</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={activeModal.targetData?.restrictions?.canComment !== false}
                      onChange={(e) => {
                        const updated = {
                          ...activeModal.targetData.restrictions,
                          canComment: e.target.checked
                        };
                        setActiveModal(prev => ({
                          ...prev,
                          targetData: { ...prev.targetData, restrictions: updated }
                        }));
                      }}
                      className="w-4 h-4 text-[#168BE8] rounded"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Can Create Playlists</p>
                      <p className="text-[11px] text-slate-400">Allows creating public or personal playlists</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={activeModal.targetData?.restrictions?.canCreatePlaylists !== false}
                      onChange={(e) => {
                        const updated = {
                          ...activeModal.targetData.restrictions,
                          canCreatePlaylists: e.target.checked
                        };
                        setActiveModal(prev => ({
                          ...prev,
                          targetData: { ...prev.targetData, restrictions: updated }
                        }));
                      }}
                      className="w-4 h-4 text-[#168BE8] rounded"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3">
                  <button
                    onClick={() => setActiveModal({ type: null })}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSaveRestrictions(activeModal.targetId!, activeModal.targetData.restrictions)}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-[#168BE8] hover:bg-blue-600"
                  >
                    Save Restrictions
                  </button>
                </div>
              </>
            )}

            {/* Modal: Delete User Permanent */}
            {activeModal.type === 'delete_user' && (
              <>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h4 className="font-display font-bold text-base text-rose-600 flex items-center gap-2">
                    <Trash2 className="w-5 h-5" />
                    Permanent Account Deletion
                  </h4>
                  <button onClick={() => setActiveModal({ type: null })} className="text-slate-400 hover:text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                  WARNING: This will permanently delete <strong>{activeModal.targetData?.name}</strong> (@{activeModal.targetData?.handle}) and cascade-delete all their uploaded videos, comments, and playlists. This action is irreversible.
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Administrative Reason</label>
                  <input
                    type="text"
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    placeholder="Document reason for permanent deletion..."
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setActiveModal({ type: null })}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleDeleteUser(activeModal.targetId!)}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700"
                  >
                    Permanently Delete
                  </button>
                </div>
              </>
            )}

          </div>
        </div>
      )}

    </div>
  );
};
