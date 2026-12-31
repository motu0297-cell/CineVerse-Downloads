import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Megaphone,
  Monitor,
  PauseCircle,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  isNetworkScriptInDom,
  MONETAG_SCRIPT_URL,
  resolveAdsConfig,
  type ResolvedAdsConfig,
} from '../../lib/adLoader';
import {
  AD_PLACEMENT_LOCATIONS,
  ADSTERRA_PLACEMENTS,
  FREQUENCY_OPTIONS,
} from '../../lib/adsterraConfig';
import { saveAdsSettings } from '../../lib/versionsService';
import {
  formatReadableError,
  LIMITS,
  validateAdsSettings,
} from '../../lib/validation';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  type AdSlotLocation,
  type AdsSettings,
  type AdsterraPlacementId,
} from '../../types';

interface AdsManagementProps {
  adsSettings: AdsSettings | null;
  currentEmail: string;
  isAuthorizedFirebaseAdmin: boolean;
  connectingFirebase: boolean;
  onConnectFirebase: () => Promise<void>;
  onFeedback: (message: string, isError?: boolean) => void;
}

interface ToggleSwitchProps {
  id: string;
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}

function ToggleSwitch({
  id,
  checked,
  disabled = false,
  label,
  onChange,
}: ToggleSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        checked
          ? 'bg-[#7c3aed] border-purple-300/60'
          : 'bg-white/[0.08] border-white/20'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function AdsManagement({
  adsSettings,
  currentEmail,
  isAuthorizedFirebaseAdmin,
  connectingFirebase,
  onConnectFirebase,
  onFeedback,
}: AdsManagementProps) {
  const isOwner =
    isAuthorizedFirebaseAdmin &&
    currentEmail.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  const resolvedSaved = resolveAdsConfig(adsSettings);

  const [section, setSection] = useState<'overview' | 'adsterra'>('overview');
  const [form, setForm] = useState<ResolvedAdsConfig>(resolvedSaved);
  const [previewId, setPreviewId] = useState<AdsterraPlacementId | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(resolveAdsConfig(adsSettings));
  }, [adsSettings]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(resolvedSaved);

  const monetagEffective = form.masterEnabled && form.monetagEnabled;
  const enabledAdsterraCount = ADSTERRA_PLACEMENTS.filter(
    (m) => form.adsterra.placements[m.id].enabled
  ).length;
  const activeAdsterraCount =
    form.masterEnabled && form.adsterraEnabled ? enabledAdsterraCount : 0;

  const updatePlacement = (
    id: AdsterraPlacementId,
    patch: Partial<ResolvedAdsConfig['adsterra']['placements'][AdsterraPlacementId]>
  ) => {
    setForm((prev) => ({
      ...prev,
      adsterra: {
        ...prev.adsterra,
        placements: {
          ...prev.adsterra.placements,
          [id]: {
            ...prev.adsterra.placements[id],
            ...patch,
          },
        },
      },
    }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const validationErrors = validateAdsSettings(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      if (validationErrors.smartlinkUrl) setSection('adsterra');
      return;
    }

    if (!isOwner) {
      onFeedback(
        `Only the authorized website owner (${BOOTSTRAP_ADMIN_EMAIL}) can update Ads Management settings.`,
        true
      );
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await saveAdsSettings(form);
      onFeedback('Ads Management settings saved to Cloud Firestore.');
    } catch (err) {
      onFeedback(
        formatReadableError(err, 'Failed to save Ads Management settings.'),
        true
      );
    } finally {
      setSaving(false);
    }
  };

  const monetagInDom = isNetworkScriptInDom('monetag');

  const getPlacementStatus = (id: AdsterraPlacementId) => {
    const p = form.adsterra.placements[id];
    if (!p.enabled) {
      return {
        text: 'Off',
        cls: 'bg-white/[0.07] text-slate-300 border-white/15',
      };
    }
    if (!form.masterEnabled) {
      return {
        text: 'Paused by Master',
        cls: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
      };
    }
    if (!form.adsterraEnabled) {
      return {
        text: 'Paused by Adsterra',
        cls: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
      };
    }
    return {
      text: 'Active',
      cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
    };
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Owner Authorization Banner */}
      {!isOwner ? (
        <div className="glass-panel rounded-2xl p-4 sm:p-5 border-amber-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">
                Owner Authorization Required
              </p>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
                Ads Management is restricted exclusively to the website owner ({BOOTSTRAP_ADMIN_EMAIL}).
                {isAuthorizedFirebaseAdmin
                  ? ` Currently signed in as ${currentEmail} (read-only).`
                  : ' Connect the owner Google account to edit and save ad settings.'}
              </p>
            </div>
          </div>
          {!isAuthorizedFirebaseAdmin && (
            <button
              type="button"
              disabled={connectingFirebase}
              onClick={onConnectFirebase}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-amber-100 bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 whitespace-nowrap inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-60"
            >
              {connectingFirebase && <Loader2 className="w-4 h-4 animate-spin" />}
              Connect Owner Account
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-emerald-200">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            Verified owner ({currentEmail}). Disabling a network stops loading on subsequent page loads; refresh existing tabs to clear already-executed third-party scripts.
          </span>
        </div>
      )}

      {/* Master Ads Switch */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5 text-[#c084fc]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Master Ads Switch
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border ${
                    form.masterEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                      : 'bg-white/[0.08] text-slate-300 border-white/15'
                  }`}
                >
                  {form.masterEnabled ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      Active
                    </>
                  ) : (
                    <>
                      <PauseCircle className="w-3 h-3" />
                      All Paused
                    </>
                  )}
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">
                Global switch for Monetag and Adsterra. Turning this OFF prevents every ad script from loading on public pages.
              </p>
            </div>
          </div>

          <ToggleSwitch
            id="master-ads-toggle"
            checked={form.masterEnabled}
            disabled={!isOwner || saving}
            label="Master Ads ON/OFF"
            onChange={(next) => setForm((prev) => ({ ...prev, masterEnabled: next }))}
          />
        </div>

        {/* Sub-tab Switcher */}
        <div className="mt-5 pt-4 border-t border-white/[0.08] flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSection('overview')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              section === 'overview'
                ? 'bg-purple-600/35 text-white border border-purple-400/45'
                : 'text-slate-300 bg-white/[0.04] border border-white/10 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            Overview &amp; Monetag
          </button>
          <button
            type="button"
            onClick={() => setSection('adsterra')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 ${
              section === 'adsterra'
                ? 'bg-purple-600/35 text-white border border-purple-400/45'
                : 'text-slate-300 bg-white/[0.04] border border-white/10 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <span>Adsterra Settings</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-black/35 text-purple-200">
              {activeAdsterraCount}/10 active
            </span>
          </button>
        </div>
      </section>

      {section === 'overview' && (
        <div className="space-y-5">
          {/* Monetag Card */}
          <section className="glass-panel rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-white">Monetag</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                      monetagEffective
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                        : 'bg-white/[0.08] text-slate-300 border-white/15'
                    }`}
                  >
                    {monetagEffective
                      ? 'Enabled'
                      : !form.masterEnabled
                      ? 'Paused by Master'
                      : 'Disabled'}
                  </span>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-400">
                  Independent network. Disabling Adsterra never affects Monetag.
                </p>
              </div>
              <ToggleSwitch
                id="monetag-toggle"
                checked={form.monetagEnabled}
                disabled={!isOwner || saving}
                label="Monetag ON/OFF"
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, monetagEnabled: next }))
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="monetag-zone-id"
                  className="block text-sm font-medium text-slate-200 mb-1.5"
                >
                  Monetag Zone ID
                </label>
                <input
                  id="monetag-zone-id"
                  type="text"
                  inputMode="numeric"
                  disabled={!isOwner || saving}
                  value={form.monetagZoneId}
                  maxLength={20}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, monetagZoneId: e.target.value }));
                    if (errors.monetagZoneId) {
                      setErrors((prev) => ({ ...prev, monetagZoneId: '' }));
                    }
                  }}
                  placeholder="329804"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400 disabled:opacity-60"
                />
                {errors.monetagZoneId && (
                  <p className="mt-1 text-xs text-rose-400">
                    {errors.monetagZoneId}
                  </p>
                )}
              </div>
              <div>
                <p className="block text-sm font-medium text-slate-200 mb-1.5">
                  Script Endpoint
                </p>
                <div className="px-3.5 py-2.5 rounded-xl bg-[#070b1a]/70 border border-white/10 text-xs font-mono text-slate-300 truncate">
                  {MONETAG_SCRIPT_URL}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              Admin tab status:{' '}
              <span className="text-slate-200 font-medium">
                {monetagInDom
                  ? 'Loaded'
                  : 'Not loaded (ads are skipped inside Admin Panel)'}
              </span>
            </p>
          </section>

          {/* Adsterra Quick Summary Card */}
          <section className="glass-panel rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-white">Adsterra</h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    form.masterEnabled && form.adsterraEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                      : 'bg-white/[0.08] text-slate-300 border-white/15'
                  }`}
                >
                  {form.adsterraEnabled
                    ? `${activeAdsterraCount} active / 10 total`
                    : 'All 10 placements initialized OFF'}
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-400">
                Includes Popunder, Native Banner, Smartlink, Social Bar, and all 6 iframe banner sizes (468x60, 300x250, 160x300, 160x600, 320x50, 728x90).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSection('adsterra')}
              className="btn-glass px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer shrink-0"
            >
              Configure Adsterra →
            </button>
          </section>
        </div>
      )}

      {section === 'adsterra' && (
        <div className="space-y-5">
          {/* Master Adsterra Switch + Smartlink URL */}
          <section className="glass-panel rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Master Adsterra Switch
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-400">
                  Controls all 10 Adsterra placements independently without affecting Monetag.
                </p>
              </div>
              <ToggleSwitch
                id="adsterra-master-toggle"
                checked={form.adsterraEnabled}
                disabled={!isOwner || saving}
                label="Master Adsterra ON/OFF"
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, adsterraEnabled: next }))
                }
              />
            </div>

            <div>
              <label
                htmlFor="adsterra-smartlink-url"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Smartlink Destination URL (HTTPS only)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="adsterra-smartlink-url"
                  type="url"
                  disabled={!isOwner || saving}
                  value={form.adsterra.smartlinkUrl}
                  maxLength={LIMITS.urlMax}
                  onChange={(e) => {
                    const value = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      adsterra: { ...prev.adsterra, smartlinkUrl: value },
                    }));
                    if (errors.smartlinkUrl) {
                      setErrors((prev) => ({ ...prev, smartlinkUrl: '' }));
                    }
                  }}
                  placeholder="https://directyp.org/..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#070b1a] border border-white/12 text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400 disabled:opacity-60"
                />
                {form.adsterra.smartlinkUrl.startsWith('https://') && (
                  <a
                    href={form.adsterra.smartlinkUrl}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="btn-glass px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Test Link
                  </a>
                )}
              </div>
              {errors.smartlinkUrl && (
                <p className="mt-1 text-xs text-rose-400">{errors.smartlinkUrl}</p>
              )}
              <p className="mt-1.5 text-xs text-slate-400">
                Smartlink renders strictly as a normal clickable Sponsored link. It never auto-redirects or replaces Watch Movies / Download buttons.
              </p>
            </div>
          </section>

          {/* All 10 Individual Placement Cards */}
          <div className="space-y-4">
            {ADSTERRA_PLACEMENTS.map((meta) => {
              const p = form.adsterra.placements[meta.id];
              const status = getPlacementStatus(meta.id);
              const showPreview = previewId === meta.id;

              return (
                <section
                  key={meta.id}
                  className="glass-panel rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold text-white">
                          {meta.label}
                        </h4>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${status.cls}`}
                        >
                          {status.text}
                        </span>
                        {meta.width && meta.height && (
                          <span className="text-[11px] font-mono text-purple-200 px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/25">
                            {meta.width}×{meta.height}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {meta.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewId((prev) => (prev === meta.id ? null : meta.id))
                        }
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.06] border border-white/12 hover:bg-white/[0.12] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {showPreview ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            Hide Preview
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            Preview
                          </>
                        )}
                      </button>

                      <ToggleSwitch
                        id={`placement-${meta.id}-toggle`}
                        checked={p.enabled}
                        disabled={!isOwner || saving}
                        label={`${meta.label} ON/OFF`}
                        onChange={(next) => updatePlacement(meta.id, { enabled: next })}
                      />
                    </div>
                  </div>

                  {/* Controls Grid: Location, Device Visibility, Frequency */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-white/[0.07] items-end">
                    {meta.kind !== 'global' && (
                      <div className="md:col-span-5">
                        <label
                          htmlFor={`loc-${meta.id}`}
                          className="block text-[11px] uppercase tracking-[0.06em] font-semibold text-slate-400 mb-1"
                        >
                          Placement Location
                        </label>
                        <select
                          id={`loc-${meta.id}`}
                          disabled={!isOwner || saving}
                          value={p.location}
                          onChange={(e) =>
                            updatePlacement(meta.id, {
                              location: e.target.value as AdSlotLocation,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#070b1a] border border-white/12 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-400 disabled:opacity-60"
                        >
                          {AD_PLACEMENT_LOCATIONS.map((loc) => (
                            <option key={loc.id} value={loc.id}>
                              {loc.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {meta.supportsFrequency && (
                      <div className="md:col-span-5">
                        <label
                          htmlFor={`freq-${meta.id}`}
                          className="block text-[11px] uppercase tracking-[0.06em] font-semibold text-slate-400 mb-1"
                        >
                          Display Frequency
                        </label>
                        <select
                          id={`freq-${meta.id}`}
                          disabled={!isOwner || saving}
                          value={p.frequencyMinutes}
                          onChange={(e) =>
                            updatePlacement(meta.id, {
                              frequencyMinutes: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-[#070b1a] border border-white/12 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-400 disabled:opacity-60"
                        >
                          {FREQUENCY_OPTIONS.map((opt) => (
                            <option key={opt.minutes} value={opt.minutes}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="md:col-span-7 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] uppercase tracking-[0.06em] font-semibold text-slate-400 mr-1">
                        Visibility:
                      </span>
                      <button
                        type="button"
                        disabled={!isOwner || saving}
                        onClick={() =>
                          updatePlacement(meta.id, { desktop: !p.desktop })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer disabled:opacity-50 ${
                          p.desktop
                            ? 'bg-purple-600/25 border-purple-400/45 text-white'
                            : 'bg-white/[0.04] border-white/10 text-slate-400'
                        }`}
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        Desktop
                      </button>
                      <button
                        type="button"
                        disabled={!isOwner || saving}
                        onClick={() =>
                          updatePlacement(meta.id, { mobile: !p.mobile })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer disabled:opacity-50 ${
                          p.mobile
                            ? 'bg-purple-600/25 border-purple-400/45 text-white'
                            : 'bg-white/[0.04] border-white/10 text-slate-400'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        Mobile
                      </button>
                    </div>
                  </div>

                  {/* Safe Non-Executing Wireframe Preview + Technical Reference */}
                  {showPreview && (
                    <div className="rounded-xl bg-[#070b1a]/85 border border-white/10 p-4 space-y-3">
                      <p className="text-[11px] uppercase tracking-[0.08em] font-semibold text-slate-400">
                        Safe Layout Preview (scripts never execute inside Admin Panel)
                      </p>
                      {meta.kind === 'banner' && meta.width && meta.height ? (
                        <div className="overflow-x-auto pb-1">
                          <div
                            className="rounded-lg border border-dashed border-purple-400/45 bg-purple-500/10 flex flex-col items-center justify-center text-xs text-purple-200 mx-auto"
                            style={{
                              width: `${meta.width}px`,
                              height: `${meta.height}px`,
                            }}
                          >
                            <span className="font-semibold">{meta.label}</span>
                            <span className="font-mono text-[10px] text-purple-300/80">
                              {meta.width}×{meta.height} reserved space
                            </span>
                          </div>
                        </div>
                      ) : meta.kind === 'smartlink' ? (
                        <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 border border-purple-400/35 bg-purple-500/15 text-xs text-white">
                          <span className="text-[10px] uppercase tracking-[0.08em] text-purple-200 font-semibold">
                            Sponsored
                          </span>
                          <span>Discover Featured Partner Offers</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                        </div>
                      ) : (
                        <p className="text-xs text-slate-300">
                          {meta.kind === 'native'
                            ? `Dedicated container: #${meta.containerId}`
                            : 'Global page script — executes once per eligible public page load.'}
                        </p>
                      )}

                      <div className="text-[11px] font-mono text-slate-400 space-y-1 break-all">
                        {meta.scriptSrc && <p>src: {meta.scriptSrc}</p>}
                        {meta.atOptionsKey && <p>key: {meta.atOptionsKey}</p>}
                        {meta.containerId && <p>container: #{meta.containerId}</p>}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Persistent Save Footer */}
      <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky bottom-3 z-20">
        <div className="text-xs text-slate-300 space-y-0.5">
          <p>
            Storage:{' '}
            <span className="font-semibold text-white">
              {adsSettings
                ? 'Cloud Firestore (/settings/ads)'
                : 'Defaults (Monetag ON · Zone 329804, Adsterra OFF)'}
            </span>
          </p>
          {isDirty && (
            <p className="text-amber-300 font-medium">You have unsaved changes.</p>
          )}
        </div>

        <button
          type="submit"
          disabled={!isOwner || saving}
          className="cta-glow inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Save Ads Settings
        </button>
      </div>
    </form>
  );
}
