import React, { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { HeroBarberMedallion, MustacheFiligreeDivider } from './VintageArtwork';

interface HeroSectionProps {
  onScrollToSection: (sectionId: string) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onScrollToSection }) => {
  const heroRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    mass: 0.4,
  });

  // Multi-plane parallax transforms (compositor-only transform & opacity)
  const backdropY = useTransform(smoothProgress, [0, 1], [0, -32]);
  const textY = useTransform(smoothProgress, [0, 1], [0, 38]);
  const textOpacity = useTransform(smoothProgress, [0, 0.9], [1, 0.35]);
  const medallionY = useTransform(smoothProgress, [0, 1], [0, -48]);
  const medallionScale = useTransform(smoothProgress, [0, 1], [1, 0.94]);
  const outerRingRotate = useTransform(smoothProgress, [0, 1], [0, -22]);
  const poleParallaxY = useTransform(smoothProgress, [0, 1], [0, -14]);
  const dividerY = useTransform(smoothProgress, [0, 1], [0, 18]);

  return (
    <section
      ref={heroRef}
      id="beranda"
      data-testid="hero-parallax-section"
      className="relative scroll-mt-24 pt-8 pb-6 lg:pt-12 lg:pb-10"
    >
      {/* Subtle vintage radial backdrop plane moving at slower parallax depth */}
      <motion.div
        aria-hidden="true"
        style={{ y: backdropY }}
        className="pointer-events-none absolute -top-10 right-0 w-96 h-96 rounded-full bg-[radial-gradient(circle,rgba(197,155,95,0.12)_0%,transparent_70%)] blur-2xl"
      />

      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <motion.div
          style={{ y: textY, opacity: textOpacity }}
          className="lg:col-span-7 space-y-6 will-change-transform"
        >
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
        </motion.div>

        <motion.div
          style={{ y: medallionY, scale: medallionScale }}
          className="lg:col-span-5 flex justify-center will-change-transform"
        >
          <HeroBarberMedallion
            outerRingRotate={outerRingRotate}
            poleParallaxY={poleParallaxY}
          />
        </motion.div>
      </div>

      <motion.div style={{ y: dividerY }} className="will-change-transform">
        <MustacheFiligreeDivider className="mt-12" />
      </motion.div>
    </section>
  );
};
