import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { AndroidIcon, AppLogo, WindowsIcon } from '../BrandIcons';
import {
  deleteVersion,
  setVersionAsLatest,
  toggleVersionPublished,
} from '../../lib/versionsService';
import {
  formatReadableError,
  formatReleaseDate,
  normalizeVersionDisplay,
} from '../../lib/validation';
import type { AppVersion, Platform } from '../../types';

interface VersionTableProps {
  versions: AppVersion[];
  lockedPlatform?: Platform;
  defaultLogoUrl: string;
  onEdit: (version: AppVersion) => void;
  onAddNew: (platform?: Platform) => void;
  onFeedback: (message: string, isError?: boolean) => void;
}

export function VersionTable({
  versions,
  lockedPlatform,
  defaultLogoUrl,
  onEdit,
  onAddNew,
  onFeedback,
}: VersionTableProps) {
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>(
    lockedPlatform ?? 'all'
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AppVersion | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return versions.filter((v) => {
      if (lockedPlatform && v.platform !== lockedPlatform) return false;
      if (!lockedPlatform && platformFilter !== 'all' && v.platform !== platformFilter) {
        return false;
      }
      if (!q) return true;
      return (
        v.appName.toLowerCase().includes(q) ||
        v.versionNumber.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.platform.toLowerCase().includes(q)
      );
    });
  }, [versions, search, platformFilter, lockedPlatform]);

  const handleCopy = async (v: AppVersion) => {
    try {
      await navigator.clipboard.writeText(v.downloadUrl);
      setCopiedId(v.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onFeedback('Could not copy URL automatically.', true);
    }
  };

  const handleSetLatest = async (v: AppVersion) => {
    setBusyId(v.id);
    try {
      await setVersionAsLatest(v);
      onFeedback(
        `${normalizeVersionDisplay(v.versionNumber)} is now the latest ${
          v.platform === 'android' ? 'Android' : 'Windows'
        } release.`
      );
    } catch (err) {
      onFeedback(formatReadableError(err, 'Failed to update latest release.'), true);
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePublished = async (v: AppVersion) => {
    setBusyId(v.id);
    try {
      await toggleVersionPublished(v, !v.isPublished);
      onFeedback(
        `${normalizeVersionDisplay(v.versionNumber)} ${
          !v.isPublished ? 'published to the public portal.' : 'moved to Draft.'
        }`
      );
    } catch (err) {
      onFeedback(formatReadableError(err, 'Failed to update status.'), true);
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setBusyId(target.id);
    try {
      await deleteVersion(target);
      onFeedback(
        `Deleted ${target.appName} ${normalizeVersionDisplay(target.versionNumber)}.`
      );
    } catch (err) {
      onFeedback(formatReadableError(err, 'Failed to delete version.'), true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search app, version, or notes…"
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
          </div>

          {!lockedPlatform && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.09] self-start sm:self-auto">
              {(['all', 'android', 'windows'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPlatformFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    platformFilter === tab
                      ? 'bg-white/[0.12] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onAddNew(lockedPlatform)}
          className="cta-glow inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          Add {lockedPlatform ? (lockedPlatform === 'android' ? 'Android' : 'Windows') : 'New'} Version
        </button>
      </div>

      {/* Table / Mobile Card Container */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-base font-semibold text-white">No versions match this view</p>
            <p className="mt-1.5 text-sm text-slate-300">
              {versions.length === 0
                ? 'Add your first release with a verified MediaFire download link.'
                : 'Try adjusting your search or platform filter.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile stacked cards (no horizontal scroll) */}
            <div className="md:hidden divide-y divide-purple-300/12">
              {filtered.map((v) => {
                const busy = busyId === v.id;
                const displayVer = normalizeVersionDisplay(v.versionNumber);
                return (
                  <div key={`m-${v.platform}-${v.id}`} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AppLogo
                          src={v.logoUrl || defaultLogoUrl}
                          fallbackSrc={defaultLogoUrl}
                          alt={v.appName}
                          sizeClass="w-11 h-11"
                          className="rounded-lg border-purple-300/20"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {v.appName}
                          </p>
                          <p className="text-xs text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-purple-200 font-medium tabular-nums">
                              {displayVer}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="capitalize">{v.platform}</span>
                            <span className="text-slate-600">·</span>
                            <span className={v.isLatest ? 'text-purple-300 font-semibold' : 'text-slate-400'}>
                              {v.isLatest ? 'Latest' : 'Older'}
                            </span>
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          v.isPublished ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {v.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-blue-300">
                      <a
                        href={v.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono truncate flex-1"
                      >
                        {v.downloadUrl.replace(/^https?:\/\//, '')}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy(v)}
                        aria-label="Copy link"
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white/[0.05] text-slate-200 shrink-0"
                      >
                        {copiedId === v.id ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {!v.isLatest && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSetLatest(v)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-purple-200 border border-purple-400/30 bg-purple-500/15 inline-flex items-center gap-1.5 disabled:opacity-40"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Set Latest
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleTogglePublished(v)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-200 border border-white/15 bg-white/[0.05] inline-flex items-center gap-1.5 disabled:opacity-40"
                      >
                        {v.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {v.isPublished ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onEdit(v)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-200 border border-blue-400/30 bg-blue-500/12 inline-flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setPendingDelete(v)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-200 border border-rose-400/30 bg-rose-500/12 inline-flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-purple-300/15 text-xs font-semibold text-slate-300">
                    <th className="py-3.5 px-4">Application</th>
                    <th className="py-3.5 px-3">Platform</th>
                    <th className="py-3.5 px-3">Version</th>
                    <th className="py-3.5 px-3">MediaFire Link</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 px-3">Added</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-300/10 text-sm">
                  {filtered.map((v) => {
                    const busy = busyId === v.id;
                    const displayVer = normalizeVersionDisplay(v.versionNumber);
                    return (
                      <tr
                        key={`${v.platform}-${v.id}`}
                        className="hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-[190px]">
                            <AppLogo
                              src={v.logoUrl || defaultLogoUrl}
                              fallbackSrc={defaultLogoUrl}
                              alt={v.appName}
                              sizeClass="w-9 h-9"
                              className="rounded-lg border-purple-300/20"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-white truncate max-w-[200px]">
                                {v.appName}
                              </p>
                              {v.fileSize && (
                                <p className="text-xs text-slate-400 font-mono tabular-nums">
                                  {v.fileSize}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-slate-200 text-xs font-medium">
                            {v.platform === 'android' ? (
                              <AndroidIcon className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <WindowsIcon className="w-3 h-3 shrink-0" />
                            )}
                            {v.platform === 'android' ? 'Android' : 'Windows'}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="font-mono tabular-nums font-semibold text-white">
                              {displayVer}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                v.isLatest ? 'text-purple-300' : 'text-slate-400'
                              }`}
                            >
                              {v.isLatest ? 'Latest' : 'Older Version'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-1.5 max-w-[210px]">
                            <a
                              href={v.downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-xs text-purple-200 hover:text-purple-100 truncate"
                              title={v.downloadUrl}
                            >
                              {v.downloadUrl.replace(/^https?:\/\//, '')}
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopy(v)}
                              aria-label="Copy download link"
                              title="Copy download link"
                              className="p-1 rounded text-slate-300 hover:text-white cursor-pointer shrink-0"
                            >
                              {copiedId === v.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <a
                              href={v.downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Open MediaFire link"
                              title="Open MediaFire link"
                              className="p-1 rounded text-slate-300 hover:text-white shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              v.isPublished ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {v.isPublished ? 'Published' : 'Draft'}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-xs text-slate-300 tabular-nums">
                          {formatReleaseDate(v.createdAt)}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {!v.isLatest && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSetLatest(v)}
                                title="Set as Latest"
                                className="p-2 rounded-lg text-slate-300 hover:text-purple-300 hover:bg-purple-500/15 transition-colors cursor-pointer disabled:opacity-40"
                              >
                                <Star className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTogglePublished(v)}
                              title={v.isPublished ? 'Unpublish (move to Draft)' : 'Publish'}
                              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-40"
                            >
                              {v.isPublished ? (
                                <Eye className="w-4 h-4" />
                              ) : (
                                <EyeOff className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onEdit(v)}
                              title="Edit Version"
                              className="p-2 rounded-lg text-slate-300 hover:text-blue-300 hover:bg-blue-500/15 transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setPendingDelete(v)}
                              title="Delete Version"
                              className="p-2 rounded-lg text-slate-300 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer disabled:opacity-40"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="glass-panel max-w-md w-full rounded-2xl p-6">
            <h3
              id="delete-dialog-title"
              className="text-lg font-semibold text-white"
            >
              Delete release permanently?
            </h3>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              This will remove{' '}
              <span className="font-semibold text-white">
                {pendingDelete.appName} {normalizeVersionDisplay(pendingDelete.versionNumber)}
              </span>{' '}
              ({pendingDelete.platform === 'android' ? 'Android' : 'Windows'}) from Cloud Firestore.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 border border-white/12 bg-white/[0.04] hover:bg-white/[0.08] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 transition-colors cursor-pointer"
              >
                Delete Version
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
