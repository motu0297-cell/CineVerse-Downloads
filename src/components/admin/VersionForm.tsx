import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Loader2, RotateCcw, Upload, X } from 'lucide-react';
import { AndroidIcon, AppLogo, WindowsIcon } from '../BrandIcons';
import { saveVersion, uploadAppLogo } from '../../lib/versionsService';
import { LIMITS, validateVersionInput } from '../../lib/validation';
import type { AppVersion, Platform } from '../../types';

interface VersionFormProps {
  initialPlatform?: Platform;
  editingVersion?: AppVersion | null;
  defaultLogoUrl: string;
  onSaved: (version: AppVersion, wasEdit: boolean) => void;
  onCancel?: () => void;
}

export function VersionForm({
  initialPlatform = 'android',
  editingVersion = null,
  defaultLogoUrl,
  onSaved,
  onCancel,
}: VersionFormProps) {
  const isEditing = Boolean(editingVersion);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [platform, setPlatform] = useState<Platform>(
    editingVersion?.platform ?? initialPlatform
  );
  const [appName, setAppName] = useState(
    editingVersion?.appName ??
      (initialPlatform === 'windows' ? 'CineVerse Movies Windows' : 'CineVerse Movies')
  );
  const [versionNumber, setVersionNumber] = useState(
    editingVersion?.versionNumber ?? ''
  );
  const [downloadUrl, setDownloadUrl] = useState(
    editingVersion?.downloadUrl ?? ''
  );
  const [fileSize, setFileSize] = useState(editingVersion?.fileSize ?? '');
  const [description, setDescription] = useState(
    editingVersion?.description ?? ''
  );
  const [releaseNotes, setReleaseNotes] = useState(
    editingVersion?.releaseNotes ?? ''
  );
  const [logoUrl, setLogoUrl] = useState(editingVersion?.logoUrl ?? '');
  const [isPublished, setIsPublished] = useState(
    editingVersion ? editingVersion.isPublished : true
  );
  const [isLatest, setIsLatest] = useState(
    editingVersion ? editingVersion.isLatest : true
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoStatus, setLogoStatus] = useState('');

  useEffect(() => {
    if (editingVersion) {
      setPlatform(editingVersion.platform);
      setAppName(editingVersion.appName);
      setVersionNumber(editingVersion.versionNumber);
      setDownloadUrl(editingVersion.downloadUrl);
      setFileSize(editingVersion.fileSize);
      setDescription(editingVersion.description);
      setReleaseNotes(editingVersion.releaseNotes);
      setLogoUrl(editingVersion.logoUrl);
      setIsPublished(editingVersion.isPublished);
      setIsLatest(editingVersion.isLatest);
      setErrors({});
      setSubmitError('');
      setLogoStatus('');
    }
  }, [editingVersion]);

  const handlePlatformSwitch = (next: Platform) => {
    if (isEditing) return;
    setPlatform(next);
    if (
      appName === 'CineVerse Movies' ||
      appName === 'CineVerse Movies Windows' ||
      appName === 'CineVerse Movies Android'
    ) {
      setAppName(
        next === 'windows' ? 'CineVerse Movies Windows' : 'CineVerse Movies'
      );
    }
  };

  const handleLogoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoStatus('');
    setUploadingLogo(true);
    try {
      const url = await uploadAppLogo(file, platform);
      setLogoUrl(url);
      setLogoStatus('Custom logo uploaded to Firebase Storage.');
      setErrors((prev) => ({ ...prev, logoUrl: '' }));
    } catch (err) {
      setLogoStatus(
        err instanceof Error
          ? `${err.message} You can also paste a direct https:// image URL or use the original CineVerse logo.`
          : 'Upload failed. Paste a direct https:// image URL or use the original CineVerse logo.'
      );
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const input = {
      platform,
      appName,
      versionNumber,
      downloadUrl,
      logoUrl,
      description,
      fileSize,
      releaseNotes,
      isLatest,
      isPublished,
    };

    const validationErrors = validateVersionInput(input);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const saved = await saveVersion(input, editingVersion);
      onSaved(saved, isEditing);
      if (!isEditing) {
        setVersionNumber('');
        setDownloadUrl('');
        setFileSize('');
        setDescription('');
        setReleaseNotes('');
        setLogoUrl('');
        setIsPublished(true);
        setIsLatest(true);
        setLogoStatus('');
      }
    } catch (err) {
      let message = 'Failed to save version.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          message = parsed?.error || err.message;
        } catch {
          message = err.message;
        }
      }
      setSubmitError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {isEditing
              ? `Edit ${editingVersion?.platform === 'android' ? 'Android' : 'Windows'} Release`
              : 'Add New Version'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Marking a release as Latest automatically switches any previous latest build on that same platform to Older Version.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 border border-white/12 bg-white/[0.04] hover:bg-white/[0.08] cursor-pointer self-start sm:self-auto"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
        )}
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {submitError}
        </div>
      )}

      {/* Platform Selector */}
      <div>
        <label className="block text-sm font-medium text-slate-200 mb-2">
          Platform Selection
        </label>
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <button
            type="button"
            disabled={isEditing && platform !== 'android'}
            onClick={() => handlePlatformSwitch('android')}
            className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
              platform === 'android'
                ? 'border-[#3DDC84]/60 bg-[#3DDC84]/12 text-white'
                : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
            } ${isEditing && platform !== 'android' ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <AndroidIcon className="w-4 h-4 shrink-0" />
            Android
          </button>
          <button
            type="button"
            disabled={isEditing && platform !== 'windows'}
            onClick={() => handlePlatformSwitch('windows')}
            className={`flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
              platform === 'windows'
                ? 'border-[#00A4EF]/60 bg-[#00A4EF]/12 text-white'
                : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
            } ${isEditing && platform !== 'windows' ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <WindowsIcon className="w-3.5 h-3.5 shrink-0" />
            Windows
          </button>
        </div>
        {isEditing && (
          <p className="mt-1.5 text-xs text-slate-500">
            Platform is locked after creation to keep Android and Windows histories completely separated.
          </p>
        )}
      </div>

      {/* App Name & Version Number */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
        <div className="sm:col-span-6">
          <label
            htmlFor="cv-app-name"
            className="block text-sm font-medium text-slate-200 mb-1.5"
          >
            Application Name
          </label>
          <input
            id="cv-app-name"
            type="text"
            value={appName}
            maxLength={LIMITS.appNameMax}
            onChange={(e) => setAppName(e.target.value)}
            placeholder="CineVerse Movies"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
          {errors.appName && (
            <p className="mt-1.5 text-xs text-rose-400">{errors.appName}</p>
          )}
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="cv-version-num"
            className="block text-sm font-medium text-slate-200 mb-1.5"
          >
            Version Number
          </label>
          <input
            id="cv-version-num"
            type="text"
            value={versionNumber}
            maxLength={LIMITS.versionMax}
            onChange={(e) => setVersionNumber(e.target.value)}
            placeholder="v0.2"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm font-mono tabular-nums text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
          {errors.versionNumber && (
            <p className="mt-1.5 text-xs text-rose-400">{errors.versionNumber}</p>
          )}
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="cv-file-size"
            className="block text-sm font-medium text-slate-200 mb-1.5"
          >
            File Size <span className="text-slate-500 font-normal">(optional)</span>
          </label>
          <input
            id="cv-file-size"
            type="text"
            value={fileSize}
            maxLength={LIMITS.fileSizeMax}
            onChange={(e) => setFileSize(e.target.value)}
            placeholder="42 MB"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm font-mono tabular-nums text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
          {errors.fileSize && (
            <p className="mt-1.5 text-xs text-rose-400">{errors.fileSize}</p>
          )}
        </div>
      </div>

      {/* MediaFire Download URL */}
      <div>
        <label
          htmlFor="cv-download-url"
          className="block text-sm font-medium text-slate-200 mb-1.5"
        >
          MediaFire Download URL
        </label>
        <input
          id="cv-download-url"
          type="url"
          value={downloadUrl}
          maxLength={LIMITS.urlMax}
          onChange={(e) => setDownloadUrl(e.target.value)}
          placeholder="https://www.mediafire.com/file/..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
        />
        {errors.downloadUrl ? (
          <p className="mt-1.5 text-xs text-rose-400">{errors.downloadUrl}</p>
        ) : (
          <p className="mt-1.5 text-xs text-slate-500">
            Must be a valid https:// mediafire.com download link.
          </p>
        )}
      </div>

      {/* Description */}
      <div>
        <label
          htmlFor="cv-description"
          className="block text-sm font-medium text-slate-200 mb-1.5"
        >
          Release Description
        </label>
        <textarea
          id="cv-description"
          rows={3}
          value={description}
          maxLength={LIMITS.descriptionMax}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Summarize what makes this release ready for users."
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-y"
        />
        {errors.description && (
          <p className="mt-1.5 text-xs text-rose-400">{errors.description}</p>
        )}
      </div>

      {/* Release Notes */}
      <div>
        <label
          htmlFor="cv-release-notes"
          className="block text-sm font-medium text-slate-200 mb-1.5"
        >
          Detailed Release Notes <span className="text-slate-500 font-normal">(optional)</span>
        </label>
        <textarea
          id="cv-release-notes"
          rows={3}
          value={releaseNotes}
          maxLength={LIMITS.releaseNotesMax}
          onChange={(e) => setReleaseNotes(e.target.value)}
          placeholder="- Improved playback stability&#10;- Faster subtitle loading"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-y"
        />
        {errors.releaseNotes && (
          <p className="mt-1.5 text-xs text-rose-400">{errors.releaseNotes}</p>
        )}
      </div>

      {/* Application Logo */}
      <div className="space-y-3">
        <label className="block text-sm font-medium text-slate-200">
          Application Logo
        </label>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <AppLogo
            src={logoUrl || defaultLogoUrl}
            fallbackSrc={defaultLogoUrl}
            alt="Logo preview"
            sizeClass="w-16 h-16"
            className="rounded-xl border-white/15"
          />

          <div className="flex-1 space-y-2.5 min-w-0">
            <input
              type="text"
              value={logoUrl}
              maxLength={LIMITS.logoMax}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="Leave blank to use original CineVerse logo, or enter https:// URL"
              className="w-full px-3.5 py-2 rounded-xl bg-[#070b1a] border border-white/12 text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 border border-white/12 bg-white/[0.04] hover:bg-white/[0.09] cursor-pointer disabled:opacity-60"
              >
                {uploadingLogo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                Upload Logo Image
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoUrl('');
                  setLogoStatus('Using default CineVerse Movies logo.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 border border-white/10 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Use Original Logo
              </button>
            </div>
            {errors.logoUrl && (
              <p className="text-xs text-rose-400">{errors.logoUrl}</p>
            )}
            {logoStatus && (
              <p className="text-xs text-slate-400">{logoStatus}</p>
            )}
          </div>
        </div>
      </div>

      {/* Status & Latest Release Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.08]">
        <div>
          <span className="block text-sm font-medium text-slate-200 mb-2">
            Release Status
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPublished(true)}
              className={`flex-1 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                isPublished
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
              }`}
            >
              Published
            </button>
            <button
              type="button"
              onClick={() => setIsPublished(false)}
              className={`flex-1 px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                !isPublished
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                  : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
              }`}
            >
              Draft
            </button>
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-200 mb-2">
            Latest Release
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={isLatest}
            onClick={() => setIsLatest((prev) => !prev)}
            className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
              isLatest
                ? 'border-violet-400/60 bg-violet-500/15 text-white'
                : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
            }`}
          >
            <span>{isLatest ? 'Marked as Latest' : 'Older Version'}</span>
            <span
              className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                isLatest
                  ? 'bg-violet-500 border-violet-400 text-white'
                  : 'border-white/20'
              }`}
            >
              {isLatest && <Check className="w-3.5 h-3.5" />}
            </span>
          </button>
        </div>
      </div>

      {/* Prominent Save Button */}
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-end gap-3">
        <button
          type="submit"
          disabled={saving || uploadingLogo}
          className="cta-glow w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving Version…
            </>
          ) : (
            <span>{isEditing ? 'Update Version' : 'Save Version'}</span>
          )}
        </button>
      </div>
    </form>
  );
}
