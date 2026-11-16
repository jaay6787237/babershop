import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CreditCard, Star, XCircle, PlusCircle } from 'lucide-react';
import { formatRupiah } from '../domain/barbershop';
import type { AuthUser, EnrichedBooking } from '../types';

interface CustomerDashboardProps {
  user: AuthUser;
  bookings: EnrichedBooking[];
  onGoToBooking: () => void;
  onOpenPayment: (booking: EnrichedBooking) => void;
  onOpenReview: (booking: EnrichedBooking) => void;
  onCancelBooking: (idBooking: number) => void;
}

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  user,
  bookings,
  onGoToBooking,
  onOpenPayment,
  onOpenReview,
  onCancelBooking,
}) => {
  const myBookings = bookings.filter((b) => b.id_pelanggan === user.id_pelanggan);

  return (
    <section className="space-y-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#8C6D3B]/40 pb-5">
        <div>
          <p className="font-ledger text-xs uppercase tracking-[0.18em] text-[#C59B5F]">
            Dashboard Pelanggan
          </p>
          <h1 className="font-display text-3xl font-bold text-[#EFE6D5] mt-1">
            Selamat Datang, {user.nama}
          </h1>
          <p className="text-sm text-[#9B8F81] mt-1">
            {user.alamat || 'Pelanggan Terdaftar'} · Bergabung {user.tanggal_daftar || '-'}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToBooking}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider bg-gradient-to-b from-[#C59B5F] to-[#A88047] text-[#141413] border border-[#D4AF37] rounded hover:shadow-[0_0_16px_rgba(212,175,55,0.3)] transition-all whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          Buat Reservasi Baru
        </button>
      </div>

      {myBookings.length === 0 ? (
        <div className="bg-[#1A1918] border border-[#8C6D3B]/50 rounded p-10 text-center space-y-4">
          <p className="font-display text-xl text-[#EFE6D5]">Belum Ada Riwayat Reservasi</p>
          <p className="text-sm text-[#9B8F81] max-w-md mx-auto">
            Pilih layanan dan jadwal barber favorit Anda untuk mencetak slip reservasi pertama Anda.
          </p>
          <button
            type="button"
            onClick={onGoToBooking}
            className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider bg-[#C59B5F] text-[#141413] rounded"
          >
            Pesan Sekarang
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <AnimatePresence initial={false}>
          {myBookings.map((bk, idx) => {
            const ticketCode = `#BK-${String(bk.id_booking).padStart(4, '0')}`;
            const statusStyle =
              bk.status === 'Selesai'
                ? 'text-[#1B5E20] border-[#2E7D32] bg-[#2E7D32]/10'
                : bk.status === 'Dikonfirmasi'
                ? 'text-[#1E3A8A] border-[#1E3A8A] bg-[#1E3A8A]/10'
                : bk.status === 'Dibatalkan'
                ? 'text-[#991B1B] border-[#991B1B] bg-[#991B1B]/10'
                : 'text-[#B45309] border-[#D97706] bg-[#D97706]/10';

            return (
              <motion.article
                key={bk.id_booking}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.2), ease: [0.16, 1, 0.3, 1] }}
                className="bg-[#EFE6D5] text-[#1A1815] border border-[#C59B5F] rounded overflow-hidden shadow-[0_14px_28px_rgba(0,0,0,0.55)]"
              >
                <div className="barber-pole-ribbon" />
                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-ledger text-xs font-bold text-[#991B1B]">
                      SLIP {ticketCode}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded border font-ledger text-[11px] font-bold uppercase ${statusStyle}`}
                    >
                      {bk.status}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-xl font-bold text-[#1A1815]">
                      {bk.nama_barber}
                    </h2>
                    <p className="text-xs text-[#5C4E3D] mt-0.5">{bk.daftar_layanan}</p>
                  </div>

                  <div className="flex items-center justify-between border-y border-[#8C6D3B]/35 py-2.5 font-ledger text-xs">
                    <span>
                      {bk.tanggal} · {bk.jam} WIB
                    </span>
                    <span className="text-base font-bold text-[#1A1815] tabular-nums">
                      {formatRupiah(bk.total_harga)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="font-ledger text-xs text-[#3A332B]">
                      Pembayaran: <strong>{bk.metode_pembayaran}</strong> ·{' '}
                      <span
                        className={
                          bk.status_pembayaran === 'Lunas'
                            ? 'text-[#1B5E20] font-bold'
                            : 'text-[#B45309] font-bold'
                        }
                      >
                        {bk.status_pembayaran}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {bk.status_pembayaran === 'Belum Bayar' && bk.status !== 'Dibatalkan' && (
                        <button
                          type="button"
                          onClick={() => onOpenPayment(bk)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#141413] text-[#EFE6D5] rounded hover:bg-[#2A2620] transition-colors"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Bayar Sekarang
                        </button>
                      )}

                      {(bk.status === 'Menunggu' || bk.status === 'Dikonfirmasi') && (
                        <button
                          type="button"
                          onClick={() => onCancelBooking(bk.id_booking)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-[#991B1B] text-[#991B1B] rounded hover:bg-[#991B1B]/10 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Batalkan
                        </button>
                      )}

                      {bk.status === 'Selesai' && !bk.id_review && (
                        <button
                          type="button"
                          onClick={() => onOpenReview(bk)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#C59B5F] text-[#141413] border border-[#8C6D3B] rounded hover:bg-[#D4AF37] transition-colors"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Beri Review
                        </button>
                      )}
                    </div>
                  </div>

                  {bk.id_review && (
                    <div className="bg-[#E5DAC4] border border-[#8C6D3B]/40 rounded p-3 text-xs space-y-1">
                      <p className="font-ledger font-bold text-[#8C6D3B]">
                        Ulasan Anda: {'★'.repeat(bk.rating ?? 5)}
                      </p>
                      <p className="text-[#3A332B] italic">&ldquo;{bk.komentar}&rdquo;</p>
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
};
