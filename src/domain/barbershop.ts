export type UserRole = 'admin' | 'barber' | 'pelanggan';
export type BarberStatus = 'Tersedia' | 'Sedang Melayani' | 'Istirahat' | 'Libur';
export type JadwalStatus = 'Tersedia' | 'Dipesan' | 'Libur';
export type BookingStatus = 'Menunggu' | 'Dikonfirmasi' | 'Selesai' | 'Dibatalkan';
export type PaymentMethod = 'Cash' | 'QRIS' | 'Transfer Bank';
export type PaymentStatus = 'Belum Bayar' | 'Menunggu Verifikasi' | 'Lunas';

export interface PenggunaRecord {
  id_pengguna: number;
  nama: string;
  no_telepon: string;
  email: string;
  username: string;
  password: string;
  role: UserRole;
}

export interface AdminRecord {
  id_admin: number;
  id_pengguna: number;
  hak_akses: string;
}

export interface BarberRecord {
  id_barber: number;
  id_pengguna: number;
  spesialisasi: string;
  status: BarberStatus;
}

export interface PelangganRecord {
  id_pelanggan: number;
  id_pengguna: number;
  alamat: string;
  tanggal_daftar: string;
}

export interface LayananRecord {
  id_layanan: number;
  nama_layanan: string;
  durasi: number;
  harga: number;
  aktif?: boolean;
}

export interface JadwalBarberRecord {
  id_jadwal: number;
  id_barber: number;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  status: JadwalStatus;
}

export interface BookingRecord {
  id_booking: number;
  id_pelanggan: number;
  id_barber: number;
  id_jadwal: number;
  tanggal: string;
  jam: string;
  status: BookingStatus;
  total_harga: number;
}

export interface DetailBookingRecord {
  id_detail: number;
  id_booking: number;
  id_layanan: number;
  harga: number;
  catatan: string;
}

export interface PembayaranRecord {
  id_pembayaran: number;
  id_booking: number;
  metode: PaymentMethod;
  jumlah: number;
  status: PaymentStatus;
  tanggal_bayar: string | null;
}

export interface ReviewRecord {
  id_review: number;
  id_booking: number;
  rating: number;
  komentar: string;
  tanggal: string;
}

export interface BarbershopDatabase {
  pengguna: PenggunaRecord[];
  admin: AdminRecord[];
  barber: BarberRecord[];
  pelanggan: PelangganRecord[];
  layanan: LayananRecord[];
  jadwal_barber: JadwalBarberRecord[];
  booking: BookingRecord[];
  detail_booking: DetailBookingRecord[];
  pembayaran: PembayaranRecord[];
  review: ReviewRecord[];
}

export const VALID_BARBER_STATUSES: BarberStatus[] = [
  'Tersedia',
  'Sedang Melayani',
  'Istirahat',
  'Libur',
];

export const VALID_PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'QRIS', 'Transfer Bank'];

export function formatRupiah(amount: number): string {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function calculateDetailSubtotal(harga: number, qty = 1): number {
  if (harga < 0) {
    throw new Error('Harga detail booking tidak boleh negatif.');
  }
  return Math.round(harga * Math.max(1, qty) * 100) / 100;
}

export function calculateBookingSummary(
  selectedIds: number[],
  catalog: LayananRecord[]
): { items: LayananRecord[]; total_harga: number; total_durasi: number } {
  const map = new Map(catalog.map((l) => [l.id_layanan, l]));
  const items: LayananRecord[] = [];
  let total_harga = 0;
  let total_durasi = 0;

  for (const id of selectedIds) {
    const item = map.get(id);
    if (item) {
      items.push(item);
      total_harga += item.harga;
      total_durasi += item.durasi;
    }
  }

  return { items, total_harga, total_durasi };
}

export function isSlotAvailable(slot: JadwalBarberRecord | undefined): boolean {
  return Boolean(slot && slot.status === 'Tersedia');
}

export function validateBarberStatus(status: string): status is BarberStatus {
  return VALID_BARBER_STATUSES.includes(status as BarberStatus);
}

export function validateRating(rating: number): boolean {
  return Number.isInteger(rating) && rating >= 1 && rating <= 5;
}

export function hasDuplicateSlot(
  jadwalList: JadwalBarberRecord[],
  id_barber: number,
  tanggal: string,
  jam_mulai: string
): boolean {
  return jadwalList.some(
    (j) =>
      j.id_barber === id_barber &&
      j.tanggal === tanggal &&
      j.jam_mulai === jam_mulai
  );
}

export function executeBookingTransaction(
  db: BarbershopDatabase,
  params: {
    id_pelanggan: number;
    id_jadwal: number;
    items_layanan: number[];
    metode_pembayaran?: PaymentMethod;
    catatan?: string;
  }
): { id_booking: number; booking: BookingRecord } {
  if (!params.items_layanan || params.items_layanan.length === 0) {
    throw new Error('Minimal pilih 1 layanan untuk melakukan booking.');
  }

  const slot = db.jadwal_barber.find((j) => j.id_jadwal === params.id_jadwal);
  if (!isSlotAvailable(slot) || !slot) {
    throw new Error('Maaf, slot jadwal ini sudah dipesan atau tidak tersedia.');
  }

  const activeCatalog = getActiveLayanan(db.layanan);
  const summary = calculateBookingSummary(params.items_layanan, activeCatalog);
  if (summary.items.length !== params.items_layanan.length) {
    throw new Error('Salah satu layanan yang dipilih tidak ditemukan.');
  }

  const nextBookingId =
    db.booking.reduce((max, b) => Math.max(max, b.id_booking), 0) + 1;
  const newBooking: BookingRecord = {
    id_booking: nextBookingId,
    id_pelanggan: params.id_pelanggan,
    id_barber: slot.id_barber,
    id_jadwal: slot.id_jadwal,
    tanggal: slot.tanggal,
    jam: slot.jam_mulai,
    status: 'Menunggu',
    total_harga: summary.total_harga,
  };

  db.booking.push(newBooking);

  let nextDetailId =
    db.detail_booking.reduce((max, d) => Math.max(max, d.id_detail), 0) + 1;
  for (const item of summary.items) {
    db.detail_booking.push({
      id_detail: nextDetailId++,
      id_booking: nextBookingId,
      id_layanan: item.id_layanan,
      harga: item.harga,
      catatan: params.catatan ?? '',
    });
  }

  slot.status = 'Dipesan';

  const nextPayId =
    db.pembayaran.reduce((max, p) => Math.max(max, p.id_pembayaran), 0) + 1;
  db.pembayaran.push({
    id_pembayaran: nextPayId,
    id_booking: nextBookingId,
    metode: params.metode_pembayaran ?? 'Cash',
    jumlah: summary.total_harga,
    status: 'Belum Bayar',
    tanggal_bayar: null,
  });

  return { id_booking: nextBookingId, booking: newBooking };
}

export function cancelBookingTransaction(
  db: BarbershopDatabase,
  id_booking: number
): BookingRecord {
  const booking = db.booking.find((b) => b.id_booking === id_booking);
  if (!booking) {
    throw new Error('Booking tidak ditemukan.');
  }
  if (booking.status === 'Selesai') {
    throw new Error('Booking yang sudah selesai tidak dapat dibatalkan.');
  }
  booking.status = 'Dibatalkan';
  const slot = db.jadwal_barber.find((j) => j.id_jadwal === booking.id_jadwal);
  if (slot) {
    slot.status = 'Tersedia';
  }
  return booking;
}

export function getActiveLayanan(layananList: LayananRecord[]): LayananRecord[] {
  return layananList.filter((l) => l.aktif !== false);
}

export function deleteOrArchiveLayanan(
  db: BarbershopDatabase,
  id_layanan: number
): { mode: 'deleted' | 'archived'; message: string } {
  const target = db.layanan.find((l) => l.id_layanan === id_layanan);
  if (!target) {
    throw new Error('Layanan tidak ditemukan.');
  }
  const hasBookingRefs = db.detail_booking.some((d) => d.id_layanan === id_layanan);
  if (hasBookingRefs) {
    target.aktif = false;
    return {
      mode: 'archived',
      message: 'Layanan dihapus dari katalog aktif (riwayat transaksi tetap terjaga).',
    };
  }
  db.layanan = db.layanan.filter((l) => l.id_layanan !== id_layanan);
  return {
    mode: 'deleted',
    message: 'Layanan berhasil dihapus.',
  };
}

export function computeLaporan(
  db: BarbershopDatabase,
  startDate: string,
  endDate: string
): {
  total_pendapatan: number;
  total_transaksi: number;
  total_lunas: number;
  total_selesai: number;
  transaksi: Array<{
    id_booking: number;
    tanggal: string;
    jam: string;
    status_booking: BookingStatus;
    total_harga: number;
    nama_pelanggan: string;
    nama_barber: string;
    metode_pembayaran: string;
    status_pembayaran: PaymentStatus;
  }>;
} {
  const rows = db.booking
    .filter((b) => b.tanggal >= startDate && b.tanggal <= endDate)
    .sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : b.jam.localeCompare(a.jam) * -1))
    .map((b) => {
      const pel = db.pelanggan.find((p) => p.id_pelanggan === b.id_pelanggan);
      const userPel = db.pengguna.find((u) => u.id_pengguna === pel?.id_pengguna);
      const bar = db.barber.find((br) => br.id_barber === b.id_barber);
      const userBar = db.pengguna.find((u) => u.id_pengguna === bar?.id_pengguna);
      const pay = db.pembayaran.find((p) => p.id_booking === b.id_booking);

      return {
        id_booking: b.id_booking,
        tanggal: b.tanggal,
        jam: b.jam,
        status_booking: b.status,
        total_harga: b.total_harga,
        nama_pelanggan: userPel?.nama ?? 'Pelanggan',
        nama_barber: userBar?.nama ?? 'Barber',
        metode_pembayaran: pay?.metode ?? '-',
        status_pembayaran: pay?.status ?? 'Belum Bayar',
      };
    });

  let total_pendapatan = 0;
  let total_lunas = 0;
  let total_selesai = 0;

  for (const r of rows) {
    if (r.status_pembayaran === 'Lunas') {
      total_pendapatan += r.total_harga;
      total_lunas++;
    }
    if (r.status_booking === 'Selesai') {
      total_selesai++;
    }
  }

  return {
    total_pendapatan,
    total_transaksi: rows.length,
    total_lunas,
    total_selesai,
    transaksi: rows,
  };
}

export function getLocalDateOffset(offsetDays = 0): string {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialSeedData(
  todayStr = getLocalDateOffset(0),
  yesterdayStr = getLocalDateOffset(-1),
  tomorrowStr = getLocalDateOffset(1)
): BarbershopDatabase {
  const pengguna: PenggunaRecord[] = [
    {
      id_pengguna: 1,
      nama: 'Raden Mahendra',
      no_telepon: '0811-2233-4455',
      email: 'admin@heritagebarber.id',
      username: 'admin',
      password: 'barber123',
      role: 'admin',
    },
    {
      id_pengguna: 2,
      nama: 'Bagus Santoso',
      no_telepon: '0812-8899-1101',
      email: 'bagus@heritagebarber.id',
      username: 'barber_bagus',
      password: 'barber123',
      role: 'barber',
    },
    {
      id_pengguna: 3,
      nama: 'Dimas Pratama',
      no_telepon: '0812-8899-1102',
      email: 'dimas@heritagebarber.id',
      username: 'barber_dimas',
      password: 'barber123',
      role: 'barber',
    },
    {
      id_pengguna: 4,
      nama: 'Reza Wirawan',
      no_telepon: '0812-8899-1103',
      email: 'reza@heritagebarber.id',
      username: 'barber_reza',
      password: 'barber123',
      role: 'barber',
    },
    {
      id_pengguna: 5,
      nama: 'Aditya Nugraha',
      no_telepon: '0813-5566-7788',
      email: 'aditya@pelanggan.id',
      username: 'aditya',
      password: 'barber123',
      role: 'pelanggan',
    },
  ];

  const admin: AdminRecord[] = [
    { id_admin: 1, id_pengguna: 1, hak_akses: 'Super Admin' },
  ];

  const barber: BarberRecord[] = [
    {
      id_barber: 1,
      id_pengguna: 2,
      spesialisasi: 'Classic Pompadour & Executive Taper',
      status: 'Tersedia',
    },
    {
      id_barber: 2,
      id_pengguna: 3,
      spesialisasi: 'Precision Skin Fade & Scissor Work',
      status: 'Tersedia',
    },
    {
      id_barber: 3,
      id_pengguna: 4,
      spesialisasi: 'Traditional Straight Razor Shave & Beard Sculpting',
      status: 'Sedang Melayani',
    },
  ];

  const pelanggan: PelangganRecord[] = [
    {
      id_pelanggan: 1,
      id_pengguna: 5,
      alamat: 'Jl. Senopati No. 42, Kebayoran Baru, Jakarta Selatan',
      tanggal_daftar: yesterdayStr,
    },
  ];

  const layanan: LayananRecord[] = [
    { id_layanan: 1, nama_layanan: 'Haircut & Styling', durasi: 45, harga: 75000 },
    { id_layanan: 2, nama_layanan: 'Classic Shave', durasi: 30, harga: 55000 },
    { id_layanan: 3, nama_layanan: "Gentlemen's Grooming", durasi: 60, harga: 120000 },
    { id_layanan: 4, nama_layanan: 'Beard Trim & Hot Towel', durasi: 30, harga: 60000 },
  ];

  const timeSlots = [
    ['09:00', '10:00'],
    ['10:00', '11:00'],
    ['11:00', '12:00'],
    ['13:00', '14:00'],
    ['14:00', '15:00'],
    ['15:00', '16:00'],
    ['16:00', '17:00'],
  ];

  const jadwal_barber: JadwalBarberRecord[] = [];
  let nextJadwalId = 1;

  for (const tgl of [todayStr, tomorrowStr]) {
    for (const b of barber) {
      for (const [jam_mulai, jam_selesai] of timeSlots) {
        const isPreBooked = tgl === todayStr && b.id_barber === 3 && jam_mulai === '10:00';
        jadwal_barber.push({
          id_jadwal: nextJadwalId++,
          id_barber: b.id_barber,
          tanggal: tgl,
          jam_mulai,
          jam_selesai,
          status: isPreBooked ? 'Dipesan' : 'Tersedia',
        });
      }
    }
  }

  // Yesterday's completed booking + today's active booking for Barber 3
  const yesterdaySlotId = nextJadwalId++;
  jadwal_barber.push({
    id_jadwal: yesterdaySlotId,
    id_barber: 1,
    tanggal: yesterdayStr,
    jam_mulai: '14:00',
    jam_selesai: '15:00',
    status: 'Dipesan',
  });

  const bookedTodaySlot = jadwal_barber.find(
    (j) => j.id_barber === 3 && j.tanggal === todayStr && j.jam_mulai === '10:00'
  )!;

  const booking: BookingRecord[] = [
    {
      id_booking: 1,
      id_pelanggan: 1,
      id_barber: 1,
      id_jadwal: yesterdaySlotId,
      tanggal: yesterdayStr,
      jam: '14:00',
      status: 'Selesai',
      total_harga: 130000,
    },
    {
      id_booking: 2,
      id_pelanggan: 1,
      id_barber: 3,
      id_jadwal: bookedTodaySlot.id_jadwal,
      tanggal: todayStr,
      jam: '10:00',
      status: 'Dikonfirmasi',
      total_harga: 120000,
    },
  ];

  const detail_booking: DetailBookingRecord[] = [
    {
      id_detail: 1,
      id_booking: 1,
      id_layanan: 1,
      harga: 75000,
      catatan: 'Side part rapi dengan pomade matte',
    },
    {
      id_detail: 2,
      id_booking: 1,
      id_layanan: 2,
      harga: 55000,
      catatan: 'Hot towel sebelum cukur',
    },
    {
      id_detail: 3,
      id_booking: 2,
      id_layanan: 3,
      harga: 120000,
      catatan: 'Paket lengkap potong rambut, pijat bahu, dan tonic',
    },
  ];

  const pembayaran: PembayaranRecord[] = [
    {
      id_pembayaran: 1,
      id_booking: 1,
      metode: 'QRIS',
      jumlah: 130000,
      status: 'Lunas',
      tanggal_bayar: `${yesterdayStr} 15:10:00`,
    },
    {
      id_pembayaran: 2,
      id_booking: 2,
      metode: 'Transfer Bank',
      jumlah: 120000,
      status: 'Menunggu Verifikasi',
      tanggal_bayar: `${todayStr} 08:45:00`,
    },
  ];

  const review: ReviewRecord[] = [
    {
      id_review: 1,
      id_booking: 1,
      rating: 5,
      komentar:
        'Potongan klasik yang sangat presisi, handuk hangat dan aroma cendana membuat suasana benar-benar autentik.',
      tanggal: yesterdayStr,
    },
  ];

  return {
    pengguna,
    admin,
    barber,
    pelanggan,
    layanan,
    jadwal_barber,
    booking,
    detail_booking,
    pembayaran,
    review,
  };
}
