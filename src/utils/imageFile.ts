/** Menyimpan & membagikan gambar hasil canvas (web saja). */

const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export type ShareResult = 'shared' | 'cancelled' | 'unsupported';

/** Membuka menu bagikan perangkat berisi file gambar. Butuh HTTPS (atau localhost) dan browser yang mendukung. */
export async function shareImageFile(blob: Blob, fileName: string, text?: string): Promise<ShareResult> {
  if (typeof File === 'undefined' || typeof navigator === 'undefined') return 'unsupported';
  const data: ShareData = { files: [new File([blob], fileName, { type: blob.type })], title: fileName };
  if (text) data.text = text;
  if (!navigator.canShare?.(data)) return 'unsupported';
  try {
    await navigator.share(data);
    return 'shared';
  } catch (error) {
    return (error as Error)?.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Simpan gambar ke perangkat. iOS memakai share sheet (bisa "Simpan Gambar" ke Foto);
 * browser lain langsung mengunduh file. Mengembalikan false bila dibatalkan pengguna.
 */
export async function saveImageFile(blob: Blob, fileName: string): Promise<boolean> {
  if (isIOS()) {
    const result = await shareImageFile(blob, fileName);
    if (result !== 'unsupported') return result === 'shared';
  }
  downloadBlob(blob, fileName);
  return true;
}
