import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from './firebase';
import {
  compareVersionsDesc,
  LIMITS,
  slugifyVersionId,
  VERSION_ID_REGEX,
} from './validation';
import {
  ADSTERRA_PLACEMENTS,
  DEFAULT_ADSTERRA_SMARTLINK_URL,
} from './adsterraConfig';
import {
  DEFAULT_LOGO_ASSET,
  type AdminRecord,
  type AdsSettings,
  type AdsterraConfig,
  type AdsterraPlacementId,
  type AdsterraPlacementSettings,
  type AppVersion,
  type AppVersionInput,
  type Platform,
  type SiteSettings,
} from '../types';

export const DEFAULT_SITE_SETTINGS: Omit<SiteSettings, 'updatedAt' | 'updatedBy'> = {
  tagline: 'Your Entertainment, One Click Away.',
  announcement: '',
  defaultLogoUrl: DEFAULT_LOGO_ASSET,
  telegramUrl: '',
  discordUrl: '',
  youtubeUrl: '',
  websiteUrl: '',
  watchMoviesUrl: '',
  supportEmail: '',
};

export function createDefaultAdsterraConfig(): AdsterraConfig {
  const placements = {} as Record<AdsterraPlacementId, AdsterraPlacementSettings>;
  for (const meta of ADSTERRA_PLACEMENTS) {
    placements[meta.id] = {
      enabled: false,
      location: meta.defaultLocation ?? 'homepage',
      desktop: meta.defaultDesktop,
      mobile: meta.defaultMobile,
      frequencyMinutes: 0,
    };
  }
  return {
    smartlinkUrl: DEFAULT_ADSTERRA_SMARTLINK_URL,
    placements,
  };
}

export const DEFAULT_ADS_SETTINGS: Omit<AdsSettings, 'updatedAt' | 'updatedBy'> = {
  masterEnabled: true,
  monetagEnabled: true,
  monetagZoneId: '329804',
  adsterraEnabled: false,
  adsterraScriptUrl: '',
  adsterra: createDefaultAdsterraConfig(),
};

function sortVersions(list: AppVersion[]): AppVersion[] {
  return [...list].sort((a, b) => {
    if (a.isLatest !== b.isLatest) return a.isLatest ? -1 : 1;
    const verCmp = compareVersionsDesc(a.versionNumber, b.versionNumber);
    if (verCmp !== 0) return verCmp;
    const aTime = a.createdAt?.toMillis?.() ?? 0;
    const bTime = b.createdAt?.toMillis?.() ?? 0;
    return bTime - aTime;
  });
}

function versionsCollectionPath(platform: Platform): string {
  return `applications/${platform}/versions`;
}

/**
 * Subscribe to published versions for a single platform (safe for public visitors).
 * Enforces where('isPublished', '==', true) to satisfy Firestore list rules.
 */
export function subscribePublishedVersions(
  platform: Platform,
  onData: (versions: AppVersion[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = versionsCollectionPath(platform);
  const q = query(
    collection(db, path),
    where('isPublished', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as AppVersion);
      onData(sortVersions(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

/**
 * Subscribe to ALL versions (published + drafts) for an authenticated administrator.
 */
export function subscribeAllPlatformVersions(
  platform: Platform,
  onData: (versions: AppVersion[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = versionsCollectionPath(platform);
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as AppVersion);
      onData(sortVersions(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

/**
 * Create a new version or update an existing version.
 * Atomically clears isLatest on every other version of the SAME platform when input.isLatest is true.
 */
export async function saveVersion(
  input: AppVersionInput,
  existingRecord?: AppVersion | null
): Promise<AppVersion> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('You must be signed in as an administrator to save releases.');
  }

  const platform = input.platform;
  const path = versionsCollectionPath(platform);
  const versionId =
    existingRecord?.id ?? input.id ?? slugifyVersionId(platform, input.versionNumber);

  if (!VERSION_ID_REGEX.test(versionId)) {
    throw new Error('Invalid version identifier.');
  }

  const batch = writeBatch(db);
  const targetRef = doc(db, path, versionId);

  // Atomically demote any existing "latest" version on this platform only
  if (input.isLatest) {
    try {
      const existingSnap = await getDocs(
        query(
          collection(db, path),
          where('isLatest', '==', true),
          limit(50)
        )
      );
      for (const docSnap of existingSnap.docs) {
        if (docSnap.id !== versionId) {
          batch.update(docSnap.ref, {
            isLatest: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  const sanitizedLogo = input.logoUrl.trim();
  const payload = {
    id: versionId,
    platform,
    appName: input.appName.trim().slice(0, LIMITS.appNameMax),
    versionNumber: input.versionNumber.trim().slice(0, LIMITS.versionMax),
    downloadUrl: input.downloadUrl.trim().slice(0, LIMITS.urlMax),
    logoUrl: sanitizedLogo.slice(0, LIMITS.logoMax),
    description: input.description.trim().slice(0, LIMITS.descriptionMax),
    fileSize: input.fileSize.trim().slice(0, LIMITS.fileSizeMax),
    releaseNotes: input.releaseNotes.trim().slice(0, LIMITS.releaseNotesMax),
    isLatest: Boolean(input.isLatest),
    isPublished: Boolean(input.isPublished),
    authorId: existingRecord ? existingRecord.authorId : uid,
    createdAt: existingRecord ? existingRecord.createdAt : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingRecord) {
      batch.update(targetRef, {
        appName: payload.appName,
        versionNumber: payload.versionNumber,
        downloadUrl: payload.downloadUrl,
        logoUrl: payload.logoUrl,
        description: payload.description,
        fileSize: payload.fileSize,
        releaseNotes: payload.releaseNotes,
        isLatest: payload.isLatest,
        isPublished: payload.isPublished,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(targetRef, payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      existingRecord ? OperationType.UPDATE : OperationType.CREATE,
      `${path}/${versionId}`
    );
  }

  return {
    ...payload,
    createdAt: existingRecord?.createdAt ?? null,
    updatedAt: null,
  };
}

/**
 * Promote one release to Latest on its platform and demote all others atomically.
 */
export async function setVersionAsLatest(version: AppVersion): Promise<void> {
  const path = versionsCollectionPath(version.platform);
  const batch = writeBatch(db);
  try {
    const existingSnap = await getDocs(
      query(collection(db, path), where('isLatest', '==', true), limit(50))
    );
    for (const docSnap of existingSnap.docs) {
      if (docSnap.id !== version.id) {
        batch.update(docSnap.ref, {
          isLatest: false,
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.update(doc(db, path, version.id), {
      isLatest: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${version.id}`);
  }
}

/**
 * Toggle published status of a release.
 */
export async function toggleVersionPublished(
  version: AppVersion,
  nextPublished: boolean
): Promise<void> {
  const path = `${versionsCollectionPath(version.platform)}/${version.id}`;
  const batch = writeBatch(db);
  batch.update(doc(db, path), {
    isPublished: nextPublished,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Delete a release permanently.
 */
export async function deleteVersion(version: AppVersion): Promise<void> {
  const path = `${versionsCollectionPath(version.platform)}/${version.id}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Upload a custom application logo file to Firebase Storage and return its HTTPS URL.
 */
export async function uploadAppLogo(file: File, platform: Platform): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPG, WebP, or SVG image file.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Logo image must be 2 MB or smaller.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
  const storageRef = ref(storage, `logos/${platform}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

/**
 * Load public site settings (/settings/site).
 */
export function subscribeSiteSettings(
  onData: (settings: SiteSettings | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'site'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData(snap.data() as SiteSettings);
      }
    },
    (error) => {
      console.warn('Could not load site settings:', error.message);
      onData(null);
    }
  );
}

/**
 * Save site settings (/settings/site).
 */
export async function saveSiteSettings(
  input: Omit<SiteSettings, 'updatedAt' | 'updatedBy'>
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error(
      'Connect your authorized Google account at the top of the dashboard to save changes to Cloud Firestore.'
    );
  }
  const path = 'settings/site';
  try {
    await setDoc(doc(db, path), {
      tagline: input.tagline.trim().slice(0, LIMITS.taglineMax),
      announcement: input.announcement.trim().slice(0, LIMITS.announcementMax),
      defaultLogoUrl: input.defaultLogoUrl.trim().slice(0, LIMITS.logoMax),
      telegramUrl: input.telegramUrl.trim().slice(0, LIMITS.socialUrlMax),
      discordUrl: input.discordUrl.trim().slice(0, LIMITS.socialUrlMax),
      youtubeUrl: input.youtubeUrl.trim().slice(0, LIMITS.socialUrlMax),
      websiteUrl: input.websiteUrl.trim().slice(0, LIMITS.socialUrlMax),
      watchMoviesUrl: (input.watchMoviesUrl ?? '').trim().slice(0, LIMITS.urlMax),
      supportEmail: input.supportEmail.trim().slice(0, LIMITS.emailMax),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Save only the Watch Movies URL while preserving all other persisted site settings.
 */
export async function saveWatchMoviesUrl(
  watchMoviesUrl: string,
  currentSettings: SiteSettings | null
): Promise<void> {
  await saveSiteSettings({
    tagline: currentSettings?.tagline || DEFAULT_SITE_SETTINGS.tagline,
    announcement: currentSettings?.announcement ?? '',
    defaultLogoUrl:
      currentSettings?.defaultLogoUrl || DEFAULT_SITE_SETTINGS.defaultLogoUrl,
    telegramUrl: currentSettings?.telegramUrl ?? '',
    discordUrl: currentSettings?.discordUrl ?? '',
    youtubeUrl: currentSettings?.youtubeUrl ?? '',
    websiteUrl: currentSettings?.websiteUrl ?? '',
    watchMoviesUrl: watchMoviesUrl.trim(),
    supportEmail: currentSettings?.supportEmail ?? '',
  });
}

/**
 * Subscribe to Ads Management settings (/settings/ads).
 * Reports both the stored document (or null if unset) and whether initial Firestore resolution completed.
 */
export function subscribeAdsSettings(
  onData: (settings: AdsSettings | null, resolved: boolean) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'ads'),
    (snap) => {
      if (!snap.exists()) {
        onData(null, true);
      } else {
        onData(snap.data() as AdsSettings, true);
      }
    },
    (error) => {
      console.warn('Could not load ads settings:', error.message);
      onData(null, true);
    }
  );
}

/**
 * Save Ads Management settings (/settings/ads). Restricted to the website owner by Firestore rules.
 */
export async function saveAdsSettings(
  input: Omit<AdsSettings, 'updatedAt' | 'updatedBy'>
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error(
      'Connect the authorized website owner Google account at the top of the dashboard to save Ads Management settings.'
    );
  }
  const path = 'settings/ads';
  const fallbackAdsterra = createDefaultAdsterraConfig();
  const nextAdsterra: AdsterraConfig = {
    smartlinkUrl: (input.adsterra?.smartlinkUrl ?? fallbackAdsterra.smartlinkUrl)
      .trim()
      .slice(0, LIMITS.urlMax),
    placements: { ...fallbackAdsterra.placements, ...(input.adsterra?.placements ?? {}) },
  };
  try {
    await setDoc(doc(db, path), {
      masterEnabled: Boolean(input.masterEnabled),
      monetagEnabled: Boolean(input.monetagEnabled),
      monetagZoneId: input.monetagZoneId.trim(),
      adsterraEnabled: Boolean(input.adsterraEnabled),
      adsterraScriptUrl: input.adsterraScriptUrl.trim().slice(0, LIMITS.urlMax),
      adsterra: nextAdsterra,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Check if a signed-in user is registered in /admins/{uid}.
 */
export async function checkIsRegisteredAdmin(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * List registered admins for bootstrap admin management.
 */
export async function listAdmins(): Promise<AdminRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => d.data() as AdminRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function addAdminRecord(uid: string, label: string): Promise<void> {
  const addedBy = auth.currentUser?.uid;
  if (!addedBy) throw new Error('Authentication required.');
  const cleanUid = uid.trim();
  if (!VERSION_ID_REGEX.test(cleanUid)) {
    throw new Error('Admin UID can only contain letters, numbers, underscores, and hyphens.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, path), {
      uid: cleanUid,
      label: label.trim().slice(0, LIMITS.adminLabelMax),
      createdAt: serverTimestamp(),
      addedBy,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminRecord(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
