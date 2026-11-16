<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require_once __DIR__ . '/classes/Layanan.php';
require_once __DIR__ . '/classes/Barber.php';
require_once __DIR__ . '/classes/Review.php';

$layananList = (new Layanan())->getAll();
$barberList  = Barber::getAll();
$reviews     = (new Review())->getAllReviews();
$today       = date('Y-m-d');
$userSession = $_SESSION['user_id'] ?? null;
$userRole    = $_SESSION['role'] ?? null;
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Heritage Barber Craft — Sistem Informasi & Reservasi Barbershop</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="assets/css/vintage-motion.css" />
  <style>
    body { font-family: 'DM Sans', sans-serif; background-color: #141413; color: #EFE6D5; }
    .font-serif { font-family: 'Playfair Display', serif; }
    .font-mono { font-family: 'Space Mono', monospace; }
  </style>
</head>
<body class="min-h-screen bg-[#141413] text-[#EFE6D5]">
  <header class="border-b border-[#8C6D3B]/40 bg-[#141413]/95 sticky top-0 z-40 backdrop-blur-sm">
    <div class="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
      <a href="index.php" class="font-serif text-xl font-bold text-[#EFE6D5] tracking-wide whitespace-nowrap shrink-0">
        Heritage Barber
      </a>
      <nav class="hidden md:flex items-center gap-6 text-sm text-[#CEC6B5]">
        <a href="#beranda" class="hover:text-[#C59B5F] transition-colors whitespace-nowrap shrink-0">Beranda</a>
        <a href="#layanan" class="hover:text-[#C59B5F] transition-colors whitespace-nowrap shrink-0">Daftar Layanan</a>
        <a href="#barber" class="hover:text-[#C59B5F] transition-colors whitespace-nowrap shrink-0">Cari Barber</a>
        <a href="#reservasi" class="hover:text-[#C59B5F] transition-colors whitespace-nowrap shrink-0">Reservasi Jadwal</a>
      </nav>
      <div class="shrink-0 flex items-center gap-3">
        <?php if ($userSession): ?>
          <?php
            $portalHref = match ($userRole) {
                'admin'  => 'dashboard_admin.php',
                'barber' => 'portal_barber.php',
                default  => 'dashboard_pelanggan.php',
            };
          ?>
          <a href="<?= htmlspecialchars($portalHref) ?>" class="px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#C59B5F] text-[#141413] rounded border border-[#D4AF37] whitespace-nowrap shrink-0">
            Dashboard <?= htmlspecialchars(ucfirst((string)$userRole)) ?>
          </a>
        <?php else: ?>
          <button type="button" onclick="openAuthModal()" class="px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#C59B5F] border border-[#8C6D3B] rounded hover:bg-[#C59B5F]/10 transition-colors whitespace-nowrap shrink-0">
            Login
          </button>
        <?php endif; ?>
      </div>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-6 py-12 space-y-16">
    <!-- Hero Section -->
    <section id="beranda" class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
      <div class="lg:col-span-7 space-y-6">
        <p class="text-xs font-mono uppercase tracking-[0.18em] text-[#C59B5F]">Est. 1894 · Master Grooming Parlor</p>
        <h1 class="font-serif text-4xl lg:text-5xl font-bold leading-tight text-[#EFE6D5]" style="text-wrap: balance;">
          Sistem Informasi &amp; Reservasi Barbershop
        </h1>
        <p class="text-base text-[#CEC6B5] max-w-xl leading-relaxed">
          Gaya Klasik, Pelayanan Modern. Pesan jadwal potong rambut secara real-time, pilih master barber favorit Anda, dan pantau antrean dengan presisi.
        </p>
        <div class="flex flex-wrap items-center gap-4 pt-2">
          <a href="#reservasi" class="px-6 py-3 text-xs font-bold uppercase tracking-wider bg-[#C59B5F] text-[#141413] rounded border border-[#D4AF37] hover:shadow-[0_0_20px_rgba(212,175,55,0.3)] transition-all">
            Reservasi Jadwal Sekarang
          </a>
          <a href="#barber" class="px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#EFE6D5] border border-[#8C6D3B] rounded hover:bg-[#C59B5F]/10 transition-colors">
            Lihat Jadwal Barber
          </a>
        </div>
      </div>
      <div class="lg:col-span-5 flex justify-center">
        <div class="w-72 h-72 rounded-full border-2 border-[#8C6D3B] bg-[#1A1918] flex items-center justify-center p-6 shadow-2xl">
          <svg viewBox="0 0 220 220" class="w-full h-full" aria-label="Emblem Vintage Barbershop">
            <circle cx="110" cy="110" r="98" fill="none" stroke="#C59B5F" stroke-width="1.5" stroke-dasharray="4 4"/>
            <rect x="92" y="38" width="36" height="144" rx="18" fill="#F5EFE6" stroke="#C59B5F" stroke-width="3"/>
            <path d="M94 64 L126 84 M94 96 L126 116 M94 128 L126 148" stroke="#991B1B" stroke-width="9"/>
            <path d="M94 80 L126 100 M94 112 L126 132 M94 144 L126 164" stroke="#1E3A8A" stroke-width="9"/>
            <circle cx="110" cy="28" r="10" fill="#EFE6D5" stroke="#C59B5F" stroke-width="2"/>
            <circle cx="110" cy="192" r="10" fill="#EFE6D5" stroke="#C59B5F" stroke-width="2"/>
          </svg>
        </div>
      </div>
    </section>

    <!-- Daftar Layanan + Panel Ringkasan Booking -->
    <section id="layanan" class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div class="lg:col-span-8 space-y-6">
        <div class="flex items-end justify-between border-b border-[#8C6D3B]/40 pb-3">
          <div>
            <h2 class="font-serif text-2xl font-semibold text-[#EFE6D5]">Daftar Layanan Unggulan</h2>
            <p class="text-sm text-[#9B8F81]">Pilih satu atau beberapa perawatan untuk dimasukkan ke slip reservasi.</p>
          </div>
          <span class="font-mono text-xs text-[#C59B5F]"><?= count($layananList) ?> Layanan</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <?php foreach ($layananList as $layanan): ?>
            <article class="vintage-card bg-[#EFE6D5] text-[#1A1815] border border-[#C59B5F] rounded p-6 flex flex-col justify-between">
              <div class="space-y-3">
                <div class="flex items-start justify-between gap-4">
                  <h3 class="font-serif text-xl font-bold"><?= htmlspecialchars($layanan['nama_layanan']) ?></h3>
                  <svg class="tool-line-art w-8 h-8 text-[#8C6D3B] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>
                    <line x1="20" y1="4" x2="8.12" y2="15.88"/>
                    <line x1="14.47" y1="14.48" x2="20" y2="20"/>
                  </svg>
                </div>
                <p class="text-xs font-mono text-[#5C4E3D]">Estimasi Durasi: <?= (int)$layanan['durasi'] ?> menit</p>
              </div>
              <div class="mt-6 pt-4 border-t border-[#8C6D3B]/30 flex items-center justify-between">
                <span class="font-mono font-bold text-lg tabular-nums">
                  Rp <?= number_format((float)$layanan['harga'], 0, ',', '.') ?>
                </span>
                <button
                  type="button"
                  onclick="VintageBarbershop.toggleService(this)"
                  data-id="<?= (int)$layanan['id_layanan'] ?>"
                  data-nama="<?= htmlspecialchars($layanan['nama_layanan']) ?>"
                  data-durasi="<?= (int)$layanan['durasi'] ?>"
                  data-harga="<?= (float)$layanan['harga'] ?>"
                  class="btn-service-select px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#141413] text-[#EFE6D5] border border-[#8C6D3B] rounded"
                >
                  + Pilih Layanan
                </button>
              </div>
            </article>
          <?php endforeach; ?>
        </div>
      </div>

      <!-- Panel Ringkasan & Real-Time Slot Jadwal -->
      <aside id="reservasi" class="lg:col-span-4 bg-[#1A1918] border border-[#8C6D3B] rounded overflow-hidden">
        <div class="barber-pole-ribbon"></div>
        <form onsubmit="VintageBarbershop.submitBooking(event)" class="p-6 space-y-5">
          <div class="border-b border-[#8C6D3B]/40 pb-3">
            <h2 class="font-serif text-xl font-semibold text-[#EFE6D5]">Pilih Jadwal &amp; Barber</h2>
            <p class="text-xs text-[#9B8F81]">Cek ketersediaan slot waktu secara real-time.</p>
          </div>

          <div class="space-y-3">
            <label class="block text-xs font-mono uppercase tracking-wider text-[#C59B5F]" for="select-barber">
              Master Barber
            </label>
            <select id="select-barber" onchange="refreshSlots()" class="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]">
              <?php foreach ($barberList as $b): ?>
                <option value="<?= (int)$b['id_barber'] ?>">
                  <?= htmlspecialchars($b['nama']) ?> (<?= htmlspecialchars($b['status']) ?>)
                </option>
              <?php endforeach; ?>
            </select>
            <div id="barber-live-status"></div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-mono uppercase tracking-wider text-[#C59B5F] mb-1" for="select-tanggal">Tanggal</label>
              <input id="select-tanggal" type="date" value="<?= htmlspecialchars($today) ?>" onchange="refreshSlots()" class="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]" />
            </div>
            <div>
              <label class="block text-xs font-mono uppercase tracking-wider text-[#C59B5F] mb-1" for="select-metode">Pembayaran</label>
              <select id="select-metode" class="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]">
                <option value="QRIS">QRIS</option>
                <option value="Transfer Bank">Transfer Bank</option>
                <option value="Cash">Cash di Tempat</option>
              </select>
            </div>
          </div>

          <div>
            <p class="text-xs font-mono uppercase tracking-wider text-[#C59B5F] mb-2">Slot Jam Tersedia</p>
            <input type="hidden" id="selected-id-jadwal" value="" />
            <div id="jadwal-slots-grid" class="grid grid-cols-2 gap-2"></div>
          </div>

          <div class="border-t border-[#8C6D3B]/40 pt-4 space-y-2">
            <p class="text-xs font-mono uppercase tracking-wider text-[#C59B5F]">Ringkasan Layanan</p>
            <div id="summary-services-list">
              <p class="text-xs text-[#9B8F81] italic py-2">Belum ada layanan yang dipilih.</p>
            </div>
            <div class="flex items-center justify-between pt-2 text-xs font-mono text-[#9B8F81]">
              <span>Estimasi Durasi</span>
              <span id="summary-total-durasi">0 menit</span>
            </div>
            <div class="flex items-center justify-between text-lg font-mono font-bold text-[#C59B5F]">
              <span>Total Biaya</span>
              <span id="summary-total-harga" class="tabular-nums">Rp 0</span>
            </div>
          </div>

          <button type="submit" class="w-full py-3 bg-[#C59B5F] text-[#141413] font-bold text-xs uppercase tracking-wider rounded border border-[#D4AF37] hover:bg-[#D4AF37] transition-colors">
            Konfirmasi Reservasi
          </button>
        </form>
      </aside>
    </section>

    <!-- Daftar Barber & Ulasan -->
    <section id="barber" class="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div class="lg:col-span-7 space-y-4">
        <h2 class="font-serif text-2xl font-semibold text-[#EFE6D5]">Master Barber Kami</h2>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <?php foreach ($barberList as $barber): ?>
            <div class="vintage-card bg-[#1A1918] border border-[#8C6D3B]/60 rounded p-5 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-xs text-[#C59B5F]">Kursi #<?= (int)$barber['id_barber'] ?></span>
                <span class="text-xs font-mono <?= $barber['status'] === 'Tersedia' ? 'text-emerald-400' : 'text-amber-400' ?>">
                  <?= htmlspecialchars($barber['status']) ?>
                </span>
              </div>
              <h3 class="font-serif text-lg font-bold"><?= htmlspecialchars($barber['nama']) ?></h3>
              <p class="text-xs text-[#CEC6B5]"><?= htmlspecialchars($barber['spesialisasi']) ?></p>
              <p class="text-xs font-mono text-[#D4AF37]">★ <?= htmlspecialchars((string)$barber['rating_rata']) ?> (<?= (int)$barber['jumlah_review'] ?> ulasan)</p>
            </div>
          <?php endforeach; ?>
        </div>
      </div>

      <div class="lg:col-span-5 space-y-4">
        <h2 class="font-serif text-2xl font-semibold text-[#EFE6D5]">Ulasan Pelanggan</h2>
        <div class="space-y-3">
          <?php foreach (array_slice($reviews, 0, 3) as $rev): ?>
            <blockquote class="bg-[#1A1918] border border-[#8C6D3B]/50 rounded p-4 space-y-2">
              <div class="flex items-center justify-between text-xs font-mono">
                <span class="text-[#D4AF37]"><?= str_repeat('★', (int)$rev['rating']) ?></span>
                <span class="text-[#9B8F81]"><?= htmlspecialchars($rev['tanggal']) ?></span>
              </div>
              <p class="text-sm text-[#EFE6D5]">"<?= htmlspecialchars($rev['komentar']) ?>"</p>
              <footer class="text-xs text-[#C59B5F]">
                <?= htmlspecialchars($rev['nama_pelanggan']) ?> · Barber: <?= htmlspecialchars($rev['nama_barber']) ?>
              </footer>
            </blockquote>
          <?php endforeach; ?>
        </div>
      </div>
    </section>
  </main>

  <!-- Modal Login / Registrasi -->
  <div id="auth-modal" class="vintage-modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
    <div class="vintage-modal-panel w-full max-w-md bg-[#1A1918] border-2 border-[#8C6D3B] rounded p-6 space-y-5">
      <div class="flex items-center justify-between border-b border-[#8C6D3B]/40 pb-3">
        <h3 class="font-serif text-xl font-bold text-[#EFE6D5]">Masuk ke Sistem Barbershop</h3>
        <button type="button" onclick="closeAuthModal()" class="text-[#9B8F81] hover:text-[#EFE6D5]">&times;</button>
      </div>
      <form onsubmit="handleLogin(event)" class="space-y-4">
        <div>
          <label class="block text-xs font-mono text-[#C59B5F] mb-1">Username / Email</label>
          <input id="login-username" type="text" required class="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]" placeholder="Masukkan username atau email" />
        </div>
        <div>
          <label class="block text-xs font-mono text-[#C59B5F] mb-1">Kata Sandi</label>
          <input id="login-password" type="password" required class="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]" placeholder="Masukkan kata sandi" />
        </div>
        <button type="submit" class="w-full py-2.5 bg-[#C59B5F] text-[#141413] font-bold text-xs uppercase tracking-wider rounded">
          Masuk Sekarang
        </button>
      </form>
    </div>
  </div>

  <script src="assets/js/micro-interactions.js"></script>
  <script>
    function refreshSlots() {
      const idBarber = document.getElementById('select-barber').value;
      const tanggal = document.getElementById('select-tanggal').value;
      VintageBarbershop.loadAvailableSlots(idBarber, tanggal);
    }
    function openAuthModal() { document.getElementById('auth-modal').classList.add('is-open'); }
    function closeAuthModal() { document.getElementById('auth-modal').classList.remove('is-open'); }
    async function handleLogin(e) {
      e.preventDefault();
      const res = await fetch('api/ajax_handler.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          username: document.getElementById('login-username').value,
          password: document.getElementById('login-password').value,
        }),
      });
      const json = await res.json();
      if (json.success) {
        VintageBarbershop.showToast('Login Berhasil', json.message);
        setTimeout(() => window.location.reload(), 800);
      } else {
        VintageBarbershop.showToast('Login Gagal', json.message, 'error');
      }
    }
    document.addEventListener('DOMContentLoaded', refreshSlots);
  </script>
</body>
</html>
