import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBookingSummary,
  calculateDetailSubtotal,
  cancelBookingTransaction,
  computeLaporan,
  createInitialSeedData,
  deleteOrArchiveLayanan,
  executeBookingTransaction,
  getActiveLayanan,
  hasDuplicateSlot,
  isSlotAvailable,
  validateBarberStatus,
  validateRating,
} from './barbershop';

test('calculateDetailSubtotal computes exact line item subtotal and rejects negative price', () => {
  assert.equal(calculateDetailSubtotal(75000, 1), 75000);
  assert.equal(calculateDetailSubtotal(55000, 2), 110000);
  assert.throws(() => calculateDetailSubtotal(-1000, 1));
});

test('calculateBookingSummary sums total_harga and total_durasi across selected services', () => {
  const db = createInitialSeedData('2026-11-15', '2026-11-14', '2026-11-16');
  const summary = calculateBookingSummary([1, 2], db.layanan);
  assert.equal(summary.items.length, 2);
  assert.equal(summary.total_harga, 130000);
  assert.equal(summary.total_durasi, 75);
});

test('executeBookingTransaction locks slot to Dipesan and prevents double booking', () => {
  const db = createInitialSeedData('2026-11-15', '2026-11-14', '2026-11-16');
  const availableSlot = db.jadwal_barber.find(
    (j) => j.id_barber === 1 && j.tanggal === '2026-11-15' && j.status === 'Tersedia'
  )!;

  assert.equal(isSlotAvailable(availableSlot), true);

  const result = executeBookingTransaction(db, {
    id_pelanggan: 1,
    id_jadwal: availableSlot.id_jadwal,
    items_layanan: [1, 4],
    metode_pembayaran: 'QRIS',
  });

  assert.equal(result.booking.total_harga, 135000);
  assert.equal(result.booking.status, 'Menunggu');
  assert.equal(availableSlot.status, 'Dipesan');
  assert.equal(isSlotAvailable(availableSlot), false);

  // Attempting to double-book the same slot must throw
  assert.throws(() =>
    executeBookingTransaction(db, {
      id_pelanggan: 1,
      id_jadwal: availableSlot.id_jadwal,
      items_layanan: [1],
    })
  );
});

test('cancelBookingTransaction marks booking Dibatalkan and frees jadwal_barber back to Tersedia', () => {
  const db = createInitialSeedData('2026-11-15', '2026-11-14', '2026-11-16');
  const slot = db.jadwal_barber.find(
    (j) => j.id_barber === 2 && j.tanggal === '2026-11-15' && j.status === 'Tersedia'
  )!;

  const { id_booking } = executeBookingTransaction(db, {
    id_pelanggan: 1,
    id_jadwal: slot.id_jadwal,
    items_layanan: [3],
  });
  assert.equal(slot.status, 'Dipesan');

  const cancelled = cancelBookingTransaction(db, id_booking);
  assert.equal(cancelled.status, 'Dibatalkan');
  assert.equal(slot.status, 'Tersedia');

  // Cannot cancel already Selesai booking (#1)
  assert.throws(() => cancelBookingTransaction(db, 1));
});

test('hasDuplicateSlot enforces UNIQUE(id_barber, tanggal, jam_mulai)', () => {
  const db = createInitialSeedData('2026-11-15', '2026-11-14', '2026-11-16');
  assert.equal(hasDuplicateSlot(db.jadwal_barber, 1, '2026-11-15', '09:00'), true);
  assert.equal(hasDuplicateSlot(db.jadwal_barber, 1, '2026-11-15', '19:00'), false);
});

test('validateBarberStatus and validateRating enforce domain constraints', () => {
  assert.equal(validateBarberStatus('Tersedia'), true);
  assert.equal(validateBarberStatus('Sedang Melayani'), true);
  assert.equal(validateBarberStatus('Istirahat'), true);
  assert.equal(validateBarberStatus('Libur'), true);
  assert.equal(validateBarberStatus('Cuti Panjang'), false);

  assert.equal(validateRating(1), true);
  assert.equal(validateRating(5), true);
  assert.equal(validateRating(0), false);
  assert.equal(validateRating(6), false);
  assert.equal(validateRating(4.5), false);
});

test('computeLaporan aggregates Lunas revenue accurately within date range', () => {
  const db = createInitialSeedData('2026-11-15', '2026-11-14', '2026-11-16');
  const report = computeLaporan(db, '2026-11-14', '2026-11-15');
  assert.equal(report.total_transaksi, 2);
  assert.equal(report.total_lunas, 1);
  assert.equal(report.total_selesai, 1);
  assert.equal(report.total_pendapatan, 130000);
});

test('deleteOrArchiveLayanan archives referenced services without breaking history and deletes unused ones', () => {
  const db = createInitialSeedData('2026-11-15', '2026-11-14', '2026-11-16');
  // Service #1 is referenced in detail_booking #1 -> must archive instead of breaking FK
  const archived = deleteOrArchiveLayanan(db, 1);
  assert.equal(archived.mode, 'archived');
  assert.equal(getActiveLayanan(db.layanan).some((l) => l.id_layanan === 1), false);
  assert.equal(db.layanan.some((l) => l.id_layanan === 1), true);

  // Service #4 has no detail_booking references -> physically deleted
  const deleted = deleteOrArchiveLayanan(db, 4);
  assert.equal(deleted.mode, 'deleted');
  assert.equal(db.layanan.some((l) => l.id_layanan === 4), false);

  assert.throws(() => deleteOrArchiveLayanan(db, 999));
});
