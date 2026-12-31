import { Lock, MessageCircle, Play, Send } from 'lucide-react';
import { AppLogo } from './BrandIcons';
import type { PublicModalType } from './InfoModal';
import type { PublicView, SiteSettings } from '../types';

interface PublicFooterProps {
  defaultLogoUrl: string;
  settings: SiteSettings | null;
  onNavigate: (view: PublicView) => void;
  onOpenModal: (modal: PublicModalType) => void;
}

export function PublicFooter({
  defaultLogoUrl,
  settings,
  onNavigate,
  onOpenModal,
}: PublicFooterProps) {
  const socialItems = [
    { label: 'YouTube', url: settings?.youtubeUrl?.trim(), icon: Play },
    { label: 'Telegram', url: settings?.telegramUrl?.trim(), icon: Send },
    { label: 'Discord', url: settings?.discordUrl?.trim(), icon: MessageCircle },
  ];

  return (
    <footer className="border-t border-purple-400/20 bg-[#080414]/82 backdrop-blur-2xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4 lg:gap-6">
          {/* Left: Official Logo & Wordmark */}
          <button
            type="button"
            onClick={() => {
              onNavigate('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <AppLogo
              src={defaultLogoUrl}
              alt="CineVerse Movies"
              sizeClass="w-9 h-9"
              className="rounded-xl border-purple-400/25"
            />
            <div className="leading-none">
              <p className="font-display text-[14px] font-extrabold italic tracking-[0.02em] text-white">
                CINEVERSE
              </p>
              <p className="font-display text-[11px] font-extrabold italic tracking-[0.08em] text-purple-accent mt-[1px]">
                DOWNLOAD FOR ALL DEVICE
              </p>
            </div>
            <span className="hidden sm:inline-block ml-1 pl-2 border-l border-white/15 text-[11px] text-[#cbbde8]">
              For All Device
            </span>
          </button>

          <span
            aria-hidden="true"
            className="hidden lg:block w-px h-7 bg-white/15"
          />

          {/* Center-left: Copyright */}
          <p className="text-xs sm:text-[13px] text-[#e0d8ef] text-center whitespace-nowrap">
            © 2026 CineVerse Movies. All Rights Reserved.
          </p>

          <span
            aria-hidden="true"
            className="hidden lg:block w-px h-7 bg-white/15"
          />

          {/* Center-right: Stay Connected + circular white social icons */}
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-xs sm:text-[13px] font-medium text-[#e0d8ef] whitespace-nowrap">
              Stay Connected:
            </span>
            <div className="flex items-center gap-2">
              {socialItems.map(({ label, url, icon: Icon }) =>
                url ? (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                    className="w-8 h-8 rounded-full bg-white text-[#120826] hover:bg-purple-200 transition-colors inline-flex items-center justify-center"
                  >
                    <Icon className="w-3.5 h-3.5 fill-current" />
                  </a>
                ) : (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onOpenModal('contact')}
                    aria-label={`${label} contact info`}
                    title={label}
                    className="w-8 h-8 rounded-full bg-white/90 text-[#120826] hover:bg-white transition-colors inline-flex items-center justify-center cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 fill-current" />
                  </button>
                )
              )}
            </div>
          </div>

          <span
            aria-hidden="true"
            className="hidden lg:block w-px h-7 bg-white/15"
          />

          {/* Right: Admin Login Button */}
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="btn-glass min-h-[38px] px-5 py-1.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap border-purple-400/45 cursor-pointer shrink-0"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Admin Login</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
