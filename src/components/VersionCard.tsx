import { useState } from 'react';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import { AndroidIcon, AppLogo, WindowsIcon } from './BrandIcons';
import { formatReleaseDate, normalizeVersionDisplay } from '../lib/validation';
import type { AppVersion } from '../types';

interface VersionCardProps {
  version: AppVersion;
  defaultLogoUrl: string;
  showPlatformLabel?: boolean;
}

export function VersionCard({
  version,
  defaultLogoUrl,
  showPlatformLabel = true,
}: VersionCardProps) {
  const [notesOpen, setNotesOpen] = useState(false);
  const displayVer = normalizeVersionDisplay(version.versionNumber);
  const isAndroid = version.platform === 'android';

  const buttonText = version.isLatest
    ? `Download ${isAndroid ? 'APK' : 'EXE'}`
    : `Download ${displayVer}`;

  return (
    <article>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <AppLogo
          src={version.logoUrl || defaultLogoUrl}
          fallbackSrc={defaultLogoUrl}
          alt={`${version.appName} ${displayVer}`}
          sizeClass="w-12 h-12"
          className="rounded-xl shrink-0"
        />

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-bold text-white tabular-nums">
              {displayVer}
            </h3>
            <span className="text-white/40 text-sm">–</span>
            {version.isLatest ? (
              <span className="text-xs font-semibold text-[#4ade80]">
                Latest Version
              </span>
            ) : (
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/[0.1] text-[#d0c7e2]">
                Older Version
              </span>
            )}
            {showPlatformLabel && (
              <span className="inline-flex items-center gap-1 text-xs text-[#d8d0ea]">
                {isAndroid ? (
                  <AndroidIcon className="w-3.5 h-3.5" />
                ) : (
                  <WindowsIcon className="w-3 h-3" />
                )}
                {isAndroid ? 'Android' : 'Windows'}
              </span>
            )}
            {version.fileSize && (
              <span className="text-xs text-[#b8acd0] font-mono tabular-nums">
                · {version.fileSize}
              </span>
            )}
            <span className="text-xs text-[#9b8fb8] tabular-nums">
              · {formatReleaseDate(version.createdAt)}
            </span>
          </div>

          <p className="mt-1 text-xs sm:text-[14px] leading-relaxed text-[#d7cfe9] max-w-3xl">
            {version.description}
          </p>

          {version.releaseNotes && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setNotesOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#c084fc] hover:text-purple-200 transition-colors cursor-pointer"
              >
                {notesOpen ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    Hide Notes
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    Release Notes
                  </>
                )}
              </button>
              {notesOpen && (
                <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-[#bfb5d4] whitespace-pre-line max-w-3xl">
                  {version.releaseNotes}
                </p>
              )}
            </div>
          )}
        </div>

        <a
          href={version.downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`shrink-0 w-full sm:w-auto min-h-[42px] px-5 py-2 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
            version.isLatest ? 'cta-glow' : 'btn-glass'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{buttonText}</span>
        </a>
      </div>
    </article>
  );
}
