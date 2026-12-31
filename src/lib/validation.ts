import type { AdsSettings, AppVersionInput, SiteSettings } from '../types';

// Exact regex and length constraints synchronized with firebase-blueprint.json & firestore.rules
export const VERSION_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const VERSION_NUMBER_REGEX = /^v?[0-9]+(\.[0-9]+){0,3}(-[a-zA-Z0-9.\-]+)?$/;
export const MEDIAFIRE_URL_REGEX = /^https:\/\/([a-zA-Z0-9-]+\.)*mediafire\.com\/.+$/;
export const STRICT_HTTPS_URL_REGEX =
  /^https:\/\/[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?\.[a-zA-Z]{2,}(:[0-9]{1,5})?([/?#][^\s]*)?$/;
export const MONETAG_ZONE_ID_REGEX = /^[0-9]{1,20}$/;

export const LIMITS = {
  idMax: 128,
  appNameMin: 2,
  appNameMax: 120,
  versionMin: 1,
  versionMax: 40,
  urlMin: 12,
  urlMax: 500,
  logoMax: 500,
  descriptionMin: 1,
  descriptionMax: 2000,
  fileSizeMax: 40,
  releaseNotesMax: 2000,
  taglineMax: 180,
  announcementMax: 260,
  socialUrlMax: 300,
  emailMax: 160,
  adminLabelMax: 80,
} as const;

export function isSafeAssetOrHttpsUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/') || url.startsWith('/assets/aistudio/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidMediaFireUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.length < LIMITS.urlMin || trimmed.length > LIMITS.urlMax) return false;
  return MEDIAFIRE_URL_REGEX.test(trimmed);
}

export function isStrictHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > LIMITS.urlMax) return false;
  if (!STRICT_HTTPS_URL_REGEX.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateWatchMoviesUrl(url: string, allowEmpty = false): string | null {
  const trimmed = url.trim();
  if (!trimmed) {
    return allowEmpty ? null : 'Enter a valid HTTPS URL (for example, https://example.com).';
  }
  if (trimmed.length > LIMITS.urlMax) {
    return `URL must be ${LIMITS.urlMax} characters or fewer.`;
  }
  if (!isStrictHttpsUrl(trimmed)) {
    return 'Only valid HTTPS URLs are allowed (must start with https://).';
  }
  return null;
}

export function formatReadableError(err: unknown, fallback = 'Operation failed.'): string {
  if (!(err instanceof Error)) return fallback;
  let message = err.message || fallback;
  try {
    const parsed = JSON.parse(message) as { error?: string };
    if (parsed?.error) message = parsed.error;
  } catch {
    // plain message
  }
  if (message.includes('Missing or insufficient permissions')) {
    return 'Permission denied. Connect your authorized Google account at the top of the dashboard to save changes to Cloud Firestore.';
  }
  return message;
}

export function validateVersionInput(input: AppVersionInput): Record<string, string> {
  const errors: Record<string, string> = {};

  const appName = input.appName.trim();
  if (appName.length < LIMITS.appNameMin || appName.length > LIMITS.appNameMax) {
    errors.appName = `Application name must be between ${LIMITS.appNameMin} and ${LIMITS.appNameMax} characters.`;
  }

  const versionNumber = input.versionNumber.trim();
  if (
    versionNumber.length < LIMITS.versionMin ||
    versionNumber.length > LIMITS.versionMax ||
    !VERSION_NUMBER_REGEX.test(versionNumber)
  ) {
    errors.versionNumber = 'Use a valid version format such as v0.2, v1.0, or 2.1.0-beta.';
  }

  const downloadUrl = input.downloadUrl.trim();
  if (!isValidMediaFireUrl(downloadUrl)) {
    errors.downloadUrl = 'Enter a valid https:// MediaFire download link (e.g., https://www.mediafire.com/file/...).';
  }

  const logoUrl = input.logoUrl.trim();
  if (logoUrl.length > LIMITS.logoMax || !isSafeAssetOrHttpsUrl(logoUrl)) {
    errors.logoUrl = 'Logo URL must be empty, an https:// URL, or the default CineVerse logo path.';
  }

  const description = input.description.trim();
  if (description.length < LIMITS.descriptionMin || description.length > LIMITS.descriptionMax) {
    errors.description = `Release description is required (max ${LIMITS.descriptionMax} characters).`;
  }

  if (input.fileSize.trim().length > LIMITS.fileSizeMax) {
    errors.fileSize = `File size must be ${LIMITS.fileSizeMax} characters or fewer.`;
  }

  if (input.releaseNotes.trim().length > LIMITS.releaseNotesMax) {
    errors.releaseNotes = `Release notes must be ${LIMITS.releaseNotesMax} characters or fewer.`;
  }

  return errors;
}

export function validateSettingsInput(
  settings: Omit<SiteSettings, 'updatedAt' | 'updatedBy'>
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!settings.tagline.trim() || settings.tagline.trim().length > LIMITS.taglineMax) {
    errors.tagline = `Tagline is required (max ${LIMITS.taglineMax} characters).`;
  }
  if (settings.announcement.trim().length > LIMITS.announcementMax) {
    errors.announcement = `Announcement must be ${LIMITS.announcementMax} characters or fewer.`;
  }
  if (!isSafeAssetOrHttpsUrl(settings.defaultLogoUrl.trim())) {
    errors.defaultLogoUrl = 'Default logo URL must use https:// or a bundled asset path.';
  }
  for (const field of ['telegramUrl', 'discordUrl', 'youtubeUrl', 'websiteUrl'] as const) {
    const val = settings[field].trim();
    if (val.length > LIMITS.socialUrlMax || !isSafeAssetOrHttpsUrl(val)) {
      errors[field] = 'Must be an https:// URL or left blank.';
    }
  }
  const watchMoviesErr = validateWatchMoviesUrl(settings.watchMoviesUrl ?? '', true);
  if (watchMoviesErr) {
    errors.watchMoviesUrl = watchMoviesErr;
  }
  if (settings.supportEmail.trim().length > LIMITS.emailMax) {
    errors.supportEmail = `Email must be ${LIMITS.emailMax} characters or fewer.`;
  }
  return errors;
}

export function validateAdsSettings(
  ads: Omit<AdsSettings, 'updatedAt' | 'updatedBy'>
): Record<string, string> {
  const errors: Record<string, string> = {};
  const zoneId = ads.monetagZoneId.trim();
  if (!MONETAG_ZONE_ID_REGEX.test(zoneId)) {
    errors.monetagZoneId = 'Zone ID must contain 1 to 20 digits only (e.g., 329804).';
  }
  const adsterraUrl = ads.adsterraScriptUrl.trim();
  if (adsterraUrl && !isStrictHttpsUrl(adsterraUrl)) {
    errors.adsterraScriptUrl = 'Enter a valid HTTPS script URL or leave blank.';
  }
  const smartlink = ads.adsterra?.smartlinkUrl?.trim() ?? '';
  if (smartlink && !isStrictHttpsUrl(smartlink)) {
    errors.smartlinkUrl = 'Smartlink must be a valid HTTPS URL.';
  }
  if (ads.adsterra?.placements.smartlink.enabled && !smartlink) {
    errors.smartlinkUrl = 'Enter a valid HTTPS Smartlink URL before enabling Smartlink.';
  }
  return errors;
}

export function slugifyVersionId(platform: string, versionNumber: string): string {
  const cleanVer = versionNumber
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const rand = Math.random().toString(36).slice(2, 8);
  const id = `${platform}-${cleanVer || 'rel'}-${rand}`;
  return id.slice(0, LIMITS.idMax);
}

export function normalizeVersionDisplay(v: string): string {
  const trimmed = v.trim();
  if (!trimmed) return '';
  return trimmed.startsWith('v') || trimmed.startsWith('V') ? `v${trimmed.slice(1)}` : `v${trimmed}`;
}

export function formatReleaseDate(ts: { toDate: () => Date } | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    return ts.toDate().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function compareVersionsDesc(a: string, b: string): number {
  const parse = (s: string) =>
    s
      .replace(/^[vV]/, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const max = Math.max(pa.length, pb.length);
  for (let i = 0; i < max; i++) {
    const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return b.localeCompare(a);
}
