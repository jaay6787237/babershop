/**
 * Heritage Barber Craft — Micro-Interactions & AJAX Fetch Controller
 * Menghubungkan komponen frontend Vintage Barbershop ke api/ajax_handler.php
 */

const VintageBarbershop = (() => {
  const API_URL = 'api/ajax_handler.php';
  const state = {
    selectedServices: new Map(), // id_layanan -> { id, nama, durasi, harga }
    selectedSlotId: null,
    currentTotal: 0,
  };

  function formatRupiah(amount) {
    return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
  }

  // Rolling Counter Animation (requestAnimationFrame)
  function animateRollingCounter(el, fromVal, toVal, duration = 360) {
    if (!el) return;
    const start = performance.now();
    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = fromVal + (toVal - fromVal) * eased;
      el.textContent = formatRupiah(current);
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = formatRupiah(toVal);
      }
    }
    requestAnimationFrame(tick);
  }

  // Vintage Toast Notification (Top-Right Parchment Card + Countdown Bar)
  function showToast(title, message, type = 'success') {
    let container = document.getElementById('vintage-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'vintage-toast-container';
      container.className = 'fixed top-5 right-5 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none';
      document.body.appendChild(container);
    }

    const accent = type === 'error' ? '#991B1B' : '#2E7D32';
    const toast = document.createElement('div');
    toast.className = 'vintage-toast pointer-events-auto bg-[#EFE6D5] text-[#1A1815] border border-[#C59B5F] rounded shadow-2xl overflow-hidden';
    toast.innerHTML = `
      <div class="p-4 flex items-start justify-between gap-3">
        <div>
          <p class="font-serif font-bold text-sm" style="color:${accent}">${title}</p>
          <p class="text-xs text-[#3D362E] mt-1">${message}</p>
        </div>
        <button type="button" class="text-xs font-mono text-[#8C6D3B] hover:text-[#1A1815]" aria-label="Tutup">&times;</button>
      </div>
      <div class="h-1 bg-[#C59B5F]/20">
        <div class="vintage-toast-progress h-full bg-[#C59B5F]"></div>
      </div>
    `;

    const dismissToast = () => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 210);
    };

    toast.querySelector('button').addEventListener('click', dismissToast);
    container.appendChild(toast);

    setTimeout(dismissToast, 4200);
  }

  // Service Selection + Slide-In Summary Panel
  function toggleService(button) {
    const id = Number(button.dataset.id);
    const nama = button.dataset.nama;
    const durasi = Number(button.dataset.durasi);
    const harga = Number(button.dataset.harga);

    if (state.selectedServices.has(id)) {
      state.selectedServices.delete(id);
      button.classList.remove('is-selected');
      button.textContent = '+ Pilih Layanan';
    } else {
      state.selectedServices.set(id, { id, nama, durasi, harga });
      button.classList.add('is-selected');
      button.textContent = '✓ Terpilih';
    }

    renderBookingSummary();
  }

  function renderBookingSummary() {
    const listEl = document.getElementById('summary-services-list');
    const totalEl = document.getElementById('summary-total-harga');
    const durasiEl = document.getElementById('summary-total-durasi');
    if (!listEl || !totalEl) return;

    const items = Array.from(state.selectedServices.values());
    if (items.length === 0) {
      listEl.innerHTML = '<p class="text-xs text-[#9B8F81] italic py-2">Pilih layanan pada katalog di sebelah kiri untuk menambahkan ke slip reservasi.</p>';
    } else {
      listEl.innerHTML = items.map(item => `
        <div class="summary-item-enter flex items-center justify-between py-2 border-b border-[#8C6D3B]/30 text-sm">
          <div>
            <p class="font-medium text-[#EFE6D5]">${item.nama}</p>
            <p class="text-xs font-mono text-[#9B8F81]">${item.durasi} menit</p>
          </div>
          <span class="font-mono text-[#C59B5F] tabular-nums">${formatRupiah(item.harga)}</span>
        </div>
      `).join('');
    }

    const newTotal = items.reduce((acc, cur) => acc + cur.harga, 0);
    const newDurasi = items.reduce((acc, cur) => acc + cur.durasi, 0);
    animateRollingCounter(totalEl, state.currentTotal, newTotal);
    state.currentTotal = newTotal;
    if (durasiEl) durasiEl.textContent = `${newDurasi} menit`;
  }

  // Real-Time Slot Jadwal via Fetch API + Gold Shimmer Skeleton
  async function loadAvailableSlots(idBarber, tanggal) {
    const grid = document.getElementById('jadwal-slots-grid');
    const statusBadge = document.getElementById('barber-live-status');
    if (!grid) return;

    state.selectedSlotId = null;
    grid.innerHTML = Array.from({ length: 6 }).map(() => '<div class="slot-skeleton"></div>').join('');

    try {
      const res = await fetch(`${API_URL}?action=cek_jadwal&id_barber=${encodeURIComponent(idBarber)}&tanggal=${encodeURIComponent(tanggal)}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.message);

      if (statusBadge && json.barber) {
        const isReady = json.barber.status === 'Tersedia';
        statusBadge.innerHTML = `
          <span class="inline-flex items-center gap-2 text-xs font-mono ${isReady ? 'text-emerald-400' : 'text-amber-400'}">
            <span class="w-2 h-2 rounded-full ${isReady ? 'bg-emerald-400 live-dot-pulse' : 'bg-amber-400'}"></span>
            ${json.barber.status}
          </span>
        `;
      }

      if (!json.slots || json.slots.length === 0) {
        grid.innerHTML = '<p class="col-span-full text-xs text-[#9B8F81] py-3">Tidak ada slot jadwal pada tanggal ini.</p>';
        return;
      }

      grid.innerHTML = '';
      json.slots.forEach((slot, idx) => {
        const isAvailable = slot.status === 'Tersedia';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = !isAvailable;
        btn.style.animationDelay = `${idx * 45}ms`;
        btn.className = `slot-pill px-3 py-2 rounded border font-mono text-xs tabular-nums ${
          isAvailable
            ? 'border-[#8C6D3B] bg-[#141413] text-[#EFE6D5] hover:border-[#C59B5F]'
            : 'border-[#4F453A]/40 bg-[#1A1918] text-[#9B8F81]/40 line-through cursor-not-allowed'
        }`;
        btn.textContent = `${slot.jam_mulai} - ${slot.jam_selesai}`;
        btn.addEventListener('click', () => {
          grid.querySelectorAll('.slot-pill').forEach(b => b.classList.remove('bg-[#C59B5F]', 'text-[#141413]', 'font-bold'));
          btn.classList.add('bg-[#C59B5F]', 'text-[#141413]', 'font-bold');
          state.selectedSlotId = Number(slot.id_jadwal);
          const inputSlot = document.getElementById('selected-id-jadwal');
          if (inputSlot) inputSlot.value = String(slot.id_jadwal);
        });
        grid.appendChild(btn);
      });
    } catch (err) {
      grid.innerHTML = `<p class="col-span-full text-xs text-red-400">${err.message}</p>`;
    }
  }

  // Interactive 5-Star Rating Hover & Bounce
  function initStarRating(containerId, hiddenInputId) {
    const container = document.getElementById(containerId);
    const input = document.getElementById(hiddenInputId);
    if (!container || !input) return;

    let currentVal = Number(input.value || 5);
    const stars = Array.from(container.querySelectorAll('.star-btn'));

    const paintStars = (val) => {
      stars.forEach((star, index) => {
        star.style.color = index < val ? '#D4AF37' : '#4F453A';
      });
    };

    paintStars(currentVal);
    stars.forEach((star, idx) => {
      const value = idx + 1;
      star.addEventListener('mouseenter', () => paintStars(value));
      star.addEventListener('mouseleave', () => paintStars(currentVal));
      star.addEventListener('click', () => {
        currentVal = value;
        input.value = String(value);
        paintStars(currentVal);
        star.classList.remove('is-bouncing');
        void star.offsetWidth;
        star.classList.add('is-bouncing');
      });
    });
  }

  // Barber Portal Segmented Status Switcher (Sliding Pill + AJAX)
  function initBarberStatusSwitcher() {
    const switcher = document.getElementById('barber-status-switcher');
    if (!switcher) return;

    const pill = switcher.querySelector('.segmented-pill-indicator');
    const buttons = Array.from(switcher.querySelectorAll('.segmented-btn'));

    const updatePill = (activeIdx) => {
      if (!pill) return;
      pill.style.width = `calc(${100 / buttons.length}% - 3px)`;
      pill.style.transform = `translateX(${activeIdx * 100}%)`;
      buttons.forEach((btn, i) => {
        btn.classList.toggle('text-[#141413]', i === activeIdx);
        btn.classList.toggle('font-bold', i === activeIdx);
        btn.classList.toggle('text-[#EFE6D5]', i !== activeIdx);
      });
    };

    const currentStatus = switcher.dataset.currentStatus || 'Tersedia';
    const initialIdx = Math.max(0, buttons.findIndex(b => b.dataset.status === currentStatus));
    updatePill(initialIdx);

    buttons.forEach((btn, idx) => {
      btn.addEventListener('click', async () => {
        const nextStatus = btn.dataset.status;
        updatePill(idx);
        try {
          const res = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'ubah_status_barber', status: nextStatus }),
          });
          const json = await res.json();
          if (!json.success) throw new Error(json.message);
          showToast('Status Kursi Diperbarui', json.message);
        } catch (err) {
          showToast('Gagal Mengubah Status', err.message, 'error');
        }
      });
    });
  }

  async function submitBooking(e) {
    e.preventDefault();
    const idBarber = Number(document.getElementById('select-barber')?.value || 0);
    const tanggal = document.getElementById('select-tanggal')?.value || '';
    const metode = document.getElementById('select-metode')?.value || 'Cash';
    const items = Array.from(state.selectedServices.keys());

    if (items.length === 0) {
      showToast('Layanan Belum Dipilih', 'Pilih minimal 1 layanan terlebih dahulu.', 'error');
      return;
    }
    if (!state.selectedSlotId) {
      showToast('Slot Jam Belum Dipilih', 'Pilih salah satu jam jadwal barber yang tersedia.', 'error');
      return;
    }

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'buat_booking',
          id_barber: idBarber,
          id_jadwal: state.selectedSlotId,
          tanggal,
          metode_pembayaran: metode,
          items_layanan: items,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      showToast('Reservasi Berhasil', json.message);
      setTimeout(() => { window.location.href = 'dashboard_pelanggan.php'; }, 1200);
    } catch (err) {
      showToast('Reservasi Gagal', err.message, 'error');
    }
  }

  return {
    showToast,
    toggleService,
    loadAvailableSlots,
    initStarRating,
    initBarberStatusSwitcher,
    submitBooking,
  };
})();
