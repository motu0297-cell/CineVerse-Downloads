import type { Timestamp } from 'firebase/firestore';

export type Platform = 'android' | 'windows';

export type PublicView = 'home' | 'android' | 'windows' | 'admin' | 'notFound';

export type AdminTab =
  | 'dashboard'
  | 'android'
  | 'windows'
  | 'add'
  | 'all'
  | 'ads'
  | 'settings';

export interface AppVersion {
  id: string;
  platform: Platform;
  appName: string;
  versionNumber: string;
  downloadUrl: string;
  logoUrl: string;
  description: string;
  fileSize: string;
  releaseNotes: string;
  isLatest: boolean;
  isPublished: boolean;
  authorId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AppVersionInput {
  id?: string;
  platform: Platform;
  appName: string;
  versionNumber: string;
  downloadUrl: string;
  logoUrl: string;
  description: string;
  fileSize: string;
  releaseNotes: string;
  isLatest: boolean;
  isPublished: boolean;
}

export interface SiteSettings {
  tagline: string;
  announcement: string;
  defaultLogoUrl: string;
  telegramUrl: string;
  discordUrl: string;
  youtubeUrl: string;
  websiteUrl: string;
  watchMoviesUrl: string;
  supportEmail: string;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export type AdNetworkId = 'monetag' | 'adsterra';

export type AdSlotLocation =
  | 'header'
  | 'homepage'
  | 'between'
  | 'details'
  | 'sidebar'
  | 'mobile'
  | 'footer';

export type AdsterraPlacementId =
  | 'popunder'
  | 'nativeBanner'
  | 'smartlink'
  | 'socialBar'
  | 'banner468x60'
  | 'banner300x250'
  | 'banner160x300'
  | 'banner160x600'
  | 'banner320x50'
  | 'banner728x90';

export interface AdsterraPlacementSettings {
  enabled: boolean;
  location: AdSlotLocation;
  desktop: boolean;
  mobile: boolean;
  frequencyMinutes: number;
}

export interface AdsterraConfig {
  smartlinkUrl: string;
  placements: Record<AdsterraPlacementId, AdsterraPlacementSettings>;
}

export interface AdsSettings {
  masterEnabled: boolean;
  monetagEnabled: boolean;
  monetagZoneId: string;
  adsterraEnabled: boolean;
  adsterraScriptUrl: string;
  adsterra?: AdsterraConfig;
  updatedAt: Timestamp | null;
  updatedBy: string;
}

export interface AdminRecord {
  uid: string;
  label: string;
  createdAt: Timestamp | null;
  addedBy: string;
}

export const DEFAULT_LOGO_ASSET =
  '/assets/aistudio/c68c1afb-863c-4b58-9aa4-1413ea427647_2b88e1f8.webp';
export const GLOBAL_BG_TEXTURE_ASSET =
  '/assets/aistudio/8f1d5570-c06b-4d50-af84-3f620ca3630a_48d08abf.webp';
export const HERO_BACKDROP_ASSET = GLOBAL_BG_TEXTURE_ASSET;
export const ANDROID_SHOWCASE_ASSET = '/src/assets/images/cineverse_android_showcase_1798673101550.jpg';
export const WINDOWS_SHOWCASE_ASSET = '/src/assets/images/cineverse_windows_showcase_1798673101773.jpg';

export const BOOTSTRAP_ADMIN_EMAIL = 'motu0297@gmail.com';
