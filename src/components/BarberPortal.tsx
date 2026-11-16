import React, { useState } from 'react';
import { CheckCircle2, Calendar } from 'lucide-react';
import { formatRupiah, VALID_BARBER_STATUSES } from '../domain/barbershop';
import type { BarberStatus } from '../domain/barbershop';
import type { AuthUser, EnrichedBarber, EnrichedBooking, SlotItem } from '../types';

interface BarberPortalProps {
  user: AuthUser;
  barberProfile: EnrichedBarber | undefined;
  slots: SlotItem[];
  bookings: EnrichedBooking[];
  today: string;
  onChangeStatus: (idBarber: number, status: BarberStatus) => Promise<void>;
  onCompleteBooking: (idBooking: number) => Promise<void>;
}

export const BarberPortal: React.FC<BarberPortalProps> = ({
  user,
  barberProfile,
  slots,
  bookings,
  today,
  onChangeStatus,
  onCompleteBooking,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const idBarber = barberProfile?.id_barber ?? user.id_barber ?? 1;
  const currentStatus: BarberStatus = barberProfile?.status ?? 'Tersedia';
  const activeIdx = Math.max(0, VALID_BARBER_STATUSES.indexOf(currentStatus));

  const daySlots = slots
    .filter((s) => s.id_barber === idBarber && s.tanggal === selectedDate)
    .sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai));

  return (
    <section className="space-y-8 py-8">
      {/* Header & Live Segmented Status Switcher */}
      <div className="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="font-ledger text-xs uppercase tracking-[0.18em] text-[#C59B5F]">
            Portal Barber · Kursi #{idBarber}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#EFE6D5]">
            {barberProfile?.nama ?? user.nama}
          </h1>
          <p className="text-sm text-[#CEC6B5]">
            {barberProfile?.spesialisasi ?? user.spesialisasi}
          </p>
        </div>

        <div className="space-y-2 w-full sm:w-auto overflow-x-auto">
          <p className="font-ledger text-[11px] uppercase tracking-wider text-[#9B8F81]">
            Status Kursi Real-Time
          </p>
          <div
            role="radiogroup"
            aria-label="Status kursi barber"
            className="relative grid grid-cols-4 bg-[#141413] border border-[#8C6D3B] rounded p-1 min-w-[480px]"
          >
            {/* Sliding pill indicator */}
            <div
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-1 rounded bg-gradient-to-b from-[#C59B5F] to-[#A88047] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{
                width: `calc(${100 / VALID_BARBER_STATUSES.length}% - 2px)`,
                transform: `translateX(${activeIdx * 100}%)`,
              }}
            />
            {VALID_BARBER_STATUSES.map((st) => {
              const isActive = st === currentStatus;
              return (
                <button
                  key={st}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => onChangeStatus(idBarber, st)}
                  className={`relative z-10 px-3 py-2 text-[11px] font-ledger transition-colors whitespace-nowrap text-center ${
                    isActive ? 'text-[#141413] font-bold' : 'text-[#EFE6D5] hover:text-[#C59B5F]'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Daily Schedule List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#8C6D3B]/40 pb-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#EFE6D5]">
              Jadwal Pelanggan Harian
            </h2>
            <p className="text-xs text-[#9B8F81] mt-0.5">
              Pantau slot yang terisi dan selesaikan layanan setelah perawatan berakhir.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-ledger text-[#C59B5F]">
            <Calendar className="w-4 h-4" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-[#1A1918] border border-[#8C6D3B] rounded px-3 py-1.5 text-xs text-[#EFE6D5]"
            />
          </label>
        </div>

        {daySlots.length === 0 ? (
          <div className="bg-[#1A1918] border border-[#8C6D3B]/40 rounded p-8 text-center text-sm text-[#9B8F81]">
            Belum ada slot terjadwal pada tanggal {selectedDate}.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {daySlots.map((slot) => {
              const bk = bookings.find(
                (b) => b.id_jadwal === slot.id_jadwal && b.status !== 'Dibatalkan'
              );
              return (
                <div
                  key={slot.id_jadwal}
                  className="bg-[#1A1918] border border-[#8C6D3B]/50 rounded p-5 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-ledger text-sm font-bold text-[#C59B5F]">
                      {slot.jam_mulai} - {slot.jam_selesai} WIB
                    </p>
                    {bk ? (
                      <>
                        <p className="font-display text-lg font-bold text-[#EFE6D5]">
                          {bk.nama_pelanggan}
                        </p>
                        <p className="text-xs text-[#CEC6B5]">{bk.daftar_layanan}</p>
                        <p className="font-ledger text-xs text-[#9B8F81]">
                          {formatRupiah(bk.total_harga)} · Pembayaran: {bk.status_pembayaran}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-[#9B8F81] italic">Slot terbuka ({slot.status})</p>
                    )}
                  </div>

                  <div className="text-right space-y-2 shrink-0">
                    <span
                      className={`inline-block px-2.5 py-1 rounded border font-ledger text-[11px] ${
                        bk?.status === 'Selesai'
                          ? 'text-emerald-400 border-emerald-700/60 bg-emerald-950/30'
                          : bk
                          ? 'text-amber-400 border-amber-700/60 bg-amber-950/30'
                          : 'text-[#9B8F81] border-[#8C6D3B]/40'
                      }`}
                    >
                      {bk ? bk.status : slot.status}
                    </span>

                    {bk && (bk.status === 'Menunggu' || bk.status === 'Dikonfirmasi') && (
                      <button
                        type="button"
                        onClick={() => onCompleteBooking(bk.id_booking)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#C59B5F] text-[#141413] rounded hover:bg-[#D4AF37] transition-colors ml-auto"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tandai Selesai
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
