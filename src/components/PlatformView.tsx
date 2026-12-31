import { ArrowLeft, Download } from 'lucide-react';
import { AndroidIcon, AppLogo, WindowsIcon } from './BrandIcons';
import { AdSlot } from './AdSlot';
import { VersionCard } from './VersionCard';
import { formatReleaseDate, normalizeVersionDisplay } from '../lib/validation';
import type { AdsSettings, AppVersion, Platform, PublicView } from '../types';

interface PlatformViewProps {
  platform: Platform;
  versions: AppVersion[];
  loading: boolean;
  defaultLogoUrl: string;
  adsSettings: AdsSettings | null;
  adsSettingsResolved: boolean;
  onNavigate: (view: PublicView) => void;
}

export function PlatformView({
  platform,
  versions,
  loading,
  defaultLogoUrl,
  adsSettings,
  adsSettingsResolved,
  onNavigate,
}: PlatformViewProps) {
  const isAndroid = platform === 'android';
  const latest = versions.find((v) => v.isLatest) ?? versions[0] ?? null;

  const title = isAndroid ? 'Android App' : 'Windows App';
  const subtitle = isAndroid
    ? 'Get the latest Android version for phones, tablets, and Android TV.'
    : 'Run CineVerse Movies on your Windows 10/11 PC with ease.';

  const specs = isAndroid
    ? [
        { label: 'Operating System', value: 'Android 8.0+' },
        { label: 'Package Format', value: 'APK Installer' },
        { label: 'Hosting Mirror', value: 'MediaFire' },
        { label: 'Published Releases', value: String(versions.length) },
      ]
    : [
        { label: 'Operating System', value: 'Windows 10 / 11 (64-bit)' },
        { label: 'Package Format', value: 'EXE Installer' },
        { label: 'Hosting Mirror', value: 'MediaFire' },
        { label: 'Published Releases', value: String(versions.length) },
      ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-16">
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="btn-glass inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Home
      </button>

      {/* Platform Header Card */}
      <section className="glass-panel rounded-3xl p-5 sm:p-8 mb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-8">
            <div className="flex items-start sm:items-center gap-4 mb-5">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#0e081d]/80 border border-purple-400/30 flex items-center justify-center shrink-0">
                {isAndroid ? (
                  <AndroidIcon className="w-9 h-9 sm:w-10 sm:h-10" />
                ) : (
                  <WindowsIcon className="w-8 h-8 sm:w-9 sm:h-9" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-[-0.025em] text-white leading-tight">
                    CineVerse{' '}
                    <span className="italic text-purple-accent pr-1">
                      {title}
                    </span>
                  </h1>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold text-white ${
                      isAndroid ? 'bg-[#16a34a]' : 'bg-[#0284c7]'
                    }`}
                  >
                    Latest
                  </span>
                </div>
                <p className="mt-1.5 text-sm sm:text-[15px] text-[#d3cae6] max-w-xl leading-relaxed">
                  {subtitle}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3.5">
              {latest ? (
                <>
                  <a
                    href={latest.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cta-glow w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2.5 px-7 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>
                      {isAndroid ? 'Download APK' : 'Download EXE'} (
                      {normalizeVersionDisplay(latest.versionNumber)})
                    </span>
                  </a>
                  <span className="text-xs sm:text-[13px] text-[#c7bddb] tabular-nums">
                    Latest release · {formatReleaseDate(latest.createdAt)}
                  </span>
                </>
              ) : (
                <p className="text-sm text-[#c7bddb]">
                  No {isAndroid ? 'Android' : 'Windows'} builds have been published yet.
                </p>
              )}
            </div>
          </div>

          <dl className="lg:col-span-4 lg:border-l lg:border-white/[0.1] lg:pl-7 divide-y divide-white/[0.08] text-sm">
            {specs.map((spec) => (
              <div
                key={spec.label}
                className="py-2.5 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4"
              >
                <dt className="text-[#b8acd0] text-xs">{spec.label}</dt>
                <dd className="text-white font-semibold text-xs sm:text-[13px] text-right tabular-nums">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Platform Version History */}
      <section
        aria-labelledby="platform-releases-heading"
        className="glass-panel rounded-3xl p-5 sm:p-7"
      >
        <div className="flex items-center justify-between gap-3 pb-4 mb-2 border-b border-white/[0.1]">
          <div>
            <h2
              id="platform-releases-heading"
              className="font-display text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-white"
            >
              {isAndroid ? 'Android' : 'Windows'}{' '}
              <span className="italic text-purple-accent pr-1">Versions</span>
            </h2>
            <p className="mt-1 text-xs sm:text-[13px] text-[#c7bddb]">
              Only releases assigned to {isAndroid ? 'Android' : 'Windows'} appear here.
            </p>
          </div>
          <AppLogo
            src={latest?.logoUrl || defaultLogoUrl}
            fallbackSrc={defaultLogoUrl}
            alt="CineVerse Movies"
            sizeClass="w-10 h-10"
            className="rounded-xl shrink-0"
          />
        </div>

        {loading ? (
          <div className="space-y-3 pt-3">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="rounded-2xl p-6 h-24 bg-white/[0.05] animate-pulse"
              />
            ))}
          </div>
        ) : versions.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-base font-semibold text-white">
              No {isAndroid ? 'Android' : 'Windows'} releases available yet
            </p>
            <p className="mt-2 text-sm text-[#c7bddb] max-w-md mx-auto">
              Publish {isAndroid ? 'Android' : 'Windows'} releases independently from the Admin Panel.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.09]">
            {versions.map((ver) => (
              <div key={ver.id} className="py-4 first:pt-3 last:pb-1">
                <VersionCard
                  version={ver}
                  defaultLogoUrl={defaultLogoUrl}
                  showPlatformLabel={false}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <AdSlot
        location="details"
        adsSettings={adsSettings}
        adsSettingsResolved={adsSettingsResolved}
        className="mt-6"
      />
    </div>
  );
}
