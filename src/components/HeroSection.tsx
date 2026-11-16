import React from 'react';
import { HeroBarberMedallion, MustacheFiligreeDivider } from './VintageArtwork';

interface HeroSectionProps {
  onScrollToSection: (sectionId: string) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onScrollToSection }) => {
  return (
    <section id="beranda" className="pt-8 pb-6 lg:pt-12 lg:pb-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="font-ledger text-xs uppercase tracking-[0.18em] text-[#C59B5F]">
            Est. 1894 · Master Grooming Parlor
          </p>

          <h1
            className="font-display text-4xl sm:text-5xl lg:text-[52px] font-bold leading-[1.12] tracking-tight text-[#EFE6D5]"
            style={{ textWrap: 'balance' }}
          >
            Sistem Informasi &amp; Reservasi Barbershop
          </h1>

          <div className="max-w-md">
            <MustacheFiligreeDivider />
          </div>

          <p className="text-base sm:text-lg text-[#CEC6B5] max-w-xl leading-relaxed">
            Gaya Klasik, Pelayanan Modern. Pesan jadwal potong rambut secara real-time,
            pilih master barber favorit Anda, dan nikmati ketepatan layanan tanpa antre.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onScrollToSection('reservasi')}
              className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-[#141413] bg-gradient-to-b from-[#C59B5F] to-[#A88047] border border-[#D4AF37] rounded hover:shadow-[0_0_20px_rgba(212,175,55,0.32)] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              Reservasi Jadwal Sekarang
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('barber')}
              className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-[#EFE6D5] border border-[#8C6D3B] rounded hover:bg-[#C59B5F]/10 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              Lihat Jadwal Barber
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 flex justify-center">
          <HeroBarberMedallion />
        </div>
      </div>

      <MustacheFiligreeDivider className="mt-12" />
    </section>
  );
};
