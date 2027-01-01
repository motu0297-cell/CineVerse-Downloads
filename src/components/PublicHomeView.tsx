import { useMemo } from 'react';
import {
  ArrowRight,
  Download,
  Gem,
  History,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Zap,
} from 'lucide-react';
import { AndroidIcon, AppLogo, WindowsIcon } from './BrandIcons';
import { AdSlot } from './AdSlot';
import { compareVersionsDesc, normalizeVersionDisplay } from '../lib/validation';
import type { PublicModalType } from './InfoModal';
import type {
  AdsSettings,
  AppVersion,
  Platform,
  PublicView,
  SiteSettings,
} from '../types';

interface PublicHomeViewProps {
  androidVersions: AppVersion[];
  windowsVersions: AppVersion[];
  loading: boolean;
  defaultLogoUrl: string;
  settings: SiteSettings | null;
  adsSettings: AdsSettings | null;
  adsSettingsResolved: boolean;
  onNavigate: (view: PublicView) => void;
  onOpenModal: (modal: PublicModalType) => void;
}

interface PlatformHistoryCardProps {
  platform: Platform;
  versions: AppVersion[];
  loading: boolean;
  defaultLogoUrl: string;
  onOpenPlatform: () => void;
}

function PlatformHistoryCard({
  platform,
  versions,
  loading,
  defaultLogoUrl,
  onOpenPlatform,
}: PlatformHistoryCardProps) {
  const isAndroid = platform === 'android';

  const latest = useMemo(
    () => versions.find((v) => v.isLatest) ?? versions[0] ?? null,
    [versions]
  );

  const olderVersions = useMemo(
    () => versions.filter((v) => v.id !== latest?.id).slice(0, 2),
    [versions, latest]
  );

  return (
    <div className="glass-platform-card rounded-2xl p-5 sm:p-6 flex flex-col">
      {/* Platform Card Header */}
      <div className="flex items-start justify-between gap-3 pb-4">
        <a
          href={`/${platform}`}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onOpenPlatform();
          }}
          className="flex items-center gap-3.5 text-left group cursor-pointer"
        >
          <div className="w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center shrink-0">
            {isAndroid ? (
              <AndroidIcon className="w-10 h-10 sm:w-11 sm:h-11" />
            ) : (
              <WindowsIcon className="w-9 h-9 sm:w-10 sm:h-10" />
            )}
          </div>
          <div>
            <h3 className="text-[19px] sm:text-[21px] font-bold tracking-[-0.015em] text-white group-hover:text-purple-200 transition-colors leading-tight">
              {isAndroid ? 'Android App' : 'Windows App'}
            </h3>
            <p className="text-xs sm:text-[13px] text-[#c7bddb] mt-0.5">
              {isAndroid
                ? 'Get the latest Android version.'
                : 'Run on your PC with ease.'}
            </p>
          </div>
        </a>

        <span
          className={`shrink-0 px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold text-white ${
            isAndroid ? 'bg-[#16a34a]' : 'bg-[#0284c7]'
          }`}
        >
          Latest
        </span>
      </div>

      {/* Platform Release Rows (live from Firestore) */}
      {loading ? (
        <div className="space-y-3 pt-2">
          <div className="h-16 rounded-xl bg-white/[0.05] animate-pulse" />
          <div className="h-14 rounded-xl bg-white/[0.04] animate-pulse" />
        </div>
      ) : !latest ? (
        <div className="flex-1 flex items-center gap-3.5 pt-4 mt-1 border-t border-white/[0.09] text-sm text-[#c7bddb]">
          <AppLogo
            src={defaultLogoUrl}
            alt={`CineVerse Movies ${isAndroid ? 'Android' : 'Windows'}`}
            sizeClass="w-10 h-10"
            className="rounded-lg opacity-85"
          />
          <p className="text-xs sm:text-[13px] leading-relaxed">
            No {isAndroid ? 'Android' : 'Windows'} builds published yet. Publish a release from the Admin Panel to enable downloads.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.1] border-t border-white/[0.09]">
          {/* Latest Version Row */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-bold text-[15px] sm:text-base text-white tabular-nums">
                  {normalizeVersionDisplay(latest.versionNumber)}
                </span>
                <span className="text-white/40 text-sm">–</span>
                <span className="text-xs sm:text-[13px] font-semibold text-[#4ade80]">
                  Latest Version
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-[#d5cce7] mt-1 leading-relaxed line-clamp-2">
                {latest.description}
              </p>
            </div>

            <a
              href={latest.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cta-glow shrink-0 w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{isAndroid ? 'Download APK' : 'Download EXE'}</span>
            </a>
          </div>

          {/* Older Version Rows */}
          {olderVersions.map((ver) => {
            const verLabel = normalizeVersionDisplay(ver.versionNumber);
            return (
              <div
                key={ver.id}
                className="py-4 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-[15px] sm:text-base text-white tabular-nums">
                      {verLabel}
                    </span>
                    <span className="text-white/40 text-sm">–</span>
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/[0.1] text-[#d0c7e2]">
                      Older Version
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#bfb5d4] mt-1 leading-relaxed line-clamp-2">
                    {ver.description}
                  </p>
                </div>

                <a
                  href={ver.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-glass shrink-0 w-full sm:w-auto min-h-[40px] px-5 py-2 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download {verLabel}</span>
                </a>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PublicHomeView({
  androidVersions,
  windowsVersions,
  loading,
  defaultLogoUrl,
  settings,
  adsSettings,
  adsSettingsResolved,
  onNavigate,
  onOpenModal,
}: PublicHomeViewProps) {
  const latestAndroid = useMemo(
    () => androidVersions.find((v) => v.isLatest) ?? androidVersions[0] ?? null,
    [androidVersions]
  );

  const latestWindows = useMemo(
    () => windowsVersions.find((v) => v.isLatest) ?? windowsVersions[0] ?? null,
    [windowsVersions]
  );

  const primaryLatest = useMemo(() => {
    const candidates = [latestAndroid, latestWindows].filter(
      Boolean
    ) as AppVersion[];
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      const cmp = compareVersionsDesc(a.versionNumber, b.versionNumber);
      if (cmp !== 0) return cmp;
      return (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0);
    });
    return candidates[0];
  }, [latestAndroid, latestWindows]);

  const announcement = settings?.announcement?.trim() || '';
  const watchMoviesUrl = settings?.watchMoviesUrl?.trim() || '';
  const safeWatchMoviesUrl =
    watchMoviesUrl && watchMoviesUrl.startsWith('https://')
      ? watchMoviesUrl
      : '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-10 sm:pb-14">
      {/* Hero Section — Exact 2-column composition matching reference screenshot */}
      <section className="pt-6 sm:pt-10 pb-8 sm:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-6">
          {/* Left Column */}
          <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left">
            <div className="relative flex flex-col items-center lg:items-start">
              <div aria-hidden="true" className="hero-text-scrim" />

              <span className="relative z-10 inline-flex items-center px-4 py-1.5 rounded-full bg-[#1a0f32]/80 border border-[#a875ff]/45 text-xs sm:text-[13px] font-medium text-[#eee6ff] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                Premium Entertainment
              </span>

              {announcement && (
                <p className="relative z-10 mt-3 text-xs font-medium text-[#d8b4fe]">
                  {announcement}
                </p>
              )}

              <h1
                className="relative z-10 mt-4 font-display font-extrabold italic tracking-[-0.03em] leading-[1.03] text-white"
                style={{
                  fontSize: 'clamp(2.55rem, 5.4vw, 4.35rem)',
                  textShadow: '0 2px 8px rgba(0, 0, 0, 0.28)',
                }}
              >
                CineVerse{' '}
                <span className="text-purple-accent pr-1">Movies</span>
              </h1>

              <p
                className="relative z-10 mt-2.5 text-lg sm:text-[22px] lg:text-[24px] font-bold text-white leading-snug tracking-[-0.01em]"
                style={{ textShadow: '0 2px 8px rgba(0, 0, 0, 0.28)' }}
              >
                Your Entertainment,{' '}
                <span className="text-[#b86bff]">One Click</span> Away.
              </p>

              <p
                className="relative z-10 mt-3 text-sm sm:text-[15px] text-[#e0d8ef] max-w-lg leading-relaxed"
                style={{ textShadow: '0 2px 8px rgba(0, 0, 0, 0.26)' }}
              >
                Discover the best collection of movies, web series and entertainment content with a seamless experience.
              </p>

              <p
                className="relative z-10 mt-1.5 text-xs font-medium tracking-[0.08em] uppercase text-[#c4b5fd]/85"
                style={{ textShadow: '0 1px 6px rgba(0, 0, 0, 0.28)' }}
              >
                For All Device
              </p>
            </div>

            {/* Primary & Secondary Action Buttons */}
            <div className="relative z-10 mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full max-w-sm sm:max-w-none sm:w-auto">
              {loading ? (
                <div className="h-[48px] w-full sm:w-60 rounded-full bg-white/[0.08] animate-pulse" />
              ) : primaryLatest ? (
                <a
                  href={primaryLatest.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cta-glow min-h-[48px] px-7 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download Latest Version</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById('version-history')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="cta-glow min-h-[48px] px-7 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download Latest Version</span>
                </button>
              )}

              {safeWatchMoviesUrl ? (
                <a
                  href={safeWatchMoviesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-glass min-h-[48px] px-6 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
                >
                  <PlayCircle className="w-4 h-4 shrink-0" />
                  <span>Watch Movies</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenModal('watchMovies')}
                  className="btn-glass min-h-[48px] px-6 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4 shrink-0" />
                  <span>Watch Movies</span>
                </button>
              )}
            </div>

            {/* 4-Item Feature Strip matching screenshot */}
            <div className="relative z-10 mt-6 w-full sm:w-auto rounded-xl bg-[#0c0719]/72 border border-white/[0.1] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] grid grid-cols-2 sm:flex sm:items-center sm:divide-x divide-white/[0.1] overflow-hidden">
              <div className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 text-xs font-medium text-[#eee9f7] whitespace-nowrap border-b border-r sm:border-b-0 sm:border-r-0 border-white/[0.08]">
                <Zap className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span>Fast &amp; Smooth</span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 text-xs font-medium text-[#eee9f7] whitespace-nowrap border-b sm:border-b-0 border-white/[0.08]">
                <ShieldCheck className="w-3.5 h-3.5 text-white shrink-0" />
                <span>Secure &amp; Safe</span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 text-xs font-medium text-[#eee9f7] whitespace-nowrap border-r sm:border-r-0 border-white/[0.08]">
                <Gem className="w-3.5 h-3.5 text-[#d4af37] shrink-0" />
                <span>Premium Quality</span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2 px-4 py-2.5 text-xs font-medium text-[#eee9f7] whitespace-nowrap">
                <Smartphone
                  className="w-3.5 h-3.5 text-white shrink-0"
                  strokeWidth={1.75}
                />
                <span>All Devices</span>
              </div>
            </div>
          </div>

          {/* Right Column — Official CineVerse Movies Logo Artwork */}
          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
            <div className="relative w-[260px] sm:w-[330px] lg:w-[385px] xl:w-[420px] aspect-square flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-6 rounded-full bg-purple-600/25 blur-3xl pointer-events-none"
              />
              <img
                src={defaultLogoUrl}
                alt="CineVerse Downloads official app logo"
                width={420}
                height={420}
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                className="relative w-full h-full object-contain select-none hero-logo-blend drop-shadow-[0_14px_38px_rgba(147,51,234,0.38)]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Homepage ad zone (zero footprint when disabled) */}
      <AdSlot
        location="homepage"
        adsSettings={adsSettings}
        adsSettingsResolved={adsSettingsResolved}
        className="mb-6"
      />

      {/* Version History Glassmorphism Container — Side-by-side Android & Windows cards */}
      <section id="version-history" className="scroll-mt-24">
        <div className="glass-panel rounded-3xl p-4 sm:p-6 md:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 sm:pb-5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-purple-500/20 border border-purple-400/35 flex items-center justify-center shrink-0">
                <History className="w-5 h-5 text-[#c084fc]" />
              </div>
              <h2 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-[-0.02em] text-white">
                Version{' '}
                <span className="italic text-purple-accent pr-1">History</span>
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onOpenModal('allVersions')}
              className="btn-glass self-start sm:self-auto min-h-[38px] px-4 sm:px-5 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>View All Versions</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            <PlatformHistoryCard
              platform="android"
              versions={androidVersions}
              loading={loading}
              defaultLogoUrl={defaultLogoUrl}
              onOpenPlatform={() => {
                onNavigate('android');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            <PlatformHistoryCard
              platform="windows"
              versions={windowsVersions}
              loading={loading}
              defaultLogoUrl={defaultLogoUrl}
              onOpenPlatform={() => {
                onNavigate('windows');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        </div>
      </section>

      {/* Between content sections ad zone (zero footprint when disabled) */}
      <AdSlot
        location="between"
        adsSettings={adsSettings}
        adsSettingsResolved={adsSettingsResolved}
        className="mt-6"
      />

      {/* Indexable Editorial Overview (matching glassmorphism aesthetic) */}
      <section
        aria-labelledby="about-cineverse-heading"
        className="mt-6 sm:mt-8 glass-panel rounded-3xl p-5 sm:p-7"
      >
        <div className="max-w-3xl">
          <h2
            id="about-cineverse-heading"
            className="font-display text-lg sm:text-xl font-bold text-white tracking-[-0.015em]"
          >
            About <span className="italic text-purple-accent pr-1">CineVerse Downloads</span>
          </h2>
          <p className="mt-2 text-xs sm:text-[14px] leading-relaxed text-[#d3cae6]">
            CineVerse Downloads is the official release hub for discovering movies and TV shows across Android and Windows devices. Browse verified APK and EXE downloads, compare release notes across current and older versions, and quickly access the latest build for your phone, tablet, Android TV, or desktop PC.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-[13px] leading-relaxed text-[#c7bddb]">
          <div className="glass-tile rounded-2xl p-4">
            <h3 className="font-display text-sm font-semibold text-white">
              Discover Movies &amp; TV Shows
            </h3>
            <p className="mt-1.5">
              Stay connected to popular entertainment and web series from around the world in a single fast, clean interface designed for every screen size.
            </p>
          </div>
          <div className="glass-tile rounded-2xl p-4">
            <h3 className="font-display text-sm font-semibold text-white">
              <a
                href="/android"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate('android');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-purple-200 transition-colors"
              >
                Android App (APK)
              </a>
            </h3>
            <p className="mt-1.5">
              Dedicated Android 8.0+ builds with full version history, file sizes, and changelog notes so you can install the release that fits your device best.
            </p>
          </div>
          <div className="glass-tile rounded-2xl p-4">
            <h3 className="font-display text-sm font-semibold text-white">
              <a
                href="/windows"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate('windows');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-purple-200 transition-colors"
              >
                Windows App (EXE)
              </a>
            </h3>
            <p className="mt-1.5">
              Official Windows 10 and 11 installers with organized version archives and straightforward access to the newest desktop updates.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
