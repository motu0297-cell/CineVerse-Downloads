import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Home,
  Info,
  Lock,
  Mail,
  Menu,
  RefreshCw,
  X,
} from 'lucide-react';
import { AndroidIcon, AppLogo, WindowsIcon } from './BrandIcons';
import type { PublicModalType } from './InfoModal';
import type { PublicView } from '../types';

interface PublicHeaderProps {
  activeView: PublicView;
  onNavigate: (view: PublicView) => void;
  onOpenModal: (modal: PublicModalType) => void;
  defaultLogoUrl: string;
  isAdminSignedIn: boolean;
}

export function PublicHeader({
  activeView,
  onNavigate,
  onOpenModal,
  defaultLogoUrl,
  isAdminSignedIn,
}: PublicHeaderProps) {
  const [openMenu, setOpenMenu] = useState<'android' | 'windows' | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const goTo = (view: PublicView) => {
    setOpenMenu(null);
    setMobileOpen(false);
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToUpdates = () => {
    setOpenMenu(null);
    setMobileOpen(false);
    if (activeView !== 'home') {
      onNavigate('home');
      setTimeout(() => {
        document
          .getElementById('version-history')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      document
        .getElementById('version-history')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3 sm:pt-4">
      <div
        ref={navRef}
        className="max-w-7xl mx-auto glass-chrome rounded-2xl px-3.5 sm:px-5 h-[62px] sm:h-[68px] flex items-center justify-between gap-3"
      >
        {/* Left: Original CineVerse Movies logo + wordmark */}
        <button
          type="button"
          onClick={() => goTo('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/60 rounded-xl"
        >
          <AppLogo
            src={defaultLogoUrl}
            alt="CineVerse Downloads"
            sizeClass="w-9 h-9 sm:w-10 sm:h-10"
            className="rounded-xl border-purple-400/30"
            loading="eager"
          />
          <div className="leading-none">
            <p className="font-display text-[15px] sm:text-[17px] font-extrabold italic tracking-[0.02em] text-white">
              CINEVERSE
            </p>
            <p className="font-display text-[11px] sm:text-[12px] font-extrabold italic tracking-[0.08em] text-purple-accent mt-[1px]">
              DOWNLOAD FOR ALL DEVICE
            </p>
          </div>
          <span className="hidden 2xl:inline-block ml-1 pl-2 border-l border-white/15 text-[11px] text-[#cbbde8] font-medium">
            For All Device
          </span>
        </button>

        {/* Center: Navigation matching locked screenshot */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-1.5 xl:gap-2.5 text-[14px] font-medium"
        >
          <button
            type="button"
            onClick={() => goTo('home')}
            className={`min-h-[38px] px-4 py-1.5 rounded-full inline-flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
              activeView === 'home'
                ? 'nav-pill-active font-semibold'
                : 'text-[#e3dcf2] hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Home</span>
          </button>

          {/* Android Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) => (prev === 'android' ? null : 'android'))
              }
              aria-expanded={openMenu === 'android'}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                activeView === 'android'
                  ? 'nav-pill-active font-semibold'
                  : 'text-[#e3dcf2] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <AndroidIcon className="w-4 h-4 shrink-0" />
              <span>Android</span>
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-80 transition-transform ${
                  openMenu === 'android' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openMenu === 'android' && (
              <div className="absolute left-0 top-full mt-2 w-48 glass-panel rounded-2xl p-1.5 z-50">
                <button
                  type="button"
                  onClick={() => goTo('android')}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-white hover:bg-purple-500/20 flex items-center gap-2 cursor-pointer"
                >
                  <AndroidIcon className="w-3.5 h-3.5" />
                  Android Downloads
                </button>
                <button
                  type="button"
                  onClick={scrollToUpdates}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[#d8d0ea] hover:text-white hover:bg-purple-500/20 cursor-pointer"
                >
                  Android Version History
                </button>
              </div>
            )}
          </div>

          {/* Windows Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) => (prev === 'windows' ? null : 'windows'))
              }
              aria-expanded={openMenu === 'windows'}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                activeView === 'windows'
                  ? 'nav-pill-active font-semibold'
                  : 'text-[#e3dcf2] hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <WindowsIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Windows</span>
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-80 transition-transform ${
                  openMenu === 'windows' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openMenu === 'windows' && (
              <div className="absolute left-0 top-full mt-2 w-48 glass-panel rounded-2xl p-1.5 z-50">
                <button
                  type="button"
                  onClick={() => goTo('windows')}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-white hover:bg-purple-500/20 flex items-center gap-2 cursor-pointer"
                >
                  <WindowsIcon className="w-3 h-3" />
                  Windows Downloads
                </button>
                <button
                  type="button"
                  onClick={scrollToUpdates}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[#d8d0ea] hover:text-white hover:bg-purple-500/20 cursor-pointer"
                >
                  Windows Version History
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenModal('about');
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-[#e3dcf2] hover:text-white hover:bg-white/[0.08] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Info className="w-4 h-4 shrink-0 opacity-90" />
            <span>About</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onOpenModal('contact');
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-[#e3dcf2] hover:text-white hover:bg-white/[0.08] whitespace-nowrap transition-colors cursor-pointer"
          >
            <Mail className="w-4 h-4 shrink-0 opacity-90" />
            <span>Contact</span>
          </button>

          <button
            type="button"
            onClick={scrollToUpdates}
            className="min-h-[38px] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-[#e3dcf2] hover:text-white hover:bg-white/[0.08] whitespace-nowrap transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0 opacity-90" />
            <span>Updates</span>
          </button>
        </nav>

        {/* Right: Vertical divider + Admin Panel button */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span
            aria-hidden="true"
            className="hidden lg:block w-px h-7 bg-white/15"
          />

          <button
            type="button"
            onClick={() => goTo('admin')}
            className="btn-glass hidden sm:inline-flex min-h-[38px] items-center gap-2 px-4 sm:px-5 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap cursor-pointer border-purple-400/45"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{isAdminSignedIn ? 'Dashboard' : 'Admin Panel'}</span>
          </button>

          {/* Mobile compact Admin + Menu */}
          <button
            type="button"
            onClick={() => goTo('admin')}
            aria-label="Admin Panel"
            className="sm:hidden btn-glass w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden btn-glass w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="lg:hidden max-w-7xl mx-auto mt-2 glass-panel rounded-2xl p-3 space-y-1.5">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => goTo('home')}
              className={`min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                activeView === 'home'
                  ? 'nav-pill-active'
                  : 'text-[#e3dcf2] bg-white/[0.04] hover:bg-white/[0.09]'
              }`}
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              Home
            </button>
            <button
              type="button"
              onClick={() => goTo('android')}
              className={`min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                activeView === 'android'
                  ? 'nav-pill-active'
                  : 'text-[#e3dcf2] bg-white/[0.04] hover:bg-white/[0.09]'
              }`}
            >
              <AndroidIcon className="w-3.5 h-3.5 shrink-0" />
              Android
            </button>
            <button
              type="button"
              onClick={() => goTo('windows')}
              className={`min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                activeView === 'windows'
                  ? 'nav-pill-active'
                  : 'text-[#e3dcf2] bg-white/[0.04] hover:bg-white/[0.09]'
              }`}
            >
              <WindowsIcon className="w-3 h-3 shrink-0" />
              Windows
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenModal('about');
              }}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#d8d0ea] hover:text-white bg-white/[0.03] hover:bg-white/[0.08] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 shrink-0" />
              About
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenModal('contact');
              }}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#d8d0ea] hover:text-white bg-white/[0.03] hover:bg-white/[0.08] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              Contact
            </button>
            <button
              type="button"
              onClick={scrollToUpdates}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#d8d0ea] hover:text-white bg-white/[0.03] hover:bg-white/[0.08] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3 shrink-0" />
              Updates
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
