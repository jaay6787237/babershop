import React from 'react';
import type { AppScreen, AuthUser } from '../types';

interface TopNavBarProps {
  currentScreen: AppScreen;
  onNavigateScreen: (screen: AppScreen, sectionId?: string) => void;
  user: AuthUser | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({
  currentScreen,
  onNavigateScreen,
  user,
  onOpenAuth,
  onLogout,
}) => {
  const portalScreen: AppScreen =
    user?.role === 'admin' ? 'admin' : user?.role === 'barber' ? 'barber' : 'pelanggan';

  const portalLabel =
    user?.role === 'admin'
      ? 'Panel Admin'
      : user?.role === 'barber'
      ? 'Portal Barber'
      : 'Dashboard Saya';

  return (
    <header className="sticky top-0 z-40 border-b border-[#8C6D3B]/40 bg-[#141413]/98 md:bg-[#141413]/95 md:backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => onNavigateScreen('home', 'beranda')}
          className="font-display text-xl font-bold tracking-wide text-[#EFE6D5] hover:text-[#C59B5F] transition-colors whitespace-nowrap shrink-0"
        >
          Heritage Barber
        </button>

        {/* Zone 2: 4–5 single-line navigation links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6 text-sm text-[#CEC6B5]">
          <button
            type="button"
            onClick={() => onNavigateScreen('home', 'beranda')}
            className={`pb-0.5 border-b transition-colors whitespace-nowrap shrink-0 ${
              currentScreen === 'home'
                ? 'border-[#C59B5F] text-[#EFE6D5]'
                : 'border-transparent hover:text-[#C59B5F]'
            }`}
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={() => onNavigateScreen('home', 'layanan')}
            className="pb-0.5 border-b border-transparent hover:border-[#C59B5F]/60 hover:text-[#C59B5F] transition-colors whitespace-nowrap shrink-0"
          >
            Daftar Layanan
          </button>
          <button
            type="button"
            onClick={() => onNavigateScreen('home', 'barber')}
            className="pb-0.5 border-b border-transparent hover:border-[#C59B5F]/60 hover:text-[#C59B5F] transition-colors whitespace-nowrap shrink-0"
          >
            Cari Barber
          </button>
          <button
            type="button"
            onClick={() => onNavigateScreen('home', 'reservasi')}
            className="pb-0.5 border-b border-transparent hover:border-[#C59B5F]/60 hover:text-[#C59B5F] transition-colors whitespace-nowrap shrink-0"
          >
            Reservasi Jadwal
          </button>
          {user && (
            <button
              type="button"
              onClick={() => onNavigateScreen(portalScreen)}
              className={`pb-0.5 border-b transition-colors whitespace-nowrap shrink-0 ${
                currentScreen === portalScreen
                  ? 'border-[#C59B5F] text-[#C59B5F] font-semibold'
                  : 'border-transparent text-[#ECBF7F] hover:border-[#C59B5F]'
              }`}
            >
              {portalLabel}
            </button>
          )}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#C59B5F] border border-[#8C6D3B] rounded hover:bg-[#C59B5F]/10 transition-colors whitespace-nowrap shrink-0"
            >
              Keluar ({user.username})
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#141413] bg-gradient-to-b from-[#C59B5F] to-[#A88047] border border-[#D4AF37] rounded hover:shadow-[0_0_16px_rgba(212,175,55,0.3)] transition-all whitespace-nowrap shrink-0"
            >
              Login
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
