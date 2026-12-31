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
 * Fires onError if the script fails to load (e.g. HTTP 403, network error, or ad blocker).
 */
export function mountNativeBannerScript(
  containerEl: HTMLElement,
  onError?: () => void
): () => void {
  const meta = getPlacementMeta('nativeBanner');
  if (!meta.scriptSrc || !meta.containerId) return () => {};
  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-ad-placement="nativeBanner"]'
  );
  if (existing) return () => {};

  let cancelled = false;
  const script = document.createElement('script');
  script.async = true;
  script.setAttribute('fetchpriority', 'high');
  script.setAttribute('data-cfasync', 'false');
  script.setAttribute('data-ad-placement', 'nativeBanner');
  script.src = meta.scriptSrc;
  script.onerror = () => {
    console.warn('Adsterra Native Banner script failed to load.');
    if (!cancelled) onError?.();
  };
  containerEl.parentElement?.insertBefore(script, containerEl);

  return () => {
    cancelled = true;
    const node = document.querySelector<HTMLScriptElement>(
      'script[data-ad-placement="nativeBanner"]'
    );
    if (node) node.remove();
  };
}

export type BannerFrameStatus = 'loading' | 'filled' | 'failed';

export interface BannerStatusMessage {
  source: 'cv-adsterra-banner';
  id: AdsterraPlacementId;
  token: string;
  status: 'filled' | 'error' | 'empty';
}

const SAFE_AD_KEY_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;

function escapeForInlineScript(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function createFrameToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Build a minimal, isolated HTML document for an Adsterra iframe banner using `srcdoc`.
 * Because `atOptions` and the external Adsterra `<script>` are parsed in document order,
 * parser-dependent `document.write()` calls execute natively inside the child iframe.
 * Reports load errors and empty-fill detection back to the parent via `postMessage`
 * so the iframe does NOT require `allow-same-origin`.
 */
export function buildBannerSrcdoc(
  meta: AdsterraPlacementMeta,
  token: string
): string | null {
  if (
    !meta.scriptSrc ||
    !meta.atOptionsKey ||
    !meta.width ||
    !meta.height ||
    !isStrictHttpsUrl(meta.scriptSrc) ||
    !SAFE_AD_KEY_REGEX.test(meta.atOptionsKey)
  ) {
    return null;
  }

  const width = Math.max(1, Math.floor(meta.width));
  const height = Math.max(1, Math.floor(meta.height));
  const idJson = escapeForInlineScript(meta.id);
  const tokenJson = escapeForInlineScript(token);
  const keyJson = escapeForInlineScript(meta.atOptionsKey);
  const safeSrcAttr = escapeHtmlAttr(meta.scriptSrc);
  const safeIdAttr = escapeHtmlAttr(meta.id);

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="referrer" content="strict-origin-when-cross-origin" />
<style>html,body{margin:0;padding:0;width:${width}px;height:${height}px;overflow:hidden;background:transparent;}</style>
</head>
<body>
<script>
(function(){
  var sent = false;
  var adId = ${idJson};
  var adToken = ${tokenJson};
  var observer = null;
  var emptyTimer = null;

  function notify(status){
    if (sent) return;
    sent = true;
    if (observer) { try { observer.disconnect(); } catch(e){} }
    if (emptyTimer) { clearTimeout(emptyTimer); }
    try {
      window.parent.postMessage({ source: 'cv-adsterra-banner', id: adId, token: adToken, status: status }, '*');
    } catch(e){}
  }

  function hasRenderedCreative(){
    var body = document.body;
    if (!body) return false;
    var els = body.querySelectorAll('iframe,img,a,ins,object,embed,canvas,svg,video,picture,div,span');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var tag = el.tagName ? el.tagName.toLowerCase() : '';
      if (tag === 'script' || tag === 'style') continue;
      if (tag === 'iframe' || tag === 'img' || tag === 'object' || tag === 'embed' || tag === 'canvas' || tag === 'video') {
        var r = el.getBoundingClientRect();
        if (r.width >= 10 && r.height >= 10) return true;
        var aw = parseInt(el.getAttribute('width') || '0', 10);
        var ah = parseInt(el.getAttribute('height') || '0', 10);
        if (aw >= 10 && ah >= 10) return true;
      } else {
        var rect = el.getBoundingClientRect();
        if (rect.width >= 10 && rect.height >= 10 && (el.children.length > 0 || (el.textContent || '').trim().length > 0)) {
          return true;
        }
      }
    }
    return false;
  }

  window.__cvAdError = function(){ notify('error'); };
  window.__cvAdLoad = function(){
    if (hasRenderedCreative()) { notify('filled'); return; }
    emptyTimer = setTimeout(function(){
      notify(hasRenderedCreative() ? 'filled' : 'empty');
    }, 3500);
  };

  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(function(){
      if (hasRenderedCreative()) notify('filled');
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
  }

  window.addEventListener('error', function(ev){
    if (ev && ev.target && ev.target.tagName === 'SCRIPT') notify('error');
  }, true);

  setTimeout(function(){
    if (!sent) notify(hasRenderedCreative() ? 'filled' : 'empty');
  }, 6000);
})();
var atOptions = {
  key: ${keyJson},
  format: 'iframe',
  height: ${height},
  width: ${width},
  params: {}
};
</script>
<script type="text/javascript" data-cfasync="false" data-ad-placement="${safeIdAttr}" src="${safeSrcAttr}" onload="window.__cvAdLoad && window.__cvAdLoad()" onerror="window.__cvAdError && window.__cvAdError()"></script>
</body>
</html>`;
}

/**
 * Load an Adsterra banner inside an isolated `srcdoc` iframe so `atOptions` never
 * collides across placements and parser-dependent `document.write()` calls work natively.
 * Uses `postMessage` status notifications (verified by `event.source === iframeEl.contentWindow`
 * and per-frame token) plus a parent safety timeout so empty or failed banners collapse.
 */
export function enqueueIsolatedBanner(
  iframeEl: HTMLIFrameElement,
  meta: AdsterraPlacementMeta,
  onErrorOrStatus?: ((status: BannerFrameStatus) => void) | (() => void)
): () => void {
  const token = createFrameToken();
  const srcdoc = buildBannerSrcdoc(meta, token);
  if (!srcdoc) {
    onErrorOrStatus?.('failed');
    return () => {};
  }

  let cancelled = false;
  let settled = false;

  const notifyStatus = (status: BannerFrameStatus) => {
    if (cancelled || settled) return;
    settled = true;
    onErrorOrStatus?.(status);
  };

  const safetyTimeout = window.setTimeout(() => {
    notifyStatus('failed');
  }, 7500);

  const onMessage = (event: MessageEvent) => {
    if (cancelled || event.source !== iframeEl.contentWindow) return;
    const data = event.data as Partial<BannerStatusMessage> | null;
    if (
      !data ||
      data.source !== 'cv-adsterra-banner' ||
      data.id !== meta.id ||
      data.token !== token
    ) {
      return;
    }
    window.clearTimeout(safetyTimeout);
    if (data.status === 'filled') {
      notifyStatus('filled');
    } else {
      notifyStatus('failed');
    }
  };

  window.addEventListener('message', onMessage);

  bannerQueue = bannerQueue.then(
    () =>
      new Promise<void>((resolve) => {
        if (cancelled) {
          resolve();
          return;
        }
        try {
          iframeEl.srcdoc = srcdoc;
        } catch {
          window.clearTimeout(safetyTimeout);
          notifyStatus('failed');
        }
        // Small gap so sequential srcdoc assignments don't burst simultaneously
        window.setTimeout(resolve, 60);
      })
  );

  return () => {
    cancelled = true;
    window.clearTimeout(safetyTimeout);
    window.removeEventListener('message', onMessage);
  };
}

/** Test-only helper to reset session caches */
export function __resetAdLoaderState(): void {
  injectedGlobalKeys.clear();
  bannerQueue = Promise.resolve();
}
