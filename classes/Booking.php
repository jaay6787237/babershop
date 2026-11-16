<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/Database.php';
require_once __DIR__ . '/DetailBooking.php';
require_once __DIR__ . '/JadwalBarber.php';
require_once __DIR__ . '/Pembayaran.php';

/**
 * Class Booking
 * Transaksi pemesanan slot barber menggunakan PDO::beginTransaction() untuk atomicity.
 */
class Booking
{
    private PDO $db;
    private ?int $id_booking = null;
    private int $id_pelanggan = 0;
    private int $id_barber = 0;
    private int $id_jadwal = 0;
    private string $tanggal = '';
    private string $jam = '';
    private string $status = 'Menunggu';
    private float $total_harga = 0.0;

    public function __construct(?int $id_booking = null)
    {
        $this->db = Database::getInstance()->getConnection();
        if ($id_booking !== null) {
            $this->loadById($id_booking);
        }
    }

    public function getIdBooking(): ?int { return $this->id_booking; }
    public function setIdBooking(int $id_booking): void { $this->id_booking = $id_booking; }

    public function getIdPelanggan(): int { return $this->id_pelanggan; }
    public function setIdPelanggan(int $id_pelanggan): void { $this->id_pelanggan = $id_pelanggan; }

    public function getIdBarber(): int { return $this->id_barber; }
    public function setIdBarber(int $id_barber): void { $this->id_barber = $id_barber; }

    public function getIdJadwal(): int { return $this->id_jadwal; }
    public function setIdJadwal(int $id_jadwal): void { $this->id_jadwal = $id_jadwal; }

    public function getTanggal(): string { return $this->tanggal; }
    public function setTanggal(string $tanggal): void { $this->tanggal = $tanggal; }

    public function getJam(): string { return $this->jam; }
    public function setJam(string $jam): void { $this->jam = $jam; }

    public function getStatus(): string { return $this->status; }
    public function getTotalHarga(): float { return $this->total_harga; }

    public function loadById(int $id_booking): bool
    {
        $stmt = $this->db->prepare('SELECT * FROM booking WHERE id_booking = :id LIMIT 1');
        $stmt->execute([':id' => $id_booking]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->id_booking   = (int)$row['id_booking'];
        $this->id_pelanggan = (int)$row['id_pelanggan'];
        $this->id_barber    = (int)$row['id_barber'];
        $this->id_jadwal    = (int)$row['id_jadwal'];
        $this->tanggal      = (string)$row['tanggal'];
        $this->jam          = (string)$row['jam'];
        $this->status       = (string)$row['status'];
        $this->total_harga  = (float)$row['total_harga'];
        return true;
    }

    /**
     * Membuat booking baru secara atomik:
     * 1. Lock row jadwal_barber (FOR UPDATE) & pastikan status 'Tersedia'
     * 2. Hitung total harga dari layanan resmi di DB
     * 3. Insert booking + detail_booking + pembayaran awal
     * 4. Update status jadwal_barber -> 'Dipesan'
     */
    public function buatBooking(array $itemsLayanan, string $metodePembayaran = 'Cash'): int
    {
        if (empty($itemsLayanan)) {
            throw new InvalidArgumentException('Minimal pilih 1 layanan untuk melakukan booking.');
        }

        $this->db->beginTransaction();
        try {
            // Lock slot jadwal agar mencegah race condition / double booking
            $stmtLock = $this->db->prepare(
                'SELECT id_jadwal, id_barber, tanggal, jam_mulai, status
                 FROM jadwal_barber
                 WHERE id_jadwal = :id_jadwal
                 FOR UPDATE'
            );
            $stmtLock->execute([':id_jadwal' => $this->id_jadwal]);
            $slot = $stmtLock->fetch();

            if (!$slot || $slot['status'] !== 'Tersedia') {
                throw new RuntimeException('Maaf, slot jadwal ini sudah dipesan atau tidak tersedia.');
            }

            $this->id_barber = (int)$slot['id_barber'];
            $this->tanggal   = (string)$slot['tanggal'];
            $this->jam       = (string)$slot['jam_mulai'];

            // Hitung total harga dan siapkan detail items
            $totalHarga = 0.0;
            $detailEntries = [];
            $stmtLayanan = $this->db->prepare('SELECT id_layanan, harga FROM layanan WHERE id_layanan = :id LIMIT 1');

            foreach ($itemsLayanan as $item) {
                $idLayanan = (int)(is_array($item) ? $item['id_layanan'] : $item);
                $catatan   = is_array($item) ? (string)($item['catatan'] ?? '') : '';
                $stmtLayanan->execute([':id' => $idLayanan]);
                $layananRow = $stmtLayanan->fetch();
                if (!$layananRow) {
                    throw new InvalidArgumentException("Layanan ID {$idLayanan} tidak ditemukan.");
                }
                $harga = (float)$layananRow['harga'];
                $totalHarga += $harga;
                $detailEntries[] = [
                    'id_layanan' => $idLayanan,
                    'harga'      => $harga,
                    'catatan'    => $catatan,
                ];
            }

            $this->total_harga = $totalHarga;

            // Insert ke tabel booking
            $stmtBooking = $this->db->prepare(
                'INSERT INTO booking (id_pelanggan, id_barber, id_jadwal, tanggal, jam, status, total_harga)
                 VALUES (:id_pelanggan, :id_barber, :id_jadwal, :tanggal, :jam, \'Menunggu\', :total_harga)
                 RETURNING id_booking'
            );
            $stmtBooking->execute([
                ':id_pelanggan' => $this->id_pelanggan,
                ':id_barber'    => $this->id_barber,
                ':id_jadwal'    => $this->id_jadwal,
                ':tanggal'      => $this->tanggal,
                ':jam'          => $this->jam,
                ':total_harga'  => $this->total_harga,
            ]);
            $this->id_booking = (int)$stmtBooking->fetchColumn();

            // Insert detail_booking menggunakan DetailBooking
            foreach ($detailEntries as $entry) {
                $detail = new DetailBooking();
                $detail->setIdBooking($this->id_booking);
                $detail->setIdLayanan($entry['id_layanan']);
                $detail->setHarga($entry['harga']);
                $detail->setCatatan($entry['catatan']);
                $detail->simpan($this->db);
            }

            // Update jadwal_barber menjadi Dipesan
            $stmtJadwal = $this->db->prepare(
                'UPDATE jadwal_barber SET status = \'Dipesan\' WHERE id_jadwal = :id_jadwal'
            );
            $stmtJadwal->execute([':id_jadwal' => $this->id_jadwal]);

            // Buat catatan pembayaran awal
            $stmtPay = $this->db->prepare(
                'INSERT INTO pembayaran (id_booking, metode, jumlah, status)
                 VALUES (:id_booking, :metode, :jumlah, \'Belum Bayar\')'
            );
            $stmtPay->execute([
                ':id_booking' => $this->id_booking,
                ':metode'     => $metodePembayaran,
                ':jumlah'     => $this->total_harga,
            ]);

            $this->db->commit();
            return $this->id_booking;
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function konfirmasi(): bool
    {
        if ($this->id_booking === null) {
            throw new RuntimeException('ID booking belum ditentukan.');
        }
        $stmt = $this->db->prepare(
            'UPDATE booking SET status = \'Dikonfirmasi\' WHERE id_booking = :id AND status = \'Menunggu\''
        );
        $ok = $stmt->execute([':id' => $this->id_booking]);
        if ($ok && $stmt->rowCount() > 0) {
            $this->status = 'Dikonfirmasi';
            return true;
        }
        return false;
    }

    public function selesaikan(): bool
    {
        if ($this->id_booking === null) {
            throw new RuntimeException('ID booking belum ditentukan.');
        }
        $stmt = $this->db->prepare(
            'UPDATE booking SET status = \'Selesai\' WHERE id_booking = :id AND status IN (\'Menunggu\', \'Dikonfirmasi\')'
        );
        $ok = $stmt->execute([':id' => $this->id_booking]);
        if ($ok && $stmt->rowCount() > 0) {
            $this->status = 'Selesai';
            return true;
        }
        return false;
    }

    public function batalkan(): bool
    {
        if ($this->id_booking === null) {
            throw new RuntimeException('ID booking belum ditentukan.');
        }

        $this->db->beginTransaction();
        try {
            if (!$this->loadById($this->id_booking)) {
                throw new RuntimeException('Booking tidak ditemukan.');
            }

            $stmtBooking = $this->db->prepare(
                'UPDATE booking SET status = \'Dibatalkan\' WHERE id_booking = :id AND status != \'Selesai\''
            );
            $stmtBooking->execute([':id' => $this->id_booking]);
            if ($stmtBooking->rowCount() === 0) {
                throw new RuntimeException('Booking yang sudah selesai tidak dapat dibatalkan.');
            }

            // Kembalikan status jadwal_barber menjadi Tersedia
            $stmtJadwal = $this->db->prepare(
                'UPDATE jadwal_barber SET status = \'Tersedia\' WHERE id_jadwal = :id_jadwal'
            );
            $stmtJadwal->execute([':id_jadwal' => $this->id_jadwal]);

            $this->status = 'Dibatalkan';
            $this->db->commit();
            return true;
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public static function getAllForAdmin(): array
    {
        $db = Database::getInstance()->getConnection();
        $stmt = $db->query(
            'SELECT
                b.id_booking,
                b.tanggal,
                TO_CHAR(b.jam, \'HH24:MI\') AS jam,
                b.status,
                b.total_harga,
                p_pel.nama AS nama_pelanggan,
                p_bar.nama AS nama_barber,
                pb.id_pembayaran,
                pb.metode AS metode_pembayaran,
                pb.status AS status_pembayaran
             FROM booking b
             JOIN pelanggan pel ON pel.id_pelanggan = b.id_pelanggan
             JOIN pengguna p_pel ON p_pel.id_pengguna = pel.id_pengguna
             JOIN barber bar ON bar.id_barber = b.id_barber
             JOIN pengguna p_bar ON p_bar.id_pengguna = bar.id_pengguna
             LEFT JOIN pembayaran pb ON pb.id_booking = b.id_booking
             ORDER BY b.tanggal DESC, b.jam DESC'
        );
        return $stmt->fetchAll();
    }
}
