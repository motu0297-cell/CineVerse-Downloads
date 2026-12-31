import { useEffect } from 'react';
import {
  Download,
  Globe,
  Mail,
  MessageCircle,
  Play,
  Send,
  ShieldCheck,
  Smartphone,
  Monitor,
  X,
} from 'lucide-react';
import { AndroidIcon, AppLogo, WindowsIcon } from './BrandIcons';
import { formatReleaseDate, normalizeVersionDisplay } from '../lib/validation';
import type { AppVersion, PublicView, SiteSettings } from '../types';

export type PublicModalType = 'about' | 'contact' | 'watchMovies' | 'allVersions' | null;

interface InfoModalProps {
  modal: PublicModalType;
  onClose: () => void;
  defaultLogoUrl: string;
  settings: SiteSettings | null;
  androidVersions: AppVersion[];
  windowsVersions: AppVersion[];
  onNavigate: (view: PublicView) => void;
}

export function InfoModal({
  modal,
  onClose,
  defaultLogoUrl,
  settings,
  androidVersions,
  windowsVersions,
  onNavigate,
}: InfoModalProps) {
  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, onClose]);

  if (!modal) return null;

  const socials = [
    { label: 'YouTube', url: settings?.youtubeUrl?.trim(), icon: Play },
    { label: 'Telegram', url: settings?.telegramUrl?.trim(), icon: Send },
    { label: 'Discord', url: settings?.discordUrl?.trim(), icon: MessageCircle },
    { label: 'Website', url: settings?.websiteUrl?.trim(), icon: Globe },
  ].filter((item) => Boolean(item.url));

  const supportEmail = settings?.supportEmail?.trim();
  const watchMoviesUrl = settings?.watchMoviesUrl?.trim();

  const allVersions = [
    ...androidVersions,
    ...windowsVersions,
  ].sort((a, b) => {
    if (a.isLatest !== b.isLatest) return a.isLatest ? -1 : 1;
    return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/72 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`glass-panel w-full rounded-3xl p-6 sm:p-8 relative max-h-[88vh] overflow-y-auto ${
          modal === 'allVersions' ? 'max-w-3xl' : 'max-w-lg'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[#c9c0dc] hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {modal === 'about' && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 pr-8">
              <AppLogo
                src={defaultLogoUrl}
                alt="CineVerse Movies"
                sizeClass="w-14 h-14"
                className="rounded-2xl"
              />
              <div>
                <h2 className="text-2xl font-extrabold italic tracking-[-0.02em] text-white">
                  CineVerse <span className="text-purple-accent">Movies</span>
                </h2>
                <p className="text-xs text-[#cbbde8] mt-0.5">
                  For All Device
                </p>
              </div>
            </div>

            <p className="text-sm sm:text-[15px] leading-relaxed text-[#dbd3eb]">
              CineVerse Movies is a cross-platform entertainment download portal providing official, verified releases for both Android and Windows devices. Every published version remains archived with its direct MediaFire download link.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="glass-tile rounded-xl p-3.5 text-center">
                <Smartphone className="w-4 h-4 text-[#4ade80] mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-white">Android APK</p>
                <p className="text-[11px] text-[#afa3c7] mt-0.5">
                  {androidVersions.length} published
                </p>
              </div>
              <div className="glass-tile rounded-xl p-3.5 text-center">
                <Monitor className="w-4 h-4 text-[#38bdf8] mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-white">Windows PC</p>
                <p className="text-[11px] text-[#afa3c7] mt-0.5">
                  {windowsVersions.length} published
                </p>
              </div>
              <div className="glass-tile rounded-xl p-3.5 text-center">
                <ShieldCheck className="w-4 h-4 text-[#c084fc] mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-white">Official Builds</p>
                <p className="text-[11px] text-[#afa3c7] mt-0.5">
                  Direct mirrors
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('android');
                }}
                className="btn-glass px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <AndroidIcon className="w-3.5 h-3.5" />
                Android Releases
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('windows');
                }}
                className="btn-glass px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <WindowsIcon className="w-3 h-3" />
                Windows Releases
              </button>
            </div>
          </div>
        )}

        {modal === 'contact' && (
          <div className="space-y-5">
            <div className="pr-8">
              <h2 className="text-2xl font-extrabold italic tracking-[-0.02em] text-white">
                Contact &amp; <span className="text-purple-accent">Connect</span>
              </h2>
              <p className="text-sm text-[#c7bddb] mt-1">
                Reach the CineVerse Movies team or follow official release channels.
              </p>
            </div>

            {supportEmail && (
              <a
                href={`mailto:${supportEmail}`}
                className="glass-tile rounded-2xl p-4 flex items-center gap-3.5 hover:border-purple-400/45 transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-purple-600/25 border border-purple-400/35 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4 text-[#d8b4fe]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[#afa3c7]">Support Email</p>
                  <p className="text-sm font-semibold text-white truncate">
                    {supportEmail}
                  </p>
                </div>
              </a>
            )}

            {socials.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {socials.map(({ label, url, icon: Icon }) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-tile rounded-2xl px-4 py-3.5 flex items-center gap-3 hover:border-purple-400/45 transition-colors"
                  >
                    <span className="w-9 h-9 rounded-full bg-white text-[#120922] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {label}
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              !supportEmail && (
                <div className="glass-tile rounded-2xl p-5 text-sm text-[#c7bddb]">
                  Official contact channels and social links can be added anytime in the Admin Dashboard under Settings.
                </div>
              )
            )}
          </div>
        )}

        {modal === 'watchMovies' && (
          <div className="space-y-5 text-center sm:text-left">
            <div className="pr-8">
              <h2 className="text-2xl font-extrabold italic tracking-[-0.02em] text-white">
                Watch <span className="text-purple-accent">Movies</span>
              </h2>
              <p className="text-sm text-[#c7bddb] mt-1">
                {watchMoviesUrl
                  ? 'Continue to the official Watch Movies destination in a new tab.'
                  : 'No Watch Movies link has been configured yet. Administrators can add and save the destination URL in the Admin Panel.'}
              </p>
            </div>

            <div className="glass-tile rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-4">
              <AppLogo
                src={defaultLogoUrl}
                alt="CineVerse Movies"
                sizeClass="w-20 h-20"
                className="rounded-2xl"
              />
              {watchMoviesUrl ? (
                <a
                  href={watchMoviesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cta-glow inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Open Watch Movies
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    document
                      .getElementById('version-history')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="btn-glass inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-medium cursor-pointer"
                >
                  Browse Latest Downloads
                </button>
              )}
            </div>
          </div>
        )}

        {modal === 'allVersions' && (
          <div className="space-y-5">
            <div className="pr-8">
              <h2 className="text-2xl font-extrabold italic tracking-[-0.02em] text-white">
                All Published <span className="text-purple-accent">Versions</span>
              </h2>
              <p className="text-sm text-[#c7bddb] mt-1">
                Complete archive across Android and Windows with direct MediaFire download links.
              </p>
            </div>

            {allVersions.length === 0 ? (
              <div className="glass-tile rounded-2xl p-8 text-center text-sm text-[#c7bddb]">
                No releases have been published yet. Publish your first build from the Admin Panel.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.09]">
                {allVersions.map((ver) => {
                  const displayVer = normalizeVersionDisplay(ver.versionNumber);
                  const isAndroid = ver.platform === 'android';
                  return (
                    <div
                      key={`${ver.platform}-${ver.id}`}
                      className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <AppLogo
                          src={ver.logoUrl || defaultLogoUrl}
                          fallbackSrc={defaultLogoUrl}
                          alt={ver.appName}
                          sizeClass="w-11 h-11"
                          className="rounded-xl shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-white font-mono tabular-nums">
                              {displayVer}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#d8d0ea]">
                              {isAndroid ? (
                                <AndroidIcon className="w-3.5 h-3.5" />
                              ) : (
                                <WindowsIcon className="w-3 h-3" />
                              )}
                              {isAndroid ? 'Android' : 'Windows'}
                            </span>
                            {ver.isLatest ? (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#16a34a]/25 text-[#4ade80] border border-[#4ade80]/30">
                                Latest Version
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/[0.08] text-[#c7bddb]">
                                Older Version
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-[13px] text-[#cbbde8] mt-1 line-clamp-2">
                            {ver.description}
                          </p>
                          <p className="text-[11px] text-[#9b8fb8] mt-1 tabular-nums">
                            {formatReleaseDate(ver.createdAt)}
                            {ver.fileSize ? ` · ${ver.fileSize}` : ''}
                          </p>
                        </div>
                      </div>

                      <a
                        href={ver.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`shrink-0 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap ${
                          ver.isLatest ? 'cta-glow' : 'btn-glass'
                        }`}
                      >
                        <Download className="w-3.5 h-3.5" />
                        {ver.isLatest
                          ? `Download ${isAndroid ? 'APK' : 'EXE'}`
                          : `Download ${displayVer}`}
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
