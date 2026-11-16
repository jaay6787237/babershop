<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/Database.php';

/**
 * Class DetailBooking
 * Menyimpan rincian item layanan pada suatu booking dan menghitung subtotal.
 */
class DetailBooking
{
    private ?int $id_detail = null;
    private int $id_booking = 0;
    private int $id_layanan = 0;
    private float $harga = 0.0;
    private string $catatan = '';

    public function getIdDetail(): ?int { return $this->id_detail; }
    public function setIdDetail(int $id_detail): void { $this->id_detail = $id_detail; }

    public function getIdBooking(): int { return $this->id_booking; }
    public function setIdBooking(int $id_booking): void { $this->id_booking = $id_booking; }

    public function getIdLayanan(): int { return $this->id_layanan; }
    public function setIdLayanan(int $id_layanan): void { $this->id_layanan = $id_layanan; }

    public function getHarga(): float { return $this->harga; }
    public function setHarga(float $harga): void
    {
        if ($harga < 0) {
            throw new InvalidArgumentException('Harga detail booking tidak boleh negatif.');
        }
        $this->harga = $harga;
    }

    public function getCatatan(): string { return $this->catatan; }
    public function setCatatan(string $catatan): void { $this->catatan = trim($catatan); }

    public function hitungSubtotal(int $qty = 1): float
    {
        return round($this->harga * max(1, $qty), 2);
    }

    public function simpan(?PDO $db = null): int
    {
        $conn = $db ?? Database::getInstance()->getConnection();
        $stmt = $conn->prepare(
            'INSERT INTO detail_booking (id_booking, id_layanan, harga, catatan)
             VALUES (:id_booking, :id_layanan, :harga, :catatan)
             RETURNING id_detail'
        );
        $stmt->execute([
            ':id_booking' => $this->id_booking,
            ':id_layanan' => $this->id_layanan,
            ':harga'      => $this->harga,
            ':catatan'    => $this->catatan,
        ]);
        $this->id_detail = (int)$stmt->fetchColumn();
        return $this->id_detail;
    }

    public static function hitungTotalDariLayananIds(array $layananIds): array
    {
        if (empty($layananIds)) {
            return ['items' => [], 'total_harga' => 0.0, 'total_durasi' => 0];
        }

        $db = Database::getInstance()->getConnection();
        $placeholders = implode(',', array_fill(0, count($layananIds), '?'));
        $stmt = $db->prepare("SELECT id_layanan, nama_layanan, durasi, harga FROM layanan WHERE id_layanan IN ({$placeholders})");
        $stmt->execute(array_map('intval', $layananIds));
        $items = $stmt->fetchAll();

        $totalHarga  = 0.0;
        $totalDurasi = 0;
        foreach ($items as $row) {
            $totalHarga  += (float)$row['harga'];
            $totalDurasi += (int)$row['durasi'];
        }

        return [
            'items'        => $items,
            'total_harga'  => $totalHarga,
            'total_durasi' => $totalDurasi,
        ];
    }
}
