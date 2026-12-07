import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type { BarberStatus, PaymentMethod } from './domain/barbershop';
import type {
  AppScreen,
  AuthUser,
  BootstrapPayload,
  EnrichedBooking,
  ToastMessage,
} from './types';
import { TopNavBar } from './components/TopNavBar';
import { HeroSection } from './components/HeroSection';
import { BookingSection } from './components/BookingSection';
import { HeritageShowcaseSection } from './components/HeritageShowcaseSection';
import { BarberAndReviewsSection } from './components/BarberAndReviewsSection';
import { CustomerDashboard } from './components/CustomerDashboard';
import { BarberPortal } from './components/BarberPortal';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal, PaymentModal, ReviewModal } from './components/Modals';
import { ToastContainer } from './components/ToastContainer';

const SESSION_STORAGE_KEY = 'heritage_barber_user_v1';

export default function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const [screen, setScreen] = useState<AppScreen>('home');
  const [selectedBarberId, setSelectedBarberId] = useState<number>(1);
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [paymentBooking, setPaymentBooking] = useState<EnrichedBooking | null>(null);
  const [reviewBooking, setReviewBooking] = useState<EnrichedBooking | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (title: string, message: string, variant: 'success' | 'error' = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-1), { id, title, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      const rawText = await res.text();
      let json: (BootstrapPayload & { success?: boolean; message?: string }) | null = null;
      try {
        json = JSON.parse(rawText);
      } catch {
        throw new Error(`Server mengembalikan respons tidak valid (${res.status}): ${rawText.slice(0, 120)}`);
      }
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Gagal memuat data barbershop.');
      }
      setData(json as BootstrapPayload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Koneksi server gagal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  const scrollToSection = (sectionId: string) => {
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  const handleNavigateScreen = (nextScreen: AppScreen, sectionId?: string) => {
    setScreen(nextScreen);
    if (nextScreen === 'home' && sectionId) {
      scrollToSection(sectionId);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAuthenticated = (authedUser: AuthUser, message: string) => {
    setUser(authedUser);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authedUser));
    notify('Login Berhasil', message, 'success');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (authedUser.role === 'admin') {
      setScreen('admin');
    } else if (authedUser.role === 'barber') {
      setScreen('barber');
    } else {
      setScreen('pelanggan');
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setScreen('home');
    notify('Keluar Sistem', 'Sesi Anda telah ditutup dengan aman.', 'success');
  };

  const handleChangeBarberStatus = async (idBarber: number, status: BarberStatus) => {
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ubah_status_barber', id_barber: idBarber, status }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      notify('Status Kursi Diperbarui', json.message, 'success');
      fetchBootstrap();
    } catch (err) {
      notify(
        'Gagal Mengubah Status',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'error'
      );
    }
  };

  const handleCompleteBooking = async (idBooking: number) => {
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'selesaikan_booking', id_booking: idBooking }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      notify('Layanan Selesai', json.message, 'success');
      fetchBootstrap();
    } catch (err) {
      notify(
        'Gagal Menyelesaikan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'error'
      );
    }
  };

  const handleCancelBooking = async (idBooking: number) => {
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'batalkan_booking', id_booking: idBooking }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      notify('Reservasi Dibatalkan', json.message, 'success');
      fetchBootstrap();
    } catch (err) {
      notify(
        'Pembatalan Gagal',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'error'
      );
    }
  };

  const handleSubmitPayment = async (idBooking: number, metode: PaymentMethod) => {
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'proses_pembayaran', id_booking: idBooking, metode }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      notify('Pembayaran Terkirim', json.message, 'success');
      fetchBootstrap();
    } catch (err) {
      notify(
        'Pembayaran Gagal',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'error'
      );
    }
  };

  const handleSubmitReview = async (idBooking: number, rating: number, komentar: string) => {
    try {
      const res = await fetch('/api/ajax_handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'beri_review', id_booking: idBooking, rating, komentar }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      notify('Ulasan Tersimpan', json.message, 'success');
      fetchBootstrap();
    } catch (err) {
      notify(
        'Ulasan Gagal',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
        'error'
      );
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#141413] text-[#E5E2E0] flex flex-col overflow-x-clip">
      <TopNavBar
        currentScreen={screen}
        onNavigateScreen={handleNavigateScreen}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Mobile Portal Shortcut Bar when signed in */}
      <AnimatePresence>
        {user && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden border-b border-[#8C6D3B]/30 bg-[#1A1918] px-4 py-2 flex items-center justify-between text-xs font-ledger"
          >
            <button
              type="button"
              onClick={() => handleNavigateScreen('home', 'beranda')}
              className={screen === 'home' ? 'text-[#C59B5F] font-bold' : 'text-[#CEC6B5]'}
            >
              Beranda &amp; Booking
            </button>
            <button
              type="button"
              onClick={() =>
                handleNavigateScreen(
                  user.role === 'admin' ? 'admin' : user.role === 'barber' ? 'barber' : 'pelanggan'
                )
              }
              className={screen !== 'home' ? 'text-[#C59B5F] font-bold' : 'text-[#CEC6B5]'}
            >
              {user.role === 'admin'
                ? 'Panel Admin'
                : user.role === 'barber'
                ? 'Portal Barber'
                : 'Dashboard Saya'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 pb-16">
        {loading ? (
          <div className="py-20 space-y-6">
            <div className="h-10 w-72 bg-[#1A1918] rounded animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="h-48 bg-[#1A1918] rounded animate-pulse" />
              <div className="h-48 bg-[#1A1918] rounded animate-pulse" />
              <div className="h-48 bg-[#1A1918] rounded animate-pulse" />
            </div>
          </div>
        ) : error || !data ? (
          <div className="my-16 bg-[#1A1918] border border-[#991B1B] rounded p-8 text-center space-y-3">
            <p className="font-display text-xl text-[#EFE6D5]">Gagal Memuat Data</p>
            <p className="text-sm text-[#CEC6B5]">{error}</p>
            <button
              type="button"
              onClick={fetchBootstrap}
              className="px-4 py-2 text-xs font-bold uppercase bg-[#C59B5F] text-[#141413] rounded"
            >
              Muat Ulang
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={screen}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {screen === 'pelanggan' && user?.role === 'pelanggan' ? (
                <CustomerDashboard
                  user={user}
                  bookings={data.bookings}
                  onGoToBooking={() => handleNavigateScreen('home', 'layanan')}
                  onOpenPayment={(bk) => setPaymentBooking(bk)}
                  onOpenReview={(bk) => setReviewBooking(bk)}
                  onCancelBooking={handleCancelBooking}
                />
              ) : screen === 'barber' && user?.role === 'barber' ? (
                <BarberPortal
                  user={user}
                  barberProfile={data.barbers.find((b) => b.id_barber === user.id_barber)}
                  slots={data.jadwal_barber}
                  bookings={data.bookings}
                  today={data.today}
                  onChangeStatus={handleChangeBarberStatus}
                  onCompleteBooking={handleCompleteBooking}
                />
              ) : screen === 'admin' && user?.role === 'admin' ? (
                <AdminDashboard
                  layananList={data.layanan}
                  barbers={data.barbers}
                  bookings={data.bookings}
                  onRefresh={fetchBootstrap}
                  onNotify={notify}
                />
              ) : (
                <div className="space-y-16">
                  <HeroSection onScrollToSection={scrollToSection} />
                  <BookingSection
                    layananList={data.layanan}
                    barbers={data.barbers}
                    today={data.today}
                    selectedBarberId={selectedBarberId}
                    onChangeBarberId={setSelectedBarberId}
                    selectedServiceIds={selectedServiceIds}
                    onChangeSelectedServiceIds={setSelectedServiceIds}
                    user={user}
                    onRequireLogin={() => setAuthModalOpen(true)}
                    onBookingCreated={() => {
                      fetchBootstrap();
                      if (user?.role === 'pelanggan') {
                        setScreen('pelanggan');
                      }
                    }}
                    onNotify={notify}
                  />
                  <HeritageShowcaseSection
                    layananList={data.layanan}
                    onPickRitual={(idLayanan, idBarber) => {
                      if (idLayanan) {
                        setSelectedServiceIds((prev) =>
                          prev.includes(idLayanan) ? prev : [...prev, idLayanan]
                        );
                      }
                      setSelectedBarberId(idBarber);
                      scrollToSection('reservasi');
                    }}
                  />
                  <BarberAndReviewsSection
                    barbers={data.barbers}
                    reviews={data.reviews}
                    selectedBarberId={selectedBarberId}
                    onSelectBarber={(id) => {
                      setSelectedBarberId(id);
                      scrollToSection('reservasi');
                    }}
                  />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <footer className="border-t border-[#8C6D3B]/35 bg-[#141413] py-6 px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#9B8F81]">
          <p className="font-display text-sm text-[#EFE6D5]">Heritage Barber Craft</p>
          <p>Sistem Informasi &amp; Reservasi Barbershop · Jl. Senopati No. 42, Jakarta</p>
          <p className="font-ledger">&copy; 2026 Heritage Barber</p>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
        onNotify={notify}
      />

      <PaymentModal
        booking={paymentBooking}
        onClose={() => setPaymentBooking(null)}
        onSubmitPayment={handleSubmitPayment}
      />

      <ReviewModal
        booking={reviewBooking}
        onClose={() => setReviewBooking(null)}
        onSubmitReview={handleSubmitReview}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
    </MotionConfig>
  );
}
