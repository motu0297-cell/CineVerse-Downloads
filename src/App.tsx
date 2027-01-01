import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicHeader } from './components/PublicHeader';
import { PublicHomeView } from './components/PublicHomeView';
import { PlatformView } from './components/PlatformView';
import { PublicFooter } from './components/PublicFooter';
import { InfoModal, type PublicModalType } from './components/InfoModal';
import { AdSlot } from './components/AdSlot';
import { NotFoundView } from './components/NotFoundView';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { auth, testFirestoreConnection } from './lib/firebase';
import {
  clearInMemoryAdminToken,
  fetchAdminStatus,
  type AdminAuthStatus,
} from './lib/adminAuth';
import {
  checkIsRegisteredAdmin,
  subscribeAdsSettings,
  subscribePublishedVersions,
  subscribeSiteSettings,
} from './lib/versionsService';
import { syncAdsWithSettings } from './lib/adLoader';
import { applyRouteSeo } from './lib/seo';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_LOGO_ASSET,
  type AdsSettings,
  type AppVersion,
  type PublicView,
  type SiteSettings,
} from './types';

function normalizePath(rawPath: string): string {
  const cleaned = rawPath.replace(/\/+$/, '').toLowerCase();
  return cleaned || '/';
}

function readInitialView(): PublicView {
  // Support legacy hash routes (#android, #windows, #admin)
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (hash === 'android' || hash === 'windows' || hash === 'admin') {
    return hash;
  }
  const path = normalizePath(window.location.pathname);
  if (path === '/') return 'home';
  if (path === '/android') return 'android';
  if (path === '/windows') return 'windows';
  if (path === '/admin') return 'admin';
  return 'notFound';
}

function viewToPath(next: PublicView): string {
  if (next === 'android') return '/android';
  if (next === 'windows') return '/windows';
  if (next === 'admin') return '/admin';
  return '/';
}

function CineVerseApp() {
  const [view, setView] = useState<PublicView>(readInitialView);
  const [androidVersions, setAndroidVersions] = useState<AppVersion[]>([]);
  const [windowsVersions, setWindowsVersions] = useState<AppVersion[]>([]);
  const [loadingAndroid, setLoadingAndroid] = useState(true);
  const [loadingWindows, setLoadingWindows] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [adsSettings, setAdsSettings] = useState<AdsSettings | null>(null);
  const [adsSettingsResolved, setAdsSettingsResolved] = useState(false);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAuthorizedFirebaseAdmin, setIsAuthorizedFirebaseAdmin] = useState(false);
  const [checkingFirebaseAuth, setCheckingFirebaseAuth] = useState(true);

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [checkingServerAuth, setCheckingServerAuth] = useState(true);
  const [activeModal, setActiveModal] = useState<PublicModalType>(null);

  const navigate = (next: PublicView) => {
    setView(next);
    const nextPath = viewToPath(next);
    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
  };

  const refreshServerAuth = useCallback(async () => {
    try {
      const status = await fetchAdminStatus();
      setAuthStatus(status);
    } catch {
      setAuthStatus({
        configured: false,
        envConfigured: false,
        needsSetup: false,
        authenticated: false,
        username: null,
        firebaseConfigured: true,
      });
    } finally {
      setCheckingServerAuth(false);
    }
  }, []);

  // Keep hash navigation synced with browser Back/Forward
  useEffect(() => {
    const onHashChange = () => setView(readInitialView());
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, []);

  // Check Firestore reachability and server admin session on boot & page refresh
  useEffect(() => {
    void testFirestoreConnection();
    void refreshServerAuth();
  }, [refreshServerAuth]);

  // Track Firebase Auth & check Firestore admin authorization
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setFirebaseUser(nextUser);
      if (!nextUser) {
        setIsAuthorizedFirebaseAdmin(false);
        setCheckingFirebaseAuth(false);
        return;
      }

      const isVerifiedBootstrap =
        nextUser.emailVerified &&
        (nextUser.email?.toLowerCase() ?? '') ===
          BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

      if (isVerifiedBootstrap) {
        setIsAuthorizedFirebaseAdmin(true);
        setCheckingFirebaseAuth(false);
        return;
      }

      if (nextUser.emailVerified) {
        const registered = await checkIsRegisteredAdmin(nextUser.uid);
        setIsAuthorizedFirebaseAdmin(registered);
      } else {
        setIsAuthorizedFirebaseAdmin(false);
      }
      setCheckingFirebaseAuth(false);
    });
    return unsubscribe;
  }, []);

  // Subscribe to public published Android & Windows releases independently
  useEffect(() => {
    const unsubSettings = subscribeSiteSettings(setSettings);
    const unsubAds = subscribeAdsSettings((data, resolved) => {
      setAdsSettings(data);
      setAdsSettingsResolved(resolved);
    });

    const unsubAndroid = subscribePublishedVersions(
      'android',
      (data) => {
        setAndroidVersions(data);
        setLoadingAndroid(false);
        setPublicError(null);
      },
      () => {
        setLoadingAndroid(false);
        setPublicError('Unable to load Android releases right now.');
      }
    );

    const unsubWindows = subscribePublishedVersions(
      'windows',
      (data) => {
        setWindowsVersions(data);
        setLoadingWindows(false);
        setPublicError(null);
      },
      () => {
        setLoadingWindows(false);
        setPublicError('Unable to load Windows releases right now.');
      }
    );

    return () => {
      unsubSettings();
      unsubAds();
      unsubAndroid();
      unsubWindows();
    };
  }, []);

  // Upgrade legacy hash URLs cleanly to canonical path URLs on first mount
  useEffect(() => {
    const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
    if (hash === 'android' || hash === 'windows' || hash === 'admin') {
      window.history.replaceState(null, '', `/${hash}`);
    }
  }, []);

  // Wait for Firestore /settings/ads resolution before evaluating ad script loading
  // so turning OFF Monetag or Master Ads prevents loading on subsequent page loads.
  useEffect(() => {
    if (!adsSettingsResolved) return;
    syncAdsWithSettings(adsSettings, {
      isAdminRoute: view === 'admin' || view === 'notFound',
    });
  }, [adsSettings, adsSettingsResolved, view]);

  // Keep the uploaded official CineVerse Movies logo as default globally unless admin sets an https:// override
  const savedLogo = settings?.defaultLogoUrl?.trim();
  const defaultLogoUrl =
    savedLogo && !savedLogo.includes('cineverse_logo_') ? savedLogo : DEFAULT_LOGO_ASSET;

  // Keep document title, meta description, canonical URL, Open Graph, Twitter Card & JSON-LD synced
  useEffect(() => {
    applyRouteSeo(view, {
      androidVersions,
      windowsVersions,
      logoUrl: defaultLogoUrl,
    });
  }, [view, androidVersions, windowsVersions, defaultLogoUrl]);

  const isAdminAuthenticated = Boolean(
    authStatus?.authenticated || isAuthorizedFirebaseAdmin
  );

  const adminDisplayName =
    authStatus?.username || firebaseUser?.email || 'Administrator';

  const handleAdminAuthenticated = (username: string) => {
    setAuthStatus((prev) => ({
      configured: true,
      envConfigured: prev?.envConfigured ?? false,
      needsSetup: false,
      authenticated: true,
      username,
      firebaseConfigured: prev?.firebaseConfigured ?? true,
    }));
  };

  const handleLoggedOut = () => {
    clearInMemoryAdminToken();
    setAuthStatus((prev) =>
      prev
        ? { ...prev, authenticated: false, username: null }
        : null
    );
    void refreshServerAuth();
    navigate('home');
  };

  return (
    <div className="relative min-h-screen text-slate-100">
      {/* Permanent global purple & black digital texture backdrop */}
      <div className="cineverse-global-bg" aria-hidden="true" />

      <div className="relative z-10 min-h-screen flex flex-col">
        {view === 'admin' ? (
          !isAdminAuthenticated ? (
            <AdminLogin
              defaultLogoUrl={defaultLogoUrl}
              user={firebaseUser}
              isAuthorizedFirebaseAdmin={isAuthorizedFirebaseAdmin}
              checkingAuth={checkingServerAuth || checkingFirebaseAuth}
              authStatus={authStatus}
              onAdminAuthenticated={handleAdminAuthenticated}
              onRefreshAuthStatus={refreshServerAuth}
              onBackToSite={() => navigate('home')}
            />
          ) : (
            <AdminDashboard
              adminDisplayName={adminDisplayName}
              firebaseUser={firebaseUser}
              isAuthorizedFirebaseAdmin={isAuthorizedFirebaseAdmin}
              defaultLogoUrl={defaultLogoUrl}
              settings={settings}
              adsSettings={adsSettings}
              onExitToPublic={() => navigate('home')}
              onLoggedOut={handleLoggedOut}
            />
          )
        ) : (
          <>
            <PublicHeader
              activeView={view}
              onNavigate={navigate}
              onOpenModal={setActiveModal}
              defaultLogoUrl={defaultLogoUrl}
              isAdminSignedIn={isAdminAuthenticated}
            />

            <main className="flex-1">
              <AdSlot
                location="header"
                adsSettings={adsSettings}
                adsSettingsResolved={adsSettingsResolved}
                isAdminRoute={view === 'notFound'}
                className="max-w-7xl mx-auto px-4 sm:px-6 pt-4"
              />

              {publicError && (
                <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
                  <div
                    role="alert"
                    className="rounded-xl border border-amber-500/35 bg-amber-500/12 px-4 py-3 text-sm text-amber-100 backdrop-blur-md"
                  >
                    {publicError}
                  </div>
                </div>
              )}

              <div className="relative flex justify-center">
                <div className="flex-1 min-w-0">
                  {view === 'home' && (
                    <PublicHomeView
                      androidVersions={androidVersions}
                      windowsVersions={windowsVersions}
                      loading={loadingAndroid || loadingWindows}
                      defaultLogoUrl={defaultLogoUrl}
                      settings={settings}
                      adsSettings={adsSettings}
                      adsSettingsResolved={adsSettingsResolved}
                      onNavigate={navigate}
                      onOpenModal={setActiveModal}
                    />
                  )}

                  {view === 'android' && (
                    <PlatformView
                      platform="android"
                      versions={androidVersions}
                      loading={loadingAndroid}
                      defaultLogoUrl={defaultLogoUrl}
                      adsSettings={adsSettings}
                      adsSettingsResolved={adsSettingsResolved}
                      onNavigate={navigate}
                    />
                  )}

                  {view === 'windows' && (
                    <PlatformView
                      platform="windows"
                      versions={windowsVersions}
                      loading={loadingWindows}
                      defaultLogoUrl={defaultLogoUrl}
                      adsSettings={adsSettings}
                      adsSettingsResolved={adsSettingsResolved}
                      onNavigate={navigate}
                    />
                  )}

                  {view === 'notFound' && (
                    <NotFoundView onNavigate={navigate} />
                  )}
                </div>

                {/* Desktop sidebar slot (xl+ only, zero footprint when no sidebar ad enabled) */}
                <AdSlot
                  location="sidebar"
                  adsSettings={adsSettings}
                  adsSettingsResolved={adsSettingsResolved}
                  isAdminRoute={view === 'notFound'}
                  className="hidden xl:flex shrink-0 pr-5 pt-10 sticky top-24 self-start"
                />
              </div>

              <AdSlot
                location="mobile"
                adsSettings={adsSettings}
                adsSettingsResolved={adsSettingsResolved}
                isAdminRoute={view === 'notFound'}
                className="md:hidden px-4 pb-5"
              />

              <AdSlot
                location="footer"
                adsSettings={adsSettings}
                adsSettingsResolved={adsSettingsResolved}
                isAdminRoute={view === 'notFound'}
                className="max-w-7xl mx-auto px-4 sm:px-6 pb-6"
              />
            </main>

            <PublicFooter
              defaultLogoUrl={defaultLogoUrl}
              settings={settings}
              onNavigate={navigate}
              onOpenModal={setActiveModal}
            />

            <InfoModal
              modal={activeModal}
              onClose={() => setActiveModal(null)}
              defaultLogoUrl={defaultLogoUrl}
              settings={settings}
              androidVersions={androidVersions}
              windowsVersions={windowsVersions}
              onNavigate={navigate}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CineVerseApp />
    </ErrorBoundary>
  );
}
