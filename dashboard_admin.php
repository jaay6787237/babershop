<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    header('Location: index.php');
    exit;
}

require_once __DIR__ . '/classes/Admin.php';
require_once __DIR__ . '/classes/Layanan.php';
require_once __DIR__ . '/classes/Barber.php';
require_once __DIR__ . '/classes/Booking.php';

$admin       = new Admin((int)$_SESSION['user_id']);
$layananList = (new Layanan())->getAll();
$barberList  = Barber::getAll();
$bookings    = Booking::getAllForAdmin();
$startDate   = $_GET['start'] ?? date('Y-m-01');
$endDate     = $_GET['end'] ?? date('Y-m-d');
$laporan     = $admin->lihatLaporan($startDate, $endDate);
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Dashboard Admin — Heritage Barber Craft</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="assets/css/vintage-motion.css" />
</head>
<body class="min-h-screen bg-[#141413] text-[#EFE6D5] font-sans">
  <header class="border-b border-[#8C6D3B]/40 bg-[#141413] px-6 py-4">
    <div class="max-w-7xl mx-auto flex items-center justify-between gap-8">
      <a href="index.php" class="font-serif text-xl font-bold">Heritage Barber · Admin</a>
      <nav class="flex items-center gap-6 text-sm text-[#CEC6B5]">
        <a href="#transaksi" class="hover:text-[#C59B5F]">Booking &amp; Pembayaran</a>
        <a href="#layanan" class="hover:text-[#C59B5F]">Kelola Layanan</a>
        <a href="#laporan" class="hover:text-[#C59B5F]">Laporan Keuangan</a>
      </nav>
      <button type="button" onclick="logoutAdmin()" class="px-4 py-2 text-xs font-bold uppercase border border-[#8C6D3B] text-[#C59B5F] rounded">
        Keluar
      </button>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-6 py-10 space-y-12">
    <!-- KPI Ringkasan -->
    <section class="grid grid-cols-1 sm:grid-cols-4 gap-4">
      <div class="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5">
        <p class="font-mono text-xs text-[#9B8F81] uppercase">Pendapatan Lunas</p>
        <p class="font-mono text-2xl font-bold text-[#C59B5F] mt-2 tabular-nums">
          Rp <?= number_format((float)$laporan['total_pendapatan'], 0, ',', '.') ?>
        </p>
      </div>
      <div class="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5">
        <p class="font-mono text-xs text-[#9B8F81] uppercase">Total Transaksi</p>
        <p class="font-mono text-2xl font-bold mt-2 tabular-nums"><?= (int)$laporan['total_transaksi'] ?></p>
      </div>
      <div class="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5">
        <p class="font-mono text-xs text-[#9B8F81] uppercase">Booking Selesai</p>
        <p class="font-mono text-2xl font-bold text-emerald-400 mt-2 tabular-nums"><?= (int)$laporan['total_selesai'] ?></p>
      </div>
      <div class="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5">
        <p class="font-mono text-xs text-[#9B8F81] uppercase">Barber Aktif</p>
        <p class="font-mono text-2xl font-bold mt-2 tabular-nums"><?= count($barberList) ?></p>
      </div>
    </section>

    <!-- Kelola Booking & Verifikasi Pembayaran -->
    <section id="transaksi" class="space-y-4">
      <h2 class="font-serif text-2xl font-semibold">Daftar Reservasi &amp; Verifikasi Pembayaran</h2>
      <div class="overflow-x-auto bg-[#1A1918] border border-[#8C6D3B]/60 rounded">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-[#8C6D3B]/40 font-mono text-xs text-[#C59B5F] uppercase">
            <tr>
              <th class="p-4">ID</th>
              <th class="p-4">Pelanggan</th>
              <th class="p-4">Barber</th>
              <th class="p-4">Jadwal</th>
              <th class="p-4">Total</th>
              <th class="p-4">Status</th>
              <th class="p-4">Pembayaran</th>
              <th class="p-4">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#8C6D3B]/20">
            <?php foreach ($bookings as $b): ?>
              <tr>
                <td class="p-4 font-mono">#<?= (int)$b['id_booking'] ?></td>
                <td class="p-4"><?= htmlspecialchars($b['nama_pelanggan']) ?></td>
                <td class="p-4"><?= htmlspecialchars($b['nama_barber']) ?></td>
                <td class="p-4 font-mono"><?= htmlspecialchars($b['tanggal']) ?> <?= htmlspecialchars($b['jam']) ?></td>
                <td class="p-4 font-mono tabular-nums">Rp <?= number_format((float)$b['total_harga'], 0, ',', '.') ?></td>
                <td class="p-4 font-mono text-xs"><?= htmlspecialchars($b['status']) ?></td>
                <td class="p-4 font-mono text-xs"><?= htmlspecialchars($b['metode_pembayaran'] ?? '-') ?> (<?= htmlspecialchars($b['status_pembayaran'] ?? 'Belum Bayar') ?>)</td>
                <td class="p-4 flex items-center gap-2">
                  <?php if ($b['status'] === 'Menunggu'): ?>
                    <button type="button" onclick="adminAction('konfirmasi_booking', { id_booking: <?= (int)$b['id_booking'] ?> })" class="px-3 py-1 text-xs font-bold bg-[#C59B5F] text-[#141413] rounded">
                      Konfirmasi
                    </button>
                  <?php endif; ?>
                  <?php if (!empty($b['id_pembayaran']) && ($b['status_pembayaran'] ?? '') !== 'Lunas'): ?>
                    <button type="button" onclick="adminAction('verifikasi_pembayaran', { id_pembayaran: <?= (int)$b['id_pembayaran'] ?> })" class="px-3 py-1 text-xs font-bold bg-emerald-700 text-white rounded">
                      Verifikasi Lunas
                    </button>
                  <?php endif; ?>
                </td>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Kelola Layanan -->
    <section id="layanan" class="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div class="lg:col-span-5 bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-6 space-y-4">
        <h3 class="font-serif text-xl font-semibold">Tambah Layanan Baru</h3>
        <form onsubmit="tambahLayanan(event)" class="space-y-3">
          <input id="new-nama-layanan" type="text" required placeholder="Nama Layanan" class="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm" />
          <div class="grid grid-cols-2 gap-3">
            <input id="new-durasi-layanan" type="number" required min="10" value="45" placeholder="Durasi (menit)" class="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm" />
            <input id="new-harga-layanan" type="number" required min="0" value="80000" placeholder="Harga (Rp)" class="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm" />
          </div>
          <button type="submit" class="w-full py-2.5 bg-[#C59B5F] text-[#141413] font-bold text-xs uppercase rounded">Simpan Layanan</button>
        </form>
      </div>
      <div class="lg:col-span-7 bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-6 space-y-3">
        <h3 class="font-serif text-xl font-semibold">Katalog Layanan Aktif</h3>
        <?php foreach ($layananList as $l): ?>
          <div class="flex items-center justify-between py-2 border-b border-[#8C6D3B]/30">
            <div>
              <p class="font-medium"><?= htmlspecialchars($l['nama_layanan']) ?></p>
              <p class="text-xs font-mono text-[#9B8F81]"><?= (int)$l['durasi'] ?> menit</p>
            </div>
            <div class="flex items-center gap-4">
              <span class="font-mono text-[#C59B5F]">Rp <?= number_format((float)$l['harga'], 0, ',', '.') ?></span>
              <button type="button" onclick="hapusLayanan(<?= (int)$l['id_layanan'] ?>)" class="text-xs text-red-400 hover:underline">Hapus</button>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
    </section>
  </main>

  <script src="assets/js/micro-interactions.js"></script>
  <script>
    async function adminAction(action, payload) {
      const res = await fetch('api/ajax_handler.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json();
      VintageBarbershop.showToast(json.success ? 'Berhasil' : 'Gagal', json.message, json.success ? 'success' : 'error');
      if (json.success) setTimeout(() => window.location.reload(), 900);
    }
    function tambahLayanan(e) {
      e.preventDefault();
      adminAction('kelola_layanan', {
        sub_aksi: 'tambah',
        nama_layanan: document.getElementById('new-nama-layanan').value,
        durasi: Number(document.getElementById('new-durasi-layanan').value),
        harga: Number(document.getElementById('new-harga-layanan').value),
      });
    }
    function hapusLayanan(id) {
      adminAction('kelola_layanan', { sub_aksi: 'hapus', id_layanan: id });
    }
    async function logoutAdmin() {
      await fetch('api/ajax_handler.php', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ action: 'logout' }) });
      window.location.href = 'index.php';
    }
  </script>
</body>
</html>
