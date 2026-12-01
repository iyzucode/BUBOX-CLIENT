import type { HomeSection } from '@/types/homeContent';

/** Pengaturan tampilan & form per bagian beranda (dipakai beranda dan layar admin). */
export interface HomeSectionConfig {
  id: HomeSection;
  /** Judul bagian di beranda. */
  label: string;
  /** Rasio gambar (lebar / tinggi) saat tampil di beranda. */
  aspectRatio: number;
  /** Petunjuk ukuran gambar untuk admin. */
  imageHint: string;
  /** Lebar maksimum gambar setelah diperkecil sebelum diunggah. */
  maxImageWidth: number;
  /** Label kolom judul (null = tidak dipakai). */
  titleLabel: string | null;
  titleMax: number;
  /** Label kolom isi (null = tidak dipakai). */
  bodyLabel: string | null;
  bodyMin: number;
  bodyMax: number;
  itemName: string;
}

export const HOME_SECTIONS: HomeSectionConfig[] = [
  {
    id: 'NEWS',
    label: 'Info terbaru',
    aspectRatio: 2,
    imageHint: 'Banner mendatar, rasio 2:1 (mis. 1280×640 px).',
    maxImageWidth: 1280,
    titleLabel: null,
    titleMax: 0,
    bodyLabel: null,
    bodyMin: 0,
    bodyMax: 0,
    itemName: 'banner',
  },
  {
    id: 'PRIDE',
    label: 'Kebanggaan kami',
    aspectRatio: 4 / 5,
    imageHint: 'Gambar tegak, rasio 4:5 (mis. 800×1000 px).',
    maxImageWidth: 800,
    titleLabel: null,
    titleMax: 0,
    bodyLabel: null,
    bodyMin: 0,
    bodyMax: 0,
    itemName: 'kartu',
  },
  {
    id: 'TESTIMONIAL',
    label: 'Testimoni',
    aspectRatio: 1,
    imageHint: 'Foto persegi (mis. 600×600 px), tampil bulat.',
    maxImageWidth: 600,
    titleLabel: 'Nama',
    titleMax: 60,
    bodyLabel: 'Kutipan testimoni',
    bodyMin: 5,
    bodyMax: 280,
    itemName: 'testimoni',
  },
  {
    id: 'POPUP',
    label: 'Pop-up promo',
    aspectRatio: 3 / 4,
    imageHint: 'Gambar tegak, rasio 3:4 (mis. 900×1200 px). Yang tampil hanya promo aktif paling atas, sekali per sesi.',
    maxImageWidth: 900,
    titleLabel: null,
    titleMax: 0,
    bodyLabel: null,
    bodyMin: 0,
    bodyMax: 0,
    itemName: 'promo',
  },
];

export const homeSectionConfig = (id: HomeSection) => HOME_SECTIONS.find((s) => s.id === id)!;
