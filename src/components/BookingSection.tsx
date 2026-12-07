import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Plus, Calendar, Clock } from 'lucide-react';
import type { LayananRecord, PaymentMethod } from '../domain/barbershop';
import { formatRupiah } from '../domain/barbershop';
import type { AuthUser, EnrichedBarber, SlotItem } from '../types';
import { ServiceToolIllustration } from './VintageArtwork';

interface BookingSectionProps {
  layananList: LayananRecord[];
  barbers: EnrichedBarber[];
  today: string;
  selectedBarberId: number;
  onChangeBarberId: (id: number) => void;
  selectedServiceIds: number[];
  onChangeSelectedServiceIds: React.Dispatch<React.SetStateAction<number[]>>;
  user: AuthUser | null;
  onRequireLogin: () => void;
  onBookingCreated: () => void;
  onNotify: (title: string, message: string, variant?: 'success' | 'error') => void;
}

export const BookingSection: React.FC<BookingSectionProps> = ({
  layananList,
  barbers,
  today,
  selectedBarberId,
  onChangeBarberId,
  selectedServiceIds,
  onChangeSelectedServiceIds,
  user,
  onRequireLogin,
  onBookingCreated,
  onNotify,
}) => {
  const [tanggal, setTanggal] = useState<string>(today);
  const [metode, setMetode] = useState<PaymentMethod>('QRIS');
  const [catatan, setCatatan] = useState<string>('');
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(true);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Rolling counter animation state
  const targetTotal = layananList
    .filter((l) => selectedServiceIds.includes(l.id_layanan))
    .reduce((sum, l) => sum + l.harga, 0);
  const targetDuration = layananList
    .filter((l) => selectedServiceIds.includes(l.id_layanan))
    .reduce((sum, l) => sum + l.durasi, 0);

  const [displayTotal, setDisplayTotal] = useState<number>(0);
  const prevTotalRef = useRef<number>(0);

  useEffect(() => {
    const startVal = prevTotalRef.current;
    const endVal = targetTotal;
    if (startVal === endVal) return;

    let rafId = 0;
    const duration = 340;
    const startTime = performance.now();

    const animate = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayTotal(Math.round(startVal + (endVal - startVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      } else {
        prevTotalRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [targetTotal]);

  // Fetch real-time slot availability when barber or date changes
  useEffect(() => {
    if (!selectedBarberId || !tanggal) return;
    let active = true;

    const fetchSlots = async () => {
      setLoadingSlots(true);
      setSelectedSlotId(null);
      try {
        const res = await fetch(
          `/api/ajax_handler?action=cek_jadwal&id_barber=${encodeURIComponent(
            selectedBarberId
          )}&tanggal=${encodeURIComponent(tanggal)}`
        );
        const json = await res.json();
        if (active && json.success) {
          setSlots(json.slots || []);
        }
      } catch {
        if (active) {
          setSlots([]);
        }
      } finally {
        if (active) {
          // Small deliberate settle so skeleton shimmer is smooth and never flickers
          setTimeout(() => {
            if (active) setLoadingSlots(false);
          }, 180);
        }
      }
    };

    fetchSlots();
    return () => {
      active = false;
    };
  }, [selectedBarberId, tanggal]);

  const toggleService = (id: number) => {
    onChangeSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedServices = layananList.filter((l) =>
    selectedServiceIds.includes(l.id_layanan)
  );
  const activeBarber = barbers.find((b) => b.id_barber === selectedBarberId);

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();

    if (selectedServiceIds.length === 0) {
      onNotify('Layanan Belum Dipilih', 'Pilih minimal 1 layanan barbershop terlebih dahulu.', 'error');
      return;
    }
    if (!selectedSlotId) {
      onNotify('Slot Jam Belum Dipilih', 'Pilih salah satu jam jadwal barber yang tersedia.', 'error');
      return;
    }
    if (!user || user.role !== 'pelanggan' || !user.id_pelanggan) {
      onNotify(
        'Login Pelanggan Diperlukan',
        'Silakan masuk menggunakan akun Pelanggan untuk menyelesaikan reservasi.',
        'error'
      );
      onRequireLogin();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'buat_booking',
          id_pelanggan: user.id_pelanggan,
          id_barber: selectedBarberId,
          id_jadwal: selectedSlotId,
          tanggal,
          metode_pembayaran: metode,
          items_layanan: selectedServiceIds,
          catatan,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal membuat reservasi.');
      }

      onNotify('Reservasi Berhasil', json.message, 'success');
      onChangeSelectedServiceIds([]);
      setSelectedSlotId(null);
      setCatatan('');
      onBookingCreated();
    } catch (err) {
      onNotify(
        'Reservasi Gagal',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan booking.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="layanan" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 8 Columns: Vintage Parchment Service Cards */}
      <div className="lg:col-span-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#8C6D3B]/40 pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#EFE6D5]">
              Katalog Layanan &amp; Perawatan
            </h2>
            <p className="text-sm text-[#9B8F81] mt-1">
              Pilih satu atau beberapa layanan untuk dirangkum otomatis ke slip reservasi.
            </p>
          </div>
          <span className="font-ledger text-xs text-[#C59B5F]">
            {layananList.length} Layanan Tersedia
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {layananList.map((layanan) => {
            const isSelected = selectedServiceIds.includes(layanan.id_layanan);
            return (
              <article
                key={layanan.id_layanan}
                className={`vintage-card bg-[#EFE6D5] text-[#1A1815] rounded p-6 border transition-colors flex flex-col justify-between ${
                  isSelected
                    ? 'border-[#D4AF37] ring-2 ring-[#C59B5F]'
                    : 'border-[#C59B5F]/80'
                }`}
              >
                {/* Brass corner rivets */}
                <span className="absolute top-2.5 left-2.5 w-1.5 h-1.5 rounded-full bg-[#8C6D3B]/60" aria-hidden="true" />
                <span className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-[#8C6D3B]/60" aria-hidden="true" />

                <div className="space-y-4 pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="font-display text-xl font-bold leading-snug text-[#1A1815]">
                        {layanan.nama_layanan}
                      </h3>
                      <p className="font-ledger text-xs text-[#5C4E3D]">
                        Durasi {layanan.durasi} menit
                      </p>
                    </div>
                    <ServiceToolIllustration serviceName={layanan.nama_layanan} />
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[#8C6D3B]/35 flex items-center justify-between gap-3">
                  <span className="font-ledger text-lg font-bold text-[#1A1815] tabular-nums">
                    {formatRupiah(layanan.harga)}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleService(layanan.id_layanan)}
                    aria-pressed={isSelected}
                    className={`btn-service-select inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider rounded border whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#1B5E20] text-[#EFE6D5] border-[#2E7D32]'
                        : 'bg-[#141413] text-[#EFE6D5] border-[#8C6D3B] hover:bg-[#2A2620]'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Terpilih
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        Pilih Layanan
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        {/* Vintage Craft Guarantee Strip so left column gives room for pinned booking slip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="bg-[#1A1918] border border-[#8C6D3B]/45 rounded p-4 space-y-1">
            <p className="font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]">
              01 · Ketepatan Jadwal
            </p>
            <p className="text-xs text-[#CEC6B5] leading-relaxed">
              Slot kursi dikunci otomatis agar Anda dilayani tepat waktu tanpa antre.
            </p>
          </div>
          <div className="bg-[#1A1918] border border-[#8C6D3B]/45 rounded p-4 space-y-1">
            <p className="font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]">
              02 · Alat Steril Atelier
            </p>
            <p className="text-xs text-[#CEC6B5] leading-relaxed">
              Pisau cukur, sisir tanduk, dan handuk uap disterilkan sebelum setiap sesi.
            </p>
          </div>
          <div className="bg-[#1A1918] border border-[#8C6D3B]/45 rounded p-4 space-y-1">
            <p className="font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]">
              03 · Pembayaran Fleksibel
            </p>
            <p className="text-xs text-[#CEC6B5] leading-relaxed">
              Selesaikan reservasi dengan QRIS, Transfer Bank, atau tunai di parlor.
            </p>
          </div>
        </div>
      </div>

      {/* Right 4 Columns: Pinned Pilih Jadwal & Barber + Booking Summary */}
      <aside
        id="reservasi"
        data-testid="pinned-booking-aside"
        className="lg:col-span-4 scroll-mt-24 lg:sticky lg:top-24 bg-[#1A1918] border border-[#8C6D3B] rounded overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.65)]"
      >
        <div className="barber-pole-ribbon" />
        <form onSubmit={handleSubmitBooking} className="p-6 space-y-5">
          <div className="border-b border-[#8C6D3B]/40 pb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#EFE6D5]">
                Pilih Jadwal &amp; Barber
              </h2>
              <p className="text-xs text-[#9B8F81] mt-0.5">
                Cek slot ketersediaan secara real-time
              </p>
            </div>
            {activeBarber && (
              <span
                className={`inline-flex items-center gap-1.5 font-ledger text-[11px] whitespace-nowrap shrink-0 ${
                  activeBarber.status === 'Tersedia'
                    ? 'text-emerald-400'
                    : activeBarber.status === 'Sedang Melayani'
                    ? 'text-amber-400'
                    : 'text-red-400'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeBarber.status === 'Tersedia'
                      ? 'bg-emerald-400 live-dot-pulse'
                      : activeBarber.status === 'Sedang Melayani'
                      ? 'bg-amber-400'
                      : 'bg-red-400'
                  }`}
                />
                {activeBarber.status}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="booking-barber-select"
              className="block font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
            >
              Master Barber
            </label>
            <select
              id="booking-barber-select"
              value={selectedBarberId}
              onChange={(e) => onChangeBarberId(Number(e.target.value))}
              className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2.5 text-sm text-[#EFE6D5] focus:outline-none focus:border-[#D4AF37]"
            >
              {barbers.map((b) => (
                <option key={b.id_barber} value={b.id_barber}>
                  {b.nama} — {b.status}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="booking-date-input"
                className="flex items-center gap-1.5 font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
              >
                <Calendar className="w-3.5 h-3.5" />
                Tanggal
              </label>
              <input
                id="booking-date-input"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="booking-method-select"
                className="block font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
              >
                Metode Bayar
              </label>
              <select
                id="booking-method-select"
                value={metode}
                onChange={(e) => setMetode(e.target.value as PaymentMethod)}
                className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5] focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="QRIS">QRIS</option>
                <option value="Transfer Bank">Transfer Bank</option>
                <option value="Cash">Cash di Tempat</option>
              </select>
            </div>
          </div>

          {/* Slot Jadwal Real-Time */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]">
                <Clock className="w-3.5 h-3.5" />
                Slot Jam Tersedia
              </span>
              <span className="font-ledger text-[11px] text-[#9B8F81]">
                {slots.filter((s) => s.status === 'Tersedia').length} kosong
              </span>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-2 gap-2" aria-label="Memuat slot jadwal">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="slot-skeleton" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <div className="border border-[#8C6D3B]/35 rounded p-4 text-center text-xs text-[#9B8F81]">
                Belum ada jadwal dibuka pada tanggal {tanggal}. Silakan pilih tanggal lain.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {slots.map((slot, idx) => {
                  const isAvailable = slot.status === 'Tersedia';
                  const isChosen = selectedSlotId === slot.id_jadwal;
                  return (
                    <button
                      key={slot.id_jadwal}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => setSelectedSlotId(slot.id_jadwal)}
                      style={{ animationDelay: `${idx * 40}ms` }}
                      className={`slot-pill px-2.5 py-2 rounded border font-ledger text-xs tabular-nums whitespace-nowrap ${
                        isChosen
                          ? 'bg-[#C59B5F] text-[#141413] border-[#D4AF37] font-bold shadow-[0_0_12px_rgba(197,155,95,0.35)]'
                          : isAvailable
                          ? 'bg-[#141413] text-[#EFE6D5] border-[#8C6D3B] hover:border-[#C59B5F]'
                          : 'bg-[#141413]/50 text-[#9B8F81]/40 border-[#4F453A]/30 line-through cursor-not-allowed'
                      }`}
                    >
                      {slot.jam_mulai} - {slot.jam_selesai}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Catatan opsional */}
          <div className="space-y-1.5">
            <label
              htmlFor="booking-notes-input"
              className="block font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
            >
              Catatan Gaya (Opsional)
            </label>
            <input
              id="booking-notes-input"
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Taper fade tipis, sisir belah samping"
              className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-xs text-[#EFE6D5] placeholder:text-[#9B8F81]/50 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {/* Ringkasan Layanan Terpilih */}
          <div className="border-t border-[#8C6D3B]/40 pt-4 space-y-2.5">
            <p className="font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]">
              Ringkasan Booking
            </p>

            <AnimatePresence mode="wait" initial={false}>
              {selectedServices.length === 0 ? (
                <motion.p
                  key="summary-empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className="text-xs text-[#9B8F81] italic py-1"
                >
                  Pilih layanan pada katalog di sebelah kiri untuk menambahkan ke slip reservasi.
                </motion.p>
              ) : (
                <motion.div
                  key="summary-list"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-1.5 max-h-40 overflow-y-auto pr-1"
                >
                  <AnimatePresence initial={false}>
                    {selectedServices.map((item) => (
                      <motion.div
                        key={item.id_layanan}
                        layout
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="flex items-center justify-between gap-2 py-1.5 border-b border-[#8C6D3B]/25 text-xs"
                      >
                        <div>
                          <p className="font-medium text-[#EFE6D5]">{item.nama_layanan}</p>
                          <p className="font-ledger text-[11px] text-[#9B8F81]">{item.durasi} menit</p>
                        </div>
                        <span className="font-ledger text-[#C59B5F] tabular-nums shrink-0">
                          {formatRupiah(item.harga)}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between text-xs font-ledger text-[#9B8F81] pt-1">
              <span>Estimasi Durasi</span>
              <span>{targetDuration} menit</span>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="font-display text-base font-semibold text-[#EFE6D5]">Total Harga</span>
              <span
                data-testid="booking-total-harga"
                className="font-ledger text-xl font-bold text-[#C59B5F] tabular-nums"
              >
                {formatRupiah(displayTotal)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 bg-gradient-to-b from-[#C59B5F] to-[#A88047] text-[#141413] font-bold text-xs uppercase tracking-wider rounded border border-[#D4AF37] hover:shadow-[0_0_20px_rgba(212,175,55,0.3)] active:scale-[0.98] disabled:opacity-60 transition-all"
          >
            {submitting ? 'Memproses Reservasi...' : 'Konfirmasi Reservasi'}
          </button>
        </form>
      </aside>
    </section>
  );
};
