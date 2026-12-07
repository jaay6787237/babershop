import React from 'react';
import { motion, type MotionValue } from 'motion/react';

export const MustacheFiligreeDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#8C6D3B]/70 to-[#C59B5F]" />
    <svg width="64" height="22" viewBox="0 0 64 22" fill="none" className="text-[#C59B5F] shrink-0">
      <path
        d="M32 10C28 5 22 4 17 7C12 10 8 15 3 13C1.5 12.4 1 10.5 2 9.5C3.5 8 5.5 10.5 8 9.5C12 8 16 2 24 3.5C28 4.2 30.5 7 32 9.2C33.5 7 36 4.2 40 3.5C48 2 52 8 56 9.5C58.5 10.5 60.5 8 62 9.5C63 10.5 62.5 12.4 61 13C56 15 52 10 47 7C42 4 36 5 32 10Z"
        fill="currentColor"
      />
    </svg>
    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#8C6D3B]/70 to-[#C59B5F]" />
  </div>
);

interface HeroBarberMedallionProps {
  outerRingRotate?: MotionValue<number>;
  poleParallaxY?: MotionValue<number>;
}

export const HeroBarberMedallion: React.FC<HeroBarberMedallionProps> = ({
  outerRingRotate,
  poleParallaxY,
}) => (
  <div className="relative w-72 h-72 sm:w-88 sm:h-88 mx-auto flex items-center justify-center">
    <svg
      viewBox="0 0 340 340"
      className="w-full h-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.75)]"
      role="img"
      aria-label="Ilustrasi emblem barbershop klasik dengan tiang barber, gunting, dan pisau cukur"
    >
      {/* Outer Ornamental Rings with counter-rotation parallax */}
      <motion.g
        style={{
          rotate: outerRingRotate ?? 0,
          transformOrigin: '170px 170px',
        }}
      >
        <circle cx="170" cy="170" r="158" fill="#1A1918" stroke="#8C6D3B" strokeWidth="2" />
        <circle cx="170" cy="170" r="146" fill="none" stroke="#C59B5F" strokeWidth="1" strokeDasharray="4 5" />
        <circle cx="170" cy="170" r="126" fill="#141413" stroke="#8C6D3B" strokeWidth="1.5" />

        {/* Subtle Radial Etched Sunburst */}
        <g stroke="#8C6D3B" strokeOpacity="0.24" strokeWidth="1">
          {Array.from({ length: 24 }).map((_, i) => {
            const angle = (i * 15 * Math.PI) / 180;
            const x1 = 170 + Math.cos(angle) * 46;
            const y1 = 170 + Math.sin(angle) * 46;
            const x2 = 170 + Math.cos(angle) * 122;
            const y2 = 170 + Math.sin(angle) * 122;
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
          })}
        </g>
      </motion.g>

      {/* Left Vintage Scissors */}
      <g transform="translate(52, 74) rotate(-28)" stroke="#EFE6D5" strokeWidth="2.2" fill="none">
        <circle cx="16" cy="14" r="9" />
        <circle cx="16" cy="40" r="9" />
        <line x1="25" y1="18" x2="88" y2="38" stroke="#C59B5F" strokeWidth="2.8" />
        <line x1="25" y1="36" x2="88" y2="16" stroke="#EFE6D5" strokeWidth="2.8" />
      </g>

      {/* Left Straight Razor */}
      <g transform="translate(46, 178) rotate(-14)" fill="none" stroke="#EFE6D5" strokeWidth="2">
        <path d="M12 18 L76 6 L80 18 L18 28 Z" fill="#EFE6D5" fillOpacity="0.9" stroke="#141413" />
        <path d="M14 24 Q44 42 86 38" stroke="#C59B5F" strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* Right Vintage Comb & Pomade Tin */}
      <g transform="translate(226, 176) rotate(12)" stroke="#EFE6D5" strokeWidth="1.8" fill="none">
        <rect x="0" y="0" width="66" height="22" rx="3" fill="#1A1918" stroke="#C59B5F" />
        {Array.from({ length: 12 }).map((_, i) => (
          <line key={i} x1={6 + i * 5} y1="10" x2={6 + i * 5} y2="22" stroke="#EFE6D5" strokeWidth="1.5" />
        ))}
      </g>

      <g transform="translate(216, 224)">
        <ellipse cx="32" cy="16" rx="28" ry="12" fill="#EFE6D5" stroke="#8C6D3B" strokeWidth="2" />
        <path d="M4 16 V30 C4 37 60 37 60 30 V16" fill="#C59B5F" stroke="#8C6D3B" strokeWidth="2" />
        <ellipse cx="32" cy="14" rx="20" ry="7" fill="none" stroke="#141413" strokeWidth="1" />
      </g>

      {/* Right Vintage Clipper */}
      <g transform="translate(226, 86) rotate(32)" stroke="#EFE6D5" strokeWidth="2" fill="#1A1918">
        <rect x="6" y="10" width="32" height="58" rx="8" stroke="#C59B5F" />
        <rect x="10" y="0" width="24" height="12" rx="2" fill="#EFE6D5" />
      </g>

      {/* Center Classic Barber Pole with independent foreground parallax */}
      <defs>
        <clipPath id="poleClip">
          <rect x="142" y="72" width="56" height="194" rx="28" />
        </clipPath>
      </defs>

      <motion.g style={{ y: poleParallaxY ?? 0 }}>
        {/* Pole Finials */}
        <circle cx="170" cy="48" r="18" fill="#EFE6D5" stroke="#C59B5F" strokeWidth="3" />
        <rect x="136" y="64" width="68" height="10" rx="4" fill="#C59B5F" stroke="#141413" strokeWidth="1.5" />

        <g clipPath="url(#poleClip)">
          <rect x="142" y="72" width="56" height="194" fill="#F5EFE6" />
          <g transform="rotate(-26 170 170)">
            {[-90, -40, 10, 60, 110, 160, 210].map((y, idx) => (
              <rect
                key={idx}
                x="90"
                y={y}
                width="170"
                height="18"
                fill={idx % 2 === 0 ? '#991B1B' : '#1E3A8A'}
              />
            ))}
          </g>
          <rect
            x="146"
            y="76"
            width="12"
            height="186"
            rx="6"
            fill="#FFFFFF"
            fillOpacity="0.26"
          />
        </g>
        <rect x="142" y="72" width="56" height="194" rx="28" fill="none" stroke="#C59B5F" strokeWidth="3.5" />

        <rect x="136" y="264" width="68" height="10" rx="4" fill="#C59B5F" stroke="#141413" strokeWidth="1.5" />
        <circle cx="170" cy="288" r="12" fill="#EFE6D5" stroke="#C59B5F" strokeWidth="2.5" />
      </motion.g>
    </svg>
  </div>
);

export const ServiceToolIllustration: React.FC<{ serviceName: string }> = ({ serviceName }) => {
  const lower = serviceName.toLowerCase();

  if (lower.includes('shave') && !lower.includes('beard')) {
    return (
      <svg
        viewBox="0 0 110 64"
        className="tool-line-art w-24 h-14 text-[#1A1815]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M16 42 L86 14 L92 26 L22 48 Z" fill="#EFE6D5" stroke="#1A1815" />
        <path d="M18 46 C44 58 76 54 96 42" stroke="#8C6D3B" strokeWidth="5.5" strokeLinecap="round" />
        <circle cx="18" cy="45" r="2.5" fill="#C59B5F" />
      </svg>
    );
  }

  if (lower.includes('grooming') || lower.includes('gentlemen')) {
    return (
      <svg
        viewBox="0 0 110 64"
        className="tool-line-art w-24 h-14 text-[#1A1815]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="24" cy="18" r="9" stroke="#1A1815" />
        <circle cx="24" cy="46" r="9" stroke="#1A1815" />
        <line x1="32" y1="22" x2="96" y2="44" stroke="#8C6D3B" strokeWidth="2.8" />
        <line x1="32" y1="42" x2="96" y2="20" stroke="#1A1815" strokeWidth="2.8" />
        <circle cx="52" cy="32" r="2.2" fill="#C59B5F" />
      </svg>
    );
  }

  if (lower.includes('beard') || lower.includes('towel')) {
    return (
      <svg
        viewBox="0 0 110 64"
        className="tool-line-art w-24 h-14 text-[#1A1815]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M38 26 C34 10 56 8 56 26 Z" fill="#F5EFE6" stroke="#8C6D3B" />
        <rect x="39" y="26" width="16" height="8" rx="2" fill="#C59B5F" stroke="#1A1815" />
        <path d="M40 34 L36 52 H58 L54 34 Z" fill="#1A1815" />
        <path d="M68 20 H94 V44 H68 Z" fill="none" stroke="#8C6D3B" strokeDasharray="3 3" />
      </svg>
    );
  }

  // Default: Classic Pomade Tin
  return (
    <svg
      viewBox="0 0 110 64"
      className="tool-line-art w-24 h-14 text-[#1A1815]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <ellipse cx="42" cy="24" rx="26" ry="11" fill="#F5EFE6" stroke="#1A1815" />
      <path d="M16 24 V42 C16 49 68 49 68 42 V24" fill="#C59B5F" fillOpacity="0.35" stroke="#1A1815" />
      <ellipse cx="76" cy="34" rx="22" ry="10" fill="#EFE6D5" stroke="#8C6D3B" />
      <ellipse cx="76" cy="33" rx="14" ry="5" fill="none" stroke="#8C6D3B" strokeWidth="1" />
    </svg>
  );
};
