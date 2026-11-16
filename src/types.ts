import type {
  BarberStatus,
  BookingStatus,
  JadwalStatus,
  LayananRecord,
  PaymentMethod,
  PaymentStatus,
  UserRole,
} from './domain/barbershop';

export type AppScreen = 'home' | 'pelanggan' | 'barber' | 'admin';

export interface AuthUser {
  id_pengguna: number;
  nama: string;
  no_telepon: string;
  email: string;
  username: string;
  role: UserRole;
  id_admin?: number | null;
  hak_akses?: string;
  id_barber?: number | null;
  spesialisasi?: string;
  status?: BarberStatus;
  id_pelanggan?: number | null;
  alamat?: string;
  tanggal_daftar?: string;
}

export interface EnrichedBarber {
  id_barber: number;
  id_pengguna: number;
  nama: string;
  no_telepon: string;
  email: string;
  spesialisasi: string;
  status: BarberStatus;
  rating_rata: number;
  jumlah_review: number;
}

export interface EnrichedReview {
  id_review: number;
  id_booking: number;
  rating: number;
  komentar: string;
  tanggal: string;
  nama_pelanggan: string;
  nama_barber: string;
}

export interface EnrichedBooking {
  id_booking: number;
  id_pelanggan: number;
  id_barber: number;
  id_jadwal: number;
  tanggal: string;
  jam: string;
  status: BookingStatus;
  total_harga: number;
  nama_pelanggan: string;
  telp_pelanggan: string;
  nama_barber: string;
  spesialisasi_barber: string;
  daftar_layanan: string;
  details: Array<{
    id_detail: number;
    id_booking: number;
    id_layanan: number;
    harga: number;
    catatan: string;
    nama_layanan: string;
  }>;
  id_pembayaran: number | null;
  metode_pembayaran: PaymentMethod;
  status_pembayaran: PaymentStatus;
  tanggal_bayar: string | null;
  id_review: number | null;
  rating: number | null;
  komentar: string | null;
}

export interface SlotItem {
  id_jadwal: number;
  id_barber: number;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  status: JadwalStatus;
  status_barber?: BarberStatus;
}

export interface BootstrapPayload {
  today: string;
  tomorrow: string;
  layanan: LayananRecord[];
  barbers: EnrichedBarber[];
  reviews: EnrichedReview[];
  bookings: EnrichedBooking[];
  jadwal_barber: SlotItem[];
}

export interface ToastMessage {
  id: number;
  title: string;
  message: string;
  variant: 'success' | 'error';
}
