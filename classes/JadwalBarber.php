<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/Database.php';

/**
 * Class JadwalBarber
 * Memeriksa ketersediaan slot secara real-time & mencegah double booking.
 */
class JadwalBarber
{
    private PDO $db;
    private ?int $id_jadwal = null;
    private int $id_barber = 0;
    private string $tanggal = '';
    private string $jam_mulai = '';
    private string $jam_selesai = '';
    private string $status = 'Tersedia';

    public const STATUS_VALID = ['Tersedia', 'Dipesan', 'Libur'];

    public function __construct(?int $id_jadwal = null)
    {
        $this->db = Database::getInstance()->getConnection();
        if ($id_jadwal !== null) {
            $this->loadById($id_jadwal);
        }
    }

    public function getIdJadwal(): ?int { return $this->id_jadwal; }
    public function setIdJadwal(int $id_jadwal): void { $this->id_jadwal = $id_jadwal; }

    public function getIdBarber(): int { return $this->id_barber; }
    public function setIdBarber(int $id_barber): void { $this->id_barber = $id_barber; }

    public function getTanggal(): string { return $this->tanggal; }
    public function setTanggal(string $tanggal): void { $this->tanggal = $tanggal; }

    public function getJamMulai(): string { return $this->jam_mulai; }
    public function setJamMulai(string $jam_mulai): void { $this->jam_mulai = $jam_mulai; }

    public function getJamSelesai(): string { return $this->jam_selesai; }
    public function setJamSelesai(string $jam_selesai): void { $this->jam_selesai = $jam_selesai; }

    public function getStatus(): string { return $this->status; }

    public function loadById(int $id_jadwal): bool
    {
        $stmt = $this->db->prepare('SELECT * FROM jadwal_barber WHERE id_jadwal = :id LIMIT 1');
        $stmt->execute([':id' => $id_jadwal]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->id_jadwal   = (int)$row['id_jadwal'];
        $this->id_barber   = (int)$row['id_barber'];
        $this->tanggal     = (string)$row['tanggal'];
        $this->jam_mulai   = (string)$row['jam_mulai'];
        $this->jam_selesai = (string)$row['jam_selesai'];
        $this->status      = (string)$row['status'];
        return true;
    }

    public function cekKetersediaan(): bool
    {
        if ($this->id_jadwal !== null) {
            $stmt = $this->db->prepare(
                'SELECT status FROM jadwal_barber WHERE id_jadwal = :id_jadwal LIMIT 1'
            );
            $stmt->execute([':id_jadwal' => $this->id_jadwal]);
            $status = $stmt->fetchColumn();
            return $status === 'Tersedia';
        }

        $stmt = $this->db->prepare(
            'SELECT status FROM jadwal_barber
             WHERE id_barber = :id_barber AND tanggal = :tanggal AND jam_mulai = :jam_mulai
             LIMIT 1'
        );
        $stmt->execute([
            ':id_barber' => $this->id_barber,
            ':tanggal'   => $this->tanggal,
            ':jam_mulai' => $this->jam_mulai,
        ]);
        $status = $stmt->fetchColumn();
        return $status === 'Tersedia';
    }

    public function ubahStatus(string $status): bool
    {
        if (!in_array($status, self::STATUS_VALID, true)) {
            throw new InvalidArgumentException("Status jadwal tidak valid: {$status}");
        }
        if ($this->id_jadwal === null) {
            throw new RuntimeException('ID jadwal belum ditentukan.');
        }

        $stmt = $this->db->prepare(
            'UPDATE jadwal_barber SET status = :status WHERE id_jadwal = :id_jadwal'
        );
        $ok = $stmt->execute([
            ':status'    => $status,
            ':id_jadwal' => $this->id_jadwal,
        ]);
        if ($ok) {
            $this->status = $status;
        }
        return $ok;
    }

    public function getJadwalTersedia(int $id_barber, string $tanggal): array
    {
        $stmt = $this->db->prepare(
            'SELECT
                j.id_jadwal,
                j.id_barber,
                j.tanggal,
                TO_CHAR(j.jam_mulai, \'HH24:MI\') AS jam_mulai,
                TO_CHAR(j.jam_selesai, \'HH24:MI\') AS jam_selesai,
                j.status,
                b.status AS status_barber
             FROM jadwal_barber j
             JOIN barber b ON b.id_barber = j.id_barber
             WHERE j.id_barber = :id_barber AND j.tanggal = :tanggal
             ORDER BY j.jam_mulai ASC'
        );
        $stmt->execute([
            ':id_barber' => $id_barber,
            ':tanggal'   => $tanggal,
        ]);
        return $stmt->fetchAll();
    }
}
