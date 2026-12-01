/** Bagian beranda yang kontennya diatur admin. */
export type HomeSection = 'ABOUT' | 'NEWS' | 'PRIDE' | 'TESTIMONIAL' | 'POPUP';

/** Satu konten beranda. imageUrl = path API berversi, ubah ke URL lengkap dengan resolveApiAssetUri. */
export interface HomeContent {
  id: string;
  section: HomeSection;
  /** TESTIMONIAL: nama. Bagian lain: null. */
  title: string | null;
  /** TESTIMONIAL: kutipan. ABOUT: teks tentang kami. Lainnya: null. */
  body: string | null;
  /** Null untuk ABOUT (teks saja). */
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  updatedAt: string;
}

/** GET /HomeContent/GetPublished: konten aktif per bagian, sudah urut. */
export interface HomePublishedContent {
  news: HomeContent[];
  pride: HomeContent[];
  testimonials: HomeContent[];
  /** Pop-up promo aktif paling atas (null bila tidak ada). */
  popup?: HomeContent | null;
  /** Teks Tentang kami aktif paling atas (null bila tidak ada). */
  about?: HomeContent | null;
}

export interface SaveHomeContentInput {
  id?: string;
  section: HomeSection;
  title?: string | null;
  body?: string | null;
  /** URI gambar lokal hasil pilih + kecilkan; kosong saat ubah = gambar tetap. */
  imageUri?: string | null;
}
