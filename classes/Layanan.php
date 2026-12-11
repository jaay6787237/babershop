<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/Database.php';

/**
 * Class Layanan
 * Mengelola master data layanan barbershop dengan enkapsulasi penuh.
 */
class Layanan
{
    private PDO $db;
    private ?int $id_layanan = null;
    private string $nama_layanan = '';
    private int $durasi = 30;
    private float $harga = 0.0;

    public function __construct(?int $id_layanan = null)
    {
        $this->db = Database::getInstance()->getConnection();
        if ($id_layanan !== null) {
            $this->loadById($id_layanan);
        }
    }

    public function getIdLayanan(): ?int { return $this->id_layanan; }
    public function setIdLayanan(int $id_layanan): void { $this->id_layanan = $id_layanan; }

    public function getNamaLayanan(): string { return $this->nama_layanan; }
    public function setNamaLayanan(string $nama_layanan): void { $this->nama_layanan = trim($nama_layanan); }

    public function getDurasi(): int { return $this->durasi; }
    public function setDurasi(int $durasi): void
    {
        if ($durasi <= 0) {
            throw new InvalidArgumentException('Durasi layanan harus lebih dari 0 menit.');
        }
        $this->durasi = $durasi;
    }

    public function getHarga(): float { return $this->harga; }
    public function setHarga(float $harga): void
    {
        if ($harga < 0) {
            throw new InvalidArgumentException('Harga layanan tidak boleh negatif.');
        }
        $this->harga = $harga;
    }

    public function loadById(int $id_layanan): bool
    {
        $stmt = $this->db->prepare('SELECT * FROM layanan WHERE id_layanan = :id LIMIT 1');
        $stmt->execute([':id' => $id_layanan]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->id_layanan   = (int)$row['id_layanan'];
        $this->nama_layanan = (string)$row['nama_layanan'];
        $this->durasi       = (int)$row['durasi'];
        $this->harga        = (float)$row['harga'];
        return true;
    }

    public function tambah(): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO layanan (nama_layanan, durasi, harga)
             VALUES (:nama_layanan, :durasi, :harga)
             RETURNING id_layanan'
        );
        $stmt->execute([
            ':nama_layanan' => $this->nama_layanan,
            ':durasi'       => $this->durasi,
            ':harga'        => $this->harga,
        ]);
        $this->id_layanan = (int)$stmt->fetchColumn();
        return $this->id_layanan;
    }

    public function ubah(): bool
    {
        if ($this->id_layanan === null) {
            throw new RuntimeException('ID layanan wajib diisi untuk mengubah data.');
        }
        $stmt = $this->db->prepare(
            'UPDATE layanan
             SET nama_layanan = :nama_layanan, durasi = :durasi, harga = :harga
             WHERE id_layanan = :id_layanan'
        );
        return $stmt->execute([
            ':nama_layanan' => $this->nama_layanan,
            ':durasi'       => $this->durasi,
            ':harga'        => $this->harga,
            ':id_layanan'   => $this->id_layanan,
        ]);
    }

    public function hapus(): bool
    {
        if ($this->id_layanan === null) {
            throw new RuntimeException('ID layanan wajib diisi untuk menghapus data.');
        }
        $check = $this->db->prepare('SELECT COUNT(*) FROM detail_booking WHERE id_layanan = :id_layanan');
        $check->execute([':id_layanan' => $this->id_layanan]);
        if ((int)$check->fetchColumn() > 0) {
            $stmt = $this->db->prepare('UPDATE layanan SET aktif = FALSE WHERE id_layanan = :id_layanan');
            return $stmt->execute([':id_layanan' => $this->id_layanan]);
        }
        $stmt = $this->db->prepare('DELETE FROM layanan WHERE id_layanan = :id_layanan');
        return $stmt->execute([':id_layanan' => $this->id_layanan]);
    }

    public function getAll(): array
    {
        $stmt = $this->db->query('SELECT * FROM layanan WHERE aktif = TRUE ORDER BY id_layanan ASC');
        return $stmt->fetchAll();
    }
}
