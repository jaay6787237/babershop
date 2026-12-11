import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  BarbershopDatabase,
  BarberStatus,
  PaymentMethod,
  UserRole,
  calculateBookingSummary,
  cancelBookingTransaction,
  computeLaporan,
  createInitialSeedData,
  deleteOrArchiveLayanan,
  executeBookingTransaction,
  getActiveLayanan,
  getLocalDateOffset,
  hasDuplicateSlot,
  validateBarberStatus,
  validateRating,
} from '../domain/barbershop.js';
import { isPostgresConfigured, pgGetBootstrap, pgHandleAjax } from './postgresStore.js';

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'heritage-barber-data')
  : path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'barbershop-db.json');

function saveDatabase(db: BarbershopDatabase): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch {
    // Keep in-memory state active if filesystem write is restricted
  }
}

function loadDatabase(): BarbershopDatabase {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as BarbershopDatabase;
      if (parsed && Array.isArray(parsed.layanan) && Array.isArray(parsed.barber)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to fresh seed if corrupted
  }
  const seeded = createInitialSeedData();
  saveDatabase(seeded);
  return seeded;
}

function enrichBarbers(db: BarbershopDatabase) {
  return db.barber.map((b) => {
    const user = db.pengguna.find((u) => u.id_pengguna === b.id_pengguna);
    const barberBookingIds = new Set(
      db.booking.filter((bk) => bk.id_barber === b.id_barber).map((bk) => bk.id_booking)
    );
    const barberReviews = db.review.filter((r) => barberBookingIds.has(r.id_booking));
    const avgRating =
      barberReviews.length > 0
        ? Math.round(
            (barberReviews.reduce((acc, r) => acc + r.rating, 0) / barberReviews.length) * 10
          ) / 10
        : 5.0;

    return {
      id_barber: b.id_barber,
      id_pengguna: b.id_pengguna,
      nama: user?.nama ?? 'Master Barber',
      no_telepon: user?.no_telepon ?? '',
      email: user?.email ?? '',
      spesialisasi: b.spesialisasi,
      status: b.status,
      rating_rata: avgRating,
      jumlah_review: barberReviews.length,
    };
  });
}

function enrichReviews(db: BarbershopDatabase) {
  return [...db.review]
    .sort((a, b) => (a.id_review < b.id_review ? 1 : -1))
    .map((r) => {
      const bk = db.booking.find((b) => b.id_booking === r.id_booking);
      const pel = db.pelanggan.find((p) => p.id_pelanggan === bk?.id_pelanggan);
      const userPel = db.pengguna.find((u) => u.id_pengguna === pel?.id_pengguna);
      const bar = db.barber.find((b) => b.id_barber === bk?.id_barber);
      const userBar = db.pengguna.find((u) => u.id_pengguna === bar?.id_pengguna);
      return {
        ...r,
        nama_pelanggan: userPel?.nama ?? 'Pelanggan',
        nama_barber: userBar?.nama ?? 'Master Barber',
      };
    });
}

function enrichBookings(db: BarbershopDatabase) {
  return [...db.booking]
    .sort((a, b) => (a.id_booking < b.id_booking ? 1 : -1))
    .map((b) => {
      const pel = db.pelanggan.find((p) => p.id_pelanggan === b.id_pelanggan);
      const userPel = db.pengguna.find((u) => u.id_pengguna === pel?.id_pengguna);
      const bar = db.barber.find((br) => br.id_barber === b.id_barber);
      const userBar = db.pengguna.find((u) => u.id_pengguna === bar?.id_pengguna);
      const pay = db.pembayaran.find((p) => p.id_booking === b.id_booking);
      const rev = db.review.find((r) => r.id_booking === b.id_booking);
      const details = db.detail_booking
        .filter((d) => d.id_booking === b.id_booking)
        .map((d) => {
          const lay = db.layanan.find((l) => l.id_layanan === d.id_layanan);
          return {
            ...d,
            nama_layanan: lay?.nama_layanan ?? 'Layanan',
          };
        });

      return {
        ...b,
        nama_pelanggan: userPel?.nama ?? 'Pelanggan',
        telp_pelanggan: userPel?.no_telepon ?? '',
        nama_barber: userBar?.nama ?? 'Master Barber',
        spesialisasi_barber: bar?.spesialisasi ?? '',
        daftar_layanan: details.map((d) => d.nama_layanan).join(', '),
        details,
        id_pembayaran: pay?.id_pembayaran ?? null,
        metode_pembayaran: pay?.metode ?? 'Cash',
        status_pembayaran: pay?.status ?? 'Belum Bayar',
        tanggal_bayar: pay?.tanggal_bayar ?? null,
        id_review: rev?.id_review ?? null,
        rating: rev?.rating ?? null,
        komentar: rev?.komentar ?? null,
      };
    });
}

export function createApp(): express.Express {
  const app = express();
  app.use(express.json());

  let cachedJsonDb: BarbershopDatabase | null = null;
  const getDb = (): BarbershopDatabase => {
    if (!cachedJsonDb) {
      cachedJsonDb = loadDatabase();
    }
    return cachedJsonDb;
  };

  const ensureTodaySlots = () => {
    const db = getDb();
    const today = getLocalDateOffset(0);
    const tomorrow = getLocalDateOffset(1);
    const defaultSlots = [
      ['09:00', '10:00'],
      ['10:00', '11:00'],
      ['11:00', '12:00'],
      ['13:00', '14:00'],
      ['14:00', '15:00'],
      ['15:00', '16:00'],
      ['16:00', '17:00'],
    ];
    let changed = false;
    let nextId = db.jadwal_barber.reduce((m, j) => Math.max(m, j.id_jadwal), 0) + 1;
    for (const tgl of [today, tomorrow]) {
      for (const b of db.barber) {
        const hasAny = db.jadwal_barber.some((j) => j.id_barber === b.id_barber && j.tanggal === tgl);
        if (!hasAny) {
          for (const [jam_mulai, jam_selesai] of defaultSlots) {
            if (!hasDuplicateSlot(db.jadwal_barber, b.id_barber, tgl, jam_mulai)) {
              db.jadwal_barber.push({
                id_jadwal: nextId++,
                id_barber: b.id_barber,
                tanggal: tgl,
                jam_mulai,
                jam_selesai,
                status: 'Tersedia',
              });
              changed = true;
            }
          }
        }
      }
    }
    if (changed) saveDatabase(db);
  };

  app.get('/api/bootstrap', async (_req, res) => {
    try {
      if (isPostgresConfigured()) {
        const pgPayload = await pgGetBootstrap();
        return res.json(pgPayload);
      }
      const db = getDb();
      ensureTodaySlots();
      return res.json({
        success: true,
        today: getLocalDateOffset(0),
        tomorrow: getLocalDateOffset(1),
        layanan: getActiveLayanan(db.layanan),
        barbers: enrichBarbers(db),
        reviews: enrichReviews(db),
        bookings: enrichBookings(db),
        jadwal_barber: db.jadwal_barber,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memuat data server.';
      return res.status(500).json({ success: false, message });
    }
  });

  app.all('/api/ajax_handler', async (req, res) => {
    const payload = {
      ...(req.query as Record<string, unknown>),
      ...((req.body as Record<string, unknown>) ?? {}),
    };
    const action = String(payload.action ?? '');

    try {
      if (isPostgresConfigured()) {
        const result = await pgHandleAjax(action, payload);
        return res.status(result.status).json(result.body);
      }
      const db = getDb();
      switch (action) {
        case 'cek_jadwal': {
          const idBarber = Number(payload.id_barber ?? 0);
          const tanggal = String(payload.tanggal ?? getLocalDateOffset(0));
          if (!idBarber) {
            return res.status(400).json({ success: false, message: 'Parameter id_barber wajib valid.' });
          }
          const barberObj = enrichBarbers(db).find((b) => b.id_barber === idBarber);
          const slots = db.jadwal_barber
            .filter((j) => j.id_barber === idBarber && j.tanggal === tanggal)
            .sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai))
            .map((j) => ({
              ...j,
              status_barber: barberObj?.status ?? 'Tersedia',
            }));

          return res.json({
            success: true,
            barber: barberObj ?? null,
            slots,
          });
        }

        case 'hitung_subtotal': {
          const ids = Array.isArray(payload.layanan_ids)
            ? payload.layanan_ids.map(Number)
            : [];
          const summary = calculateBookingSummary(ids, getActiveLayanan(db.layanan));
          return res.json({ success: true, data: summary });
        }

        case 'login': {
          const username = String(payload.username ?? '').trim().toLowerCase();
          const password = String(payload.password ?? '');
          const user = db.pengguna.find(
            (u) =>
              (u.username.toLowerCase() === username || u.email.toLowerCase() === username) &&
              u.password === password
          );
          if (!user) {
            return res.status(401).json({
              success: false,
              message: 'Username atau kata sandi tidak sesuai.',
            });
          }

          const roleExtras: Record<string, unknown> = {};
          if (user.role === 'admin') {
            const adm = db.admin.find((a) => a.id_pengguna === user.id_pengguna);
            roleExtras.id_admin = adm?.id_admin ?? null;
            roleExtras.hak_akses = adm?.hak_akses ?? 'Super Admin';
          } else if (user.role === 'barber') {
            const bar = db.barber.find((b) => b.id_pengguna === user.id_pengguna);
            roleExtras.id_barber = bar?.id_barber ?? null;
            roleExtras.spesialisasi = bar?.spesialisasi ?? '';
            roleExtras.status = bar?.status ?? 'Tersedia';
          } else {
            const pel = db.pelanggan.find((p) => p.id_pengguna === user.id_pengguna);
            roleExtras.id_pelanggan = pel?.id_pelanggan ?? null;
            roleExtras.alamat = pel?.alamat ?? '';
            roleExtras.tanggal_daftar = pel?.tanggal_daftar ?? getLocalDateOffset(0);
          }

          return res.json({
            success: true,
            message: `Selamat datang kembali, ${user.nama}`,
            user: {
              id_pengguna: user.id_pengguna,
              nama: user.nama,
              no_telepon: user.no_telepon,
              email: user.email,
              username: user.username,
              role: user.role as UserRole,
              ...roleExtras,
            },
          });
        }

        case 'register': {
          const nama = String(payload.nama ?? '').trim();
          const no_telepon = String(payload.no_telepon ?? '').trim();
          const email = String(payload.email ?? '').trim().toLowerCase();
          const username = String(payload.username ?? '').trim();
          const password = String(payload.password ?? '');
          const alamat = String(payload.alamat ?? '-').trim();

          if (!nama || !email || !username || !password) {
            return res.status(400).json({
              success: false,
              message: 'Nama, email, username, dan password wajib diisi.',
            });
          }
          if (
            db.pengguna.some(
              (u) => u.username.toLowerCase() === username.toLowerCase() || u.email === email
            )
          ) {
            return res.status(400).json({
              success: false,
              message: 'Username atau email sudah terdaftar.',
            });
          }

          const id_pengguna = db.pengguna.reduce((m, u) => Math.max(m, u.id_pengguna), 0) + 1;
          const id_pelanggan = db.pelanggan.reduce((m, p) => Math.max(m, p.id_pelanggan), 0) + 1;
          const tanggal_daftar = getLocalDateOffset(0);

          db.pengguna.push({
            id_pengguna,
            nama,
            no_telepon: no_telepon || '0812-0000-0000',
            email,
            username,
            password,
            role: 'pelanggan',
          });
          db.pelanggan.push({
            id_pelanggan,
            id_pengguna,
            alamat: alamat || '-',
            tanggal_daftar,
          });
          saveDatabase(db);

          return res.json({
            success: true,
            message: `Akun pelanggan ${nama} berhasil didaftarkan.`,
            user: {
              id_pengguna,
              id_pelanggan,
              nama,
              no_telepon,
              email,
              username,
              role: 'pelanggan' as UserRole,
              alamat,
              tanggal_daftar,
            },
          });
        }

        case 'buat_booking': {
          const id_pelanggan = Number(payload.id_pelanggan ?? 0);
          const id_jadwal = Number(payload.id_jadwal ?? 0);
          const items_layanan = Array.isArray(payload.items_layanan)
            ? payload.items_layanan.map(Number)
            : [];
          const metode_pembayaran = (payload.metode_pembayaran as PaymentMethod) || 'Cash';
          const catatan = String(payload.catatan ?? '');

          if (!id_pelanggan) {
            return res.status(401).json({
              success: false,
              message: 'Silakan login sebagai Pelanggan untuk membuat reservasi.',
            });
          }

          const result = executeBookingTransaction(db, {
            id_pelanggan,
            id_jadwal,
            items_layanan,
            metode_pembayaran,
            catatan,
          });
          saveDatabase(db);

          return res.json({
            success: true,
            id_booking: result.id_booking,
            message: `Reservasi #BK-${String(result.id_booking).padStart(4, '0')} berhasil dibuat dan slot telah dikunci.`,
          });
        }

        case 'proses_pembayaran': {
          const id_booking = Number(payload.id_booking ?? 0);
          const metode = (payload.metode as PaymentMethod) || 'QRIS';
          const pay = db.pembayaran.find((p) => p.id_booking === id_booking);
          const bk = db.booking.find((b) => b.id_booking === id_booking);
          if (!bk) {
            return res.status(404).json({ success: false, message: 'Booking tidak ditemukan.' });
          }

          const nowStr = `${getLocalDateOffset(0)} ${new Date().toTimeString().slice(0, 8)}`;
          if (pay) {
            pay.metode = metode;
            pay.status = 'Menunggu Verifikasi';
            pay.tanggal_bayar = nowStr;
          } else {
            const nextPayId = db.pembayaran.reduce((m, p) => Math.max(m, p.id_pembayaran), 0) + 1;
            db.pembayaran.push({
              id_pembayaran: nextPayId,
              id_booking,
              metode,
              jumlah: bk.total_harga,
              status: 'Menunggu Verifikasi',
              tanggal_bayar: nowStr,
            });
          }
          saveDatabase(db);
          return res.json({
            success: true,
            message: `Konfirmasi pembayaran via ${metode} terkirim. Menunggu verifikasi Admin.`,
          });
        }

        case 'verifikasi_pembayaran': {
          const id_pembayaran = Number(payload.id_pembayaran ?? 0);
          const pay = db.pembayaran.find((p) => p.id_pembayaran === id_pembayaran);
          if (!pay) {
            return res.status(404).json({ success: false, message: 'Data pembayaran tidak ditemukan.' });
          }
          pay.status = 'Lunas';
          if (!pay.tanggal_bayar) {
            pay.tanggal_bayar = `${getLocalDateOffset(0)} ${new Date().toTimeString().slice(0, 8)}`;
          }
          saveDatabase(db);
          return res.json({
            success: true,
            message: `Pembayaran #${id_pembayaran} berhasil diverifikasi Lunas.`,
          });
        }

        case 'konfirmasi_booking': {
          const id_booking = Number(payload.id_booking ?? 0);
          const bk = db.booking.find((b) => b.id_booking === id_booking);
          if (!bk) {
            return res.status(404).json({ success: false, message: 'Booking tidak ditemukan.' });
          }
          bk.status = 'Dikonfirmasi';
          saveDatabase(db);
          return res.json({
            success: true,
            message: `Reservasi #BK-${String(id_booking).padStart(4, '0')} telah dikonfirmasi.`,
          });
        }

        case 'selesaikan_booking': {
          const id_booking = Number(payload.id_booking ?? 0);
          const bk = db.booking.find((b) => b.id_booking === id_booking);
          if (!bk) {
            return res.status(404).json({ success: false, message: 'Booking tidak ditemukan.' });
          }
          bk.status = 'Selesai';
          saveDatabase(db);
          return res.json({
            success: true,
            message: `Reservasi #BK-${String(id_booking).padStart(4, '0')} ditandai Selesai.`,
          });
        }

        case 'batalkan_booking': {
          const id_booking = Number(payload.id_booking ?? 0);
          cancelBookingTransaction(db, id_booking);
          saveDatabase(db);
          return res.json({
            success: true,
            message: `Reservasi #BK-${String(id_booking).padStart(4, '0')} dibatalkan dan slot kembali Tersedia.`,
          });
        }

        case 'ubah_status_barber': {
          const id_barber = Number(payload.id_barber ?? 0);
          const status = String(payload.status ?? '');
          if (!validateBarberStatus(status)) {
            return res.status(400).json({ success: false, message: `Status tidak valid: ${status}` });
          }
          const barber = db.barber.find((b) => b.id_barber === id_barber);
          if (!barber) {
            return res.status(404).json({ success: false, message: 'Barber tidak ditemukan.' });
          }
          barber.status = status as BarberStatus;
          saveDatabase(db);
          return res.json({
            success: true,
            status: barber.status,
            message: `Status kursi diperbarui menjadi ${barber.status}.`,
          });
        }

        case 'kelola_layanan': {
          const sub = String(payload.sub_aksi ?? '');
          if (sub === 'tambah') {
            const nama_layanan = String(payload.nama_layanan ?? '').trim();
            const durasi = Number(payload.durasi ?? 30);
            const harga = Number(payload.harga ?? 0);
            if (!nama_layanan || durasi <= 0 || harga < 0) {
              return res.status(400).json({ success: false, message: 'Data layanan tidak valid.' });
            }
            const id_layanan = db.layanan.reduce((m, l) => Math.max(m, l.id_layanan), 0) + 1;
            db.layanan.push({ id_layanan, nama_layanan, durasi, harga });
            saveDatabase(db);
            return res.json({ success: true, message: `Layanan "${nama_layanan}" berhasil ditambahkan.` });
          }
          if (sub === 'ubah') {
            const id_layanan = Number(payload.id_layanan ?? 0);
            const item = db.layanan.find((l) => l.id_layanan === id_layanan);
            if (!item) return res.status(404).json({ success: false, message: 'Layanan tidak ditemukan.' });
            item.nama_layanan = String(payload.nama_layanan ?? item.nama_layanan).trim();
            item.durasi = Number(payload.durasi ?? item.durasi);
            item.harga = Number(payload.harga ?? item.harga);
            saveDatabase(db);
            return res.json({ success: true, message: `Layanan "${item.nama_layanan}" berhasil diperbarui.` });
          }
          if (sub === 'hapus') {
            const id_layanan = Number(payload.id_layanan ?? 0);
            const result = deleteOrArchiveLayanan(db, id_layanan);
            saveDatabase(db);
            return res.json({ success: true, message: result.message });
          }
          return res.status(400).json({ success: false, message: 'Sub-aksi kelola_layanan tidak valid.' });
        }

        case 'kelola_jadwal': {
          const sub = String(payload.sub_aksi ?? 'tambah');
          if (sub === 'tambah') {
            const id_barber = Number(payload.id_barber ?? 0);
            const tanggal = String(payload.tanggal ?? getLocalDateOffset(0));
            const jam_mulai = String(payload.jam_mulai ?? '');
            const jam_selesai = String(payload.jam_selesai ?? '');
            if (!id_barber || !jam_mulai || !jam_selesai || jam_selesai <= jam_mulai) {
              return res.status(400).json({ success: false, message: 'Jam mulai & selesai tidak valid.' });
            }
            if (hasDuplicateSlot(db.jadwal_barber, id_barber, tanggal, jam_mulai)) {
              return res.status(400).json({
                success: false,
                message: 'Slot jadwal tersebut sudah terdaftar (double slot dicegah).',
              });
            }
            const id_jadwal = db.jadwal_barber.reduce((m, j) => Math.max(m, j.id_jadwal), 0) + 1;
            db.jadwal_barber.push({
              id_jadwal,
              id_barber,
              tanggal,
              jam_mulai,
              jam_selesai,
              status: 'Tersedia',
            });
            saveDatabase(db);
            return res.json({ success: true, message: `Slot ${jam_mulai} - ${jam_selesai} ditambahkan.` });
          }
          if (sub === 'ubah_status') {
            const id_jadwal = Number(payload.id_jadwal ?? 0);
            const slot = db.jadwal_barber.find((j) => j.id_jadwal === id_jadwal);
            if (!slot) return res.status(404).json({ success: false, message: 'Slot tidak ditemukan.' });
            slot.status = (payload.status as 'Tersedia' | 'Dipesan' | 'Libur') ?? 'Libur';
            saveDatabase(db);
            return res.json({ success: true, message: 'Status slot jadwal diperbarui.' });
          }
          return res.status(400).json({ success: false, message: 'Sub-aksi kelola_jadwal tidak valid.' });
        }

        case 'kelola_barber': {
          const nama = String(payload.nama ?? '').trim();
          const no_telepon = String(payload.no_telepon ?? '').trim();
          const email = String(payload.email ?? '').trim().toLowerCase();
          const username = String(payload.username ?? '').trim();
          const spesialisasi = String(payload.spesialisasi ?? '').trim();
          if (!nama || !email || !username || !spesialisasi) {
            return res.status(400).json({ success: false, message: 'Lengkapi seluruh data barber baru.' });
          }
          if (db.pengguna.some((u) => u.username === username || u.email === email)) {
            return res.status(400).json({ success: false, message: 'Username atau email barber sudah dipakai.' });
          }
          const id_pengguna = db.pengguna.reduce((m, u) => Math.max(m, u.id_pengguna), 0) + 1;
          const id_barber = db.barber.reduce((m, b) => Math.max(m, b.id_barber), 0) + 1;
          db.pengguna.push({
            id_pengguna,
            nama,
            no_telepon: no_telepon || '0812-0000-0000',
            email,
            username,
            password: String(payload.password ?? 'barber123'),
            role: 'barber',
          });
          db.barber.push({
            id_barber,
            id_pengguna,
            spesialisasi,
            status: 'Tersedia',
          });
          ensureTodaySlots();
          saveDatabase(db);
          return res.json({ success: true, message: `Barber ${nama} berhasil ditambahkan beserta slot hari ini.` });
        }

        case 'beri_review': {
          const id_booking = Number(payload.id_booking ?? 0);
          const rating = Number(payload.rating ?? 5);
          const komentar = String(payload.komentar ?? '').trim();
          if (!validateRating(rating)) {
            return res.status(400).json({ success: false, message: 'Rating harus 1 sampai 5.' });
          }
          if (!komentar) {
            return res.status(400).json({ success: false, message: 'Komentar ulasan wajib diisi.' });
          }
          const bk = db.booking.find((b) => b.id_booking === id_booking);
          if (!bk || bk.status !== 'Selesai') {
            return res.status(400).json({
              success: false,
              message: 'Ulasan hanya dapat diberikan untuk booking berstatus Selesai.',
            });
          }
          if (db.review.some((r) => r.id_booking === id_booking)) {
            return res.status(400).json({ success: false, message: 'Booking ini sudah memiliki ulasan.' });
          }
          const id_review = db.review.reduce((m, r) => Math.max(m, r.id_review), 0) + 1;
          db.review.push({
            id_review,
            id_booking,
            rating,
            komentar,
            tanggal: getLocalDateOffset(0),
          });
          saveDatabase(db);
          return res.json({ success: true, message: 'Terima kasih! Ulasan Anda berhasil disimpan.' });
        }

        case 'laporan': {
          const start = String(payload.start ?? getLocalDateOffset(-30));
          const end = String(payload.end ?? getLocalDateOffset(30));
          const data = computeLaporan(db, start, end);
          return res.json({ success: true, data });
        }

        default:
          return res.status(400).json({ success: false, message: 'Aksi API tidak dikenali.' });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan server.';
      return res.status(400).json({ success: false, message });
    }
  });

  return app;
}
