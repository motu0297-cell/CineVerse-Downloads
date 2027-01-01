import { ArrowLeft, Compass } from 'lucide-react';
import { AndroidIcon, WindowsIcon } from './BrandIcons';
import type { PublicView } from '../types';

interface NotFoundViewProps {
  onNavigate: (view: PublicView) => void;
}

export function NotFoundView({ onNavigate }: NotFoundViewProps) {
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, view: PublicView) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section
      aria-labelledby="not-found-heading"
      className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24"
    >
      <div className="glass-panel rounded-3xl p-8 sm:p-12 text-center flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center mb-5">
          <Compass className="w-7 h-7 text-[#c084fc]" aria-hidden="true" />
        </div>

        <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#c4b5fd]">
          Error 404
        </p>

        <h1
          id="not-found-heading"
          className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-white"
        >
          Page Not <span className="italic text-purple-accent pr-1">Found</span>
        </h1>

        <p className="mt-3 text-sm sm:text-[15px] text-[#d3cae6] max-w-lg leading-relaxed">
          The page you requested does not exist or may have moved. Use the links below to return to the homepage or browse official CineVerse Downloads releases.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/"
            onClick={(e) => handleNav(e, 'home')}
            className="cta-glow min-h-[44px] px-6 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Home</span>
          </a>

          <a
            href="/android"
            onClick={(e) => handleNav(e, 'android')}
            className="btn-glass min-h-[44px] px-5 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2"
          >
            <AndroidIcon className="w-4 h-4 shrink-0" />
            <span>Android Downloads</span>
          </a>

          <a
            href="/windows"
            onClick={(e) => handleNav(e, 'windows')}
            className="btn-glass min-h-[44px] px-5 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2"
          >
            <WindowsIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Windows Downloads</span>
          </a>
        </div>
      </div>
    </section>
  );
}
