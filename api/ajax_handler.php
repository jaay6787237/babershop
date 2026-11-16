<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../classes/Pengguna.php';
require_once __DIR__ . '/../classes/Admin.php';
require_once __DIR__ . '/../classes/Barber.php';
require_once __DIR__ . '/../classes/Pelanggan.php';
require_once __DIR__ . '/../classes/Layanan.php';
require_once __DIR__ . '/../classes/JadwalBarber.php';
require_once __DIR__ . '/../classes/Booking.php';
require_once __DIR__ . '/../classes/DetailBooking.php';
require_once __DIR__ . '/../classes/Pembayaran.php';
require_once __DIR__ . '/../classes/Review.php';

$rawBody = file_get_contents('php://input');
$jsonBody = $rawBody ? json_decode($rawBody, true) : [];
if (!is_array($jsonBody)) {
    $jsonBody = [];
}

$action = (string)($_GET['action'] ?? $_POST['action'] ?? $jsonBody['action'] ?? '');

try {
    switch ($action) {
        case 'cek_jadwal':
            $idBarber = (int)($_GET['id_barber'] ?? $jsonBody['id_barber'] ?? 0);
            $tanggal  = (string)($_GET['tanggal'] ?? $jsonBody['tanggal'] ?? date('Y-m-d'));
            if ($idBarber <= 0) {
                throw new InvalidArgumentException('Parameter id_barber wajib valid.');
            }
            $jadwal = new JadwalBarber();
            $slots = $jadwal->getJadwalTersedia($idBarber, $tanggal);
            $barber = new Barber(null, $idBarber);

            echo json_encode([
                'success' => true,
                'barber'  => [
                    'id_barber' => $barber->getIdBarber(),
                    'nama'      => $barber->getNama(),
                    'status'    => $barber->getStatus(),
                ],
                'slots'   => $slots,
            ]);
            break;

        case 'hitung_subtotal':
            $ids = $jsonBody['layanan_ids'] ?? [];
            if (!is_array($ids)) {
                $ids = [];
            }
            $summary = DetailBooking::hitungTotalDariLayananIds($ids);
            echo json_encode(['success' => true, 'data' => $summary]);
            break;

        case 'login':
            $username = (string)($jsonBody['username'] ?? $_POST['username'] ?? '');
            $password = (string)($jsonBody['password'] ?? $_POST['password'] ?? '');
            $pengguna = new Pengguna();
            if (!$pengguna->login($username, $password)) {
                http_response_code(401);
                echo json_encode(['success' => false, 'message' => 'Username atau kata sandi tidak sesuai.']);
                break;
            }
            // Hydrate role-specific session IDs
            $role = $pengguna->getRole();
            if ($role === 'admin') {
                (new Admin($pengguna->getIdPengguna()))->login($username, $password);
            } elseif ($role === 'barber') {
                (new Barber($pengguna->getIdPengguna()))->login($username, $password);
            } else {
                (new Pelanggan($pengguna->getIdPengguna()))->login($username, $password);
            }
            echo json_encode([
                'success' => true,
                'message' => 'Selamat datang kembali, ' . $pengguna->getNama(),
                'user'    => $_SESSION,
            ]);
            break;

        case 'register':
            $pelanggan = new Pelanggan();
            $pelanggan->registrasi($jsonBody);
            $pelanggan->login((string)$jsonBody['username'], (string)$jsonBody['password']);
            echo json_encode([
                'success' => true,
                'message' => 'Registrasi akun pelanggan berhasil.',
                'user'    => $_SESSION,
            ]);
            break;

        case 'logout':
            $pengguna = new Pengguna();
            $pengguna->logout();
            echo json_encode(['success' => true, 'message' => 'Anda telah keluar dari sistem.']);
            break;

        case 'buat_booking':
            if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'pelanggan') {
                http_response_code(401);
                echo json_encode(['success' => false, 'message' => 'Silakan login sebagai Pelanggan untuk melakukan reservasi.']);
                break;
            }
            $pelanggan = new Pelanggan((int)$_SESSION['user_id']);
            $idBooking = $pelanggan->buatBooking($jsonBody, (array)($jsonBody['items_layanan'] ?? []));
            echo json_encode([
                'success'    => true,
                'id_booking' => $idBooking,
                'message'    => "Reservasi #{$idBooking} berhasil dibuat dan slot telah dikunci.",
            ]);
            break;

        case 'proses_pembayaran':
            if (empty($_SESSION['user_id'])) {
                http_response_code(401);
                echo json_encode(['success' => false, 'message' => 'Autentikasi diperlukan.']);
                break;
            }
            $pembayaran = new Pembayaran();
            $pembayaran->prosesPembayaran((int)$jsonBody['id_booking'], (string)$jsonBody['metode']);
            echo json_encode([
                'success' => true,
                'message' => 'Bukti/metode pembayaran berhasil dikirim. Menunggu verifikasi Admin.',
            ]);
            break;

        case 'verifikasi_pembayaran':
            if (($_SESSION['role'] ?? '') !== 'admin') {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Hanya Admin yang dapat memverifikasi pembayaran.']);
                break;
            }
            $pembayaran = new Pembayaran((int)$jsonBody['id_pembayaran']);
            $pembayaran->verifikasi();
            echo json_encode(['success' => true, 'message' => 'Pembayaran berhasil diverifikasi Lunas.']);
            break;

        case 'konfirmasi_booking':
            if (($_SESSION['role'] ?? '') !== 'admin') {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Akses ditolak.']);
                break;
            }
            $booking = new Booking((int)$jsonBody['id_booking']);
            $booking->konfirmasi();
            echo json_encode(['success' => true, 'message' => 'Booking berhasil dikonfirmasi.']);
            break;

        case 'selesaikan_booking':
            if (!in_array($_SESSION['role'] ?? '', ['admin', 'barber'], true)) {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Akses ditolak.']);
                break;
            }
            $booking = new Booking((int)$jsonBody['id_booking']);
            $booking->selesaikan();
            echo json_encode(['success' => true, 'message' => 'Layanan selesai. Pelanggan kini dapat memberikan ulasan.']);
            break;

        case 'batalkan_booking':
            if (empty($_SESSION['user_id'])) {
                http_response_code(401);
                echo json_encode(['success' => false, 'message' => 'Autentikasi diperlukan.']);
                break;
            }
            $booking = new Booking((int)$jsonBody['id_booking']);
            $booking->batalkan();
            echo json_encode(['success' => true, 'message' => 'Booking dibatalkan dan slot jadwal kembali tersedia.']);
            break;

        case 'ubah_status_barber':
            if (!in_array($_SESSION['role'] ?? '', ['barber', 'admin'], true)) {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Hanya Barber atau Admin yang dapat mengubah status kursi.']);
                break;
            }
            $idBarber = isset($jsonBody['id_barber'])
                ? (int)$jsonBody['id_barber']
                : (int)($_SESSION['id_barber'] ?? 0);
            $barber = new Barber(null, $idBarber);
            $barber->ubahStatus((string)$jsonBody['status']);
            echo json_encode([
                'success' => true,
                'status'  => $barber->getStatus(),
                'message' => 'Status kursi barber diperbarui menjadi ' . $barber->getStatus(),
            ]);
            break;

        case 'kelola_layanan':
            if (($_SESSION['role'] ?? '') !== 'admin') {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Akses ditolak.']);
                break;
            }
            $admin = new Admin((int)$_SESSION['user_id']);
            $result = $admin->kelolaLayanan((string)$jsonBody['sub_aksi'], $jsonBody);
            echo json_encode(['success' => true, 'result' => $result, 'message' => 'Data layanan berhasil diperbarui.']);
            break;

        case 'beri_review':
            if (($_SESSION['role'] ?? '') !== 'pelanggan') {
                http_response_code(401);
                echo json_encode(['success' => false, 'message' => 'Login sebagai pelanggan untuk memberi ulasan.']);
                break;
            }
            $pelanggan = new Pelanggan((int)$_SESSION['user_id']);
            $pelanggan->beriReview(
                (int)$jsonBody['id_booking'],
                (int)$jsonBody['rating'],
                (string)$jsonBody['komentar']
            );
            echo json_encode(['success' => true, 'message' => 'Terima kasih atas ulasan Anda!']);
            break;

        case 'laporan':
            if (($_SESSION['role'] ?? '') !== 'admin') {
                http_response_code(403);
                echo json_encode(['success' => false, 'message' => 'Akses ditolak.']);
                break;
            }
            $admin = new Admin((int)$_SESSION['user_id']);
            $start = (string)($_GET['start'] ?? date('Y-m-01'));
            $end   = (string)($_GET['end'] ?? date('Y-m-d'));
            echo json_encode(['success' => true, 'data' => $admin->lihatLaporan($start, $end)]);
            break;

        default:
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Aksi API tidak valid.']);
    }
} catch (Throwable $e) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'message' => $e->getMessage(),
    ]);
}
