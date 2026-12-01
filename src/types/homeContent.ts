/** Bagian beranda yang kontennya diatur admin. */
export type HomeSection = 'NEWS' | 'PRIDE' | 'TESTIMONIAL' | 'POPUP';

/** Satu konten beranda. imageUrl = path API berversi, ubah ke URL lengkap dengan resolveApiAssetUri. */
export interface HomeContent {
  id: string;
  section: HomeSection;
  /** TESTIMONIAL: nama. Bagian lain: null. */
  title: string | null;
  /** TESTIMONIAL: kutipan. Lainnya: null. */
  body: string | null;
  imageUrl: string;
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
}

export interface SaveHomeContentInput {
  id?: string;
  section: HomeSection;
  title?: string | null;
  body?: string | null;
  /** URI gambar lokal hasil pilih + kecilkan; kosong saat ubah = gambar tetap. */
  imageUri?: string | null;
}
