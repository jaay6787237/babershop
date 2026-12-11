import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react';
import { ArrowLeft, ArrowRight, Scissors } from 'lucide-react';
import type { LayananRecord } from '../domain/barbershop';
import { formatRupiah } from '../domain/barbershop';
import { ServiceToolIllustration } from './VintageArtwork';

interface CraftRitual {
  index: string;
  category: string;
  title: string;
  technique: string;
  matchKeyword: string;
  barberId: number;
  barberName: string;
  defaultDuration: number;
  defaultPrice: number;
}

const CRAFT_RITUALS: CraftRitual[] = [
  {
    index: '01',
    category: 'Signature Cut',
    title: 'Executive Pompadour & Taper',
    technique: 'Sisir presisi, gunting tangan bebas, dan sentuhan pomade klasik untuk kontur tegas.',
    matchKeyword: 'haircut',
    barberId: 1,
    barberName: 'Bagus Santoso',
    defaultDuration: 45,
    defaultPrice: 75000,
  },
  {
    index: '02',
    category: 'Straight Razor',
    title: 'Traditional Hot Towel Shave',
    technique: 'Kompres handuk uap cendana tiga tahap diikuti cukur pisau lurus bersudut presisi.',
    matchKeyword: 'shave',
    barberId: 3,
    barberName: 'Reza Wirawan',
    defaultDuration: 30,
    defaultPrice: 55000,
  },
  {
    index: '03',
    category: 'Complete Atelier',
    title: "Gentlemen's Full Grooming",
    technique: 'Perpaduan potong rambut arsitektural, cukur bersih, pijat bahu, dan tonik dingin.',
    matchKeyword: 'gentlemen',
    barberId: 2,
    barberName: 'Dimas Pratama',
    defaultDuration: 60,
    defaultPrice: 120000,
  },
  {
    index: '04',
    category: 'Beard Craft',
    title: 'Beard Sculpt & Oil Infusion',
    technique: 'Pembentukan garis janggut simetris, perapian kumis, dan minyak argan hangat.',
    matchKeyword: 'beard',
    barberId: 3,
    barberName: 'Reza Wirawan',
    defaultDuration: 30,
    defaultPrice: 60000,
  },
  {
    index: '05',
    category: 'Precision Fade',
    title: 'Seamless Skin Fade & Lineup',
    technique: 'Gradasi nol ke atas tanpa batas kasar dengan perincian garis pelipis berpresisi tinggi.',
    matchKeyword: 'haircut',
    barberId: 2,
    barberName: 'Dimas Pratama',
    defaultDuration: 45,
    defaultPrice: 75000,
  },
];

interface HeritageShowcaseSectionProps {
  layananList: LayananRecord[];
  onPickRitual: (idLayanan: number | null, idBarber: number) => void;
}

const resolveService = (layananList: LayananRecord[], keyword: string) =>
  layananList.find((l) => l.nama_layanan.toLowerCase().includes(keyword)) ?? layananList[0] ?? null;

const maxStep = CRAFT_RITUALS.length - 1;

const DesktopShowcase: React.FC<HeritageShowcaseSectionProps> = ({
  layananList,
  onPickRitual,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeStep, setActiveStep] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  // Direct scroll-linked transforms for instantaneous compositor response
  const scrollHorizontalX = useTransform(scrollYProgress, [0, 1], ['0%', '-38%']);
  const parallaxRuleX = useTransform(scrollYProgress, [0, 1], ['0%', '-16%']);
  const progressBarScaleX = useTransform(scrollYProgress, [0, 1], [0.12, 1]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const next = Math.max(0, Math.min(maxStep, Math.round(latest * maxStep)));
    setActiveStep((prev) => (prev === next ? prev : next));
  });

  const handleStep = (delta: number) => {
    const next = Math.max(0, Math.min(maxStep, activeStep + delta));
    setActiveStep(next);
    if (trackRef.current) {
      const rect = trackRef.current.getBoundingClientRect();
      const trackTop = rect.top + window.scrollY;
      const travel = Math.max(1, trackRef.current.offsetHeight - window.innerHeight);
      const targetY = trackTop + (next / maxStep) * travel;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  };

  return (
      <div
        ref={trackRef}
        data-testid="pinned-horizontal-track"
        className="relative h-[175vh]"
      >
        <div
          data-testid="pinned-stage"
          className="sticky top-20 h-[calc(100vh-6rem)] max-h-[650px] flex flex-col justify-center overflow-hidden bg-[#1A1918]/75 border border-[#8C6D3B]/45 rounded px-8 py-8"
        >
          {/* Parallax Background Etched Brass Coordinate Ruler */}
          <motion.div
            aria-hidden="true"
            style={{ x: parallaxRuleX }}
            className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-48 opacity-20 flex items-center gap-12 whitespace-nowrap will-change-transform"
          >
            {Array.from({ length: 14 }).map((_, i) => (
              <div key={i} className="flex items-center gap-6 shrink-0">
                <span className="h-px w-24 bg-gradient-to-r from-transparent via-[#C59B5F] to-transparent" />
                <span className="font-ledger text-[11px] tracking-[0.28em] text-[#C59B5F] uppercase">
                  Atelier {String(i + 1).padStart(2, '0')}
                </span>
              </div>
            ))}
          </motion.div>

          {/* Header Bar inside Pinned Frame */}
          <div className="relative z-10 flex items-end justify-between gap-6 border-b border-[#8C6D3B]/40 pb-4 mb-6">
            <div>
              <p className="font-ledger text-xs uppercase tracking-[0.18em] text-[#C59B5F]">
                Arsip Gaya &amp; Ritual Cukur
              </p>
              <h2
                id="heritage-showcase-heading"
                className="font-display text-3xl font-semibold text-[#EFE6D5] mt-1"
              >
                Galeri Keahlian Master Barber
              </h2>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="font-ledger text-xs text-[#9B8F81] tabular-nums mr-1">
                {String(activeStep + 1).padStart(2, '0')} / {String(CRAFT_RITUALS.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => handleStep(-1)}
                disabled={activeStep === 0}
                aria-label="Gaya sebelumnya"
                className="p-2.5 rounded border border-[#8C6D3B] text-[#EFE6D5] hover:bg-[#C59B5F]/15 disabled:opacity-40 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={activeStep === maxStep}
                aria-label="Gaya berikutnya"
                className="p-2.5 rounded border border-[#8C6D3B] text-[#EFE6D5] hover:bg-[#C59B5F]/15 disabled:opacity-40 transition-colors"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Horizontal Sliding Track (driven by vertical scroll & synced arrow steps) */}
          <div className="relative z-10 overflow-hidden py-2">
            <motion.div
              data-testid="horizontal-scroll-rail"
              style={{ x: scrollHorizontalX }}
              className="flex gap-6 w-max will-change-transform"
            >
                {CRAFT_RITUALS.map((ritual) => {
                  const matched = resolveService(layananList, ritual.matchKeyword);
                  const durasi = matched?.durasi ?? ritual.defaultDuration;
                  const harga = matched?.harga ?? ritual.defaultPrice;
                  return (
                    <article
                      key={ritual.index}
                      className="vintage-card w-[360px] shrink-0 bg-[#EFE6D5] text-[#1A1815] border border-[#C59B5F] rounded p-6 flex flex-col justify-between shadow-[0_14px_30px_rgba(0,0,0,0.45)]"
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2 text-xs font-ledger text-[#8C6D3B]">
                          <span>
                            {ritual.index} · {ritual.category}
                          </span>
                          <span className="tabular-nums">{durasi} menit</span>
                        </div>

                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-display text-xl font-bold leading-snug text-[#1A1815]">
                            {ritual.title}
                          </h3>
                          <ServiceToolIllustration serviceName={ritual.title} />
                        </div>

                        <p className="text-sm text-[#3A332B] leading-relaxed">
                          {ritual.technique}
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-[#8C6D3B]/35 space-y-3">
                        <div className="flex items-center justify-between text-xs font-ledger text-[#5C4E3D]">
                          <span>Rekomendasi: {ritual.barberName}</span>
                          <span className="text-sm font-bold text-[#1A1815] tabular-nums">
                            {formatRupiah(harga)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onPickRitual(matched?.id_layanan ?? null, ritual.barberId)}
                          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#141413] text-[#EFE6D5] border border-[#8C6D3B] rounded text-xs font-bold uppercase tracking-wider hover:bg-[#2A2620] transition-colors whitespace-nowrap shrink-0"
                        >
                          <Scissors className="w-3.5 h-3.5 text-[#C59B5F]" />
                          Pilih Gaya Ini
                        </button>
                      </div>
                    </article>
                  );
                })}
              </motion.div>
            </div>

          {/* Brass Progress Hairline */}
          <div className="relative z-10 mt-6 pt-3 border-t border-[#8C6D3B]/30 flex items-center justify-between gap-4">
            <span className="font-ledger text-[11px] uppercase tracking-[0.14em] text-[#9B8F81]">
              Kurasi Potongan Klasik &amp; Ritual Perawatan · Heritage Barber Atelier
            </span>
            <div className="w-48 h-1 bg-[#141413] border border-[#8C6D3B]/40 rounded overflow-hidden">
              <motion.div
                style={{ scaleX: progressBarScaleX }}
                className="h-full w-full origin-left bg-[#C59B5F]"
              />
            </div>
          </div>
        </div>
      </div>
  );
};

const MobileShowcase: React.FC<HeritageShowcaseSectionProps> = ({
  layananList,
  onPickRitual,
}) => {
  const mobileRailRef = useRef<HTMLDivElement | null>(null);
  const [activeStep, setActiveStep] = useState(0);

  const handleStep = (delta: number) => {
    const next = Math.max(0, Math.min(maxStep, activeStep + delta));
    setActiveStep(next);
    if (mobileRailRef.current) {
      const cardWidth = mobileRailRef.current.firstElementChild?.clientWidth ?? 300;
      mobileRailRef.current.scrollTo({
        left: next * (cardWidth + 16),
        behavior: 'smooth',
      });
    }
  };

  return (
    <div className="bg-[#1A1918]/80 border border-[#8C6D3B]/45 rounded p-5 space-y-4">
      <div className="flex items-end justify-between gap-4 border-b border-[#8C6D3B]/35 pb-3">
        <div>
          <p className="font-ledger text-[11px] uppercase tracking-[0.16em] text-[#C59B5F]">
            Arsip Gaya &amp; Ritual
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#EFE6D5] mt-0.5">
            Galeri Master Barber
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            disabled={activeStep === 0}
            aria-label="Gaya sebelumnya"
            className="p-2 rounded border border-[#8C6D3B] text-[#EFE6D5] disabled:opacity-40"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            disabled={activeStep === maxStep}
            aria-label="Gaya berikutnya"
            className="p-2 rounded border border-[#8C6D3B] text-[#EFE6D5] disabled:opacity-40"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={mobileRailRef}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2"
      >
        {CRAFT_RITUALS.map((ritual) => {
          const matched = resolveService(layananList, ritual.matchKeyword);
          const harga = matched?.harga ?? ritual.defaultPrice;
          return (
            <article
              key={ritual.index}
              className="snap-start w-[82vw] max-w-[320px] shrink-0 bg-[#EFE6D5] text-[#1A1815] border border-[#C59B5F] rounded p-5 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <p className="font-ledger text-xs text-[#8C6D3B]">
                  {ritual.index} · {ritual.category}
                </p>
                <h3 className="font-display text-lg font-bold text-[#1A1815]">
                  {ritual.title}
                </h3>
                <p className="text-xs text-[#3A332B] leading-relaxed">{ritual.technique}</p>
              </div>

              <div className="mt-5 pt-3 border-t border-[#8C6D3B]/30 space-y-3">
                <div className="flex items-center justify-between text-xs font-ledger">
                  <span className="text-[#5C4E3D]">{ritual.barberName}</span>
                  <span className="font-bold text-[#1A1815] tabular-nums">{formatRupiah(harga)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onPickRitual(matched?.id_layanan ?? null, ritual.barberId)}
                  className="w-full py-2 px-3 bg-[#141413] text-[#EFE6D5] rounded text-xs font-bold uppercase tracking-wider whitespace-nowrap"
                >
                  Pilih Gaya Ini
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

export const HeritageShowcaseSection: React.FC<HeritageShowcaseSectionProps> = ({
  layananList,
  onPickRitual,
}) => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return (
    <section
      id="galeri-gaya"
      aria-labelledby="heritage-showcase-heading"
      className="scroll-mt-24 pt-4"
    >
      {isDesktop ? (
        <DesktopShowcase layananList={layananList} onPickRitual={onPickRitual} />
      ) : (
        <MobileShowcase layananList={layananList} onPickRitual={onPickRitual} />
      )}
    </section>
  );
};
