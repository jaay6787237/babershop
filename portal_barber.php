<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'barber') {
    header('Location: index.php');
    exit;
}

require_once __DIR__ . '/classes/Barber.php';

$barber  = new Barber((int)$_SESSION['user_id']);
$tanggal = $_GET['tanggal'] ?? date('Y-m-d');
$jadwal  = $barber->lihatJadwal($tanggal);
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Portal Barber — Heritage Barber Craft</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="assets/css/vintage-motion.css" />
</head>
<body class="min-h-screen bg-[#141413] text-[#EFE6D5] font-sans">
  <header class="border-b border-[#8C6D3B]/40 bg-[#141413] px-6 py-4">
    <div class="max-w-6xl mx-auto flex items-center justify-between gap-8">
      <a href="index.php" class="font-serif text-xl font-bold">Heritage Barber · Portal Barber</a>
      <button type="button" onclick="logoutBarber()" class="px-4 py-2 text-xs font-bold uppercase border border-[#8C6D3B] text-[#C59B5F] rounded">
        Keluar
      </button>
    </div>
  </header>

  <main class="max-w-6xl mx-auto px-6 py-10 space-y-8">
    <section class="bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-6 flex flex-wrap items-center justify-between gap-6">
      <div>
        <p class="font-mono text-xs text-[#C59B5F] uppercase">Master Barber</p>
        <h1 class="font-serif text-3xl font-bold mt-1"><?= htmlspecialchars($barber->getNama()) ?></h1>
        <p class="text-sm text-[#CEC6B5] mt-1"><?= htmlspecialchars($barber->getSpesialisasi()) ?></p>
      </div>

      <!-- Segmented Live Status Switcher with Sliding Pill -->
      <div class="space-y-2">
        <p class="font-mono text-xs text-[#9B8F81] uppercase">Status Kursi Real-Time</p>
        <div id="barber-status-switcher" data-current-status="<?= htmlspecialchars($barber->getStatus()) ?>" class="segmented-switcher">
          <div class="segmented-pill-indicator"></div>
          <button type="button" data-status="Tersedia" class="segmented-btn px-4 py-2 text-xs font-mono">Tersedia</button>
          <button type="button" data-status="Sedang Melayani" class="segmented-btn px-4 py-2 text-xs font-mono">Sedang Melayani</button>
          <button type="button" data-status="Istirahat" class="segmented-btn px-4 py-2 text-xs font-mono">Istirahat</button>
        </div>
      </div>
    </section>

    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="font-serif text-2xl font-semibold">Jadwal Harian (<?= htmlspecialchars($tanggal) ?>)</h2>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <?php foreach ($jadwal as $slot): ?>
          <div class="bg-[#1A1918] border border-[#8C6D3B]/50 rounded p-5 flex items-center justify-between gap-4">
            <div class="space-y-1">
              <p class="font-mono text-sm font-bold text-[#C59B5F]">
                <?= htmlspecialchars(substr((string)$slot['jam_mulai'], 0, 5)) ?> - <?= htmlspecialchars(substr((string)$slot['jam_selesai'], 0, 5)) ?>
              </p>
              <?php if (!empty($slot['id_booking'])): ?>
                <p class="font-serif text-lg font-semibold"><?= htmlspecialchars((string)$slot['nama_pelanggan']) ?></p>
                <p class="text-xs text-[#CEC6B5]"><?= htmlspecialchars((string)$slot['daftar_layanan']) ?></p>
              <?php else: ?>
                <p class="text-sm text-[#9B8F81] italic">Slot masih terbuka</p>
              <?php endif; ?>
            </div>
            <div class="text-right space-y-2">
              <span class="block font-mono text-xs"><?= htmlspecialchars((string)($slot['status_booking'] ?? $slot['status_slot'])) ?></span>
              <?php if (!empty($slot['id_booking']) && in_array($slot['status_booking'], ['Menunggu', 'Dikonfirmasi'], true)): ?>
                <button type="button" onclick="selesaikanBooking(<?= (int)$slot['id_booking'] ?>)" class="px-3 py-1.5 text-xs font-bold bg-[#C59B5F] text-[#141413] rounded">
                  Tandai Selesai
                </button>
              <?php endif; ?>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
    </section>
  </main>

  <script src="assets/js/micro-interactions.js"></script>
  <script>
    document.addEventListener('DOMContentLoaded', () => {
      VintageBarbershop.initBarberStatusSwitcher();
    });
    async function selesaikanBooking(idBooking) {
      const res = await fetch('api/ajax_handler.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'selesaikan_booking', id_booking: idBooking }),
      });
      const json = await res.json();
      VintageBarbershop.showToast(json.success ? 'Layanan Selesai' : 'Gagal', json.message, json.success ? 'success' : 'error');
      if (json.success) setTimeout(() => window.location.reload(), 900);
    }
    async function logoutBarber() {
      await fetch('api/ajax_handler.php', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ action: 'logout' }) });
      window.location.href = 'index.php';
    }
  </script>
</body>
</html>
