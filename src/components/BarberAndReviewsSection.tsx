import React from 'react';
import { Star } from 'lucide-react';
import type { EnrichedBarber, EnrichedReview } from '../types';

interface BarberAndReviewsSectionProps {
  barbers: EnrichedBarber[];
  reviews: EnrichedReview[];
  selectedBarberId: number;
  onSelectBarber: (idBarber: number) => void;
}

export const BarberAndReviewsSection: React.FC<BarberAndReviewsSectionProps> = ({
  barbers,
  reviews,
  selectedBarberId,
  onSelectBarber,
}) => {
  return (
    <section id="barber" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4">
      {/* Master Barber Roster */}
      <div className="lg:col-span-7 space-y-5">
        <div className="border-b border-[#8C6D3B]/40 pb-3">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#EFE6D5]">
            Master Barber &amp; Status Kursi
          </h2>
          <p className="text-sm text-[#9B8F81] mt-1">
            Pantau status ketersediaan barber secara langsung sebelum memilih jam kedatangan.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {barbers.map((barber) => {
            const isSelected = barber.id_barber === selectedBarberId;
            const statusTone =
              barber.status === 'Tersedia'
                ? 'text-emerald-400 border-emerald-700/60 bg-emerald-950/30'
                : barber.status === 'Sedang Melayani'
                ? 'text-amber-400 border-amber-700/60 bg-amber-950/30'
                : 'text-red-400 border-red-800/60 bg-red-950/30';

            return (
              <article
                key={barber.id_barber}
                className={`vintage-card bg-[#1A1918] rounded p-5 border flex flex-col justify-between gap-4 ${
                  isSelected ? 'border-[#D4AF37]' : 'border-[#8C6D3B]/50'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-ledger text-[11px] text-[#C59B5F]">
                      Kursi #{barber.id_barber}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border font-ledger text-[11px] whitespace-nowrap ${statusTone}`}
                    >
                      {barber.status === 'Tersedia' && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 live-dot-pulse" />
                      )}
                      {barber.status}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-bold text-[#EFE6D5]">
                      {barber.nama}
                    </h3>
                    <p className="text-xs text-[#CEC6B5] mt-1 leading-relaxed">
                      {barber.spesialisasi}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#8C6D3B]/30 space-y-3">
                  <div className="flex items-center gap-1.5 font-ledger text-xs text-[#D4AF37]">
                    <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                    <span>{barber.rating_rata.toFixed(1)}</span>
                    <span className="text-[#9B8F81]">({barber.jumlah_review} ulasan)</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectBarber(barber.id_barber)}
                    className={`w-full py-2 px-3 rounded border text-xs font-bold uppercase tracking-wider transition-colors ${
                      isSelected
                        ? 'bg-[#C59B5F] text-[#141413] border-[#D4AF37]'
                        : 'bg-transparent text-[#C59B5F] border-[#8C6D3B] hover:bg-[#C59B5F]/10'
                    }`}
                  >
                    {isSelected ? 'Barber Dipilih' : 'Pilih Barber Ini'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Customer Reviews */}
      <div className="lg:col-span-5 space-y-5">
        <div className="border-b border-[#8C6D3B]/40 pb-3">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#EFE6D5]">
            Ulasan Pelanggan
          </h2>
          <p className="text-sm text-[#9B8F81] mt-1">
            Penilaian autentik setelah perawatan selesai di kursi kami.
          </p>
        </div>

        {reviews.length === 0 ? (
          <div className="bg-[#1A1918] border border-[#8C6D3B]/40 rounded p-6 text-sm text-[#9B8F81]">
            Belum ada ulasan tercatat.
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.slice(0, 4).map((rev) => (
              <blockquote
                key={rev.id_review}
                className="bg-[#1A1918] border border-[#8C6D3B]/45 rounded p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-[#D4AF37]" aria-label={`Rating ${rev.rating} dari 5`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < rev.rating ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#4F453A]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-ledger text-[11px] text-[#9B8F81]">{rev.tanggal}</span>
                </div>
                <p className="text-sm text-[#EFE6D5] leading-relaxed">&ldquo;{rev.komentar}&rdquo;</p>
                <footer className="text-xs text-[#C59B5F] font-medium">
                  {rev.nama_pelanggan} · Barber: {rev.nama_barber}
                </footer>
              </blockquote>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
