<?php
declare(strict_types=1);

require_once __DIR__ . '/Pengguna.php';
require_once __DIR__ . '/Layanan.php';
require_once __DIR__ . '/JadwalBarber.php';

/**
 * Class Admin (Subclass extends Pengguna)
 * Mengelola layanan, jadwal barber, data barber, dan laporan keuangan barbershop.
 */
class Admin extends Pengguna
{
    private ?int $id_admin = null;
    private string $hak_akses = 'Super Admin';

    public function __construct(?int $id_pengguna = null)
    {
        parent::__construct($id_pengguna);
        $this->role = 'admin';
        if ($id_pengguna !== null) {
            $this->loadAdminData($id_pengguna);
        }
    }

    public function getIdAdmin(): ?int
    {
        return $this->id_admin;
    }

    public function getHakAkses(): string
    {
        return $this->hak_akses;
    }

    public function setHakAkses(string $hak_akses): void
    {
        $this->hak_akses = trim($hak_akses);
    }

    private function loadAdminData(int $id_pengguna): void
    {
        $stmt = $this->db->prepare('SELECT * FROM admin WHERE id_pengguna = :id LIMIT 1');
        $stmt->execute([':id' => $id_pengguna]);
        $row = $stmt->fetch();
        if ($row) {
            $this->id_admin  = (int)$row['id_admin'];
            $this->hak_akses = (string)$row['hak_akses'];
        }
    }

    /**
     * Polymorphic override login untuk memuat atribut khusus Admin ke session
     */
    public function login(string $username, string $password): bool
    {
        if (!parent::login($username, $password)) {
            return false;
        }
        if ($this->role !== 'admin') {
            return false;
        }
        $this->loadAdminData((int)$this->id_pengguna);
        $_SESSION['id_admin']  = $this->id_admin;
        $_SESSION['hak_akses'] = $this->hak_akses;
        return true;
    }

    public function kelolaLayanan(string $aksi, array $data): mixed
    {
        $layanan = new Layanan();
        switch ($aksi) {
            case 'tambah':
                $layanan->setNamaLayanan((string)$data['nama_layanan']);
                $layanan->setDurasi((int)$data['durasi']);
                $layanan->setHarga((float)$data['harga']);
                return $layanan->tambah();
            case 'ubah':
                $layanan->setIdLayanan((int)$data['id_layanan']);
                $layanan->setNamaLayanan((string)$data['nama_layanan']);
                $layanan->setDurasi((int)$data['durasi']);
                $layanan->setHarga((float)$data['harga']);
                return $layanan->ubah();
            case 'hapus':
                $layanan->setIdLayanan((int)$data['id_layanan']);
                return $layanan->hapus();
            default:
                throw new InvalidArgumentException("Aksi kelolaLayanan tidak dikenali: {$aksi}");
        }
    }

    public function kelolaJadwal(string $aksi, array $data): bool
    {
        $jadwal = new JadwalBarber();
        if ($aksi === 'tambah') {
            $stmt = $this->db->prepare(
                'INSERT INTO jadwal_barber (id_barber, tanggal, jam_mulai, jam_selesai, status)
                 VALUES (:id_barber, :tanggal, :jam_mulai, :jam_selesai, :status)
                 ON CONFLICT (id_barber, tanggal, jam_mulai) DO NOTHING'
            );
            return $stmt->execute([
                ':id_barber'   => (int)$data['id_barber'],
                ':tanggal'     => (string)$data['tanggal'],
                ':jam_mulai'   => (string)$data['jam_mulai'],
                ':jam_selesai' => (string)$data['jam_selesai'],
                ':status'      => $data['status'] ?? 'Tersedia',
            ]);
        }

        if ($aksi === 'ubah_status') {
            $jadwal->setIdJadwal((int)$data['id_jadwal']);
            return $jadwal->ubahStatus((string)$data['status']);
        }

        if ($aksi === 'hapus') {
            $stmt = $this->db->prepare('DELETE FROM jadwal_barber WHERE id_jadwal = :id AND status != \'Dipesan\'');
            return $stmt->execute([':id' => (int)$data['id_jadwal']]);
        }

        throw new InvalidArgumentException("Aksi kelolaJadwal tidak dikenali: {$aksi}");
    }

    public function kelolaBarber(string $aksi, array $data): bool
    {
        if ($aksi === 'tambah') {
            $this->db->beginTransaction();
            try {
                $stmtUser = $this->db->prepare(
                    'INSERT INTO pengguna (nama, no_telepon, email, username, password, role)
                     VALUES (:nama, :no_telepon, :email, :username, :password, \'barber\')
                     RETURNING id_pengguna'
                );
                $stmtUser->execute([
                    ':nama'       => trim((string)$data['nama']),
                    ':no_telepon' => trim((string)$data['no_telepon']),
                    ':email'      => strtolower(trim((string)$data['email'])),
                    ':username'   => trim((string)$data['username']),
                    ':password'   => password_hash((string)($data['password'] ?? 'barber123'), PASSWORD_BCRYPT),
                ]);
                $idPengguna = (int)$stmtUser->fetchColumn();

                $stmtBarber = $this->db->prepare(
                    'INSERT INTO barber (id_pengguna, spesialisasi, status)
                     VALUES (:id_pengguna, :spesialisasi, :status)'
                );
                $stmtBarber->execute([
                    ':id_pengguna'  => $idPengguna,
                    ':spesialisasi' => trim((string)$data['spesialisasi']),
                    ':status'       => $data['status'] ?? 'Tersedia',
                ]);
                $this->db->commit();
                return true;
            } catch (Throwable $e) {
                $this->db->rollBack();
                throw $e;
            }
        }

        if ($aksi === 'ubah') {
            $this->db->beginTransaction();
            try {
                $stmtBarber = $this->db->prepare(
                    'UPDATE barber SET spesialisasi = :spesialisasi, status = :status
                     WHERE id_barber = :id_barber RETURNING id_pengguna'
                );
                $stmtBarber->execute([
                    ':spesialisasi' => trim((string)$data['spesialisasi']),
                    ':status'       => (string)$data['status'],
                    ':id_barber'    => (int)$data['id_barber'],
                ]);
                $idPengguna = (int)$stmtBarber->fetchColumn();

                if ($idPengguna > 0 && isset($data['nama'])) {
                    $stmtUser = $this->db->prepare(
                        'UPDATE pengguna SET nama = :nama, no_telepon = :no_telepon WHERE id_pengguna = :id'
                    );
                    $stmtUser->execute([
                        ':nama'       => trim((string)$data['nama']),
                        ':no_telepon' => trim((string)($data['no_telepon'] ?? '')),
                        ':id'         => $idPengguna,
                    ]);
                }
                $this->db->commit();
                return true;
            } catch (Throwable $e) {
                $this->db->rollBack();
                throw $e;
            }
        }

        throw new InvalidArgumentException("Aksi kelolaBarber tidak dikenali: {$aksi}");
    }

    public function lihatLaporan(string $startDate, string $endDate): array
    {
        $stmt = $this->db->prepare(
            'SELECT
                b.id_booking,
                b.tanggal,
                b.jam,
                b.status AS status_booking,
                b.total_harga,
                p_pel.nama AS nama_pelanggan,
                p_bar.nama AS nama_barber,
                COALESCE(pb.metode, \'-\') AS metode_pembayaran,
                COALESCE(pb.status, \'Belum Bayar\') AS status_pembayaran,
                pb.tanggal_bayar
             FROM booking b
             JOIN pelanggan pel ON pel.id_pelanggan = b.id_pelanggan
             JOIN pengguna p_pel ON p_pel.id_pengguna = pel.id_pengguna
             JOIN barber bar ON bar.id_barber = b.id_barber
             JOIN pengguna p_bar ON p_bar.id_pengguna = bar.id_pengguna
             LEFT JOIN pembayaran pb ON pb.id_booking = b.id_booking
             WHERE b.tanggal BETWEEN :start_date AND :end_date
             ORDER BY b.tanggal DESC, b.jam DESC'
        );
        $stmt->execute([
            ':start_date' => $startDate,
            ':end_date'   => $endDate,
        ]);
        $rows = $stmt->fetchAll();

        $totalPendapatan = 0.0;
        $totalLunas      = 0;
        $totalSelesai    = 0;

        foreach ($rows as $row) {
            if ($row['status_pembayaran'] === 'Lunas') {
                $totalPendapatan += (float)$row['total_harga'];
                $totalLunas++;
            }
            if ($row['status_booking'] === 'Selesai') {
                $totalSelesai++;
            }
        }

        return [
            'periode'           => ['start' => $startDate, 'end' => $endDate],
            'total_pendapatan'  => $totalPendapatan,
            'total_transaksi'   => count($rows),
            'total_lunas'       => $totalLunas,
            'total_selesai'     => $totalSelesai,
            'transaksi'         => $rows,
        ];
    }
}
