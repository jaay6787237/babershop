<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/Database.php';

/**
 * Class Review
 * Mengelola ulasan & rating bintang (1-5) dari pelanggan terhadap hasil layanan barber.
 */
class Review
{
    private PDO $db;
    private ?int $id_review = null;
    private int $id_booking = 0;
    private int $rating = 5;
    private string $komentar = '';
    private string $tanggal = '';

    public function __construct(?int $id_review = null)
    {
        $this->db = Database::getInstance()->getConnection();
        if ($id_review !== null) {
            $this->loadById($id_review);
        }
    }

    public function getIdReview(): ?int { return $this->id_review; }
    public function setIdReview(int $id_review): void { $this->id_review = $id_review; }

    public function getIdBooking(): int { return $this->id_booking; }
    public function setIdBooking(int $id_booking): void { $this->id_booking = $id_booking; }

    public function getRating(): int { return $this->rating; }
    public function setRating(int $rating): void
    {
        if ($rating < 1 || $rating > 5) {
            throw new InvalidArgumentException('Rating harus bernilai antara 1 hingga 5.');
        }
        $this->rating = $rating;
    }

    public function getKomentar(): string { return $this->komentar; }
    public function setKomentar(string $komentar): void { $this->komentar = trim($komentar); }

    public function getTanggal(): string { return $this->tanggal; }

    public function loadById(int $id_review): bool
    {
        $stmt = $this->db->prepare('SELECT * FROM review WHERE id_review = :id LIMIT 1');
        $stmt->execute([':id' => $id_review]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->id_review  = (int)$row['id_review'];
        $this->id_booking = (int)$row['id_booking'];
        $this->rating     = (int)$row['rating'];
        $this->komentar   = (string)$row['komentar'];
        $this->tanggal    = (string)$row['tanggal'];
        return true;
    }

    public function tambahReview(): bool
    {
        $stmt = $this->db->prepare(
            'INSERT INTO review (id_booking, rating, komentar, tanggal)
             VALUES (:id_booking, :rating, :komentar, CURRENT_DATE)
             RETURNING id_review, tanggal'
        );
        $stmt->execute([
            ':id_booking' => $this->id_booking,
            ':rating'     => $this->rating,
            ':komentar'   => $this->komentar,
        ]);
        $res = $stmt->fetch();
        if ($res) {
            $this->id_review = (int)$res['id_review'];
            $this->tanggal   = (string)$res['tanggal'];
            return true;
        }
        return false;
    }

    public function ubahReview(): bool
    {
        if ($this->id_review === null) {
            throw new RuntimeException('ID review wajib diisi.');
        }
        $stmt = $this->db->prepare(
            'UPDATE review SET rating = :rating, komentar = :komentar, tanggal = CURRENT_DATE
             WHERE id_review = :id_review'
        );
        return $stmt->execute([
            ':rating'    => $this->rating,
            ':komentar'  => $this->komentar,
            ':id_review' => $this->id_review,
        ]);
    }

    public function getAllReviews(): array
    {
        $stmt = $this->db->query(
            'SELECT
                r.id_review,
                r.id_booking,
                r.rating,
                r.komentar,
                r.tanggal,
                p_pel.nama AS nama_pelanggan,
                p_bar.nama AS nama_barber
             FROM review r
             JOIN booking b ON b.id_booking = r.id_booking
             JOIN pelanggan pel ON pel.id_pelanggan = b.id_pelanggan
             JOIN pengguna p_pel ON p_pel.id_pengguna = pel.id_pengguna
             JOIN barber bar ON bar.id_barber = b.id_barber
             JOIN pengguna p_bar ON p_bar.id_pengguna = bar.id_pengguna
             ORDER BY r.tanggal DESC, r.id_review DESC'
        );
        return $stmt->fetchAll();
    }
}
