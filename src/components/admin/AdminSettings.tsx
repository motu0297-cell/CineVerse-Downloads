import { useEffect, useState, type FormEvent } from 'react';
import {
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  addAdminRecord,
  DEFAULT_SITE_SETTINGS,
  listAdmins,
  removeAdminRecord,
  saveSiteSettings,
  saveWatchMoviesUrl,
} from '../../lib/versionsService';
import {
  formatReadableError,
  LIMITS,
  validateSettingsInput,
  validateWatchMoviesUrl,
} from '../../lib/validation';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  type AdminRecord,
  type SiteSettings,
} from '../../types';

interface AdminSettingsProps {
  settings: SiteSettings | null;
  currentEmail: string;
  currentUid: string;
  isAuthorizedFirebaseAdmin: boolean;
  connectingFirebase: boolean;
  onConnectFirebase: () => Promise<void>;
  onFeedback: (message: string, isError?: boolean) => void;
}

export function AdminSettings({
  settings,
  currentEmail,
  currentUid,
  isAuthorizedFirebaseAdmin,
  connectingFirebase,
  onConnectFirebase,
  onFeedback,
}: AdminSettingsProps) {
  const isBootstrap =
    isAuthorizedFirebaseAdmin &&
    currentEmail.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  const savedWatchMoviesUrl = settings?.watchMoviesUrl?.trim() ?? '';
  const [watchMoviesInput, setWatchMoviesInput] = useState(savedWatchMoviesUrl);
  const [watchMoviesError, setWatchMoviesError] = useState('');
  const [savingWatchLink, setSavingWatchLink] = useState(false);

  const [form, setForm] = useState({
    tagline: settings?.tagline ?? DEFAULT_SITE_SETTINGS.tagline,
    announcement: settings?.announcement ?? '',
    defaultLogoUrl: settings?.defaultLogoUrl ?? DEFAULT_SITE_SETTINGS.defaultLogoUrl,
    telegramUrl: settings?.telegramUrl ?? '',
    discordUrl: settings?.discordUrl ?? '',
    youtubeUrl: settings?.youtubeUrl ?? '',
    websiteUrl: settings?.websiteUrl ?? '',
    watchMoviesUrl: settings?.watchMoviesUrl ?? '',
    supportEmail: settings?.supportEmail ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  useEffect(() => {
    if (settings) {
      const nextWatchUrl = settings.watchMoviesUrl ?? '';
      setWatchMoviesInput(nextWatchUrl);
      setForm({
        tagline: settings.tagline,
        announcement: settings.announcement,
        defaultLogoUrl: settings.defaultLogoUrl,
        telegramUrl: settings.telegramUrl,
        discordUrl: settings.discordUrl,
        youtubeUrl: settings.youtubeUrl,
        websiteUrl: settings.websiteUrl,
        watchMoviesUrl: nextWatchUrl,
        supportEmail: settings.supportEmail,
      });
    }
  }, [settings]);

  useEffect(() => {
    if (!isAuthorizedFirebaseAdmin) {
      setAdmins([]);
      return;
    }
    listAdmins()
      .then(setAdmins)
      .catch(() => {
        // Non-bootstrap admins may not have admin registry read entries
      });
  }, [isAuthorizedFirebaseAdmin]);

  const handleSaveWatchMoviesLink = async (e: FormEvent) => {
    e.preventDefault();
    setWatchMoviesError('');

    const validationErr = validateWatchMoviesUrl(watchMoviesInput, false);
    if (validationErr) {
      setWatchMoviesError(validationErr);
      return;
    }

    if (!isAuthorizedFirebaseAdmin) {
      setWatchMoviesError(
        'Connect your authorized Google account at the top of the dashboard to save changes to Cloud Firestore.'
      );
      return;
    }

    setSavingWatchLink(true);
    try {
      await saveWatchMoviesUrl(watchMoviesInput.trim(), settings);
      onFeedback('Watch Movies URL saved to Cloud Firestore.');
    } catch (err) {
      const msg = formatReadableError(err, 'Failed to save Watch Movies URL.');
      setWatchMoviesError(msg);
      onFeedback(msg, true);
    } finally {
      setSavingWatchLink(false);
    }
  };

  const handleClearWatchMoviesLink = async () => {
    if (!isAuthorizedFirebaseAdmin) {
      setWatchMoviesError(
        'Connect your authorized Google account at the top of the dashboard to save changes to Cloud Firestore.'
      );
      return;
    }
    setWatchMoviesError('');
    setSavingWatchLink(true);
    try {
      await saveWatchMoviesUrl('', settings);
      setWatchMoviesInput('');
      onFeedback('Watch Movies URL cleared.');
    } catch (err) {
      const msg = formatReadableError(err, 'Failed to clear Watch Movies URL.');
      setWatchMoviesError(msg);
      onFeedback(msg, true);
    } finally {
      setSavingWatchLink(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validateSettingsInput(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    if (!isAuthorizedFirebaseAdmin) {
      onFeedback(
        'Connect your authorized Google account at the top of the dashboard to save changes to Cloud Firestore.',
        true
      );
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await saveSiteSettings(form);
      onFeedback('Site settings updated successfully.');
    } catch (err) {
      onFeedback(formatReadableError(err, 'Failed to save settings.'), true);
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminLabel.trim()) {
      onFeedback('Enter both a Firebase User UID and a label.', true);
      return;
    }
    setAdminBusy(true);
    try {
      await addAdminRecord(newAdminUid, newAdminLabel);
      setNewAdminUid('');
      setNewAdminLabel('');
      setAdmins(await listAdmins());
      onFeedback('Administrator access granted.');
    } catch (err) {
      onFeedback(formatReadableError(err, 'Could not add administrator.'), true);
    } finally {
      setAdminBusy(false);
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    setAdminBusy(true);
    try {
      await removeAdminRecord(uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== uid));
      onFeedback('Administrator removed.');
    } catch (err) {
      onFeedback(formatReadableError(err, 'Could not remove administrator.'), true);
    } finally {
      setAdminBusy(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      {/* Dedicated Watch Movies Link Management Card */}
      <form
        onSubmit={handleSaveWatchMoviesLink}
        className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="border-b border-white/[0.08] pb-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center shrink-0">
            <Link2 className="w-5 h-5 text-[#c084fc]" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              Watch Movies Link Management
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Configure the destination opened when visitors click the Watch Movies button on the homepage.
            </p>
          </div>
        </div>

        {/* Currently Saved URL Display */}
        <div className="rounded-xl bg-[#070b1a]/80 border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.06em] font-semibold text-slate-400">
              Currently Saved URL
            </p>
            {savedWatchMoviesUrl ? (
              <p className="mt-1 text-xs sm:text-sm font-mono text-emerald-300 break-all">
                {savedWatchMoviesUrl}
              </p>
            ) : (
              <p className="mt-1 text-xs sm:text-sm text-slate-400">
                No Watch Movies URL configured yet.
              </p>
            )}
          </div>
          {savedWatchMoviesUrl && (
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={savedWatchMoviesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-white/[0.08] border border-white/15 hover:bg-white/[0.14] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open
              </a>
              <button
                type="button"
                disabled={savingWatchLink}
                onClick={handleClearWatchMoviesLink}
                className="min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium text-rose-300 bg-rose-500/10 border border-rose-500/25 hover:bg-rose-500/20 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="watch-movies-url"
            className="block text-sm font-medium text-slate-200 mb-1.5"
          >
            Watch Movies URL
          </label>
          <input
            id="watch-movies-url"
            type="url"
            value={watchMoviesInput}
            maxLength={LIMITS.urlMax}
            onChange={(e) => {
              setWatchMoviesInput(e.target.value);
              if (watchMoviesError) setWatchMoviesError('');
            }}
            placeholder="https://example.com"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
          <p className="mt-1.5 text-xs text-slate-400">
            HTTPS only. Opens in a new browser tab when clicked by visitors.
          </p>
          {watchMoviesError && (
            <p className="mt-1.5 text-xs text-rose-400">{watchMoviesError}</p>
          )}
        </div>

        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
          {!isAuthorizedFirebaseAdmin ? (
            <button
              type="button"
              disabled={connectingFirebase}
              onClick={onConnectFirebase}
              className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold text-amber-100 bg-amber-500/15 border border-amber-400/35 hover:bg-amber-500/25 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {connectingFirebase && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Connect Google Admin
            </button>
          ) : (
            <span className="text-xs text-emerald-300">
              Connected to Cloud Firestore ({currentEmail})
            </span>
          )}

          <button
            type="submit"
            disabled={savingWatchLink}
            className="cta-glow inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {savingWatchLink && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Link
          </button>
        </div>
      </form>

      <form
        onSubmit={handleSaveSettings}
        className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5"
      >
        <div className="border-b border-white/[0.08] pb-4">
          <h2 className="text-xl font-bold text-white">Portal Settings</h2>
          <p className="mt-1 text-sm text-slate-400">
            Update public hero text, branding asset, and social links shown in the footer.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-200 mb-1.5">
            Hero Tagline
          </label>
          <input
            type="text"
            value={form.tagline}
            maxLength={LIMITS.taglineMax}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm text-white focus:outline-none focus:border-violet-400"
          />
          {errors.tagline && (
            <p className="mt-1 text-xs text-rose-400">{errors.tagline}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-200 mb-1.5">
            Announcement Line <span className="text-slate-500 font-normal">(optional)</span>
          </label>
          <input
            type="text"
            value={form.announcement}
            maxLength={LIMITS.announcementMax}
            onChange={(e) => setForm({ ...form, announcement: e.target.value })}
            placeholder="e.g., Official v1.0 release now available for Android and Windows"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-200 mb-1.5">
            Default Logo URL
          </label>
          <input
            type="text"
            value={form.defaultLogoUrl}
            maxLength={LIMITS.logoMax}
            onChange={(e) => setForm({ ...form, defaultLogoUrl: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-xs sm:text-sm font-mono text-white focus:outline-none focus:border-violet-400"
          />
          {errors.defaultLogoUrl && (
            <p className="mt-1 text-xs text-rose-400">{errors.defaultLogoUrl}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.08]">
          {[
            { key: 'telegramUrl', label: 'Telegram URL', placeholder: 'https://t.me/...' },
            { key: 'discordUrl', label: 'Discord URL', placeholder: 'https://discord.gg/...' },
            { key: 'youtubeUrl', label: 'YouTube URL', placeholder: 'https://youtube.com/...' },
            { key: 'websiteUrl', label: 'Website URL', placeholder: 'https://...' },
          ].map(({ key, label, placeholder }) => (
            <div key={key}>
              <label className="block text-sm font-medium text-slate-200 mb-1.5">
                {label}
              </label>
              <input
                type="text"
                value={form[key as keyof typeof form]}
                maxLength={LIMITS.socialUrlMax}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                placeholder={placeholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
              {errors[key] && (
                <p className="mt-1 text-xs text-rose-400">{errors[key]}</p>
              )}
            </div>
          ))}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-200 mb-1.5">
            Support Email <span className="text-slate-500 font-normal">(optional)</span>
          </label>
          <input
            type="email"
            value={form.supportEmail}
            maxLength={LIMITS.emailMax}
            onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            placeholder="support@cineversemovies.app"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="cta-glow inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Settings
          </button>
        </div>
      </form>

      {/* Administrator Registry */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="border-b border-white/[0.08] pb-4">
          <h2 className="text-xl font-bold text-white">Authorized Administrators</h2>
          <p className="mt-1 text-sm text-slate-400">
            Signed in as <span className="text-slate-200">{currentEmail}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span className="font-mono text-xs text-slate-400">UID: {currentUid}</span>
          </p>
        </div>

        {isBootstrap ? (
          <form
            onSubmit={handleAddAdmin}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3"
          >
            <input
              type="text"
              value={newAdminUid}
              onChange={(e) => setNewAdminUid(e.target.value)}
              placeholder="Firebase User UID"
              className="sm:col-span-5 px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            <input
              type="text"
              value={newAdminLabel}
              onChange={(e) => setNewAdminLabel(e.target.value)}
              placeholder="Name or label"
              className="sm:col-span-4 px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            <button
              type="submit"
              disabled={adminBusy}
              className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-white/[0.08] border border-white/15 hover:bg-white/[0.14] cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              Add Admin
            </button>
          </form>
        ) : (
          <p className="text-xs text-slate-500">
            Only the primary owner account ({BOOTSTRAP_ADMIN_EMAIL}) can add or revoke administrators.
          </p>
        )}

        <div className="divide-y divide-white/[0.06] text-sm">
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-white">{BOOTSTRAP_ADMIN_EMAIL}</p>
              <p className="text-xs text-slate-400">Primary Owner</p>
            </div>
          </div>
          {admins.map((admin) => (
            <div key={admin.uid} className="py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium text-white truncate">{admin.label}</p>
                <p className="text-xs font-mono text-slate-400 truncate">{admin.uid}</p>
              </div>
              {isBootstrap && admin.uid !== currentUid && (
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={() => handleRemoveAdmin(admin.uid)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                  aria-label={`Remove ${admin.label}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
