import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  LayoutDashboard,
  Layers,
  Link2,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  PlusCircle,
  Settings,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { AndroidIcon, AppLogo, WindowsIcon } from '../BrandIcons';
import { VersionForm } from './VersionForm';
import { VersionTable } from './VersionTable';
import { AdminSettings } from './AdminSettings';
import { AdsManagement } from './AdsManagement';
import { auth, googleProvider } from '../../lib/firebase';
import {
  checkIsRegisteredAdmin,
  subscribeAllPlatformVersions,
  subscribePublishedVersions,
} from '../../lib/versionsService';
import {
  compareVersionsDesc,
  formatReadableError,
  formatReleaseDate,
  normalizeVersionDisplay,
} from '../../lib/validation';
import { logoutAdminSession } from '../../lib/adminAuth';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  type AdminTab,
  type AdsSettings,
  type AppVersion,
  type Platform,
  type SiteSettings,
} from '../../types';

interface AdminDashboardProps {
  adminDisplayName: string;
  firebaseUser: User | null;
  isAuthorizedFirebaseAdmin: boolean;
  defaultLogoUrl: string;
  settings: SiteSettings | null;
  adsSettings: AdsSettings | null;
  onExitToPublic: () => void;
  onLoggedOut: () => void;
}

export function AdminDashboard({
  adminDisplayName,
  firebaseUser,
  isAuthorizedFirebaseAdmin,
  defaultLogoUrl,
  settings,
  adsSettings,
  onExitToPublic,
  onLoggedOut,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [connectingFirebase, setConnectingFirebase] = useState(false);

  const [androidVersions, setAndroidVersions] = useState<AppVersion[]>([]);
  const [windowsVersions, setWindowsVersions] = useState<AppVersion[]>([]);
  const [loadingAndroid, setLoadingAndroid] = useState(true);
  const [loadingWindows, setLoadingWindows] = useState(true);

  const [editingVersion, setEditingVersion] = useState<AppVersion | null>(null);
  const [addInitialPlatform, setAddInitialPlatform] = useState<Platform>('android');

  const [toast, setToast] = useState<{ message: string; isError?: boolean } | null>(
    null
  );

  const showFeedback = (message: string, isError = false) => {
    setToast({ message, isError });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // If Firebase Admin is authenticated, subscribe to ALL versions (published + drafts).
  // Otherwise fall back to published-only read listener so the dashboard still loads cleanly
  // while prompting the admin to connect their Firebase Google account for writes/drafts.
  useEffect(() => {
    const subFn = isAuthorizedFirebaseAdmin
      ? subscribeAllPlatformVersions
      : subscribePublishedVersions;

    setLoadingAndroid(true);
    setLoadingWindows(true);

    const unsubAndroid = subFn(
      'android',
      (data) => {
        setAndroidVersions(data);
        setLoadingAndroid(false);
      },
      (err) => {
        setLoadingAndroid(false);
        showFeedback(err.message, true);
      }
    );

    const unsubWindows = subFn(
      'windows',
      (data) => {
        setWindowsVersions(data);
        setLoadingWindows(false);
      },
      (err) => {
        setLoadingWindows(false);
        showFeedback(err.message, true);
      }
    );

    return () => {
      unsubAndroid();
      unsubWindows();
    };
  }, [isAuthorizedFirebaseAdmin]);

  const handleConnectFirebase = async () => {
    setConnectingFirebase(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const signedInUser = credential.user;
      const email = signedInUser.email?.toLowerCase() ?? '';
      const isOwner =
        signedInUser.emailVerified &&
        email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
      const isListedAdmin =
        signedInUser.emailVerified &&
        (isOwner || (await checkIsRegisteredAdmin(signedInUser.uid)));

      if (!isListedAdmin) {
        await signOut(auth).catch(() => {});
        showFeedback(
          `${signedInUser.email || 'That Google account'} is not authorized for Firestore writes. Please connect ${BOOTSTRAP_ADMIN_EMAIL} or a registered admin account.`,
          true
        );
        return;
      }

      showFeedback(`Connected to Cloud Firestore as ${signedInUser.email}.`);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        showFeedback('Google sign-in canceled.', true);
      } else if (code === 'auth/popup-blocked') {
        showFeedback(
          'Pop-up was blocked by your browser. Allow pop-ups for this site and click Connect Firebase again.',
          true
        );
      } else if (code === 'auth/unauthorized-domain') {
        showFeedback(
          'This domain is not authorized in Firebase Authentication settings. Add this preview domain to Firebase Console → Authentication → Settings → Authorized domains.',
          true
        );
      } else {
        showFeedback(
          formatReadableError(err, 'Unable to connect Firebase.'),
          true
        );
      }
    } finally {
      setConnectingFirebase(false);
    }
  };

  const allVersions = useMemo(() => {
    return [...androidVersions, ...windowsVersions].sort((a, b) => {
      const at = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
      const bt = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
      if (bt !== at) return bt - at;
      return compareVersionsDesc(a.versionNumber, b.versionNumber);
    });
  }, [androidVersions, windowsVersions]);

  const stats = useMemo(() => {
    const latestAndroid =
      androidVersions.find((v) => v.isLatest) ??
      androidVersions.find((v) => v.isPublished) ??
      null;
    const latestWindows =
      windowsVersions.find((v) => v.isLatest) ??
      windowsVersions.find((v) => v.isPublished) ??
      null;
    const publishedCount = allVersions.filter((v) => v.isPublished).length;
    return {
      totalAndroid: androidVersions.length,
      totalWindows: windowsVersions.length,
      latestAndroid: latestAndroid
        ? normalizeVersionDisplay(latestAndroid.versionNumber)
        : 'None',
      latestWindows: latestWindows
        ? normalizeVersionDisplay(latestWindows.versionNumber)
        : 'None',
      totalPublished: publishedCount,
    };
  }, [androidVersions, windowsVersions, allVersions]);

  const handleOpenAdd = (platform?: Platform) => {
    setEditingVersion(null);
    setAddInitialPlatform(platform ?? 'android');
    setActiveTab('add');
    setSidebarOpen(false);
  };

  const handleOpenEdit = (version: AppVersion) => {
    setEditingVersion(version);
    setAddInitialPlatform(version.platform);
    setActiveTab('add');
    setSidebarOpen(false);
  };

  const handleSaved = (saved: AppVersion, wasEdit: boolean) => {
    showFeedback(
      `${saved.appName} ${normalizeVersionDisplay(saved.versionNumber)} ${
        wasEdit ? 'updated.' : 'saved successfully.'
      }`
    );
    setEditingVersion(null);
    setActiveTab(saved.platform);
  };

  const handleLogout = async () => {
    await logoutAdminSession();
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
    onLoggedOut();
  };

  const navItems: {
    id: AdminTab;
    label: string;
    renderIcon: () => React.ReactNode;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      renderIcon: () => <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'android',
      label: 'Android Management',
      renderIcon: () => <AndroidIcon className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'windows',
      label: 'Windows Management',
      renderIcon: () => <WindowsIcon className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'add',
      label: 'Add New Version',
      renderIcon: () => <PlusCircle className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'all',
      label: 'Manage All Versions',
      renderIcon: () => <Layers className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'ads',
      label: 'Ads Management',
      renderIcon: () => <Megaphone className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      renderIcon: () => <Settings className="w-4 h-4 shrink-0" />,
    },
  ];

  const pageTitle: Record<AdminTab, string> = {
    dashboard: 'Dashboard Overview',
    android: 'Android Management',
    windows: 'Windows Management',
    add: editingVersion ? 'Edit Release' : 'Add New Version',
    all: 'Manage All Versions',
    ads: 'Ads Management',
    settings: 'Settings',
  };

  const loading = loadingAndroid || loadingWindows;

  return (
    <div className="min-h-screen text-slate-100 flex">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-72 lg:w-64 shrink-0 bg-[#08060f]/78 backdrop-blur-2xl border-r border-white/[0.09] flex flex-col transition-transform duration-200 shadow-[12px_0_40px_-24px_rgba(0,0,0,0.85)] ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.08]">
          <button
            type="button"
            onClick={onExitToPublic}
            className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
          >
            <AppLogo
              src={defaultLogoUrl}
              alt="Official CineVerse Movies Logo"
              sizeClass="w-8 h-8"
              className="rounded-lg"
            />
            <span className="font-display font-bold text-white text-sm tracking-[-0.015em] truncate">
              CineVerse Admin
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#b6b0c7] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'add' && activeTab !== 'add') {
                    setEditingVersion(null);
                  }
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full min-h-[42px] flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/[0.11] text-white border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                    : 'text-[#b6b0c7] hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                {item.renderIcon()}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/[0.08] space-y-1">
          <button
            type="button"
            onClick={onExitToPublic}
            className="w-full min-h-[42px] flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium text-[#b6b0c7] hover:text-white hover:bg-white/[0.05] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            Public Website
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[42px] flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header with official logo & mobile menu toggle */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 glass-chrome border-x-0 border-t-0 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#d7d2e4] hover:text-white hover:bg-white/[0.07] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <AppLogo
              src={defaultLogoUrl}
              alt="CineVerse Movies"
              sizeClass="w-8 h-8"
              className="rounded-lg hidden sm:flex"
            />
            <h1 className="text-base sm:text-lg font-bold tracking-[-0.02em] text-white truncate">
              {pageTitle[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs font-medium text-[#a7a0ba] truncate max-w-[180px]">
              {adminDisplayName}
            </span>
            <button
              type="button"
              onClick={() => handleOpenAdd()}
              className="cta-glow min-h-[38px] inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Add Version</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* Firestore Write Connection Notice (when logged in with server credentials only) */}
          {!isAuthorizedFirebaseAdmin && (
            <div className="glass-panel rounded-2xl p-4 sm:p-5 border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Database className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-white">
                    Connect Firebase Admin for Database Writes
                  </p>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
                    Your server Admin session is active ({adminDisplayName}). To view drafts and save, edit, or delete releases in Cloud Firestore, connect your authorized Google account.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={connectingFirebase}
                onClick={handleConnectFirebase}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 whitespace-nowrap inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
              >
                {connectingFirebase && <Loader2 className="w-4 h-4 animate-spin" />}
                Connect Firebase
              </button>
            </div>
          )}

          {/* Feedback Toast */}
          {toast && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm flex items-center gap-2.5 border ${
                toast.isError
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-100'
                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-100'
              }`}
            >
              {toast.isError ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span className="break-words min-w-0">{toast.message}</span>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <div className="space-y-6 sm:space-y-8">
              {/* Overview KPI Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
                <div className="glass-panel rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-medium text-slate-300">
                    Total Android Versions
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                    {loading ? '—' : stats.totalAndroid}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-medium text-slate-300">
                    Total Windows Versions
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                    {loading ? '—' : stats.totalWindows}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-medium text-slate-300">
                    Latest Android Release
                  </p>
                  <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#3DDC84] truncate">
                    {loading ? '—' : stats.latestAndroid}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-medium text-slate-300">
                    Latest Windows Release
                  </p>
                  <p className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#00A4EF] truncate">
                    {loading ? '—' : stats.latestWindows}
                  </p>
                </div>
                <div className="glass-panel rounded-2xl p-4 sm:p-5 col-span-2 md:col-span-1">
                  <p className="text-xs font-medium text-slate-300">
                    Total Published Versions
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-purple-300">
                    {loading ? '—' : stats.totalPublished}
                  </p>
                </div>
              </div>

              {/* Quick Platform Shortcuts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('android')}
                  className="glass-panel glass-panel-hover rounded-2xl p-5 sm:p-6 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-[#3DDC84]/15 border border-[#3DDC84]/30 flex items-center justify-center shrink-0">
                      <AndroidIcon className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-white">
                        Android Releases
                      </h2>
                      <p className="text-xs text-slate-300 mt-0.5 tabular-nums truncate">
                        {stats.totalAndroid} stored · Latest {stats.latestAndroid}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-purple-200 shrink-0">
                    Manage →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('windows')}
                  className="glass-panel glass-panel-hover rounded-2xl p-5 sm:p-6 text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-[#00A4EF]/15 border border-[#00A4EF]/30 flex items-center justify-center shrink-0">
                      <WindowsIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-white">
                        Windows Releases
                      </h2>
                      <p className="text-xs text-slate-300 mt-0.5 tabular-nums truncate">
                        {stats.totalWindows} stored · Latest {stats.latestWindows}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-purple-200 shrink-0">
                    Manage →
                  </span>
                </button>
              </div>

              {/* Watch Movies Link Shortcut */}
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="w-full glass-panel glass-panel-hover rounded-2xl p-5 sm:p-6 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center shrink-0">
                    <Link2 className="w-5 h-5 text-[#c084fc]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-white">
                      Watch Movies Link
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5 truncate font-mono">
                      {settings?.watchMoviesUrl?.trim() || 'Not configured yet'}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-purple-200 shrink-0">
                  Configure →
                </span>
              </button>

              {/* Recent Releases */}
              <div className="glass-panel rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-white">Recent Activity</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('all')}
                    className="text-xs font-semibold text-purple-300 hover:text-purple-200 cursor-pointer"
                  >
                    View all versions
                  </button>
                </div>

                {loading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-14 rounded-xl bg-white/[0.04] animate-pulse" />
                    ))}
                  </div>
                ) : allVersions.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm text-slate-200">
                      No releases in the database yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleOpenAdd()}
                      className="cta-glow mt-4 min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Add First Version
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-purple-300/10">
                    {allVersions.slice(0, 6).map((v) => (
                      <div
                        key={`${v.platform}-${v.id}`}
                        className="py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <AppLogo
                            src={v.logoUrl || defaultLogoUrl}
                            fallbackSrc={defaultLogoUrl}
                            alt={v.appName}
                            sizeClass="w-10 h-10"
                            className="rounded-lg border-purple-300/20"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {v.appName}{' '}
                              <span className="font-mono text-purple-200 tabular-nums">
                                {normalizeVersionDisplay(v.versionNumber)}
                              </span>
                            </p>
                            <p className="text-xs text-slate-300 capitalize truncate">
                              {v.platform} · {v.isLatest ? 'Latest' : 'Older Version'} ·{' '}
                              {v.isPublished ? 'Published' : 'Draft'} ·{' '}
                              {formatReleaseDate(v.createdAt)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(v)}
                          className="min-h-[36px] text-xs font-semibold text-slate-200 hover:text-white px-3 py-1.5 rounded-lg border border-purple-300/20 hover:bg-purple-500/15 cursor-pointer shrink-0"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'android' && (
            <VersionTable
              versions={androidVersions}
              lockedPlatform="android"
              defaultLogoUrl={defaultLogoUrl}
              onEdit={handleOpenEdit}
              onAddNew={handleOpenAdd}
              onFeedback={showFeedback}
            />
          )}

          {activeTab === 'windows' && (
            <VersionTable
              versions={windowsVersions}
              lockedPlatform="windows"
              defaultLogoUrl={defaultLogoUrl}
              onEdit={handleOpenEdit}
              onAddNew={handleOpenAdd}
              onFeedback={showFeedback}
            />
          )}

          {activeTab === 'add' && (
            <VersionForm
              initialPlatform={addInitialPlatform}
              editingVersion={editingVersion}
              defaultLogoUrl={defaultLogoUrl}
              onSaved={handleSaved}
              onCancel={
                editingVersion
                  ? () => {
                      setEditingVersion(null);
                      setActiveTab(editingVersion.platform);
                    }
                  : undefined
              }
            />
          )}

          {activeTab === 'all' && (
            <VersionTable
              versions={allVersions}
              defaultLogoUrl={defaultLogoUrl}
              onEdit={handleOpenEdit}
              onAddNew={handleOpenAdd}
              onFeedback={showFeedback}
            />
          )}

          {activeTab === 'ads' && (
            <AdsManagement
              adsSettings={adsSettings}
              currentEmail={firebaseUser?.email ?? adminDisplayName}
              isAuthorizedFirebaseAdmin={isAuthorizedFirebaseAdmin}
              connectingFirebase={connectingFirebase}
              onConnectFirebase={handleConnectFirebase}
              onFeedback={showFeedback}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSettings
              settings={settings}
              currentEmail={firebaseUser?.email ?? adminDisplayName}
              currentUid={firebaseUser?.uid ?? 'Server Admin Session'}
              isAuthorizedFirebaseAdmin={isAuthorizedFirebaseAdmin}
              connectingFirebase={connectingFirebase}
              onConnectFirebase={handleConnectFirebase}
              onFeedback={showFeedback}
            />
          )}
        </main>
      </div>
    </div>
  );
}
