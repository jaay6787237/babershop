<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/Database.php';

/**
 * Class Pembayaran
 * Mengelola proses pembayaran (Cash, QRIS, Transfer Bank) dan verifikasi Admin.
 */
class Pembayaran
{
    private PDO $db;
    private ?int $id_pembayaran = null;
    private int $id_booking = 0;
    private string $metode = 'Cash';
    private float $jumlah = 0.0;
    private string $status = 'Belum Bayar';
    private ?string $tanggal_bayar = null;

    public const METODE_VALID = ['Cash', 'QRIS', 'Transfer Bank'];
    public const STATUS_VALID = ['Belum Bayar', 'Menunggu Verifikasi', 'Lunas'];

    public function __construct(?int $id_pembayaran = null)
    {
        $this->db = Database::getInstance()->getConnection();
        if ($id_pembayaran !== null) {
            $this->loadById($id_pembayaran);
        }
    }

    public function getIdPembayaran(): ?int { return $this->id_pembayaran; }
    public function setIdPembayaran(int $id_pembayaran): void { $this->id_pembayaran = $id_pembayaran; }

    public function getIdBooking(): int { return $this->id_booking; }
    public function setIdBooking(int $id_booking): void { $this->id_booking = $id_booking; }

    public function getMetode(): string { return $this->metode; }
    public function setMetode(string $metode): void
    {
        if (!in_array($metode, self::METODE_VALID, true)) {
            throw new InvalidArgumentException("Metode pembayaran tidak valid: {$metode}");
        }
        $this->metode = $metode;
    }

    public function getJumlah(): float { return $this->jumlah; }
    public function setJumlah(float $jumlah): void { $this->jumlah = $jumlah; }

    public function getStatus(): string { return $this->status; }
    public function getTanggalBayar(): ?string { return $this->tanggal_bayar; }

    public function loadById(int $id_pembayaran): bool
    {
        $stmt = $this->db->prepare('SELECT * FROM pembayaran WHERE id_pembayaran = :id LIMIT 1');
        $stmt->execute([':id' => $id_pembayaran]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->id_pembayaran = (int)$row['id_pembayaran'];
        $this->id_booking    = (int)$row['id_booking'];
        $this->metode        = (string)$row['metode'];
        $this->jumlah        = (float)$row['jumlah'];
        $this->status        = (string)$row['status'];
        $this->tanggal_bayar = $row['tanggal_bayar'] ? (string)$row['tanggal_bayar'] : null;
        return true;
    }

    public function prosesPembayaran(int $id_booking, string $metode): bool
    {
        $this->setMetode($metode);
        $stmtBooking = $this->db->prepare('SELECT total_harga FROM booking WHERE id_booking = :id LIMIT 1');
        $stmtBooking->execute([':id' => $id_booking]);
        $total = $stmtBooking->fetchColumn();
        if ($total === false) {
            throw new RuntimeException('Booking tidak ditemukan.');
        }

        $statusBaru = ($metode === 'Cash') ? 'Menunggu Verifikasi' : 'Menunggu Verifikasi';

        $stmt = $this->db->prepare(
            'INSERT INTO pembayaran (id_booking, metode, jumlah, status, tanggal_bayar)
             VALUES (:id_booking, :metode, :jumlah, :status, CURRENT_TIMESTAMP)
             ON CONFLICT (id_booking) DO UPDATE SET
                metode = EXCLUDED.metode,
                jumlah = EXCLUDED.jumlah,
                status = EXCLUDED.status,
                tanggal_bayar = CURRENT_TIMESTAMP
             RETURNING id_pembayaran'
        );
        $stmt->execute([
            ':id_booking' => $id_booking,
            ':metode'     => $this->metode,
            ':jumlah'     => (float)$total,
            ':status'     => $statusBaru,
        ]);

        $this->id_pembayaran = (int)$stmt->fetchColumn();
        $this->id_booking    = $id_booking;
        $this->jumlah        = (float)$total;
        $this->status        = $statusBaru;
        return true;
    }

    public function verifikasi(): bool
    {
        if ($this->id_pembayaran === null && $this->id_booking === 0) {
            throw new RuntimeException('ID pembayaran atau ID booking wajib diisi untuk verifikasi.');
        }

        if ($this->id_pembayaran !== null) {
            $stmt = $this->db->prepare(
                'UPDATE pembayaran
                 SET status = \'Lunas\', tanggal_bayar = COALESCE(tanggal_bayar, CURRENT_TIMESTAMP)
                 WHERE id_pembayaran = :id'
            );
            $ok = $stmt->execute([':id' => $this->id_pembayaran]);
        } else {
            $stmt = $this->db->prepare(
                'UPDATE pembayaran
                 SET status = \'Lunas\', tanggal_bayar = COALESCE(tanggal_bayar, CURRENT_TIMESTAMP)
                 WHERE id_booking = :id_booking'
            );
            $ok = $stmt->execute([':id_booking' => $this->id_booking]);
        }

        if ($ok) {
            $this->status = 'Lunas';
        }
        return $ok;
    }
}
