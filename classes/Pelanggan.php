<?php
declare(strict_types=1);

require_once __DIR__ . '/Pengguna.php';
require_once __DIR__ . '/Booking.php';
require_once __DIR__ . '/Review.php';

/**
 * Class Pelanggan (Subclass extends Pengguna)
 * Mengelola registrasi pelanggan, pembuatan booking, riwayat reservasi, dan ulasan.
 */
class Pelanggan extends Pengguna
{
    private ?int $id_pelanggan = null;
    private string $alamat = '';
    private string $tanggal_daftar = '';

    public function __construct(?int $id_pengguna = null)
    {
        parent::__construct($id_pengguna);
        $this->role = 'pelanggan';
        if ($id_pengguna !== null) {
            $this->loadByPenggunaId($id_pengguna);
        }
    }

    public function getIdPelanggan(): ?int
    {
        return $this->id_pelanggan;
    }

    public function getAlamat(): string
    {
        return $this->alamat;
    }

    public function setAlamat(string $alamat): void
    {
        $this->alamat = trim($alamat);
    }

    public function getTanggalDaftar(): string
    {
        return $this->tanggal_daftar;
    }

    public function loadByPenggunaId(int $id_pengguna): bool
    {
        $stmt = $this->db->prepare('SELECT * FROM pelanggan WHERE id_pengguna = :id LIMIT 1');
        $stmt->execute([':id' => $id_pengguna]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->id_pelanggan   = (int)$row['id_pelanggan'];
        $this->alamat         = (string)$row['alamat'];
        $this->tanggal_daftar = (string)$row['tanggal_daftar'];
        return true;
    }

    public function login(string $username, string $password): bool
    {
        if (!parent::login($username, $password)) {
            return false;
        }
        if ($this->role !== 'pelanggan') {
            return false;
        }
        $this->loadByPenggunaId((int)$this->id_pengguna);
        $_SESSION['id_pelanggan'] = $this->id_pelanggan;
        return true;
    }

    public function registrasi(array $data): bool
    {
        $this->db->beginTransaction();
        try {
            $stmtUser = $this->db->prepare(
                'INSERT INTO pengguna (nama, no_telepon, email, username, password, role)
                 VALUES (:nama, :no_telepon, :email, :username, :password, \'pelanggan\')
                 RETURNING id_pengguna'
            );
            $stmtUser->execute([
                ':nama'       => trim((string)$data['nama']),
                ':no_telepon' => trim((string)$data['no_telepon']),
                ':email'      => strtolower(trim((string)$data['email'])),
                ':username'   => trim((string)$data['username']),
                ':password'   => password_hash((string)$data['password'], PASSWORD_BCRYPT),
            ]);
            $idPengguna = (int)$stmtUser->fetchColumn();

            $stmtPelanggan = $this->db->prepare(
                'INSERT INTO pelanggan (id_pengguna, alamat, tanggal_daftar)
                 VALUES (:id_pengguna, :alamat, CURRENT_DATE)
                 RETURNING id_pelanggan'
            );
            $stmtPelanggan->execute([
                ':id_pengguna' => $idPengguna,
                ':alamat'      => trim((string)($data['alamat'] ?? '-')),
            ]);

            $this->id_pengguna  = $idPengguna;
            $this->id_pelanggan = (int)$stmtPelanggan->fetchColumn();
            $this->db->commit();
            return true;
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function buatBooking(array $dataBooking, array $itemsLayanan): int
    {
        if ($this->id_pelanggan === null) {
            throw new RuntimeException('Pelanggan belum terautentikasi.');
        }

        $booking = new Booking();
        $booking->setIdPelanggan($this->id_pelanggan);
        $booking->setIdBarber((int)$dataBooking['id_barber']);
        $booking->setIdJadwal((int)$dataBooking['id_jadwal']);
        $booking->setTanggal((string)$dataBooking['tanggal']);
        $booking->setJam((string)$dataBooking['jam']);

        return $booking->buatBooking($itemsLayanan, (string)($dataBooking['metode_pembayaran'] ?? 'Cash'));
    }

    public function lihatRiwayat(): array
    {
        if ($this->id_pelanggan === null) {
            return [];
        }

        $stmt = $this->db->prepare(
            'SELECT
                b.id_booking,
                b.tanggal,
                b.jam,
                b.status,
                b.total_harga,
                p_bar.nama AS nama_barber,
                bar.spesialisasi,
                pb.id_pembayaran,
                pb.metode AS metode_pembayaran,
                pb.status AS status_pembayaran,
                r.id_review,
                r.rating,
                r.komentar,
                COALESCE(
                    (SELECT STRING_AGG(l.nama_layanan, \', \')
                     FROM detail_booking db
                     JOIN layanan l ON l.id_layanan = db.id_layanan
                     WHERE db.id_booking = b.id_booking),
                    \'\'
                ) AS daftar_layanan
             FROM booking b
             JOIN barber bar ON bar.id_barber = b.id_barber
             JOIN pengguna p_bar ON p_bar.id_pengguna = bar.id_pengguna
             LEFT JOIN pembayaran pb ON pb.id_booking = b.id_booking
             LEFT JOIN review r ON r.id_booking = b.id_booking
             WHERE b.id_pelanggan = :id_pelanggan
             ORDER BY b.tanggal DESC, b.jam DESC'
        );
        $stmt->execute([':id_pelanggan' => $this->id_pelanggan]);
        return $stmt->fetchAll();
    }

    public function beriReview(int $id_booking, int $rating, string $komentar): bool
    {
        if ($this->id_pelanggan === null) {
            throw new RuntimeException('Pelanggan belum terautentikasi.');
        }

        // Pastikan booking milik pelanggan ini dan sudah Selesai
        $stmtCheck = $this->db->prepare(
            'SELECT status FROM booking WHERE id_booking = :id_booking AND id_pelanggan = :id_pelanggan LIMIT 1'
        );
        $stmtCheck->execute([
            ':id_booking'   => $id_booking,
            ':id_pelanggan' => $this->id_pelanggan,
        ]);
        $statusBooking = $stmtCheck->fetchColumn();
        if ($statusBooking !== 'Selesai') {
            throw new RuntimeException('Review hanya dapat diberikan untuk booking yang berstatus Selesai.');
        }

        $review = new Review();
        $review->setIdBooking($id_booking);
        $review->setRating($rating);
        $review->setKomentar($komentar);
        return $review->tambahReview();
    }
}
