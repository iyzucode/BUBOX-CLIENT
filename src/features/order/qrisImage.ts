import createQrCode from 'qrcode-generator';

import { Brand } from '@/constants/theme';
import { formatLongDateTime, formatRupiah } from '@/features/order/orderStatus';
import type { OrderDetail } from '@/types/order';

/**
 * Gambar QRIS pesanan (PNG, web saja) untuk disimpan / dibagikan: nominal, QR, nomor pesanan, batas bayar.
 * QR digambar dari qrString karena gambar QR Midtrans tidak bisa dibaca browser (tanpa header CORS).
 */

const WIDTH = 1080;
const QR_AREA = 820;
const QUIET_ZONE = 4; // modul kosong di sekeliling QR (standar QR) agar mudah dipindai
const FONT = "'Open Sans', -apple-system, 'Segoe UI', Roboto, sans-serif";

export async function renderQrisImage(order: OrderDetail): Promise<Blob> {
  const qrString = order.payment?.qrString;
  if (!qrString) throw new Error('Kode QRIS belum tersedia.');
  await document.fonts?.ready;

  const qr = createQrCode(0, 'M');
  qr.addData(qrString);
  qr.make();
  const count = qr.getModuleCount();
  // Ukuran modul bilangan bulat supaya tepi QR tajam
  const cell = Math.floor(QR_AREA / (count + QUIET_ZONE * 2));
  const qrSize = cell * count;

  const headerHeight = 130;
  const qrTop = headerHeight + 190;
  const height = qrTop + qrSize + 210;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung canvas.');

  const text = (value: string, y: number, size: number, weight: number, color: string) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(value, WIDTH / 2, y);
  };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = Brand.navy;
  ctx.fillRect(0, 0, WIDTH, headerHeight);
  text('LUANNA · QRIS', headerHeight / 2, 48, 700, '#FFFFFF');
  text(formatRupiah(order.grandTotal), headerHeight + 90, 72, 700, '#1F2937');

  ctx.fillStyle = '#000000';
  const left = Math.round((WIDTH - qrSize) / 2);
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(left + col * cell, qrTop + row * cell, cell, cell);
    }
  }

  const footerTop = qrTop + qrSize;
  text(order.orderNumber, footerTop + 90, 36, 700, Brand.navy);
  text(`Bayar sebelum ${formatLongDateTime(order.paymentDueAt)}`, footerTop + 145, 30, 400, '#6B7280');

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat gambar.'))), 'image/png')
  );
}
