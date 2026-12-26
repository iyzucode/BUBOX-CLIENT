import { api } from '@/services/api';

/**
 * PDF.js (Mozilla) dari public/pdfjs-<versi>/: salinan pdfjs-dist legacy/build/*.min.mjs (diganti .js agar MIME-nya
 * dikenali semua server) dan folder wasm. Dimuat hanya saat materi dibuka, di luar bundel aplikasi.
 */
const PDFJS_DIR = '/pdfjs-6.5.438/';

export interface PdfPage {
  getViewport(options: { scale: number }): { width: number; height: number };
  render(options: { canvas: HTMLCanvasElement; viewport: unknown }): { promise: Promise<void>; cancel(): void };
}

interface PdfDocument {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfPage>;
}

interface PdfJs {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(options: { data: ArrayBuffer; wasmUrl: string }): { promise: Promise<PdfDocument>; destroy(): Promise<void> };
}

let library: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  // Lewat Function agar Metro tidak mencoba membundel alamat ini
  const importModule = new Function('url', 'return import(url)') as (url: string) => Promise<PdfJs>;
  library ??= importModule(`${PDFJS_DIR}pdf.min.js`)
    .then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_DIR}pdf.worker.min.js`;
      return pdfjs;
    })
    .catch((error) => {
      library = null; // boleh dicoba lagi
      throw error;
    });
  return library;
}

/** Unduh & buka PDF. `close` membatalkan unduhan dan membebaskan memori. */
export function openPdf(url: string, onProgress: (fraction: number) => void): { pages: Promise<PdfPage[]>; close: () => void } {
  const abort = new AbortController();
  let task: ReturnType<PdfJs['getDocument']> | null = null;

  const load = async () => {
    const [pdfjs, file] = await Promise.all([
      loadPdfJs(),
      api.get<ArrayBuffer>(url, {
        responseType: 'arraybuffer',
        signal: abort.signal,
        onDownloadProgress: (e) => e.total && onProgress(e.loaded / e.total),
      }),
    ]);
    abort.signal.throwIfAborted();
    task = pdfjs.getDocument({ data: file.data, wasmUrl: `${PDFJS_DIR}wasm/` });
    const pdf = await task.promise;
    return Promise.all(Array.from({ length: pdf.numPages }, (_, i) => pdf.getPage(i + 1)));
  };

  return {
    pages: load(),
    close: () => {
      abort.abort();
      task?.destroy().catch(() => {});
    },
  };
}
