import type { AxiosResponse } from 'axios';

/** Simpan berkas dari respons blob (web). Nama dari server (Content-Disposition), cadangan `fallbackName`. */
export function saveBlobResponse(response: AxiosResponse<Blob>, fallbackName: string): string {
  const disposition = String(response.headers['content-disposition'] ?? '');
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const fileName = match ? decodeURIComponent(match[1]) : fallbackName;

  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  return fileName;
}
