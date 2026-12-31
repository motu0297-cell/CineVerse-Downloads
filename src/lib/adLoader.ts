import { isStrictHttpsUrl, MONETAG_ZONE_ID_REGEX } from './validation';
import {
  createDefaultAdsterraConfig,
  DEFAULT_ADS_SETTINGS,
} from './versionsService';
import {
  ADSTERRA_PLACEMENTS,
  getPlacementMeta,
  type AdsterraPlacementMeta,
} from './adsterraConfig';
import type {
  AdNetworkId,
  AdSlotLocation,
  AdsSettings,
  AdsterraConfig,
  AdsterraPlacementId,
  AdsterraPlacementSettings,
} from '../types';

export const MONETAG_SCRIPT_URL = 'https://quge5.com/88/tag.min.js';

export type ResolvedAdsConfig = Omit<AdsSettings, 'updatedAt' | 'updatedBy'> & {
  adsterra: AdsterraConfig;
};

// Session duplicate-prevention registries (never store owner settings in localStorage)
const injectedGlobalKeys = new Map<string, string>();
let bannerQueue: Promise<void> = Promise.resolve();

function getFrequencyStorageKey(id: AdsterraPlacementId): string {
  return `cv_ad_freq_${id}`;
}

export function isFrequencyAllowed(
  id: AdsterraPlacementId,
  frequencyMinutes: number
): boolean {
  if (!frequencyMinutes || frequencyMinutes <= 0) return true;
  if (typeof window === 'undefined' || !window.localStorage) return true;
  try {
    const raw = window.localStorage.getItem(getFrequencyStorageKey(id));
    if (!raw) return true;
    const lastTs = Number(raw);
    if (!Number.isFinite(lastTs)) return true;
    return Date.now() - lastTs >= frequencyMinutes * 60 * 1000;
  } catch {
    return true;
  }
}

export function markFrequencyShown(id: AdsterraPlacementId): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(getFrequencyStorageKey(id), String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(max-width: 767px)').matches;
}

export function isPlacementVisibleForDevice(
  placement: Pick<AdsterraPlacementSettings, 'desktop' | 'mobile'>,
  mobile: boolean
): boolean {
  return mobile ? Boolean(placement.mobile) : Boolean(placement.desktop);
}

export function resolveAdsConfig(
  settings: AdsSettings | null | undefined
): ResolvedAdsConfig {
  const defaultAdsterra = createDefaultAdsterraConfig();
  if (!settings) {
    return {
      ...DEFAULT_ADS_SETTINGS,
      adsterra: defaultAdsterra,
    };
  }

  const mergedPlacements = {} as Record<
    AdsterraPlacementId,
    AdsterraPlacementSettings
  >;
  for (const meta of ADSTERRA_PLACEMENTS) {
    const saved = settings.adsterra?.placements?.[meta.id];
    mergedPlacements[meta.id] = {
      enabled: Boolean(saved?.enabled ?? false),
      location: saved?.location ?? meta.defaultLocation ?? 'homepage',
      desktop: saved?.desktop ?? meta.defaultDesktop,
      mobile: saved?.mobile ?? meta.defaultMobile,
      frequencyMinutes: Number.isFinite(saved?.frequencyMinutes)
        ? Math.max(0, Number(saved?.frequencyMinutes))
        : 0,
    };
  }

  return {
    masterEnabled: Boolean(settings.masterEnabled),
    monetagEnabled: Boolean(settings.monetagEnabled),
    monetagZoneId:
      settings.monetagZoneId?.trim() || DEFAULT_ADS_SETTINGS.monetagZoneId,
    adsterraEnabled: Boolean(settings.adsterraEnabled),
    adsterraScriptUrl: settings.adsterraScriptUrl?.trim() ?? '',
    adsterra: {
      smartlinkUrl:
        settings.adsterra?.smartlinkUrl?.trim() || defaultAdsterra.smartlinkUrl,
      placements: mergedPlacements,
    },
  };
}

export function isNetworkScriptInDom(
  networkOrPlacement: AdNetworkId | AdsterraPlacementId
): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(
    document.querySelector(
      `script[data-ad-network="${networkOrPlacement}"], script[data-ad-placement="${networkOrPlacement}"]`
    )
  );
}

function findExistingHeadScript(
  src: string,
  attrName: string,
  attrValue: string
): HTMLScriptElement | null {
  return (
    document.querySelector<HTMLScriptElement>(
      `script[${attrName}="${attrValue}"]`
    ) ?? document.querySelector<HTMLScriptElement>(`script[src="${src}"]`)
  );
}

function removeInjectedScripts(attrName: string, attrValue: string): void {
  const existing = document.querySelectorAll<HTMLScriptElement>(
    `script[${attrName}="${attrValue}"]`
  );
  existing.forEach((node) => node.remove());
  injectedGlobalKeys.delete(`${attrName}:${attrValue}`);
}

function injectHeadScriptOnce(
  attrName: string,
  attrValue: string,
  src: string,
  attributes: Record<string, string>,
  asyncFlag = true
): boolean {
  const cacheKey = `${attrName}:${attrValue}`;
  const signature = `${src}|${attributes['data-zone'] ?? ''}`;
  const existingEl = findExistingHeadScript(src, attrName, attrValue);

  if (existingEl) {
    injectedGlobalKeys.set(cacheKey, signature);
    return false;
  }
  if (injectedGlobalKeys.get(cacheKey) === signature) {
    return false;
  }

  const script = document.createElement('script');
  script.src = src;
  if (asyncFlag) script.async = true;
  script.setAttribute(attrName, attrValue);
  for (const [k, v] of Object.entries(attributes)) {
    script.setAttribute(k, v);
  }
  script.onerror = () => {
    // Graceful failure without breaking site UX
    console.warn(`Ad script failed to load: ${attrValue}`);
  };
  document.head.appendChild(script);
  injectedGlobalKeys.set(cacheKey, signature);
  return true;
}

/**
 * Synchronize global page-level advertising scripts (Monetag, Adsterra Popunder,
 * Adsterra Social Bar, and optional custom Adsterra HTTPS URL) with Admin Panel settings.
 * Enforces strict duplicate prevention and skips loading on the Admin Panel route.
 */
export function syncAdsWithSettings(
  settings: AdsSettings | null | undefined,
  options: { isAdminRoute: boolean; isMobile?: boolean }
): { loaded: string[]; skipped: string[] } {
  const loaded: string[] = [];
  const skipped: string[] = [];

  if (typeof document === 'undefined') {
    return { loaded, skipped };
  }

  const config = resolveAdsConfig(settings);
  const mobile = options.isMobile ?? isMobileViewport();

  // 1. Monetag (independent network, Zone ID preserved)
  const monetagValid = MONETAG_ZONE_ID_REGEX.test(config.monetagZoneId);
  if (
    !options.isAdminRoute &&
    config.masterEnabled &&
    config.monetagEnabled &&
    monetagValid
  ) {
    injectHeadScriptOnce('data-ad-network', 'monetag', MONETAG_SCRIPT_URL, {
      'data-zone': config.monetagZoneId,
      'data-cfasync': 'false',
    });
    loaded.push('monetag');
  } else {
    removeInjectedScripts('data-ad-network', 'monetag');
    skipped.push('monetag');
  }

  // 2. Optional generic Adsterra global script slot (legacy compatibility)
  const genericAdsterraSrc = config.adsterraScriptUrl;
  if (
    !options.isAdminRoute &&
    config.masterEnabled &&
    config.adsterraEnabled &&
    genericAdsterraSrc &&
    isStrictHttpsUrl(genericAdsterraSrc)
  ) {
    injectHeadScriptOnce('data-ad-network', 'adsterra', genericAdsterraSrc, {
      'data-cfasync': 'false',
    });
    loaded.push('adsterra');
  } else {
    removeInjectedScripts('data-ad-network', 'adsterra');
    skipped.push('adsterra');
  }

  // 3. Adsterra global placements (Popunder & Social Bar — once per page)
  for (const id of ['popunder', 'socialBar'] as const) {
    const meta = getPlacementMeta(id);
    const p = config.adsterra.placements[id];
    const shouldRun =
      !options.isAdminRoute &&
      config.masterEnabled &&
      config.adsterraEnabled &&
      p.enabled &&
      isPlacementVisibleForDevice(p, mobile) &&
      Boolean(meta.scriptSrc) &&
      isFrequencyAllowed(id, p.frequencyMinutes);

    if (shouldRun && meta.scriptSrc) {
      const injected = injectHeadScriptOnce(
        'data-ad-placement',
        id,
        meta.scriptSrc,
        { 'data-cfasync': 'false' },
        false
      );
      if (injected && p.frequencyMinutes > 0) {
        markFrequencyShown(id);
      }
      loaded.push(id);
    } else if (!p.enabled || !config.adsterraEnabled || !config.masterEnabled || options.isAdminRoute) {
      removeInjectedScripts('data-ad-placement', id);
      skipped.push(id);
    } else {
      skipped.push(id);
    }
  }

  return { loaded, skipped };
}

/**
 * Get all visual Adsterra placements assigned to a given layout zone that are
 * currently enabled under Master Ads + Master Adsterra + individual switch + device visibility.
 */
export function getActivePlacementsForLocation(
  settings: AdsSettings | null | undefined,
  location: AdSlotLocation,
  options: { isAdminRoute: boolean; isMobile?: boolean }
): AdsterraPlacementMeta[] {
  if (options.isAdminRoute) return [];
  const config = resolveAdsConfig(settings);
  if (!config.masterEnabled || !config.adsterraEnabled) return [];
  const mobile = options.isMobile ?? isMobileViewport();

  return ADSTERRA_PLACEMENTS.filter((meta) => {
    if (meta.kind === 'global') return false;
    const p = config.adsterra.placements[meta.id];
    if (!p.enabled || p.location !== location) return false;
    if (!isPlacementVisibleForDevice(p, mobile)) return false;
    if (meta.kind === 'smartlink' && !isStrictHttpsUrl(config.adsterra.smartlinkUrl)) {
      return false;
    }
    return true;
  });
}

/**
 * Mount Adsterra Native Banner script once inside its container without using innerHTML.
 */
export function mountNativeBannerScript(containerEl: HTMLElement): () => void {
  const meta = getPlacementMeta('nativeBanner');
  if (!meta.scriptSrc || !meta.containerId) return () => {};
  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-ad-placement="nativeBanner"]'
  );
  if (existing) return () => {};

  const script = document.createElement('script');
  script.async = true;
  script.setAttribute('fetchpriority', 'high');
  script.setAttribute('data-cfasync', 'false');
  script.setAttribute('data-ad-placement', 'nativeBanner');
  script.src = meta.scriptSrc;
  script.onerror = () => {
    console.warn('Adsterra Native Banner script failed to load.');
  };
  containerEl.parentElement?.insertBefore(script, containerEl);

  return () => {
    // Keep track clean if unmounted by settings toggle
    const node = document.querySelector<HTMLScriptElement>(
      'script[data-ad-placement="nativeBanner"]'
    );
    if (node) node.remove();
  };
}

/**
 * Load an Adsterra iframe banner inside an isolated child iframe window so the global
 * `atOptions` object NEVER collides with other banner placements. Uses DOM APIs only
 * (zero innerHTML) and executes sequentially via a shared promise queue.
 */
export function enqueueIsolatedBanner(
  iframeEl: HTMLIFrameElement,
  meta: AdsterraPlacementMeta,
  onError?: () => void
): () => void {
  if (!meta.scriptSrc || !meta.atOptionsKey || !meta.width || !meta.height) {
    return () => {};
  }
  let cancelled = false;

  bannerQueue = bannerQueue.then(
    () =>
      new Promise<void>((resolve) => {
        if (cancelled) {
          resolve();
          return;
        }
        try {
          const iframeWin = iframeEl.contentWindow as
            | (Window & {
                atOptions?: {
                  key: string;
                  format: 'iframe';
                  height: number;
                  width: number;
                  params: Record<string, never>;
                };
              })
            | null;
          const iframeDoc = iframeEl.contentDocument;
          if (!iframeWin || !iframeDoc) {
            resolve();
            return;
          }

          iframeDoc.body.style.margin = '0';
          iframeDoc.body.style.padding = '0';
          iframeDoc.body.style.background = 'transparent';
          iframeDoc.body.style.overflow = 'hidden';

          // Clear previous nodes cleanly using DOM API (no innerHTML)
          while (iframeDoc.body.firstChild) {
            iframeDoc.body.removeChild(iframeDoc.body.firstChild);
          }

          iframeWin.atOptions = {
            key: meta.atOptionsKey!,
            format: 'iframe',
            height: meta.height!,
            width: meta.width!,
            params: {},
          };

          const script = iframeDoc.createElement('script');
          script.src = meta.scriptSrc!;
          script.setAttribute('data-cfasync', 'false');
          script.setAttribute('data-ad-placement', meta.id);

          const timeout = window.setTimeout(() => resolve(), 3500);
          script.onload = () => {
            window.clearTimeout(timeout);
            resolve();
          };
          script.onerror = () => {
            window.clearTimeout(timeout);
            if (!cancelled) onError?.();
            resolve();
          };

          iframeDoc.body.appendChild(script);
        } catch {
          if (!cancelled) onError?.();
          resolve();
        }
      })
  );

  return () => {
    cancelled = true;
  };
}

/** Test-only helper to reset session caches */
export function __resetAdLoaderState(): void {
  injectedGlobalKeys.clear();
  bannerQueue = Promise.resolve();
}
