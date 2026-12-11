import React, { useMemo, useState } from 'react';
import { Check, CheckCheck, Plus, Trash2, XCircle } from 'lucide-react';
import type { LayananRecord } from '../domain/barbershop';
import { formatRupiah, getLocalDateOffset } from '../domain/barbershop';
import type { EnrichedBarber, EnrichedBooking } from '../types';

interface AdminDashboardProps {
  layananList: LayananRecord[];
  barbers: EnrichedBarber[];
  bookings: EnrichedBooking[];
  onRefresh: () => void;
  onNotify: (title: string, message: string, variant?: 'success' | 'error') => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  layananList,
  barbers,
  bookings,
  onRefresh,
  onNotify,
}) => {
  const [startDate, setStartDate] = useState<string>(getLocalDateOffset(-7));
  const [endDate, setEndDate] = useState<string>(getLocalDateOffset(7));

  // Layanan Form State
  const [namaLayanan, setNamaLayanan] = useState('');
  const [durasiLayanan, setDurasiLayanan] = useState(45);
  const [hargaLayanan, setHargaLayanan] = useState(80000);
  const [deletingLayananId, setDeletingLayananId] = useState<number | null>(null);

  // Jadwal Form State
  const [slotBarberId, setSlotBarberId] = useState<number>(barbers[0]?.id_barber ?? 1);
  const [slotTanggal, setSlotTanggal] = useState<string>(getLocalDateOffset(0));
  const [slotJamMulai, setSlotJamMulai] = useState<string>('17:00');
  const [slotJamSelesai, setSlotJamSelesai] = useState<string>('18:00');

  // Barber Form State
  const [barberNama, setBarberNama] = useState('');
  const [barberTelp, setBarberTelp] = useState('');
  const [barberEmail, setBarberEmail] = useState('');
  const [barberUsername, setBarberUsername] = useState('');
  const [barberSpesialisasi, setBarberSpesialisasi] = useState('');

  const callAdminApi = async (payload: Record<string, unknown>) => {
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Operasi gagal.');
      }
      onNotify('Operasi Berhasil', json.message, 'success');
      onRefresh();
    } catch (err) {
      onNotify(
        'Operasi Gagal',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'error'
      );
    }
  };

  const laporan = useMemo(() => {
    const filtered = bookings.filter((b) => b.tanggal >= startDate && b.tanggal <= endDate);
    const totalPendapatan = filtered
      .filter((b) => b.status_pembayaran === 'Lunas')
      .reduce((acc, b) => acc + b.total_harga, 0);
    const totalSelesai = filtered.filter((b) => b.status === 'Selesai').length;
    const totalLunas = filtered.filter((b) => b.status_pembayaran === 'Lunas').length;
    return { filtered, totalPendapatan, totalSelesai, totalLunas };
  }, [bookings, startDate, endDate]);

  return (
    <section className="space-y-10 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#8C6D3B]/40 pb-4">
        <div>
          <p className="font-ledger text-xs uppercase tracking-[0.18em] text-[#C59B5F]">
            Dashboard Admin · Manajemen Operasional
          </p>
          <h1 className="font-display text-3xl font-bold text-[#EFE6D5] mt-1">
            Pusat Kontrol Barbershop
          </h1>
        </div>

        {/* Date Filter for Laporan */}
        <div className="flex flex-wrap items-center gap-2 bg-[#1A1918] border border-[#8C6D3B]/60 rounded px-3 py-2">
          <span className="font-ledger text-[11px] text-[#C59B5F] uppercase">Periode Laporan:</span>
          <input
            type="date"
            aria-label="Tanggal mulai laporan"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="bg-[#141413] border border-[#8C6D3B]/60 rounded px-2 py-1 text-xs font-ledger text-[#EFE6D5]"
          />
          <span className="text-xs text-[#9B8F81]">s/d</span>
          <input
            type="date"
            aria-label="Tanggal akhir laporan"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="bg-[#141413] border border-[#8C6D3B]/60 rounded px-2 py-1 text-xs font-ledger text-[#EFE6D5]"
          />
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5">
          <p className="font-ledger text-xs text-[#9B8F81] uppercase">Pendapatan Lunas</p>
          <p
            data-testid="admin-total-pendapatan"
            className="font-ledger text-2xl font-bold text-[#C59B5F] mt-2 tabular-nums"
          >
            {formatRupiah(laporan.totalPendapatan)}
          </p>
        </div>
        <div className="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5">
          <p className="font-ledger text-xs text-[#9B8F81] uppercase">Transaksi Periode Ini</p>
          <p className="font-ledger text-2xl font-bold text-[#EFE6D5] mt-2 tabular-nums">
            {laporan.filtered.length}
          </p>
        </div>
        <div className="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5">
          <p className="font-ledger text-xs text-[#9B8F81] uppercase">Lunas / Selesai</p>
          <p className="font-ledger text-2xl font-bold text-emerald-400 mt-2 tabular-nums">
            {laporan.totalLunas} / {laporan.totalSelesai}
          </p>
        </div>
        <div className="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5">
          <p className="font-ledger text-xs text-[#9B8F81] uppercase">Master Barber Aktif</p>
          <p className="font-ledger text-2xl font-bold text-[#EFE6D5] mt-2 tabular-nums">
            {barbers.length}
          </p>
        </div>
      </div>

      {/* Booking & Payment Verification Table */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#EFE6D5]">
          Manajemen Booking &amp; Verifikasi Pembayaran
        </h2>
        <div className="overflow-x-auto bg-[#1A1918] border border-[#8C6D3B]/60 rounded">
          <table className="w-full text-left text-sm">
          <thead className="border-b border-[#8C6D3B]/40 font-ledger text-xs text-[#C59B5F] uppercase">
              <tr>
                <th className="py-3 px-3">ID</th>
                <th className="py-3 px-3">Pelanggan</th>
                <th className="py-3 px-3">Barber</th>
                <th className="py-3 px-3">Jadwal</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Pembayaran</th>
                <th className="py-3 px-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#8C6D3B]/20">
              {laporan.filtered.map((bk) => (
                <tr key={bk.id_booking} className="hover:bg-[#EFE6D5]/[0.03]">
                  <td className="py-3 px-3 font-ledger text-xs whitespace-nowrap">#BK-{String(bk.id_booking).padStart(4, '0')}</td>
                  <td className="py-3 px-3 font-medium whitespace-nowrap">{bk.nama_pelanggan}</td>
                  <td className="py-3 px-3 text-[#CEC6B5] whitespace-nowrap">{bk.nama_barber}</td>
                  <td className="py-3 px-3 font-ledger text-xs whitespace-nowrap">
                    {bk.tanggal} · {bk.jam}
                  </td>
                  <td className="py-3 px-3 font-ledger text-right tabular-nums text-[#C59B5F] whitespace-nowrap">
                    {formatRupiah(bk.total_harga)}
                  </td>
                  <td className="py-3 px-3 font-ledger text-xs whitespace-nowrap">{bk.status}</td>
                  <td className="py-3 px-3 font-ledger text-xs whitespace-nowrap">
                    {bk.metode_pembayaran} ·{' '}
                    <span
                      className={
                        bk.status_pembayaran === 'Lunas' ? 'text-emerald-400' : 'text-amber-400'
                      }
                    >
                      {bk.status_pembayaran}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      {bk.status === 'Menunggu' && (
                        <button
                          type="button"
                          onClick={() =>
                            callAdminApi({ action: 'konfirmasi_booking', id_booking: bk.id_booking })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#C59B5F] text-[#141413] rounded hover:bg-[#D4AF37] whitespace-nowrap"
                        >
                          <Check className="w-3 h-3" />
                          Konfirmasi
                        </button>
                      )}
                      {bk.id_pembayaran && bk.status_pembayaran !== 'Lunas' && bk.status !== 'Dibatalkan' && (
                        <button
                          type="button"
                          onClick={() =>
                            callAdminApi({
                              action: 'verifikasi_pembayaran',
                              id_pembayaran: bk.id_pembayaran,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#2E7D32] text-[#EFE6D5] rounded hover:bg-[#1B5E20] whitespace-nowrap"
                        >
                          <CheckCheck className="w-3 h-3" />
                          Verifikasi Lunas
                        </button>
                      )}
                      {(bk.status === 'Menunggu' || bk.status === 'Dikonfirmasi') && (
                        <button
                          type="button"
                          onClick={() =>
                            callAdminApi({ action: 'batalkan_booking', id_booking: bk.id_booking })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold border border-[#991B1B] text-[#F87171] rounded hover:bg-[#991B1B]/20 whitespace-nowrap"
                        >
                          <XCircle className="w-3 h-3" />
                          Batalkan
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Kelola Layanan & Kelola Jadwal/Barber */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Kelola Layanan */}
        <div className="lg:col-span-6 bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-6 space-y-5">
          <h3 className="font-display text-xl font-semibold text-[#EFE6D5]">
            Kelola Layanan Barbershop
          </h3>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await callAdminApi({
                action: 'kelola_layanan',
                sub_aksi: 'tambah',
                nama_layanan: namaLayanan,
                durasi: durasiLayanan,
                harga: hargaLayanan,
              });
              setNamaLayanan('');
            }}
            className="space-y-3 border-b border-[#8C6D3B]/35 pb-5"
          >
            <div className="space-y-1">
              <label
                htmlFor="admin-nama-layanan"
                className="block font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
              >
                Nama Layanan
              </label>
              <input
                id="admin-nama-layanan"
                type="text"
                required
                aria-label="Nama Layanan Baru"
                value={namaLayanan}
                onChange={(e) => setNamaLayanan(e.target.value)}
                placeholder="Nama layanan (misal: Royal Hot Towel Shave)"
                className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="admin-durasi-layanan"
                  className="block font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
                >
                  Durasi (Menit)
                </label>
                <select
                  id="admin-durasi-layanan"
                  aria-label="Durasi Layanan (menit)"
                  value={durasiLayanan}
                  onChange={(e) => setDurasiLayanan(Number(e.target.value))}
                  className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5] focus:outline-none focus:border-[#D4AF37]"
                >
                  {[15, 20, 30, 45, 60, 75, 90, 120].map((menit) => (
                    <option key={menit} value={menit}>
                      {menit} menit
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="admin-harga-layanan"
                  className="block font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
                >
                  Harga (Rp)
                </label>
                <input
                  id="admin-harga-layanan"
                  type="number"
                  required
                  min={0}
                  step={5000}
                  aria-label="Harga Layanan (Rp)"
                  value={hargaLayanan}
                  onChange={(e) => setHargaLayanan(Number(e.target.value))}
                  className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#C59B5F] text-[#141413] rounded hover:bg-[#D4AF37]"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Layanan
            </button>
          </form>

          <div className="space-y-2">
            {layananList.map((l) => (
              <div
                key={l.id_layanan}
                className="flex items-center justify-between py-2 border-b border-[#8C6D3B]/25 text-sm"
              >
                <div>
                  <p className="font-medium text-[#EFE6D5]">{l.nama_layanan}</p>
                  <p className="font-ledger text-xs text-[#9B8F81]">{l.durasi} menit</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-ledger text-[#C59B5F] tabular-nums">
                    {formatRupiah(l.harga)}
                  </span>
                  <button
                    type="button"
                    disabled={deletingLayananId === l.id_layanan}
                    aria-label={`Hapus layanan ${l.nama_layanan}`}
                    onClick={async () => {
                      if (deletingLayananId === l.id_layanan) return;
                      setDeletingLayananId(l.id_layanan);
                      try {
                        await callAdminApi({
                          action: 'kelola_layanan',
                          sub_aksi: 'hapus',
                          id_layanan: l.id_layanan,
                        });
                      } finally {
                        setDeletingLayananId(null);
                      }
                    }}
                    className="p-1.5 text-red-400 hover:bg-red-950/40 disabled:opacity-40 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Kelola Jadwal & Tambah Barber */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#EFE6D5]">
              Buka Slot Jadwal Barber
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                callAdminApi({
                  action: 'kelola_jadwal',
                  sub_aksi: 'tambah',
                  id_barber: slotBarberId,
                  tanggal: slotTanggal,
                  jam_mulai: slotJamMulai,
                  jam_selesai: slotJamSelesai,
                });
              }}
              className="grid grid-cols-2 gap-3"
            >
              <select
                value={slotBarberId}
                onChange={(e) => setSlotBarberId(Number(e.target.value))}
                className="col-span-2 bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
              >
                {barbers.map((b) => (
                  <option key={b.id_barber} value={b.id_barber}>
                    {b.nama}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={slotTanggal}
                onChange={(e) => setSlotTanggal(e.target.value)}
                className="col-span-2 bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
              />
              <div className="space-y-1">
                <label
                  htmlFor="admin-slot-mulai"
                  className="block font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
                >
                  Jam Mulai
                </label>
                <input
                  id="admin-slot-mulai"
                  type="time"
                  value={slotJamMulai}
                  onChange={(e) => setSlotJamMulai(e.target.value)}
                  className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="admin-slot-selesai"
                  className="block font-ledger text-[11px] uppercase tracking-wider text-[#C59B5F]"
                >
                  Jam Selesai
                </label>
                <input
                  id="admin-slot-selesai"
                  type="time"
                  value={slotJamSelesai}
                  onChange={(e) => setSlotJamSelesai(e.target.value)}
                  className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                />
              </div>
              <button
                type="submit"
                className="col-span-2 py-2 text-xs font-bold uppercase tracking-wider bg-[#C59B5F] text-[#141413] rounded hover:bg-[#D4AF37]"
              >
                Tambah Slot Jadwal
              </button>
            </form>
          </div>

          <div className="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#EFE6D5]">
              Registrasi Master Barber Baru
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await callAdminApi({
                  action: 'kelola_barber',
                  nama: barberNama,
                  no_telepon: barberTelp,
                  email: barberEmail,
                  username: barberUsername,
                  spesialisasi: barberSpesialisasi,
                });
                setBarberNama('');
                setBarberTelp('');
                setBarberEmail('');
                setBarberUsername('');
                setBarberSpesialisasi('');
              }}
              className="grid grid-cols-2 gap-3"
            >
              <input
                type="text"
                required
                value={barberNama}
                onChange={(e) => setBarberNama(e.target.value)}
                placeholder="Nama Lengkap Barber"
                className="col-span-2 bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
              />
              <input
                type="text"
                required
                value={barberUsername}
                onChange={(e) => setBarberUsername(e.target.value)}
                placeholder="Username"
                className="bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
              />
              <input
                type="text"
                required
                value={barberTelp}
                onChange={(e) => setBarberTelp(e.target.value)}
                placeholder="No. Telepon"
                className="bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
              />
              <input
                type="email"
                required
                value={barberEmail}
                onChange={(e) => setBarberEmail(e.target.value)}
                placeholder="Email Barber"
                className="col-span-2 bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
              />
              <input
                type="text"
                required
                value={barberSpesialisasi}
                onChange={(e) => setBarberSpesialisasi(e.target.value)}
                placeholder="Spesialisasi (misal: Classic Scissor Cut)"
                className="col-span-2 bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
              />
              <button
                type="submit"
                className="col-span-2 py-2 text-xs font-bold uppercase tracking-wider border border-[#8C6D3B] text-[#C59B5F] rounded hover:bg-[#C59B5F]/10"
              >
                Daftarkan Barber
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
