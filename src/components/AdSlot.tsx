import { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  enqueueIsolatedBanner,
  getActivePlacementsForLocation,
  isMobileViewport,
  mountNativeBannerScript,
  resolveAdsConfig,
} from '../lib/adLoader';
import type { AdsterraPlacementMeta } from '../lib/adsterraConfig';
import type { AdSlotLocation, AdsSettings } from '../types';

interface BannerFrameProps {
  meta: AdsterraPlacementMeta;
}

function IsolatedBannerFrame({ meta }: BannerFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = iframeRef.current;
    if (!el || failed) return;
    return enqueueIsolatedBanner(el, meta, () => setFailed(true));
  }, [meta, failed]);

  if (!meta.width || !meta.height || failed) return null;

  return (
    <div className="flex flex-col items-center gap-1 max-w-full">
      <span className="text-[10px] uppercase tracking-[0.12em] text-[#a599be]/75 select-none">
        Advertisement
      </span>
      <div
        className="max-w-full overflow-x-auto overflow-y-hidden rounded-lg border border-white/[0.08] bg-[#0a0616]/55"
        style={{
          width: `${meta.width}px`,
          minHeight: `${meta.height}px`,
          maxWidth: '100%',
        }}
      >
        <iframe
          ref={iframeRef}
          title={meta.label}
          width={meta.width}
          height={meta.height}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          className="block border-0 max-w-full"
        />
      </div>
    </div>
  );
}

function NativeBannerBlock({ meta }: { meta: AdsterraPlacementMeta }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    return mountNativeBannerScript(containerRef.current);
  }, []);

  if (!meta.containerId) return null;

  return (
    <div className="w-full flex flex-col items-center gap-1.5">
      <span className="text-[10px] uppercase tracking-[0.12em] text-[#a599be]/75 select-none">
        Advertisement
      </span>
      <div className="w-full glass-tile rounded-2xl p-3 sm:p-4 overflow-hidden">
        <div ref={containerRef} id={meta.containerId} />
      </div>
    </div>
  );
}

function SmartlinkCard({ url }: { url: string }) {
  return (
    <div className="w-full flex flex-col items-center gap-1">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className="glass-tile glass-panel-hover rounded-full px-5 py-2 inline-flex items-center gap-2 text-xs sm:text-[13px] font-medium text-[#e6dcf8] hover:text-white"
      >
        <span className="text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-purple-500/25 border border-purple-400/35 text-[#d8b4fe]">
          Sponsored
        </span>
        <span>Discover Featured Partner Offers</span>
        <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
      </a>
    </div>
  );
}

interface AdSlotProps {
  location: AdSlotLocation;
  adsSettings: AdsSettings | null;
  adsSettingsResolved: boolean;
  isAdminRoute?: boolean;
  className?: string;
}

export function AdSlot({
  location,
  adsSettings,
  adsSettingsResolved,
  isAdminRoute = false,
  className = '',
}: AdSlotProps) {
  const [isMobile, setIsMobile] = useState(isMobileViewport);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!adsSettingsResolved || isAdminRoute) return null;

  const placements = getActivePlacementsForLocation(adsSettings, location, {
    isAdminRoute,
    isMobile,
  });

  if (placements.length === 0) return null;

  const smartlinkUrl = resolveAdsConfig(adsSettings).adsterra.smartlinkUrl;

  return (
    <aside
      aria-label="Advertising placement"
      data-ad-location={location}
      className={`flex flex-col items-center gap-4 ${className}`}
    >
      {placements.map((meta) => {
        if (meta.kind === 'native') {
          return <NativeBannerBlock key={meta.id} meta={meta} />;
        }
        if (meta.kind === 'smartlink') {
          return <SmartlinkCard key={meta.id} url={smartlinkUrl} />;
        }
        return <IsolatedBannerFrame key={meta.id} meta={meta} />;
      })}
    </aside>
  );
}
