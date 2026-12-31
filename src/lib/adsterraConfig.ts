import type { AdSlotLocation, AdsterraPlacementId } from '../types';

export const DEFAULT_ADSTERRA_SMARTLINK_URL =
  'https://directyp.org/4/194b2f7dd23449b6426d2073f3c6bd4f';

export interface AdsterraPlacementMeta {
  id: AdsterraPlacementId;
  label: string;
  shortLabel: string;
  kind: 'global' | 'native' | 'smartlink' | 'banner';
  description: string;
  scriptSrc?: string;
  containerId?: string;
  atOptionsKey?: string;
  width?: number;
  height?: number;
  defaultLocation?: AdSlotLocation;
  defaultDesktop: boolean;
  defaultMobile: boolean;
  supportsFrequency?: boolean;
}

export const ADSTERRA_PLACEMENTS: readonly AdsterraPlacementMeta[] = [
  {
    id: 'popunder',
    label: 'Popunder',
    shortLabel: 'Popunder',
    kind: 'global',
    description: 'Global popunder script loaded once per page on public routes.',
    scriptSrc: 'https://aarems.org/1/6b8d6ede6c70180f97b984b31e71d258',
    defaultDesktop: true,
    defaultMobile: true,
    supportsFrequency: true,
  },
  {
    id: 'nativeBanner',
    label: 'Native Banner',
    shortLabel: 'Native Banner',
    kind: 'native',
    description: 'Async native banner rendered inside its dedicated container.',
    scriptSrc: 'https://bancadeltempoidea.org/21/c6f30d5d76cca1ea166a8b85b6b32ec7',
    containerId: 'container-c6f30d5d76cca1ea166a8b85b6b32ec7',
    defaultLocation: 'between',
    defaultDesktop: true,
    defaultMobile: true,
  },
  {
    id: 'smartlink',
    label: 'Smartlink',
    shortLabel: 'Smartlink',
    kind: 'smartlink',
    description: 'Standard clickable sponsored link (never replaces Watch or Download buttons).',
    defaultLocation: 'homepage',
    defaultDesktop: true,
    defaultMobile: true,
  },
  {
    id: 'socialBar',
    label: 'Social Bar',
    shortLabel: 'Social Bar',
    kind: 'global',
    description: 'Floating social bar script loaded once per page on public routes.',
    scriptSrc: 'https://bancadeltempoidea.org/14/7ab4901022ace1d5c685ae3f575034bc',
    defaultDesktop: true,
    defaultMobile: true,
    supportsFrequency: true,
  },
  {
    id: 'banner468x60',
    label: 'Banner 468x60',
    shortLabel: '468x60',
    kind: 'banner',
    description: 'Standard horizontal iframe banner (468 × 60).',
    scriptSrc: 'https://bancadeltempoidea.org/22/b141a804fbef6038915df985c3704ae1',
    atOptionsKey: 'b141a804fbef6038915df985c3704ae1',
    width: 468,
    height: 60,
    defaultLocation: 'homepage',
    defaultDesktop: true,
    defaultMobile: false,
  },
  {
    id: 'banner300x250',
    label: 'Banner 300x250',
    shortLabel: '300x250',
    kind: 'banner',
    description: 'Medium rectangle iframe banner (300 × 250).',
    scriptSrc: 'https://bancadeltempoidea.org/22/c535a2cc8193b037a1508aa12ca00e46',
    atOptionsKey: 'c535a2cc8193b037a1508aa12ca00e46',
    width: 300,
    height: 250,
    defaultLocation: 'details',
    defaultDesktop: true,
    defaultMobile: true,
  },
  {
    id: 'banner160x300',
    label: 'Banner 160x300',
    shortLabel: '160x300',
    kind: 'banner',
    description: 'Compact vertical skyscraper banner (160 × 300).',
    scriptSrc: 'https://bancadeltempoidea.org/22/60743ddf29967c5c1aa31f7068254abc',
    atOptionsKey: '60743ddf29967c5c1aa31f7068254abc',
    width: 160,
    height: 300,
    defaultLocation: 'sidebar',
    defaultDesktop: true,
    defaultMobile: false,
  },
  {
    id: 'banner160x600',
    label: 'Banner 160x600',
    shortLabel: '160x600',
    kind: 'banner',
    description: 'Wide skyscraper sidebar banner (160 × 600).',
    scriptSrc: 'https://bancadeltempoidea.org/22/798d3be4d34a85f06c6c3c438d4213cb',
    atOptionsKey: '798d3be4d34a85f06c6c3c438d4213cb',
    width: 160,
    height: 600,
    defaultLocation: 'sidebar',
    defaultDesktop: true,
    defaultMobile: false,
  },
  {
    id: 'banner320x50',
    label: 'Banner 320x50',
    shortLabel: '320x50',
    kind: 'banner',
    description: 'Compact mobile leaderboard banner (320 × 50).',
    scriptSrc: 'https://bancadeltempoidea.org/22/5f6b0caf48f3fd722f43a77ee9229359',
    atOptionsKey: '5f6b0caf48f3fd722f43a77ee9229359',
    width: 320,
    height: 50,
    defaultLocation: 'mobile',
    defaultDesktop: false,
    defaultMobile: true,
  },
  {
    id: 'banner728x90',
    label: 'Banner 728x90',
    shortLabel: '728x90',
    kind: 'banner',
    description: 'Leaderboard desktop iframe banner (728 × 90).',
    scriptSrc: 'https://bancadeltempoidea.org/22/b44c3c9ebac3b5f0b87a87713c8ef22c',
    atOptionsKey: 'b44c3c9ebac3b5f0b87a87713c8ef22c',
    width: 728,
    height: 90,
    defaultLocation: 'header',
    defaultDesktop: true,
    defaultMobile: false,
  },
] as const;

export const AD_PLACEMENT_LOCATIONS: readonly {
  id: AdSlotLocation;
  label: string;
}[] = [
  { id: 'header', label: 'Header area' },
  { id: 'homepage', label: 'Homepage' },
  { id: 'between', label: 'Between content sections' },
  { id: 'details', label: 'Movie / release details page' },
  { id: 'sidebar', label: 'Desktop sidebar' },
  { id: 'mobile', label: 'Mobile-friendly banner area' },
  { id: 'footer', label: 'Footer area' },
] as const;

export const FREQUENCY_OPTIONS: readonly {
  minutes: number;
  label: string;
}[] = [
  { minutes: 0, label: 'Every page load (provider default)' },
  { minutes: 5, label: 'Once every 5 minutes' },
  { minutes: 15, label: 'Once every 15 minutes' },
  { minutes: 30, label: 'Once every 30 minutes' },
  { minutes: 60, label: 'Once per hour' },
  { minutes: 360, label: 'Once every 6 hours' },
  { minutes: 1440, label: 'Once every 24 hours' },
] as const;

export function getPlacementMeta(id: AdsterraPlacementId): AdsterraPlacementMeta {
  return ADSTERRA_PLACEMENTS.find((p) => p.id === id)!;
}
