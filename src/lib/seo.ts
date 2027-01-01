import { DEFAULT_LOGO_ASSET, type AppVersion, type PublicView } from '../types';
import { normalizeVersionDisplay } from './validation';

export const SITE_ORIGIN = 'https://cineversedownloads.vercel.app';
export const SITE_NAME = 'CineVerse Downloads';
export const DEFAULT_OG_IMAGE_URL = `${SITE_ORIGIN}${DEFAULT_LOGO_ASSET}`;

export interface SeoMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType?: 'website' | 'video.movie' | 'video.tv_show';
  ogImage?: string;
  ogImageAlt?: string;
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface MovieSeoInput {
  slug: string;
  title: string;
  description: string;
  posterUrl?: string;
  releaseDate?: string;
  genres?: string[];
  language?: string;
}

export interface TVSeriesSeoInput {
  slug: string;
  title: string;
  description: string;
  posterUrl?: string;
  startDate?: string;
  genres?: string[];
  language?: string;
}

export const ROUTE_SEO: Record<PublicView, SeoMeta> = {
  home: {
    title: 'CineVerse Downloads – Discover Movies & TV Shows',
    description:
      'Explore movies and TV shows from around the world on CineVerse Downloads. Discover popular titles, trending entertainment and detailed movie information.',
    canonicalUrl: `${SITE_ORIGIN}/`,
    robots:
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE_URL,
    ogImageAlt: 'CineVerse Downloads official logo',
  },
  android: {
    title: 'Android App Downloads (APK) – CineVerse Downloads',
    description:
      'Download official CineVerse Android APK releases, view complete version history, release notes, and verified mirrors for phones, tablets, and Android TV.',
    canonicalUrl: `${SITE_ORIGIN}/android`,
    robots:
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE_URL,
    ogImageAlt: 'CineVerse Android App official logo',
  },
  windows: {
    title: 'Windows App Downloads (EXE) – CineVerse Downloads',
    description:
      'Download official CineVerse Windows 10/11 EXE releases, browse older versions, read release notes, and install CineVerse cleanly on your desktop PC.',
    canonicalUrl: `${SITE_ORIGIN}/windows`,
    robots:
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE_URL,
    ogImageAlt: 'CineVerse Windows App official logo',
  },
  admin: {
    title: 'Admin Panel – CineVerse Downloads',
    description: 'Private administrator release manager for CineVerse Downloads.',
    canonicalUrl: `${SITE_ORIGIN}/admin`,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE_URL,
    ogImageAlt: 'CineVerse Downloads',
  },
  notFound: {
    title: 'Page Not Found (404) – CineVerse Downloads',
    description:
      'The requested page could not be found on CineVerse Downloads. Return to the homepage or browse official Android and Windows downloads.',
    canonicalUrl: `${SITE_ORIGIN}/`,
    robots: 'noindex, follow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE_URL,
    ogImageAlt: 'CineVerse Downloads',
  },
};

export function toAbsoluteUrl(url: string | undefined): string {
  if (!url) return DEFAULT_OG_IMAGE_URL;
  if (url.startsWith('https://') || url.startsWith('http://')) return url;
  return `${SITE_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * Reusable Movie JSON-LD builder (only factual fields; never invents ratings, reviews, or awards).
 */
export function buildMovieJsonLd(movie: MovieSeoInput) {
  const url = `${SITE_ORIGIN}/movies/${encodeURIComponent(movie.slug)}`;
  const schema: Record<string, unknown> = {
    '@type': 'Movie',
    name: movie.title,
    description: movie.description,
    url,
  };
  if (movie.posterUrl) schema.image = toAbsoluteUrl(movie.posterUrl);
  if (movie.releaseDate) schema.datePublished = movie.releaseDate;
  if (movie.genres?.length) schema.genre = movie.genres;
  if (movie.language) schema.inLanguage = movie.language;
  return schema;
}

/**
 * Reusable TVSeries JSON-LD builder (only factual fields; never invents ratings, reviews, or awards).
 */
export function buildTVSeriesJsonLd(show: TVSeriesSeoInput) {
  const url = `${SITE_ORIGIN}/tv/${encodeURIComponent(show.slug)}`;
  const schema: Record<string, unknown> = {
    '@type': 'TVSeries',
    name: show.title,
    description: show.description,
    url,
  };
  if (show.posterUrl) schema.image = toAbsoluteUrl(show.posterUrl);
  if (show.startDate) schema.startDate = show.startDate;
  if (show.genres?.length) schema.genre = show.genres;
  if (show.language) schema.inLanguage = show.language;
  return schema;
}

/**
 * Build ItemList JSON-LD strictly from genuine published records.
 */
export function buildItemListJsonLd(
  name: string,
  items: { name: string; url: string; description?: string; image?: string }[]
) {
  return {
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Thing',
        name: item.name,
        url: item.url,
        ...(item.description ? { description: item.description } : {}),
        ...(item.image ? { image: toAbsoluteUrl(item.image) } : {}),
      },
    })),
  };
}

function buildSoftwareReleaseList(
  platform: 'android' | 'windows',
  versions: AppVersion[]
) {
  const label = platform === 'android' ? 'Android' : 'Windows';
  const os = platform === 'android' ? 'Android 8.0+' : 'Windows 10, Windows 11';
  const pageUrl = `${SITE_ORIGIN}/${platform}`;

  return {
    '@type': 'ItemList',
    name: `CineVerse ${label} Releases`,
    url: pageUrl,
    numberOfItems: versions.length,
    itemListElement: versions.map((ver, idx) => {
      const displayVer = normalizeVersionDisplay(ver.versionNumber);
      const dateIso = ver.createdAt?.toDate?.()?.toISOString?.();
      const item: Record<string, unknown> = {
        '@type': 'SoftwareApplication',
        name: `${ver.appName} ${displayVer} (${label})`,
        softwareVersion: displayVer,
        operatingSystem: os,
        applicationCategory: 'EntertainmentApplication',
        description: ver.description,
        url: pageUrl,
        downloadUrl: ver.downloadUrl,
        image: toAbsoluteUrl(ver.logoUrl || DEFAULT_LOGO_ASSET),
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      };
      if (ver.fileSize) item.fileSize = ver.fileSize;
      if (dateIso) item.datePublished = dateIso.slice(0, 10);
      return {
        '@type': 'ListItem',
        position: idx + 1,
        item,
      };
    }),
  };
}

export function buildRouteJsonLd(
  view: PublicView,
  data: {
    androidVersions?: AppVersion[];
    windowsVersions?: AppVersion[];
    logoUrl?: string;
  } = {}
): Record<string, unknown> | null {
  if (view === 'admin' || view === 'notFound') return null;

  const logoAbs = toAbsoluteUrl(data.logoUrl || DEFAULT_LOGO_ASSET);
  const graph: Record<string, unknown>[] = [
    {
      '@type': 'WebSite',
      '@id': `${SITE_ORIGIN}/#website`,
      name: SITE_NAME,
      alternateName: 'CineVerse Movies',
      url: `${SITE_ORIGIN}/`,
      inLanguage: 'en',
      description: ROUTE_SEO.home.description,
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_ORIGIN}/#organization`,
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
      logo: {
        '@type': 'ImageObject',
        url: logoAbs,
      },
    },
  ];

  if (view === 'home') {
    graph.push(
      buildBreadcrumbJsonLd([{ name: 'Home', url: `${SITE_ORIGIN}/` }])
    );
  } else if (view === 'android') {
    graph.push(
      buildBreadcrumbJsonLd([
        { name: 'Home', url: `${SITE_ORIGIN}/` },
        { name: 'Android App Downloads', url: `${SITE_ORIGIN}/android` },
      ])
    );
    if (data.androidVersions && data.androidVersions.length > 0) {
      graph.push(buildSoftwareReleaseList('android', data.androidVersions));
    }
  } else if (view === 'windows') {
    graph.push(
      buildBreadcrumbJsonLd([
        { name: 'Home', url: `${SITE_ORIGIN}/` },
        { name: 'Windows App Downloads', url: `${SITE_ORIGIN}/windows` },
      ])
    );
    if (data.windowsVersions && data.windowsVersions.length > 0) {
      graph.push(buildSoftwareReleaseList('windows', data.windowsVersions));
    }
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function upsertMetaTag(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyRouteSeo(
  view: PublicView,
  data: {
    androidVersions?: AppVersion[];
    windowsVersions?: AppVersion[];
    logoUrl?: string;
  } = {}
): void {
  if (typeof document === 'undefined') return;

  const meta = ROUTE_SEO[view];
  const ogImage = toAbsoluteUrl(data.logoUrl || meta.ogImage);

  document.title = meta.title;
  document.documentElement.lang = 'en';

  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('name', 'robots', meta.robots);
  upsertCanonical(meta.canonicalUrl);

  upsertMetaTag('property', 'og:type', meta.ogType ?? 'website');
  upsertMetaTag('property', 'og:site_name', SITE_NAME);
  upsertMetaTag('property', 'og:locale', 'en_US');
  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  upsertMetaTag('property', 'og:image', ogImage);
  upsertMetaTag('property', 'og:image:alt', meta.ogImageAlt ?? SITE_NAME);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertMetaTag('name', 'twitter:image', ogImage);
  upsertMetaTag('name', 'twitter:image:alt', meta.ogImageAlt ?? SITE_NAME);

  // Sync structured data (avoid duplicate WebSite/Organization blocks)
  const staticLd = document.getElementById('cv-static-jsonld');
  if (staticLd) staticLd.remove();

  const existingDynamic = document.getElementById('cv-dynamic-jsonld');
  const jsonLd = buildRouteJsonLd(view, data);
  if (!jsonLd) {
    existingDynamic?.remove();
    return;
  }

  let scriptEl = existingDynamic as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = 'cv-dynamic-jsonld';
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(jsonLd);
}
