import { api } from '@/services/api';

/** Sama dengan KnowledgeService.MaxFileBytes di server. */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

/** Selalu dalam MB, dibulatkan 1 angka di belakang koma: 594 KB → "0,6 MB" (paling kecil "0,1 MB"). */
export function formatFileSize(bytes: number): string {
  const mb = Math.max(0.1, bytes / (1024 * 1024));
  return `${mb.toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
}

/** Pilih satu PDF (layar admin selalu web). Null bila dibatalkan; error bila bukan PDF atau terlalu besar. */
export function pickPdf(): Promise<File | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf,.pdf';
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0] ?? null;
      if (file && file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) reject(new Error('File harus berupa PDF.'));
      else if (file && file.size > MAX_PDF_BYTES) reject(new Error(`Ukuran PDF maksimal ${formatFileSize(MAX_PDF_BYTES)}. File ini ${formatFileSize(file.size)}.`));
      else resolve(file);
    });
    input.click();
  });
}

/** Buka PDF di tab baru untuk diperiksa admin, termasuk materi yang disembunyikan (butuh login, jadi lewat blob). */
export async function openKnowledgePreview(id: string): Promise<void> {
  // Tab dibuka sebelum menunggu server, agar tidak dianggap pop-up oleh browser
  const tab = window.open('', '_blank');
  try {
    const { data } = await api.get<Blob>('/Knowledge/Preview', { params: { id }, responseType: 'blob' });
    const url = URL.createObjectURL(data);
    if (tab) tab.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
