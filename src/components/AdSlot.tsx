import { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  enqueueIsolatedBanner,
  getActivePlacementsForLocation,
  isMobileViewport,
  mountNativeBannerScript,
  resolveAdsConfig,
  type BannerFrameStatus,
} from '../lib/adLoader';
import type { AdsterraPlacementMeta } from '../lib/adsterraConfig';
import type { AdSlotLocation, AdsSettings } from '../types';

interface BannerFrameProps {
  meta: AdsterraPlacementMeta;
}

function IsolatedBannerFrame({ meta }: BannerFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<BannerFrameStatus>('loading');

  useEffect(() => {
    const el = iframeRef.current;
    if (!el) return;
    return enqueueIsolatedBanner(el, meta, (nextStatus) => {
      setStatus(nextStatus);
    });
  }, [meta]);

  if (!meta.width || !meta.height || status === 'failed') return null;

  const isFilled = status === 'filled';

  return (
    <div
      className={
        isFilled
          ? 'flex flex-col items-center gap-1 max-w-full'
          : 'relative h-0 w-0 overflow-hidden pointer-events-none'
      }
      aria-hidden={!isFilled}
    >
      {isFilled && (
        <span className="text-[10px] uppercase tracking-[0.12em] text-[#a599be]/75 select-none">
          Advertisement
        </span>
      )}
      <div
        className={
          isFilled
            ? 'max-w-full overflow-x-auto overflow-y-hidden rounded-lg border border-white/[0.08] bg-transparent'
            : 'absolute top-0 left-0 opacity-0 pointer-events-none overflow-hidden'
        }
        style={{
          width: `${meta.width}px`,
          minHeight: `${meta.height}px`,
          maxWidth: isFilled ? '100%' : undefined,
        }}
      >
        <iframe
          ref={iframeRef}
          title={meta.label}
          width={meta.width}
          height={meta.height}
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-top-navigation-by-user-activation"
          className="block border-0 max-w-full bg-transparent"
        />
      </div>
    </div>
  );
}

function hasNativeContent(el: HTMLElement | null): boolean {
  if (!el) return false;
  if (el.children.length > 0) return true;
  return (el.textContent ?? '').trim().length > 0;
}

function NativeBannerBlock({ meta }: { meta: AdsterraPlacementMeta }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<BannerFrameStatus>('loading');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let observer: MutationObserver | null = null;
    let emptyTimer: number | null = null;

    const markFilledIfReady = () => {
      if (hasNativeContent(container)) {
        if (emptyTimer !== null) {
          window.clearTimeout(emptyTimer);
          emptyTimer = null;
        }
        setStatus('filled');
        return true;
      }
      return false;
    };

    if (!markFilledIfReady() && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        if (markFilledIfReady()) {
          observer?.disconnect();
        }
      });
      observer.observe(container, { childList: true, subtree: true });
    }

    emptyTimer = window.setTimeout(() => {
      if (!markFilledIfReady()) {
        setStatus('failed');
      }
    }, 6500);

    const cleanupScript = mountNativeBannerScript(container, () => {
      if (emptyTimer !== null) {
        window.clearTimeout(emptyTimer);
        emptyTimer = null;
      }
      setStatus('failed');
    });

    return () => {
      observer?.disconnect();
      if (emptyTimer !== null) window.clearTimeout(emptyTimer);
      cleanupScript();
    };
  }, [meta]);

  if (!meta.containerId || status === 'failed') return null;

  const isFilled = status === 'filled';

  return (
    <div
      className={
        isFilled
          ? 'w-full flex flex-col items-center gap-1.5'
          : 'w-full h-0 overflow-hidden opacity-0 pointer-events-none'
      }
      aria-hidden={!isFilled}
    >
      {isFilled && (
        <span className="text-[10px] uppercase tracking-[0.12em] text-[#a599be]/75 select-none">
          Advertisement
        </span>
      )}
      <div
        className={
          isFilled
            ? 'w-full glass-tile rounded-2xl p-3 sm:p-4 overflow-hidden'
            : 'w-full'
        }
      >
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
      className={`flex flex-col items-center gap-4 empty:hidden ${className}`}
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
