-- ============================================================================
-- SISTEM INFORMASI PENGELOLAAN BARBERSHOP
-- Skema Database PostgreSQL (DDL + Seeder SQL)
-- Arsitektur PBO: Superclass (pengguna) & Subclass (admin, barber, pelanggan)
-- ============================================================================

-- Hapus tabel jika sudah ada (urutan memperhatikan foreign key)
DROP TABLE IF EXISTS review CASCADE;
DROP TABLE IF EXISTS pembayaran CASCADE;
DROP TABLE IF EXISTS detail_booking CASCADE;
DROP TABLE IF EXISTS booking CASCADE;
DROP TABLE IF EXISTS jadwal_barber CASCADE;
DROP TABLE IF EXISTS layanan CASCADE;
DROP TABLE IF EXISTS pelanggan CASCADE;
DROP TABLE IF EXISTS barber CASCADE;
DROP TABLE IF EXISTS admin CASCADE;
DROP TABLE IF EXISTS pengguna CASCADE;

-- ============================================================================
-- 1. Tabel Superclass: pengguna
-- ============================================================================
CREATE TABLE pengguna (
    id_pengguna SERIAL PRIMARY KEY,
    nama        VARCHAR(120) NOT NULL,
    no_telepon  VARCHAR(25)  NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    username    VARCHAR(60)  NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    role        VARCHAR(20)  NOT NULL CHECK (role IN ('admin', 'barber', 'pelanggan')),
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 2. Tabel Subclass: admin
-- ============================================================================
CREATE TABLE admin (
    id_admin    SERIAL PRIMARY KEY,
    id_pengguna INTEGER NOT NULL UNIQUE REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
    hak_akses   VARCHAR(50) NOT NULL DEFAULT 'Full Access'
);

-- ============================================================================
-- 3. Tabel Subclass: barber
-- ============================================================================
CREATE TABLE barber (
    id_barber    SERIAL PRIMARY KEY,
    id_pengguna  INTEGER NOT NULL UNIQUE REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
    spesialisasi VARCHAR(150) NOT NULL,
    status       VARCHAR(30)  NOT NULL DEFAULT 'Tersedia'
                 CHECK (status IN ('Tersedia', 'Sedang Melayani', 'Istirahat', 'Libur'))
);

-- ============================================================================
-- 4. Tabel Subclass: pelanggan
-- ============================================================================
CREATE TABLE pelanggan (
    id_pelanggan   SERIAL PRIMARY KEY,
    id_pengguna    INTEGER NOT NULL UNIQUE REFERENCES pengguna(id_pengguna) ON DELETE CASCADE,
    alamat         TEXT NOT NULL DEFAULT '-',
    tanggal_daftar DATE NOT NULL DEFAULT CURRENT_DATE
);

-- ============================================================================
-- 5. Tabel Master: layanan
-- ============================================================================
CREATE TABLE layanan (
    id_layanan   SERIAL PRIMARY KEY,
    nama_layanan VARCHAR(120) NOT NULL,
    durasi       INTEGER      NOT NULL CHECK (durasi > 0), -- dalam menit
    harga        DECIMAL(12,2) NOT NULL CHECK (harga >= 0),
    aktif        BOOLEAN      NOT NULL DEFAULT TRUE
);

-- ============================================================================
-- 6. Tabel Operasional: jadwal_barber
-- Constraint UNIQUE (id_barber, tanggal, jam_mulai) mencegah double booking
-- ============================================================================
CREATE TABLE jadwal_barber (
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

-- ============================================================================
-- 7. Tabel Transaksi: booking
-- ============================================================================
CREATE TABLE booking (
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

-- ============================================================================
-- 8. Tabel Detail Transaksi: detail_booking
-- ============================================================================
CREATE TABLE detail_booking (
    id_detail  SERIAL PRIMARY KEY,
    id_booking INTEGER NOT NULL REFERENCES booking(id_booking) ON DELETE CASCADE,
    id_layanan INTEGER NOT NULL REFERENCES layanan(id_layanan) ON DELETE RESTRICT,
    harga      DECIMAL(12,2) NOT NULL CHECK (harga >= 0),
    catatan    TEXT NOT NULL DEFAULT ''
);

-- ============================================================================
-- 9. Tabel Pembayaran: pembayaran
-- ============================================================================
CREATE TABLE pembayaran (
    id_pembayaran SERIAL PRIMARY KEY,
    id_booking    INTEGER NOT NULL UNIQUE REFERENCES booking(id_booking) ON DELETE CASCADE,
    metode        VARCHAR(30) NOT NULL CHECK (metode IN ('Cash', 'QRIS', 'Transfer Bank')),
    jumlah        DECIMAL(12,2) NOT NULL CHECK (jumlah >= 0),
    status        VARCHAR(30) NOT NULL DEFAULT 'Belum Bayar'
                  CHECK (status IN ('Belum Bayar', 'Menunggu Verifikasi', 'Lunas')),
    tanggal_bayar TIMESTAMP NULL
);

-- ============================================================================
-- 10. Tabel Ulasan: review
-- ============================================================================
CREATE TABLE review (
    id_review  SERIAL PRIMARY KEY,
    id_booking INTEGER NOT NULL UNIQUE REFERENCES booking(id_booking) ON DELETE CASCADE,
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    komentar   TEXT    NOT NULL,
    tanggal    DATE    NOT NULL DEFAULT CURRENT_DATE
);

-- Indeks untuk mempercepat query jadwal & laporan
CREATE INDEX idx_jadwal_barber_tanggal ON jadwal_barber(id_barber, tanggal, status);
CREATE INDEX idx_booking_tanggal_status ON booking(tanggal, status);
CREATE INDEX idx_pembayaran_status ON pembayaran(status, tanggal_bayar);

-- ============================================================================
-- SEEDER SQL (Siap Diuji)
-- Password default seluruh akun demo: "barber123"
-- Hash bcrypt PHP password_hash('barber123', PASSWORD_BCRYPT)
-- ============================================================================

INSERT INTO pengguna (nama, no_telepon, email, username, password, role) VALUES
-- 1 Admin (id_pengguna = 1)
('Raden Mahendra', '0811-2233-4455', 'admin@heritagebarber.id', 'admin', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),
-- 3 Barber (id_pengguna = 2, 3, 4)
('Bagus Santoso', '0812-8899-1101', 'bagus@heritagebarber.id', 'barber_bagus', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'barber'),
('Dimas Pratama', '0812-8899-1102', 'dimas@heritagebarber.id', 'barber_dimas', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'barber'),
('Reza Wirawan',  '0812-8899-1103', 'reza@heritagebarber.id',  'barber_reza',  '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'barber'),
-- 1 Pelanggan (id_pengguna = 5)
('Aditya Nugraha', '0813-5566-7788', 'aditya@pelanggan.id', 'aditya', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'pelanggan');

INSERT INTO admin (id_pengguna, hak_akses) VALUES
(1, 'Super Admin');

INSERT INTO barber (id_pengguna, spesialisasi, status) VALUES
(2, 'Classic Pompadour & Executive Taper', 'Tersedia'),
(3, 'Precision Skin Fade & Scissor Work', 'Tersedia'),
(4, 'Traditional Straight Razor Shave & Beard Sculpting', 'Sedang Melayani');

INSERT INTO pelanggan (id_pengguna, alamat, tanggal_daftar) VALUES
(5, 'Jl. Senopati No. 42, Kebayoran Baru, Jakarta Selatan', CURRENT_DATE);

-- 4 Layanan Vintage Barbershop
INSERT INTO layanan (nama_layanan, durasi, harga) VALUES
('Haircut & Styling', 45, 75000.00),
('Classic Shave', 30, 55000.00),
('Gentlemen''s Grooming', 60, 120000.00),
('Beard Trim & Hot Towel', 30, 60000.00);

-- Seeder Jadwal Slot Hari Ini untuk 3 Barber (09:00 - 17:00)
INSERT INTO jadwal_barber (id_barber, tanggal, jam_mulai, jam_selesai, status)
SELECT
    b.id_barber,
    CURRENT_DATE,
    slot.jam_mulai,
    slot.jam_selesai,
    CASE
        WHEN b.id_barber = 3 AND slot.jam_mulai = TIME '10:00:00' THEN 'Dipesan'
        ELSE 'Tersedia'
    END
FROM barber b
CROSS JOIN (
    VALUES
        (TIME '09:00:00', TIME '10:00:00'),
        (TIME '10:00:00', TIME '11:00:00'),
        (TIME '11:00:00', TIME '12:00:00'),
        (TIME '13:00:00', TIME '14:00:00'),
        (TIME '14:00:00', TIME '15:00:00'),
        (TIME '15:00:00', TIME '16:00:00'),
        (TIME '16:00:00', TIME '17:00:00')
) AS slot(jam_mulai, jam_selesai);

-- Seeder 1 Booking Selesai + Pembayaran Lunas + Review Awal untuk Pengujian Laporan & Testimoni
INSERT INTO jadwal_barber (id_barber, tanggal, jam_mulai, jam_selesai, status)
VALUES (1, CURRENT_DATE - INTERVAL '1 day', TIME '14:00:00', TIME '15:00:00', 'Dipesan');

INSERT INTO booking (id_pelanggan, id_barber, id_jadwal, tanggal, jam, status, total_harga)
VALUES (1, 1, (SELECT MAX(id_jadwal) FROM jadwal_barber), CURRENT_DATE - INTERVAL '1 day', TIME '14:00:00', 'Selesai', 130000.00);

INSERT INTO detail_booking (id_booking, id_layanan, harga, catatan) VALUES
(1, 1, 75000.00, 'Side part rapi dengan pomade matte'),
(1, 2, 55000.00, 'Hot towel sebelum cukur');

INSERT INTO pembayaran (id_booking, metode, jumlah, status, tanggal_bayar)
VALUES (1, 'QRIS', 130000.00, 'Lunas', CURRENT_TIMESTAMP - INTERVAL '1 day');

INSERT INTO review (id_booking, rating, komentar, tanggal)
VALUES (1, 5, 'Potongan klasik yang sangat presisi, handuk hangat dan aroma cendana membuat suasana benar-benar autentik.', CURRENT_DATE - INTERVAL '1 day');
