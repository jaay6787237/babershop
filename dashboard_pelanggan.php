<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'pelanggan') {
    header('Location: index.php');
    exit;
}

require_once __DIR__ . '/classes/Pelanggan.php';

$pelanggan = new Pelanggan((int)$_SESSION['user_id']);
$riwayat   = $pelanggan->lihatRiwayat();
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Dashboard Pelanggan — Heritage Barber Craft</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="assets/css/vintage-motion.css" />
</head>
<body class="min-h-screen bg-[#141413] text-[#EFE6D5] font-sans">
  <header class="border-b border-[#8C6D3B]/40 bg-[#141413] px-6 py-4">
    <div class="max-w-6xl mx-auto flex items-center justify-between gap-8">
      <a href="index.php" class="font-serif text-xl font-bold text-[#EFE6D5]">Heritage Barber</a>
      <nav class="flex items-center gap-6 text-sm text-[#CEC6B5]">
        <a href="index.php" class="hover:text-[#C59B5F]">Buat Reservasi Baru</a>
        <span class="text-[#C59B5F] font-medium">Riwayat Saya</span>
      </nav>
      <button type="button" onclick="logoutUser()" class="px-4 py-2 text-xs font-bold uppercase border border-[#8C6D3B] text-[#C59B5F] rounded">
        Keluar
      </button>
    </div>
  </header>

  <main class="max-w-6xl mx-auto px-6 py-10 space-y-8">
    <div class="flex flex-wrap items-end justify-between gap-4 border-b border-[#8C6D3B]/40 pb-4">
      <div>
        <p class="font-mono text-xs text-[#C59B5F] uppercase tracking-wider">Portal Pelanggan</p>
        <h1 class="font-serif text-3xl font-bold mt-1">Selamat Datang, <?= htmlspecialchars($pelanggan->getNama()) ?></h1>
      </div>
      <p class="font-mono text-xs text-[#9B8F81]">Terdaftar sejak <?= htmlspecialchars($pelanggan->getTanggalDaftar()) ?></p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <?php foreach ($riwayat as $row): ?>
        <article class="bg-[#EFE6D5] text-[#1A1815] border border-[#C59B5F] rounded overflow-hidden shadow-xl">
          <div class="barber-pole-ribbon"></div>
          <div class="p-6 space-y-4">
            <div class="flex items-center justify-between">
              <span class="font-mono text-xs font-bold text-[#991B1B]">SLIP #BK-<?= str_pad((string)$row['id_booking'], 4, '0', STR_PAD_LEFT) ?></span>
              <span class="font-mono text-xs font-bold uppercase px-2 py-0.5 border border-[#8C6D3B] rounded">
                <?= htmlspecialchars($row['status']) ?>
              </span>
            </div>
            <div>
              <h2 class="font-serif text-xl font-bold"><?= htmlspecialchars($row['nama_barber']) ?></h2>
              <p class="text-xs text-[#5C4E3D]"><?= htmlspecialchars($row['daftar_layanan']) ?></p>
            </div>
            <div class="flex items-center justify-between text-xs font-mono border-t border-b border-[#8C6D3B]/30 py-2">
              <span><?= htmlspecialchars($row['tanggal']) ?> · <?= htmlspecialchars(substr((string)$row['jam'], 0, 5)) ?> WIB</span>
              <span class="font-bold text-sm">Rp <?= number_format((float)$row['total_harga'], 0, ',', '.') ?></span>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-mono">
                Pembayaran: <strong><?= htmlspecialchars($row['metode_pembayaran'] ?? 'Cash') ?></strong> (<?= htmlspecialchars($row['status_pembayaran'] ?? 'Belum Bayar') ?>)
              </span>
              <div class="flex items-center gap-2">
                <?php if (($row['status_pembayaran'] ?? 'Belum Bayar') === 'Belum Bayar' && $row['status'] !== 'Dibatalkan'): ?>
                  <button type="button" onclick="bayarBooking(<?= (int)$row['id_booking'] ?>, 'QRIS')" class="px-3 py-1.5 text-xs font-bold bg-[#141413] text-[#EFE6D5] rounded">
                    Konfirmasi Bayar
                  </button>
                <?php endif; ?>
                <?php if ($row['status'] === 'Menunggu'): ?>
                  <button type="button" onclick="batalkanBooking(<?= (int)$row['id_booking'] ?>)" class="px-3 py-1.5 text-xs font-bold border border-[#991B1B] text-[#991B1B] rounded">
                    Batalkan
                  </button>
                <?php endif; ?>
                <?php if ($row['status'] === 'Selesai' && empty($row['id_review'])): ?>
                  <button type="button" onclick="openReviewModal(<?= (int)$row['id_booking'] ?>)" class="px-3 py-1.5 text-xs font-bold bg-[#C59B5F] text-[#141413] rounded">
                    Beri Review
                  </button>
                <?php endif; ?>
              </div>
            </div>
          </div>
        </article>
      <?php endforeach; ?>
    </div>
  </main>

  <!-- Modal Review 5 Bintang -->
  <div id="review-modal" class="vintage-modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
    <div class="vintage-modal-panel w-full max-w-md bg-[#1A1918] border-2 border-[#8C6D3B] rounded p-6 space-y-4">
      <div class="flex items-center justify-between border-b border-[#8C6D3B]/40 pb-3">
        <h3 class="font-serif text-xl font-bold">Beri Ulasan Layanan</h3>
        <button type="button" onclick="closeReviewModal()" class="text-[#9B8F81]">&times;</button>
      </div>
      <form onsubmit="submitReview(event)" class="space-y-4">
        <input type="hidden" id="review-id-booking" value="" />
        <input type="hidden" id="review-rating" value="5" />
        <div id="star-rating-group" class="flex items-center gap-2 text-3xl">
          <?php for ($i = 1; $i <= 5; $i++): ?>
            <button type="button" class="star-btn" aria-label="Bintang <?= $i ?>">★</button>
          <?php endfor; ?>
        </div>
        <textarea id="review-komentar" rows="3" required class="w-full bg-[#141413] border border-[#8C6D3B] rounded p-3 text-sm text-[#EFE6D5]" placeholder="Ceritakan pengalaman cukur Anda..."></textarea>
        <button type="submit" class="w-full py-2.5 bg-[#C59B5F] text-[#141413] font-bold text-xs uppercase rounded">Kirim Ulasan</button>
      </form>
    </div>
  </div>

  <script src="assets/js/micro-interactions.js"></script>
  <script>
    VintageBarbershop.initStarRating('star-rating-group', 'review-rating');
    function openReviewModal(id) {
      document.getElementById('review-id-booking').value = id;
      document.getElementById('review-modal').classList.add('is-open');
    }
    function closeReviewModal() {
      document.getElementById('review-modal').classList.remove('is-open');
    }
    async function submitReview(e) {
      e.preventDefault();
      const res = await fetch('api/ajax_handler.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'beri_review',
          id_booking: Number(document.getElementById('review-id-booking').value),
          rating: Number(document.getElementById('review-rating').value),
          komentar: document.getElementById('review-komentar').value,
        }),
      });
      const json = await res.json();
      if (json.success) {
        VintageBarbershop.showToast('Ulasan Tersimpan', json.message);
        setTimeout(() => window.location.reload(), 900);
      } else {
        VintageBarbershop.showToast('Gagal', json.message, 'error');
      }
    }
    async function bayarBooking(idBooking, metode) {
      const res = await fetch('api/ajax_handler.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'proses_pembayaran', id_booking: idBooking, metode }),
      });
      const json = await res.json();
      VintageBarbershop.showToast(json.success ? 'Pembayaran Dikirim' : 'Gagal', json.message, json.success ? 'success' : 'error');
      if (json.success) setTimeout(() => window.location.reload(), 900);
    }
    async function batalkanBooking(idBooking) {
      const res = await fetch('api/ajax_handler.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'batalkan_booking', id_booking: idBooking }),
      });
      const json = await res.json();
      VintageBarbershop.showToast(json.success ? 'Dibatalkan' : 'Gagal', json.message, json.success ? 'success' : 'error');
      if (json.success) setTimeout(() => window.location.reload(), 900);
    }
    async function logoutUser() {
      await fetch('api/ajax_handler.php', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ action: 'logout' }) });
      window.location.href = 'index.php';
    }
  </script>
</body>
</html>
