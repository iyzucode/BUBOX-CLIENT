/** Satu materi untuk pelanggan. fileUrl = path API berversi, ubah ke URL lengkap dengan resolveApiAssetUri. */
export interface Knowledge {
  id: string;
  title: string;
  fileSize: number;
  fileUrl: string;
}

export interface AdminKnowledge {
  id: string;
  title: string;
  /** Nama file asli saat diunggah. */
  fileName: string;
  fileSize: number;
  isActive: boolean;
}

export interface SaveKnowledgeInput {
  id?: string;
  title: string;
  /** Kosong saat ubah = PDF tetap. */
  file?: File | null;
}
