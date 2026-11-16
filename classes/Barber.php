<?php
declare(strict_types=1);

require_once __DIR__ . '/Pengguna.php';

/**
 * Class Barber (Subclass extends Pengguna)
 * Mengelola jadwal layanan barber serta status ketersediaan kursi secara real-time.
 */
class Barber extends Pengguna
{
    private ?int $id_barber = null;
    private string $spesialisasi = '';
    private string $status = 'Tersedia';

    public const STATUS_VALID = ['Tersedia', 'Sedang Melayani', 'Istirahat', 'Libur'];

    public function __construct(?int $id_pengguna = null, ?int $id_barber = null)
    {
        parent::__construct($id_pengguna);
        $this->role = 'barber';
        if ($id_pengguna !== null) {
            $this->loadByPenggunaId($id_pengguna);
        } elseif ($id_barber !== null) {
            $this->loadByBarberId($id_barber);
        }
    }

    public function getIdBarber(): ?int
    {
        return $this->id_barber;
    }

    public function getSpesialisasi(): string
    {
        return $this->spesialisasi;
    }

    public function setSpesialisasi(string $spesialisasi): void
    {
        $this->spesialisasi = trim($spesialisasi);
    }

    public function getStatus(): string
    {
        return $this->status;
    }

    public function loadByPenggunaId(int $id_pengguna): bool
    {
        $stmt = $this->db->prepare('SELECT * FROM barber WHERE id_pengguna = :id LIMIT 1');
        $stmt->execute([':id' => $id_pengguna]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->id_barber    = (int)$row['id_barber'];
        $this->spesialisasi = (string)$row['spesialisasi'];
        $this->status       = (string)$row['status'];
        return true;
    }

    public function loadByBarberId(int $id_barber): bool
    {
        $stmt = $this->db->prepare(
            'SELECT b.*, p.nama, p.no_telepon, p.email, p.username, p.role
             FROM barber b
             JOIN pengguna p ON p.id_pengguna = b.id_pengguna
             WHERE b.id_barber = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id_barber]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->id_barber    = (int)$row['id_barber'];
        $this->id_pengguna  = (int)$row['id_pengguna'];
        $this->spesialisasi = (string)$row['spesialisasi'];
        $this->status       = (string)$row['status'];
        $this->nama         = (string)$row['nama'];
        $this->no_telepon   = (string)$row['no_telepon'];
        $this->email        = (string)$row['email'];
        $this->username     = (string)$row['username'];
        return true;
    }

    public function login(string $username, string $password): bool
    {
        if (!parent::login($username, $password)) {
            return false;
        }
        if ($this->role !== 'barber') {
            return false;
        }
        $this->loadByPenggunaId((int)$this->id_pengguna);
        $_SESSION['id_barber'] = $this->id_barber;
        return true;
    }

    public function lihatJadwal(string $tanggal): array
    {
        if ($this->id_barber === null) {
            return [];
        }

        $stmt = $this->db->prepare(
            'SELECT
                j.id_jadwal,
                j.tanggal,
                j.jam_mulai,
                j.jam_selesai,
                j.status AS status_slot,
                b.id_booking,
                b.status AS status_booking,
                b.total_harga,
                p.nama AS nama_pelanggan,
                p.no_telepon AS telp_pelanggan,
                COALESCE(
                    (SELECT STRING_AGG(l.nama_layanan, \', \')
                     FROM detail_booking db
                     JOIN layanan l ON l.id_layanan = db.id_layanan
                     WHERE db.id_booking = b.id_booking),
                    \'\'
                ) AS daftar_layanan
             FROM jadwal_barber j
             LEFT JOIN booking b ON b.id_jadwal = j.id_jadwal AND b.status != \'Dibatalkan\'
             LEFT JOIN pelanggan pel ON pel.id_pelanggan = b.id_pelanggan
             LEFT JOIN pengguna p ON p.id_pengguna = pel.id_pengguna
             WHERE j.id_barber = :id_barber AND j.tanggal = :tanggal
             ORDER BY j.jam_mulai ASC'
        );
        $stmt->execute([
            ':id_barber' => $this->id_barber,
            ':tanggal'   => $tanggal,
        ]);
        return $stmt->fetchAll();
    }

    public function ubahStatus(string $statusBaru): bool
    {
        if (!in_array($statusBaru, self::STATUS_VALID, true)) {
            throw new InvalidArgumentException("Status barber tidak valid: {$statusBaru}");
        }
        if ($this->id_barber === null) {
            throw new RuntimeException('ID Barber belum di-load.');
        }

        $stmt = $this->db->prepare(
            'UPDATE barber SET status = :status WHERE id_barber = :id_barber'
        );
        $ok = $stmt->execute([
            ':status'    => $statusBaru,
            ':id_barber' => $this->id_barber,
        ]);

        if ($ok) {
            $this->status = $statusBaru;
        }
        return $ok;
    }

    public static function getAll(): array
    {
        $db = Database::getInstance()->getConnection();
        $stmt = $db->query(
            'SELECT
                b.id_barber,
                b.spesialisasi,
                b.status,
                p.id_pengguna,
                p.nama,
                p.no_telepon,
                p.email,
                COALESCE(ROUND(AVG(r.rating)::numeric, 1), 5.0) AS rating_rata,
                COUNT(r.id_review) AS jumlah_review
             FROM barber b
             JOIN pengguna p ON p.id_pengguna = b.id_pengguna
             LEFT JOIN booking bk ON bk.id_barber = b.id_barber
             LEFT JOIN review r ON r.id_booking = bk.id_booking
             GROUP BY b.id_barber, p.id_pengguna
             ORDER BY b.id_barber ASC'
        );
        return $stmt->fetchAll();
    }
}
