import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X, Star } from 'lucide-react';
import type { PaymentMethod } from '../domain/barbershop';
import { formatRupiah } from '../domain/barbershop';
import type { AuthUser, EnrichedBooking } from '../types';

const modalEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser, message: string) => void;
  onNotify: (title: string, message: string, variant?: 'success' | 'error') => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
  onNotify,
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nama, setNama] = useState('');
  const [noTelepon, setNoTelepon] = useState('');
  const [email, setEmail] = useState('');
  const [alamat, setAlamat] = useState('');
  const [loading, setLoading] = useState(false);

  const submitLogin = async (u: string, p: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username: u, password: p }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Login gagal.');
      }
      onAuthenticated(json.user, json.message);
      onClose();
    } catch (err) {
      onNotify(
        'Autentikasi Gagal',
        err instanceof Error ? err.message : 'Periksa kembali kredensial Anda.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register',
          nama,
          no_telepon: noTelepon,
          email,
          username,
          password,
          alamat,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Registrasi gagal.');
      }
      onAuthenticated(json.user, json.message);
      onClose();
    } catch (err) {
      onNotify(
        'Registrasi Gagal',
        err instanceof Error ? err.message : 'Periksa data registrasi Anda.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="auth-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            key="auth-modal-panel"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.24, ease: modalEase }}
            className="relative w-full max-w-md bg-[#1A1918] border-2 border-[#8C6D3B] rounded p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#8C6D3B]/40 pb-3">
              <h2 id="auth-modal-title" className="font-display text-xl font-bold text-[#EFE6D5]">
                {tab === 'login' ? 'Masuk ke Sistem Barbershop' : 'Daftar Akun Pelanggan'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup modal autentikasi"
                className="p-1 text-[#9B8F81] hover:text-[#EFE6D5] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#141413] border border-[#8C6D3B]/50 rounded">
              <button
                type="button"
                onClick={() => setTab('login')}
                className={`py-2 text-xs font-bold uppercase tracking-wider rounded transition-colors ${
                  tab === 'login' ? 'bg-[#C59B5F] text-[#141413]' : 'text-[#CEC6B5]'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setTab('register')}
                className={`py-2 text-xs font-bold uppercase tracking-wider rounded transition-colors ${
                  tab === 'register' ? 'bg-[#C59B5F] text-[#141413]' : 'text-[#CEC6B5]'
                }`}
              >
                Daftar Baru
              </button>
            </div>

            <AnimatePresence mode="wait">
              {tab === 'login' ? (
                <motion.form
                  key="auth-tab-login"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.16, ease: modalEase }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitLogin(username, password);
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-1">
                    <label htmlFor="auth-username" className="block font-ledger text-xs text-[#C59B5F]">
                      Username atau Email
                    </label>
                    <input
                      id="auth-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username atau email"
                      className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="auth-password" className="block font-ledger text-xs text-[#C59B5F]">
                      Kata Sandi
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-[#C59B5F] text-[#141413] font-bold text-xs uppercase tracking-wider rounded border border-[#D4AF37] hover:bg-[#D4AF37] transition-colors"
                  >
                    {loading ? 'Memverifikasi...' : 'Masuk Sekarang'}
                  </button>

                  <p className="border-t border-[#8C6D3B]/35 pt-3 text-center font-ledger text-[11px] text-[#9B8F81]">
                    Masuk dengan akun terdaftar untuk mengelola reservasi dan jadwal layanan Anda.
                  </p>
                </motion.form>
              ) : (
                <motion.form
                  key="auth-tab-register"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.16, ease: modalEase }}
                  onSubmit={handleRegister}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    required
                    aria-label="Nama Lengkap"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama Lengkap"
                    className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      aria-label="No Telepon"
                      value={noTelepon}
                      onChange={(e) => setNoTelepon(e.target.value)}
                      placeholder="No. Telepon"
                      className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                    />
                    <input
                      type="text"
                      required
                      aria-label="Username Baru"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Username"
                      className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                    />
                  </div>
                  <input
                    type="email"
                    required
                    aria-label="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Alamat Email"
                    className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                  />
                  <input
                    type="password"
                    required
                    aria-label="Kata Sandi Baru"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Kata Sandi"
                    className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                  />
                  <input
                    type="text"
                    aria-label="Alamat"
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    placeholder="Alamat Lengkap"
                    className="w-full bg-[#141413] border border-[#8C6D3B] rounded px-3 py-2 text-sm text-[#EFE6D5]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-[#C59B5F] text-[#141413] font-bold text-xs uppercase tracking-wider rounded border border-[#D4AF37]"
                  >
                    {loading ? 'Mendaftarkan...' : 'Buat Akun Pelanggan'}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface PaymentModalProps {
  booking: EnrichedBooking | null;
  onClose: () => void;
  onSubmitPayment: (idBooking: number, metode: PaymentMethod) => Promise<void>;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  booking,
  onClose,
  onSubmitPayment,
}) => {
  const [metode, setMetode] = useState<PaymentMethod>(booking?.metode_pembayaran ?? 'QRIS');
  const [submitting, setSubmitting] = useState(false);

  return (
    <AnimatePresence>
      {booking && (
        <motion.div
          key="payment-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            key="payment-modal-panel"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.24, ease: modalEase }}
            className="w-full max-w-md bg-[#1A1918] border-2 border-[#8C6D3B] rounded p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#8C6D3B]/40 pb-3">
              <h2 id="payment-modal-title" className="font-display text-xl font-bold text-[#EFE6D5]">
                Pembayaran #BK-{String(booking.id_booking).padStart(4, '0')}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup modal pembayaran"
                className="p-1 text-[#9B8F81] hover:text-[#EFE6D5] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#EFE6D5] text-[#1A1815] rounded p-4 border border-[#C59B5F] space-y-1">
              <p className="font-ledger text-xs text-[#5C4E3D]">Total Tagihan</p>
              <p className="font-ledger text-2xl font-bold tabular-nums">
                {formatRupiah(booking.total_harga)}
              </p>
              <p className="text-xs text-[#3A332B]">{booking.daftar_layanan}</p>
            </div>

            <div className="space-y-2">
              <p className="font-ledger text-xs text-[#C59B5F]">Pilih Metode Pembayaran</p>
              <div className="grid grid-cols-3 gap-2">
                {(['QRIS', 'Transfer Bank', 'Cash'] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMetode(m)}
                    className={`py-2 px-2 rounded border font-ledger text-xs transition-colors ${
                      metode === m
                        ? 'bg-[#C59B5F] text-[#141413] border-[#D4AF37] font-bold'
                        : 'bg-[#141413] text-[#EFE6D5] border-[#8C6D3B]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs text-[#CEC6B5] bg-[#141413] border border-[#8C6D3B]/40 rounded p-3">
              {metode === 'QRIS'
                ? 'Pindai QRIS Heritage Barber Craft (NMID: ID1020304050) lalu klik konfirmasi di bawah.'
                : metode === 'Transfer Bank'
                ? 'Transfer ke BCA 8840-1920-44 a.n. Heritage Barber Craft.'
                : 'Pembayaran tunai langsung kepada kasir barbershop saat tiba di lokasi.'}
            </p>

            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                await onSubmitPayment(booking.id_booking, metode);
                setSubmitting(false);
                onClose();
              }}
              className="w-full py-2.5 bg-[#C59B5F] text-[#141413] font-bold text-xs uppercase tracking-wider rounded border border-[#D4AF37]"
            >
              {submitting ? 'Mengirim...' : 'Konfirmasi Pembayaran'}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface ReviewModalProps {
  booking: EnrichedBooking | null;
  onClose: () => void;
  onSubmitReview: (idBooking: number, rating: number, komentar: string) => Promise<void>;
}

export const ReviewModal: React.FC<ReviewModalProps> = ({
  booking,
  onClose,
  onSubmitReview,
}) => {
  const [rating, setRating] = useState<number>(5);
  const [hovered, setHovered] = useState<number | null>(null);
  const [bouncingStar, setBouncingStar] = useState<number | null>(null);
  const [komentar, setKomentar] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeStars = hovered ?? rating;

  return (
    <AnimatePresence>
      {booking && (
        <motion.div
          key="review-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            key="review-modal-panel"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.24, ease: modalEase }}
            className="w-full max-w-md bg-[#1A1918] border-2 border-[#8C6D3B] rounded p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#8C6D3B]/40 pb-3">
              <h2 id="review-modal-title" className="font-display text-xl font-bold text-[#EFE6D5]">
                Beri Review — {booking.nama_barber}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup modal ulasan"
                className="p-1 text-[#9B8F81] hover:text-[#EFE6D5] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSubmitting(true);
                await onSubmitReview(booking.id_booking, rating, komentar);
                setSubmitting(false);
                setKomentar('');
                onClose();
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <p className="font-ledger text-xs text-[#C59B5F]">Penilaian Bintang ({rating}/5)</p>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((starVal) => {
                    const filled = starVal <= activeStars;
                    return (
                      <button
                        key={starVal}
                        type="button"
                        aria-label={`Beri ${starVal} bintang`}
                        onMouseEnter={() => setHovered(starVal)}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => {
                          setRating(starVal);
                          setBouncingStar(starVal);
                          setTimeout(() => setBouncingStar(null), 320);
                        }}
                        className={`star-btn p-1 ${bouncingStar === starVal ? 'is-bouncing' : ''}`}
                      >
                        <Star
                          className={`w-8 h-8 transition-colors ${
                            filled ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-[#4F453A]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="review-komentar" className="block font-ledger text-xs text-[#C59B5F]">
                  Komentar Pengalaman Anda
                </label>
                <textarea
                  id="review-komentar"
                  rows={3}
                  required
                  value={komentar}
                  onChange={(e) => setKomentar(e.target.value)}
                  placeholder="Tuliskan kesan Anda terhadap kerapian potongan & kenyamanan..."
                  className="w-full bg-[#141413] border border-[#8C6D3B] rounded p-3 text-sm text-[#EFE6D5]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-[#C59B5F] text-[#141413] font-bold text-xs uppercase tracking-wider rounded border border-[#D4AF37]"
              >
                {submitting ? 'Mengirim Ulasan...' : 'Kirim Ulasan'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
