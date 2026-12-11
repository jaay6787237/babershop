import bcrypt from 'bcryptjs';
import { Pool, types } from 'pg';
import {
  BarberStatus,
  PaymentMethod,
  UserRole,
  calculateBookingSummary,
  computeLaporan,
  getLocalDateOffset,
  validateBarberStatus,
  validateRating,
} from '../domain/barbershop.js';

// Keep DATE columns (OID 1082) as 'YYYY-MM-DD' strings without timezone conversion
types.setTypeParser(1082, (val: string) => val);

let pool: Pool | null = null;
let initPromise: Promise<void> | null = null;

export function getPostgresConnectionString(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.SUPABASE_DB_URL ||
    undefined
  );
}

export function isPostgresConfigured(): boolean {
  return Boolean(getPostgresConnectionString());
}

function getPool(): Pool {
  if (!pool) {
    const rawConnectionString = getPostgresConnectionString();
    if (!rawConnectionString) {
      throw new Error('DATABASE_URL belum dikonfigurasi.');
    }
    const isLocal =
      rawConnectionString.includes('localhost') || rawConnectionString.includes('127.0.0.1');

    let connectionString = rawConnectionString;
    if (!isLocal) {
      try {
        const parsed = new URL(rawConnectionString);
        parsed.searchParams.delete('sslmode');
        connectionString = parsed.toString();
      } catch {
        // Keep raw string if URL parsing fails
      }
    }

    pool = new Pool({
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pool;
}

async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  if (stored.startsWith('$2y$') || stored.startsWith('$2a$') || stored.startsWith('$2b$')) {
    const normalized = stored.replace(/^\$2y\$/, '$2b$');
    return bcrypt.compare(plain, normalized);
  }
  return plain === stored;
}

async function ensureSchemaAndSeed(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const db = getPool();
      await db.query(`
        CREATE TABLE IF NOT EXISTS pengguna (
          id_pengguna SERIAL PRIMARY KEY,
          nama        VARCHAR(120) NOT NULL,
          no_telepon  VARCHAR(25)  NOT NULL,
          email       VARCHAR(150) NOT NULL UNIQUE,
          username    VARCHAR(60)  NOT NULL UNIQUE,
          password    VARCHAR(255) NOT NULL,
          role        VARCHAR(20)  NOT NULL CHECK (role IN ('admin', 'barber', 'pelanggan')),
          created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS admin (
          id_admin    SERIAL PRIMARY KEY,
          id_pengguna INTEGER NOT NULL UNIQUE REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
          hak_akses   VARCHAR(50) NOT NULL DEFAULT 'Full Access'
        );

        CREATE TABLE IF NOT EXISTS barber (
          id_barber    SERIAL PRIMARY KEY,
          id_pengguna  INTEGER NOT NULL UNIQUE REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
          spesialisasi VARCHAR(150) NOT NULL,
          status       VARCHAR(30)  NOT NULL DEFAULT 'Tersedia'
                       CHECK (status IN ('Tersedia', 'Sedang Melayani', 'Istirahat', 'Libur'))
        );

        CREATE TABLE IF NOT EXISTS pelanggan (
          id_pelanggan   SERIAL PRIMARY KEY,
          id_pengguna    INTEGER NOT NULL UNIQUE REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
          alamat         TEXT NOT NULL DEFAULT '-',
          tanggal_daftar DATE NOT NULL DEFAULT CURRENT_DATE
        );

        CREATE TABLE IF NOT EXISTS layanan (
          id_layanan   SERIAL PRIMARY KEY,
          nama_layanan VARCHAR(120) NOT NULL,
          durasi       INTEGER      NOT NULL CHECK (durasi > 0),
          harga        DECIMAL(12,2) NOT NULL CHECK (harga >= 0),
          aktif        BOOLEAN      NOT NULL DEFAULT TRUE
        );
        ALTER TABLE layanan ADD COLUMN IF NOT EXISTS aktif BOOLEAN NOT NULL DEFAULT TRUE;

        CREATE TABLE IF NOT EXISTS jadwal_barber (
          id_jadwal   SERIAL PRIMARY KEY,
          id_barber   INTEGER NOT NULL REFERENCES barber(id_barber) ON DELETE CASCADE,
          tanggal     DATE    NOT NULL,
          jam_mulai   TIME    NOT NULL,
          jam_selesai TIME    NOT NULL,
          status      VARCHAR(20) NOT NULL DEFAULT 'Tersedia'
                      CHECK (status IN ('Tersedia', 'Dipesan', 'Libur')),
          CONSTRAINT uq_jadwal_barber_slot UNIQUE (id_barber, tanggal, jam_mulai),
          CONSTRAINT chk_jam_valid CHECK (jam_selesai > jam_mulai)
        );

        CREATE TABLE IF NOT EXISTS booking (
          id_booking   SERIAL PRIMARY KEY,
          id_pelanggan INTEGER NOT NULL REFERENCES pelanggan(id_pelanggan) ON DELETE RESTRICT,
          id_barber    INTEGER NOT NULL REFERENCES barber(id_barber) ON DELETE RESTRICT,
          id_jadwal    INTEGER NOT NULL UNIQUE REFERENCES jadwal_barber(id_jadwal) ON DELETE RESTRICT,
          tanggal      DATE    NOT NULL,
          jam          TIME    NOT NULL,
          status       VARCHAR(20) NOT NULL DEFAULT 'Menunggu'
                       CHECK (status IN ('Menunggu', 'Dikonfirmasi', 'Selesai', 'Dibatalkan')),
          total_harga  DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_harga >= 0),
          created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS detail_booking (
          id_detail  SERIAL PRIMARY KEY,
          id_booking INTEGER NOT NULL REFERENCES booking(id_booking) ON DELETE CASCADE,
          id_layanan INTEGER NOT NULL REFERENCES layanan(id_layanan) ON DELETE RESTRICT,
          harga      DECIMAL(12,2) NOT NULL CHECK (harga >= 0),
          catatan    TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS pembayaran (
          id_pembayaran SERIAL PRIMARY KEY,
          id_booking    INTEGER NOT NULL UNIQUE REFERENCES booking(id_booking) ON DELETE CASCADE,
          metode        VARCHAR(30) NOT NULL CHECK (metode IN ('Cash', 'QRIS', 'Transfer Bank')),
          jumlah        DECIMAL(12,2) NOT NULL CHECK (jumlah >= 0),
          status        VARCHAR(30) NOT NULL DEFAULT 'Belum Bayar'
                        CHECK (status IN ('Belum Bayar', 'Menunggu Verifikasi', 'Lunas')),
          tanggal_bayar TIMESTAMP NULL
        );

        CREATE TABLE IF NOT EXISTS review (
          id_review  SERIAL PRIMARY KEY,
          id_booking INTEGER NOT NULL UNIQUE REFERENCES booking(id_booking) ON DELETE CASCADE,
          rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
          komentar   TEXT    NOT NULL,
          tanggal    DATE    NOT NULL DEFAULT CURRENT_DATE
        );

        CREATE INDEX IF NOT EXISTS idx_jadwal_barber_tanggal ON jadwal_barber(id_barber, tanggal, status);
        CREATE INDEX IF NOT EXISTS idx_booking_tanggal_status ON booking(tanggal, status);
        CREATE INDEX IF NOT EXISTS idx_pembayaran_status ON pembayaran(status, tanggal_bayar);
      `);

      const countRes = await db.query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM pengguna');
      if (Number(countRes.rows[0]?.cnt ?? '0') === 0) {
        const client = await db.connect();
        try {
          await client.query('BEGIN');
          const defaultHash = await bcrypt.hash('barber123', 10);
          const today = getLocalDateOffset(0);
          const yesterday = getLocalDateOffset(-1);

          const uAdmin = await client.query<{ id_pengguna: number }>(
            `INSERT INTO pengguna (nama, no_telepon, email, username, password, role)
             VALUES ('Raden Mahendra', '0811-2233-4455', 'admin@heritagebarber.id', 'admin', $1, 'admin')
             RETURNING id_pengguna`,
            [defaultHash]
          );
          await client.query(`INSERT INTO admin (id_pengguna, hak_akses) VALUES ($1, 'Super Admin')`, [
            uAdmin.rows[0].id_pengguna,
          ]);

          const barberSeed = [
            {
              nama: 'Bagus Santoso',
              telp: '0812-8899-1101',
              email: 'bagus@heritagebarber.id',
              username: 'barber_bagus',
              spesialisasi: 'Classic Pompadour & Executive Taper',
              status: 'Tersedia',
            },
            {
              nama: 'Dimas Pratama',
              telp: '0812-8899-1102',
              email: 'dimas@heritagebarber.id',
              username: 'barber_dimas',
              spesialisasi: 'Precision Skin Fade & Scissor Work',
              status: 'Tersedia',
            },
            {
              nama: 'Reza Wirawan',
              telp: '0812-8899-1103',
              email: 'reza@heritagebarber.id',
              username: 'barber_reza',
              spesialisasi: 'Traditional Straight Razor Shave & Beard Sculpting',
              status: 'Sedang Melayani',
            },
          ];

          const barberIds: number[] = [];
          for (const b of barberSeed) {
            const uRes = await client.query<{ id_pengguna: number }>(
              `INSERT INTO pengguna (nama, no_telepon, email, username, password, role)
               VALUES ($1, $2, $3, $4, $5, 'barber') RETURNING id_pengguna`,
              [b.nama, b.telp, b.email, b.username, defaultHash]
            );
            const bRes = await client.query<{ id_barber: number }>(
              `INSERT INTO barber (id_pengguna, spesialisasi, status)
               VALUES ($1, $2, $3) RETURNING id_barber`,
              [uRes.rows[0].id_pengguna, b.spesialisasi, b.status]
            );
            barberIds.push(bRes.rows[0].id_barber);
          }

          const uPel = await client.query<{ id_pengguna: number }>(
            `INSERT INTO pengguna (nama, no_telepon, email, username, password, role)
             VALUES ('Aditya Nugraha', '0813-5566-7788', 'aditya@pelanggan.id', 'aditya', $1, 'pelanggan')
             RETURNING id_pengguna`,
            [defaultHash]
          );
          const pelRes = await client.query<{ id_pelanggan: number }>(
            `INSERT INTO pelanggan (id_pengguna, alamat, tanggal_daftar)
             VALUES ($1, 'Jl. Senopati No. 42, Kebayoran Baru, Jakarta Selatan', $2)
             RETURNING id_pelanggan`,
            [uPel.rows[0].id_pengguna, today]
          );
          const idPelanggan = pelRes.rows[0].id_pelanggan;

          const layananRows = [
            ['Haircut & Styling', 45, 75000],
            ['Classic Shave', 30, 55000],
            ["Gentlemen's Grooming", 60, 120000],
            ['Beard Trim & Hot Towel', 30, 60000],
          ] as const;
          const layananIds: number[] = [];
          for (const [nama, durasi, harga] of layananRows) {
            const lRes = await client.query<{ id_layanan: number }>(
              `INSERT INTO layanan (nama_layanan, durasi, harga) VALUES ($1, $2, $3) RETURNING id_layanan`,
              [nama, durasi, harga]
            );
            layananIds.push(lRes.rows[0].id_layanan);
          }

          // Sample completed booking + review from yesterday
          const jOldRes = await client.query<{ id_jadwal: number }>(
            `INSERT INTO jadwal_barber (id_barber, tanggal, jam_mulai, jam_selesai, status)
             VALUES ($1, $2, '14:00', '15:00', 'Dipesan') RETURNING id_jadwal`,
            [barberIds[0], yesterday]
          );
          const bOldRes = await client.query<{ id_booking: number }>(
            `INSERT INTO booking (id_pelanggan, id_barber, id_jadwal, tanggal, jam, status, total_harga)
             VALUES ($1, $2, $3, $4, '14:00', 'Selesai', 130000) RETURNING id_booking`,
            [idPelanggan, barberIds[0], jOldRes.rows[0].id_jadwal, yesterday]
          );
          await client.query(
            `INSERT INTO detail_booking (id_booking, id_layanan, harga, catatan)
             VALUES ($1, $2, 75000, 'Side part rapi dengan pomade matte'),
                    ($1, $3, 55000, 'Hot towel sebelum cukur')`,
            [bOldRes.rows[0].id_booking, layananIds[0], layananIds[1]]
          );
          await client.query(
            `INSERT INTO pembayaran (id_booking, metode, jumlah, status, tanggal_bayar)
             VALUES ($1, 'QRIS', 130000, 'Lunas', CURRENT_TIMESTAMP)`,
            [bOldRes.rows[0].id_booking]
          );
          await client.query(
            `INSERT INTO review (id_booking, rating, komentar, tanggal)
             VALUES ($1, 5, 'Potongan klasik yang sangat presisi, handuk hangat dan aroma cendana membuat suasana benar-benar autentik.', $2)`,
            [bOldRes.rows[0].id_booking, yesterday]
          );

          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

async function ensurePgTodaySlots(): Promise<void> {
  await ensureSchemaAndSeed();
  const db = getPool();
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

  const barbersRes = await db.query<{ id_barber: number }>('SELECT id_barber FROM barber ORDER BY id_barber');
  for (const tgl of [today, tomorrow]) {
    for (const b of barbersRes.rows) {
      const existing = await db.query<{ cnt: string }>(
        'SELECT COUNT(*)::text AS cnt FROM jadwal_barber WHERE id_barber = $1 AND tanggal = $2',
        [b.id_barber, tgl]
      );
      if (Number(existing.rows[0]?.cnt ?? '0') === 0) {
        for (const [jam_mulai, jam_selesai] of defaultSlots) {
          await db.query(
            `INSERT INTO jadwal_barber (id_barber, tanggal, jam_mulai, jam_selesai, status)
             VALUES ($1, $2, $3, $4, 'Tersedia')
             ON CONFLICT (id_barber, tanggal, jam_mulai) DO NOTHING`,
            [b.id_barber, tgl, jam_mulai, jam_selesai]
          );
        }
      }
    }
  }
}

async function fetchEnrichedBarbers() {
  const db = getPool();
  const res = await db.query<{
    id_barber: number;
    id_pengguna: number;
    nama: string;
    no_telepon: string;
    email: string;
    spesialisasi: string;
    status: BarberStatus;
    rating_rata: string | null;
    jumlah_review: string;
  }>(`
    SELECT
      b.id_barber,
      b.id_pengguna,
      u.nama,
      u.no_telepon,
      u.email,
      b.spesialisasi,
      b.status,
      ROUND(COALESCE(AVG(r.rating), 5.0), 1)::text AS rating_rata,
      COUNT(r.id_review)::text AS jumlah_review
    FROM barber b
    JOIN pengguna u ON u.id_pengguna = b.id_pengguna
    LEFT JOIN booking bk ON bk.id_barber = b.id_barber
    LEFT JOIN review r ON r.id_booking = bk.id_booking
    GROUP BY b.id_barber, b.id_pengguna, u.nama, u.no_telepon, u.email, b.spesialisasi, b.status
    ORDER BY b.id_barber
  `);
  return res.rows.map((r) => ({
    id_barber: r.id_barber,
    id_pengguna: r.id_pengguna,
    nama: r.nama,
    no_telepon: r.no_telepon,
    email: r.email,
    spesialisasi: r.spesialisasi,
    status: r.status,
    rating_rata: Number(r.rating_rata ?? 5),
    jumlah_review: Number(r.jumlah_review ?? 0),
  }));
}

export async function pgGetBootstrap() {
  await ensurePgTodaySlots();
  const db = getPool();

  const [layananRes, barbers, reviewsRes, bookingsRes, detailsRes, slotsRes] = await Promise.all([
    db.query<{ id_layanan: number; nama_layanan: string; durasi: number; harga: string }>(
      'SELECT id_layanan, nama_layanan, durasi, harga::text FROM layanan WHERE aktif = TRUE ORDER BY id_layanan'
    ),
    fetchEnrichedBarbers(),
    db.query<{
      id_review: number;
      id_booking: number;
      rating: number;
      komentar: string;
      tanggal: string;
      nama_pelanggan: string;
      nama_barber: string;
    }>(`
      SELECT
        r.id_review,
        r.id_booking,
        r.rating,
        r.komentar,
        r.tanggal::text AS tanggal,
        up.nama AS nama_pelanggan,
        ub.nama AS nama_barber
      FROM review r
      JOIN booking bk ON bk.id_booking = r.id_booking
      JOIN pelanggan p ON p.id_pelanggan = bk.id_pelanggan
      JOIN pengguna up ON up.id_pengguna = p.id_pengguna
      JOIN barber b ON b.id_barber = bk.id_barber
      JOIN pengguna ub ON ub.id_pengguna = b.id_pengguna
      ORDER BY r.id_review DESC
    `),
    db.query<{
      id_booking: number;
      id_pelanggan: number;
      id_barber: number;
      id_jadwal: number;
      tanggal: string;
      jam: string;
      status: string;
      total_harga: string;
      nama_pelanggan: string;
      telp_pelanggan: string;
      nama_barber: string;
      spesialisasi_barber: string;
      id_pembayaran: number | null;
      metode_pembayaran: PaymentMethod | null;
      status_pembayaran: string | null;
      tanggal_bayar: string | null;
      id_review: number | null;
      rating: number | null;
      komentar: string | null;
    }>(`
      SELECT
        bk.id_booking,
        bk.id_pelanggan,
        bk.id_barber,
        bk.id_jadwal,
        bk.tanggal::text AS tanggal,
        SUBSTRING(bk.jam::text, 1, 5) AS jam,
        bk.status,
        bk.total_harga::text AS total_harga,
        up.nama AS nama_pelanggan,
        up.no_telepon AS telp_pelanggan,
        ub.nama AS nama_barber,
        b.spesialisasi AS spesialisasi_barber,
        pay.id_pembayaran,
        pay.metode AS metode_pembayaran,
        pay.status AS status_pembayaran,
        TO_CHAR(pay.tanggal_bayar, 'YYYY-MM-DD HH24:MI:SS') AS tanggal_bayar,
        rev.id_review,
        rev.rating,
        rev.komentar
      FROM booking bk
      JOIN pelanggan p ON p.id_pelanggan = bk.id_pelanggan
      JOIN pengguna up ON up.id_pengguna = p.id_pengguna
      JOIN barber b ON b.id_barber = bk.id_barber
      JOIN pengguna ub ON ub.id_pengguna = b.id_pengguna
      LEFT JOIN pembayaran pay ON pay.id_booking = bk.id_booking
      LEFT JOIN review rev ON rev.id_booking = bk.id_booking
      ORDER BY bk.id_booking DESC
    `),
    db.query<{
      id_detail: number;
      id_booking: number;
      id_layanan: number;
      harga: string;
      catatan: string;
      nama_layanan: string;
    }>(`
      SELECT
        d.id_detail,
        d.id_booking,
        d.id_layanan,
        d.harga::text AS harga,
        d.catatan,
        l.nama_layanan
      FROM detail_booking d
      JOIN layanan l ON l.id_layanan = d.id_layanan
      ORDER BY d.id_detail
    `),
    db.query<{
      id_jadwal: number;
      id_barber: number;
      tanggal: string;
      jam_mulai: string;
      jam_selesai: string;
      status: 'Tersedia' | 'Dipesan' | 'Libur';
    }>(`
      SELECT
        id_jadwal,
        id_barber,
        tanggal::text AS tanggal,
        SUBSTRING(jam_mulai::text, 1, 5) AS jam_mulai,
        SUBSTRING(jam_selesai::text, 1, 5) AS jam_selesai,
        status
      FROM jadwal_barber
      ORDER BY tanggal, jam_mulai
    `),
  ]);

  const detailsByBooking = new Map<
    number,
    Array<{ id_detail: number; id_booking: number; id_layanan: number; harga: number; catatan: string; nama_layanan: string }>
  >();
  for (const d of detailsRes.rows) {
    const list = detailsByBooking.get(d.id_booking) ?? [];
    list.push({
      id_detail: d.id_detail,
      id_booking: d.id_booking,
      id_layanan: d.id_layanan,
      harga: Number(d.harga),
      catatan: d.catatan,
      nama_layanan: d.nama_layanan,
    });
    detailsByBooking.set(d.id_booking, list);
  }

  const bookings = bookingsRes.rows.map((bk) => {
    const details = detailsByBooking.get(bk.id_booking) ?? [];
    return {
      id_booking: bk.id_booking,
      id_pelanggan: bk.id_pelanggan,
      id_barber: bk.id_barber,
      id_jadwal: bk.id_jadwal,
      tanggal: bk.tanggal,
      jam: bk.jam,
      status: bk.status,
      total_harga: Number(bk.total_harga),
      nama_pelanggan: bk.nama_pelanggan,
      telp_pelanggan: bk.telp_pelanggan,
      nama_barber: bk.nama_barber,
      spesialisasi_barber: bk.spesialisasi_barber,
      daftar_layanan: details.map((d) => d.nama_layanan).join(', '),
      details,
      id_pembayaran: bk.id_pembayaran ?? null,
      metode_pembayaran: bk.metode_pembayaran ?? 'Cash',
      status_pembayaran: bk.status_pembayaran ?? 'Belum Bayar',
      tanggal_bayar: bk.tanggal_bayar ?? null,
      id_review: bk.id_review ?? null,
      rating: bk.rating ?? null,
      komentar: bk.komentar ?? null,
    };
  });

  return {
    success: true,
    today: getLocalDateOffset(0),
    tomorrow: getLocalDateOffset(1),
    layanan: layananRes.rows.map((l) => ({
      id_layanan: l.id_layanan,
      nama_layanan: l.nama_layanan,
      durasi: l.durasi,
      harga: Number(l.harga),
    })),
    barbers,
    reviews: reviewsRes.rows,
    bookings,
    jadwal_barber: slotsRes.rows,
  };
}

export async function pgHandleAjax(action: string, payload: Record<string, unknown>) {
  await ensurePgTodaySlots();
  const db = getPool();

  switch (action) {
    case 'cek_jadwal': {
      const idBarber = Number(payload.id_barber ?? 0);
      const tanggal = String(payload.tanggal ?? getLocalDateOffset(0));
      if (!idBarber) {
        return { status: 400, body: { success: false, message: 'Parameter id_barber wajib valid.' } };
      }
      const barbers = await fetchEnrichedBarbers();
      const barberObj = barbers.find((b) => b.id_barber === idBarber) ?? null;
      const slotsRes = await db.query<{
        id_jadwal: number;
        id_barber: number;
        tanggal: string;
        jam_mulai: string;
        jam_selesai: string;
        status: 'Tersedia' | 'Dipesan' | 'Libur';
      }>(
        `SELECT
           id_jadwal,
           id_barber,
           tanggal::text AS tanggal,
           SUBSTRING(jam_mulai::text, 1, 5) AS jam_mulai,
           SUBSTRING(jam_selesai::text, 1, 5) AS jam_selesai,
           status
         FROM jadwal_barber
         WHERE id_barber = $1 AND tanggal = $2
         ORDER BY jam_mulai ASC`,
        [idBarber, tanggal]
      );
      return {
        status: 200,
        body: {
          success: true,
          barber: barberObj,
          slots: slotsRes.rows.map((j) => ({
            ...j,
            status_barber: barberObj?.status ?? 'Tersedia',
          })),
        },
      };
    }

    case 'hitung_subtotal': {
      const ids = Array.isArray(payload.layanan_ids) ? payload.layanan_ids.map(Number) : [];
      const layRes = await db.query<{
        id_layanan: number;
        nama_layanan: string;
        durasi: number;
        harga: string;
      }>('SELECT id_layanan, nama_layanan, durasi, harga::text FROM layanan WHERE aktif = TRUE');
      const summary = calculateBookingSummary(
        ids,
        layRes.rows.map((l) => ({ ...l, harga: Number(l.harga) }))
      );
      return { status: 200, body: { success: true, data: summary } };
    }

    case 'login': {
      const username = String(payload.username ?? '').trim().toLowerCase();
      const password = String(payload.password ?? '');
      const uRes = await db.query<{
        id_pengguna: number;
        nama: string;
        no_telepon: string;
        email: string;
        username: string;
        password: string;
        role: UserRole;
      }>(
        `SELECT id_pengguna, nama, no_telepon, email, username, password, role
         FROM pengguna
         WHERE LOWER(username) = $1 OR LOWER(email) = $1
         LIMIT 1`,
        [username]
      );
      const user = uRes.rows[0];
      if (!user || !(await verifyPassword(password, user.password))) {
        return {
          status: 401,
          body: { success: false, message: 'Username atau kata sandi tidak sesuai.' },
        };
      }

      const roleExtras: Record<string, unknown> = {};
      if (user.role === 'admin') {
        const adm = await db.query<{ id_admin: number; hak_akses: string }>(
          'SELECT id_admin, hak_akses FROM admin WHERE id_pengguna = $1 LIMIT 1',
          [user.id_pengguna]
        );
        roleExtras.id_admin = adm.rows[0]?.id_admin ?? null;
        roleExtras.hak_akses = adm.rows[0]?.hak_akses ?? 'Super Admin';
      } else if (user.role === 'barber') {
        const bar = await db.query<{ id_barber: number; spesialisasi: string; status: BarberStatus }>(
          'SELECT id_barber, spesialisasi, status FROM barber WHERE id_pengguna = $1 LIMIT 1',
          [user.id_pengguna]
        );
        roleExtras.id_barber = bar.rows[0]?.id_barber ?? null;
        roleExtras.spesialisasi = bar.rows[0]?.spesialisasi ?? '';
        roleExtras.status = bar.rows[0]?.status ?? 'Tersedia';
      } else {
        const pel = await db.query<{ id_pelanggan: number; alamat: string; tanggal_daftar: string }>(
          'SELECT id_pelanggan, alamat, tanggal_daftar::text AS tanggal_daftar FROM pelanggan WHERE id_pengguna = $1 LIMIT 1',
          [user.id_pengguna]
        );
        roleExtras.id_pelanggan = pel.rows[0]?.id_pelanggan ?? null;
        roleExtras.alamat = pel.rows[0]?.alamat ?? '';
        roleExtras.tanggal_daftar = pel.rows[0]?.tanggal_daftar ?? getLocalDateOffset(0);
      }

      return {
        status: 200,
        body: {
          success: true,
          message: `Selamat datang kembali, ${user.nama}`,
          user: {
            id_pengguna: user.id_pengguna,
            nama: user.nama,
            no_telepon: user.no_telepon,
            email: user.email,
            username: user.username,
            role: user.role,
            ...roleExtras,
          },
        },
      };
    }

    case 'register': {
      const nama = String(payload.nama ?? '').trim();
      const no_telepon = String(payload.no_telepon ?? '').trim();
      const email = String(payload.email ?? '').trim().toLowerCase();
      const username = String(payload.username ?? '').trim();
      const password = String(payload.password ?? '');
      const alamat = String(payload.alamat ?? '-').trim();

      if (!nama || !email || !username || !password) {
        return {
          status: 400,
          body: { success: false, message: 'Nama, email, username, dan password wajib diisi.' },
        };
      }

      const dup = await db.query(
        'SELECT 1 FROM pengguna WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2) LIMIT 1',
        [username, email]
      );
      if (dup.rowCount && dup.rowCount > 0) {
        return {
          status: 400,
          body: { success: false, message: 'Username atau email sudah terdaftar.' },
        };
      }

      const hash = await bcrypt.hash(password, 10);
      const tanggal_daftar = getLocalDateOffset(0);
      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const uRes = await client.query<{ id_pengguna: number }>(
          `INSERT INTO pengguna (nama, no_telepon, email, username, password, role)
           VALUES ($1, $2, $3, $4, $5, 'pelanggan') RETURNING id_pengguna`,
          [nama, no_telepon || '0812-0000-0000', email, username, hash]
        );
        const pRes = await client.query<{ id_pelanggan: number }>(
          `INSERT INTO pelanggan (id_pengguna, alamat, tanggal_daftar)
           VALUES ($1, $2, $3) RETURNING id_pelanggan`,
          [uRes.rows[0].id_pengguna, alamat || '-', tanggal_daftar]
        );
        await client.query('COMMIT');
        return {
          status: 200,
          body: {
            success: true,
            message: `Akun pelanggan ${nama} berhasil didaftarkan.`,
            user: {
              id_pengguna: uRes.rows[0].id_pengguna,
              id_pelanggan: pRes.rows[0].id_pelanggan,
              nama,
              no_telepon,
              email,
              username,
              role: 'pelanggan' as UserRole,
              alamat: alamat || '-',
              tanggal_daftar,
            },
          },
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    case 'buat_booking': {
      const id_pelanggan = Number(payload.id_pelanggan ?? 0);
      const id_jadwal = Number(payload.id_jadwal ?? 0);
      const items_layanan = Array.isArray(payload.items_layanan) ? payload.items_layanan.map(Number) : [];
      const metode_pembayaran = (payload.metode_pembayaran as PaymentMethod) || 'Cash';
      const catatan = String(payload.catatan ?? '');

      if (!id_pelanggan) {
        return {
          status: 401,
          body: { success: false, message: 'Silakan login sebagai Pelanggan untuk membuat reservasi.' },
        };
      }
      if (items_layanan.length === 0) {
        return {
          status: 400,
          body: { success: false, message: 'Pilih minimal 1 layanan untuk membuat booking.' },
        };
      }

      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const slotRes = await client.query<{
          id_jadwal: number;
          id_barber: number;
          tanggal: string;
          jam_mulai: string;
          status: string;
        }>(
          `SELECT id_jadwal, id_barber, tanggal::text AS tanggal, SUBSTRING(jam_mulai::text, 1, 5) AS jam_mulai, status
           FROM jadwal_barber
           WHERE id_jadwal = $1 FOR UPDATE`,
          [id_jadwal]
        );
        const slot = slotRes.rows[0];
        if (!slot) {
          throw new Error('Slot jadwal tidak ditemukan.');
        }
        if (slot.status !== 'Tersedia') {
          throw new Error('Slot jadwal sudah dipesan atau tidak tersedia.');
        }

        const layRes = await client.query<{ id_layanan: number; harga: string }>(
          'SELECT id_layanan, harga::text FROM layanan WHERE id_layanan = ANY($1::int[]) AND aktif = TRUE',
          [items_layanan]
        );
        if (layRes.rows.length === 0) {
          throw new Error('Layanan terpilih tidak valid.');
        }
        const total_harga = layRes.rows.reduce((sum, l) => sum + Number(l.harga), 0);

        const bkRes = await client.query<{ id_booking: number }>(
          `INSERT INTO booking (id_pelanggan, id_barber, id_jadwal, tanggal, jam, status, total_harga)
           VALUES ($1, $2, $3, $4, $5, 'Menunggu', $6) RETURNING id_booking`,
          [id_pelanggan, slot.id_barber, id_jadwal, slot.tanggal, slot.jam_mulai, total_harga]
        );
        const id_booking = bkRes.rows[0].id_booking;

        for (const l of layRes.rows) {
          await client.query(
            `INSERT INTO detail_booking (id_booking, id_layanan, harga, catatan)
             VALUES ($1, $2, $3, $4)`,
            [id_booking, l.id_layanan, Number(l.harga), catatan]
          );
        }

        await client.query(
          `INSERT INTO pembayaran (id_booking, metode, jumlah, status, tanggal_bayar)
           VALUES ($1, $2, $3, 'Belum Bayar', NULL)`,
          [id_booking, metode_pembayaran, total_harga]
        );

        await client.query(`UPDATE jadwal_barber SET status = 'Dipesan' WHERE id_jadwal = $1`, [
          id_jadwal,
        ]);

        await client.query('COMMIT');
        return {
          status: 200,
          body: {
            success: true,
            id_booking,
            message: `Reservasi #BK-${String(id_booking).padStart(4, '0')} berhasil dibuat dan slot telah dikunci.`,
          },
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    case 'proses_pembayaran': {
      const id_booking = Number(payload.id_booking ?? 0);
      const metode = (payload.metode as PaymentMethod) || 'QRIS';
      const bkRes = await db.query<{ total_harga: string }>(
        'SELECT total_harga::text FROM booking WHERE id_booking = $1',
        [id_booking]
      );
      if (bkRes.rowCount === 0) {
        return { status: 404, body: { success: false, message: 'Booking tidak ditemukan.' } };
      }

      await db.query(
        `INSERT INTO pembayaran (id_booking, metode, jumlah, status, tanggal_bayar)
         VALUES ($1, $2, $3, 'Menunggu Verifikasi', CURRENT_TIMESTAMP)
         ON CONFLICT (id_booking) DO UPDATE SET
           metode = EXCLUDED.metode,
           status = 'Menunggu Verifikasi',
           tanggal_bayar = CURRENT_TIMESTAMP`,
        [id_booking, metode, Number(bkRes.rows[0].total_harga)]
      );
      return {
        status: 200,
        body: {
          success: true,
          message: `Konfirmasi pembayaran via ${metode} terkirim. Menunggu verifikasi Admin.`,
        },
      };
    }

    case 'verifikasi_pembayaran': {
      const id_pembayaran = Number(payload.id_pembayaran ?? 0);
      const res = await db.query(
        `UPDATE pembayaran
         SET status = 'Lunas', tanggal_bayar = COALESCE(tanggal_bayar, CURRENT_TIMESTAMP)
         WHERE id_pembayaran = $1`,
        [id_pembayaran]
      );
      if (res.rowCount === 0) {
        return { status: 404, body: { success: false, message: 'Data pembayaran tidak ditemukan.' } };
      }
      return {
        status: 200,
        body: { success: true, message: `Pembayaran #${id_pembayaran} berhasil diverifikasi Lunas.` },
      };
    }

    case 'konfirmasi_booking': {
      const id_booking = Number(payload.id_booking ?? 0);
      const res = await db.query(`UPDATE booking SET status = 'Dikonfirmasi' WHERE id_booking = $1`, [
        id_booking,
      ]);
      if (res.rowCount === 0) {
        return { status: 404, body: { success: false, message: 'Booking tidak ditemukan.' } };
      }
      return {
        status: 200,
        body: {
          success: true,
          message: `Reservasi #BK-${String(id_booking).padStart(4, '0')} telah dikonfirmasi.`,
        },
      };
    }

    case 'selesaikan_booking': {
      const id_booking = Number(payload.id_booking ?? 0);
      const res = await db.query(`UPDATE booking SET status = 'Selesai' WHERE id_booking = $1`, [
        id_booking,
      ]);
      if (res.rowCount === 0) {
        return { status: 404, body: { success: false, message: 'Booking tidak ditemukan.' } };
      }
      return {
        status: 200,
        body: {
          success: true,
          message: `Reservasi #BK-${String(id_booking).padStart(4, '0')} ditandai Selesai.`,
        },
      };
    }

    case 'batalkan_booking': {
      const id_booking = Number(payload.id_booking ?? 0);
      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const bkRes = await client.query<{ id_jadwal: number; status: string }>(
          'SELECT id_jadwal, status FROM booking WHERE id_booking = $1 FOR UPDATE',
          [id_booking]
        );
        const bk = bkRes.rows[0];
        if (!bk) throw new Error('Booking tidak ditemukan.');
        if (bk.status === 'Selesai') {
          throw new Error('Booking yang sudah selesai tidak dapat dibatalkan.');
        }
        await client.query(`UPDATE booking SET status = 'Dibatalkan' WHERE id_booking = $1`, [
          id_booking,
        ]);
        await client.query(`UPDATE jadwal_barber SET status = 'Tersedia' WHERE id_jadwal = $1`, [
          bk.id_jadwal,
        ]);
        await client.query('COMMIT');
        return {
          status: 200,
          body: {
            success: true,
            message: `Reservasi #BK-${String(id_booking).padStart(4, '0')} dibatalkan dan slot kembali Tersedia.`,
          },
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    case 'ubah_status_barber': {
      const id_barber = Number(payload.id_barber ?? 0);
      const status = String(payload.status ?? '');
      if (!validateBarberStatus(status)) {
        return { status: 400, body: { success: false, message: `Status tidak valid: ${status}` } };
      }
      const res = await db.query('UPDATE barber SET status = $1 WHERE id_barber = $2', [
        status,
        id_barber,
      ]);
      if (res.rowCount === 0) {
        return { status: 404, body: { success: false, message: 'Barber tidak ditemukan.' } };
      }
      return {
        status: 200,
        body: { success: true, status, message: `Status kursi diperbarui menjadi ${status}.` },
      };
    }

    case 'kelola_layanan': {
      const sub = String(payload.sub_aksi ?? '');
      if (sub === 'tambah') {
        const nama_layanan = String(payload.nama_layanan ?? '').trim();
        const durasi = Number(payload.durasi ?? 30);
        const harga = Number(payload.harga ?? 0);
        if (!nama_layanan || durasi <= 0 || harga < 0) {
          return { status: 400, body: { success: false, message: 'Data layanan tidak valid.' } };
        }
        await db.query('INSERT INTO layanan (nama_layanan, durasi, harga) VALUES ($1, $2, $3)', [
          nama_layanan,
          durasi,
          harga,
        ]);
        return {
          status: 200,
          body: { success: true, message: `Layanan "${nama_layanan}" berhasil ditambahkan.` },
        };
      }
      if (sub === 'ubah') {
        const id_layanan = Number(payload.id_layanan ?? 0);
        const nama_layanan = String(payload.nama_layanan ?? '').trim();
        const durasi = Number(payload.durasi ?? 30);
        const harga = Number(payload.harga ?? 0);
        const res = await db.query(
          'UPDATE layanan SET nama_layanan = $1, durasi = $2, harga = $3 WHERE id_layanan = $4',
          [nama_layanan, durasi, harga, id_layanan]
        );
        if (res.rowCount === 0) {
          return { status: 404, body: { success: false, message: 'Layanan tidak ditemukan.' } };
        }
        return {
          status: 200,
          body: { success: true, message: `Layanan "${nama_layanan}" berhasil diperbarui.` },
        };
      }
      if (sub === 'hapus') {
        const id_layanan = Number(payload.id_layanan ?? 0);
        const existing = await db.query<{ id_layanan: number }>(
          'SELECT id_layanan FROM layanan WHERE id_layanan = $1',
          [id_layanan]
        );
        if (existing.rowCount === 0) {
          return { status: 404, body: { success: false, message: 'Layanan tidak ditemukan.' } };
        }
        const refCheck = await db.query<{ cnt: string }>(
          'SELECT COUNT(*)::text AS cnt FROM detail_booking WHERE id_layanan = $1',
          [id_layanan]
        );
        const refCount = Number(refCheck.rows[0]?.cnt ?? '0');
        if (refCount > 0) {
          await db.query('UPDATE layanan SET aktif = FALSE WHERE id_layanan = $1', [id_layanan]);
          return {
            status: 200,
            body: {
              success: true,
              message: 'Layanan dihapus dari katalog aktif (riwayat transaksi tetap terjaga).',
            },
          };
        }
        try {
          await db.query('DELETE FROM layanan WHERE id_layanan = $1', [id_layanan]);
          return { status: 200, body: { success: true, message: 'Layanan berhasil dihapus.' } };
        } catch (err) {
          if ((err as { code?: string }).code === '23503') {
            await db.query('UPDATE layanan SET aktif = FALSE WHERE id_layanan = $1', [id_layanan]);
            return {
              status: 200,
              body: {
                success: true,
                message: 'Layanan dihapus dari katalog aktif (riwayat transaksi tetap terjaga).',
              },
            };
          }
          throw err;
        }
      }
      return {
        status: 400,
        body: { success: false, message: 'Sub-aksi kelola_layanan tidak valid.' },
      };
    }

    case 'kelola_jadwal': {
      const sub = String(payload.sub_aksi ?? 'tambah');
      if (sub === 'tambah') {
        const id_barber = Number(payload.id_barber ?? 0);
        const tanggal = String(payload.tanggal ?? getLocalDateOffset(0));
        const jam_mulai = String(payload.jam_mulai ?? '');
        const jam_selesai = String(payload.jam_selesai ?? '');
        if (!id_barber || !jam_mulai || !jam_selesai || jam_selesai <= jam_mulai) {
          return {
            status: 400,
            body: { success: false, message: 'Jam mulai & selesai tidak valid.' },
          };
        }
        try {
          await db.query(
            `INSERT INTO jadwal_barber (id_barber, tanggal, jam_mulai, jam_selesai, status)
             VALUES ($1, $2, $3, $4, 'Tersedia')`,
            [id_barber, tanggal, jam_mulai, jam_selesai]
          );
          return {
            status: 200,
            body: { success: true, message: `Slot ${jam_mulai} - ${jam_selesai} ditambahkan.` },
          };
        } catch (err) {
          if ((err as { code?: string }).code === '23505') {
            return {
              status: 400,
              body: {
                success: false,
                message: 'Slot jadwal tersebut sudah terdaftar (double slot dicegah).',
              },
            };
          }
          throw err;
        }
      }
      if (sub === 'ubah_status') {
        const id_jadwal = Number(payload.id_jadwal ?? 0);
        const status = String(payload.status ?? 'Libur');
        const res = await db.query('UPDATE jadwal_barber SET status = $1 WHERE id_jadwal = $2', [
          status,
          id_jadwal,
        ]);
        if (res.rowCount === 0) {
          return { status: 404, body: { success: false, message: 'Slot tidak ditemukan.' } };
        }
        return {
          status: 200,
          body: { success: true, message: 'Status slot jadwal diperbarui.' },
        };
      }
      return {
        status: 400,
        body: { success: false, message: 'Sub-aksi kelola_jadwal tidak valid.' },
      };
    }

    case 'kelola_barber': {
      const nama = String(payload.nama ?? '').trim();
      const no_telepon = String(payload.no_telepon ?? '').trim();
      const email = String(payload.email ?? '').trim().toLowerCase();
      const username = String(payload.username ?? '').trim();
      const spesialisasi = String(payload.spesialisasi ?? '').trim();
      if (!nama || !email || !username || !spesialisasi) {
        return {
          status: 400,
          body: { success: false, message: 'Lengkapi seluruh data barber baru.' },
        };
      }
      const dup = await db.query(
        'SELECT 1 FROM pengguna WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2) LIMIT 1',
        [username, email]
      );
      if (dup.rowCount && dup.rowCount > 0) {
        return {
          status: 400,
          body: { success: false, message: 'Username atau email barber sudah dipakai.' },
        };
      }

      const hash = await bcrypt.hash(String(payload.password ?? 'barber123'), 10);
      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const uRes = await client.query<{ id_pengguna: number }>(
          `INSERT INTO pengguna (nama, no_telepon, email, username, password, role)
           VALUES ($1, $2, $3, $4, $5, 'barber') RETURNING id_pengguna`,
          [nama, no_telepon || '0812-0000-0000', email, username, hash]
        );
        await client.query(
          `INSERT INTO barber (id_pengguna, spesialisasi, status) VALUES ($1, $2, 'Tersedia')`,
          [uRes.rows[0].id_pengguna, spesialisasi]
        );
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
      await ensurePgTodaySlots();
      return {
        status: 200,
        body: {
          success: true,
          message: `Barber ${nama} berhasil ditambahkan beserta slot hari ini.`,
        },
      };
    }

    case 'beri_review': {
      const id_booking = Number(payload.id_booking ?? 0);
      const rating = Number(payload.rating ?? 5);
      const komentar = String(payload.komentar ?? '').trim();
      if (!validateRating(rating)) {
        return { status: 400, body: { success: false, message: 'Rating harus 1 sampai 5.' } };
      }
      if (!komentar) {
        return { status: 400, body: { success: false, message: 'Komentar ulasan wajib diisi.' } };
      }
      const bkRes = await db.query<{ status: string }>(
        'SELECT status FROM booking WHERE id_booking = $1',
        [id_booking]
      );
      if (bkRes.rowCount === 0 || bkRes.rows[0].status !== 'Selesai') {
        return {
          status: 400,
          body: {
            success: false,
            message: 'Ulasan hanya dapat diberikan untuk booking berstatus Selesai.',
          },
        };
      }
      try {
        await db.query(
          `INSERT INTO review (id_booking, rating, komentar, tanggal)
           VALUES ($1, $2, $3, $4)`,
          [id_booking, rating, komentar, getLocalDateOffset(0)]
        );
      } catch (err) {
        if ((err as { code?: string }).code === '23505') {
          return {
            status: 400,
            body: { success: false, message: 'Booking ini sudah memiliki ulasan.' },
          };
        }
        throw err;
      }
      return {
        status: 200,
        body: { success: true, message: 'Terima kasih! Ulasan Anda berhasil disimpan.' },
      };
    }

    case 'laporan': {
      const start = String(payload.start ?? getLocalDateOffset(-30));
      const end = String(payload.end ?? getLocalDateOffset(30));
      const [bkRes, payRes] = await Promise.all([
        db.query<{
          id_booking: number;
          id_pelanggan: number;
          id_barber: number;
          id_jadwal: number;
          tanggal: string;
          jam: string;
          status: 'Menunggu' | 'Dikonfirmasi' | 'Selesai' | 'Dibatalkan';
          total_harga: string;
        }>(
          `SELECT id_booking, id_pelanggan, id_barber, id_jadwal, tanggal::text AS tanggal, SUBSTRING(jam::text, 1, 5) AS jam, status, total_harga::text
           FROM booking`
        ),
        db.query<{
          id_pembayaran: number;
          id_booking: number;
          metode: PaymentMethod;
          jumlah: string;
          status: 'Belum Bayar' | 'Menunggu Verifikasi' | 'Lunas';
          tanggal_bayar: string | null;
        }>(
          `SELECT id_pembayaran, id_booking, metode, jumlah::text, status, TO_CHAR(tanggal_bayar, 'YYYY-MM-DD HH24:MI:SS') AS tanggal_bayar
           FROM pembayaran`
        ),
      ]);
      const data = computeLaporan(
        {
          pengguna: [],
          admin: [],
          barber: [],
          pelanggan: [],
          layanan: [],
          jadwal_barber: [],
          booking: bkRes.rows.map((r) => ({ ...r, total_harga: Number(r.total_harga) })),
          detail_booking: [],
          pembayaran: payRes.rows.map((r) => ({ ...r, jumlah: Number(r.jumlah) })),
          review: [],
        },
        start,
        end
      );
      return { status: 200, body: { success: true, data } };
    }

    default:
      return { status: 400, body: { success: false, message: 'Aksi API tidak dikenali.' } };
  }
}
