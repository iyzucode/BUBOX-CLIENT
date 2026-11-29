import { Platform } from 'react-native';

import { groupByCategory } from '@/components/order/OrderBreakdown';
import { Brand } from '@/constants/theme';
import { formatPercent, serviceFeeLabel } from '@/features/order/orderCharges';
import { ORDER_STATUS_META, formatLongDateTime } from '@/features/order/orderStatus';
import type { OrderDetail } from '@/types/order';

/**
 * Bukti pembayaran pesanan sebagai gambar JPG (web saja): digambar langsung ke <canvas>
 * tanpa library tambahan, lalu diunduh (atau dibagikan lewat share sheet di iOS).
 */

const WIDTH = 540; // lebar logis (px); digambar 2× agar tajam
const SCALE = 2;
const PAD = 28;
const CONTENT = WIDTH - PAD * 2;
const FONT = "'Open Sans', -apple-system, 'Segoe UI', Roboto, sans-serif";

const C = {
  navy: Brand.navy,
  orange: Brand.orange,
  red: Brand.red,
  text: '#1F2937',
  muted: '#6B7280',
  border: '#E5E7EB',
  white: '#FFFFFF',
  soft: '#FDEEEA',
};

const amount = (value: number) => Math.round(value).toLocaleString('id-ID');

type Weight = 400 | 600 | 700;
const font = (size: number, weight: Weight = 400) => `${weight} ${size}px ${FONT}`;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth || !line) {
        line = next;
      } else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Menggambar bukti; bila draw=false hanya mengukur dan mengembalikan tinggi total. */
function layout(ctx: CanvasRenderingContext2D, order: OrderDetail, draw: boolean): number {
  let y = 0;

  const text = (
    value: string,
    x: number,
    size: number,
    opts: { weight?: Weight; color?: string; align?: CanvasTextAlign } = {}
  ) => {
    if (!draw) return;
    ctx.font = font(size, opts.weight);
    ctx.fillStyle = opts.color ?? C.text;
    ctx.textAlign = opts.align ?? 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(value, x, y);
  };

  /** Paragraf terbungkus; menggeser y sesuai jumlah baris. */
  const paragraph = (value: string, size: number, opts: { weight?: Weight; color?: string; x?: number; width?: number } = {}) => {
    ctx.font = font(size, opts.weight);
    const lineHeight = Math.round(size * 1.45);
    for (const line of wrap(ctx, value, opts.width ?? CONTENT)) {
      text(line, opts.x ?? PAD, size, opts);
      y += lineHeight;
    }
  };

  /** Baris label kiri (terbungkus) + nilai kanan. */
  const row = (
    label: string,
    value: string,
    opts: { size?: number; weight?: Weight; color?: string; valueColor?: string; note?: string | null } = {}
  ) => {
    const size = opts.size ?? 13;
    ctx.font = font(size, opts.weight ?? 600);
    const valueWidth = ctx.measureText(value).width;
    const top = y;
    paragraph(label, size, { weight: opts.weight, color: opts.color, width: CONTENT - valueWidth - 16 });
    if (opts.note) paragraph(opts.note, 11, { color: C.muted, x: PAD + 10 });
    const bottom = y;
    y = top;
    text(value, WIDTH - PAD, size, { weight: opts.weight ?? 600, color: opts.valueColor ?? opts.color, align: 'right' });
    y = bottom;
  };

  const divider = (dashed = false, gapAbove = 12, gapBelow = 12) => {
    y += gapAbove;
    if (draw) {
      ctx.strokeStyle = dashed ? C.muted : C.border;
      ctx.lineWidth = 1;
      ctx.setLineDash(dashed ? [4, 3] : []);
      ctx.beginPath();
      ctx.moveTo(PAD, y + 0.5);
      ctx.lineTo(WIDTH - PAD, y + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    y += 1 + gapBelow;
  };

  const sectionTitle = (value: string) => {
    text(value.toUpperCase(), PAD, 11, { weight: 700, color: C.muted });
    y += 22;
  };

  // ---------- Header ----------
  const headerHeight = 96;
  if (draw) {
    ctx.fillStyle = C.navy;
    ctx.fillRect(0, 0, WIDTH, headerHeight);
  }
  y = 26;
  text('LUANNA', PAD, 26, { weight: 700, color: C.white });
  text('BUKTI PEMBAYARAN', WIDTH - PAD, 12, { weight: 700, color: C.white, align: 'right' });
  y = 60;
  text('Katering MPASI Harian', PAD, 12, { color: '#C7D2FE' });
  if (order.paidAt) {
    // Cap LUNAS
    const label = 'LUNAS';
    ctx.font = font(12, 700);
    const w = ctx.measureText(label).width + 24;
    const x = WIDTH - PAD - w;
    if (draw) {
      ctx.fillStyle = C.orange;
      ctx.beginPath();
      ctx.roundRect(x, 52, w, 26, 13);
      ctx.fill();
    }
    y = 58;
    text(label, x + w / 2, 12, { weight: 700, color: C.white, align: 'center' });
  }
  y = headerHeight + 22;

  // ---------- Info pesanan ----------
  const status = ORDER_STATUS_META[order.statusCode]?.label ?? order.statusCode;
  text('Nomor pesanan', PAD, 11, { color: C.muted });
  text('Status', WIDTH - PAD, 11, { color: C.muted, align: 'right' });
  y += 18;
  text(order.orderNumber, PAD, 17, { weight: 700, color: C.navy });
  text(status, WIDTH - PAD, 13, { weight: 700, color: C.navy, align: 'right' });
  y += 30;
  row('Tanggal pesan', formatLongDateTime(order.createdAt), { weight: 400, color: C.muted });
  y += 6;
  if (order.paidAt) {
    row('Tanggal bayar', formatLongDateTime(order.paidAt), { weight: 400, color: C.muted });
    y += 6;
  }
  row('Metode pembayaran', 'QRIS', { weight: 400, color: C.muted });

  divider(false, 14, 16);

  // ---------- Pengantaran / pengambilan ----------
  const isDelivery = order.fulfillmentType === 'DELIVERY';
  sectionTitle(isDelivery ? 'Pesan antar' : 'Ambil sendiri');
  if (isDelivery) {
    if (order.zoneName) {
      paragraph(`Zona ${order.zoneName}`, 13, { weight: 700, color: C.navy });
      y += 2;
    }
    if (order.address) {
      paragraph(`${order.address.recipientName} · ${order.address.phoneNumber}`, 13, { weight: 600 });
      y += 2;
      paragraph(`${order.address.fullAddress}, ${order.address.subdistrict}, ${order.address.city}`, 12, { color: C.muted });
    }
  } else if (order.outlet) {
    paragraph(order.outlet.name, 13, { weight: 700, color: C.navy });
    y += 2;
    paragraph(`${order.outlet.fullAddress}, ${order.outlet.wilayahPath}`, 12, { color: C.muted });
    if (order.outlet.pickupHours) paragraph(`Jam ambil: ${order.outlet.pickupHours}`, 12, { color: C.muted });
  } else {
    paragraph('-', 13);
  }
  if (order.notes) {
    y += 4;
    paragraph(`Catatan: ${order.notes}`, 12, { color: C.muted });
  }

  divider(false, 14, 16);

  // ---------- Detail pembelian ----------
  sectionTitle('Detail pembelian');
  groupByCategory(order, amount).forEach((group, index) => {
    if (index > 0) divider(false, 4, 12);
    paragraph(group.title, 13, { weight: 700, color: C.navy });
    y += 4;
    for (const item of group.rows) {
      row(item.menuName, amount(item.total), { weight: 400, note: item.subtitle });
      y += 6;
    }
    if (group.note) paragraph(group.note, 11, { color: C.red });
  });

  divider(false, 10, 16);

  // ---------- Detail pembayaran ----------
  sectionTitle('Detail pembayaran');
  const payRow = (label: string, value: string, opts: { note?: string | null; valueColor?: string } = {}) => {
    row(label, value, { weight: 400, ...opts });
    y += 8;
  };
  payRow('Sub total', amount(order.subtotal));
  if (order.discountAmount > 0) {
    payRow(order.voucherCode ? `Diskon (${order.voucherCode})` : 'Diskon', `-${amount(order.discountAmount)}`, {
      valueColor: C.orange,
    });
  }
  payRow(isDelivery ? 'Biaya pengantaran' : 'Biaya ambil sendiri', order.deliveryFee > 0 ? amount(order.deliveryFee) : 'Gratis', {
    note: order.deliveryFeeNote,
  });
  payRow(serviceFeeLabel(order.serviceFeePercent, 'Biaya layanan'), amount(order.serviceFee));
  payRow(`Pajak (${formatPercent(order.taxPercent)})`, amount(order.taxAmount));

  divider(true, 2, 14);
  row('Total pembayaran', `Rp ${amount(order.grandTotal)}`, { size: 16, weight: 700, color: C.orange });

  // ---------- Footer ----------
  y += 22;
  const footerTop = y;
  const footerHeight = 64;
  if (draw) {
    ctx.fillStyle = C.soft;
    ctx.fillRect(0, footerTop, WIDTH, footerHeight);
  }
  y = footerTop + 16;
  text('Terima kasih telah memesan di LUANNA', WIDTH / 2, 12, { weight: 700, color: C.navy, align: 'center' });
  y += 20;
  text(`Dicetak ${formatLongDateTime(new Date().toISOString())}`, WIDTH / 2, 10, { color: C.muted, align: 'center' });

  return footerTop + footerHeight;
}

/** Membuat JPG bukti pembayaran pesanan. */
export async function renderOrderReceipt(order: OrderDetail): Promise<Blob> {
  if (typeof document === 'undefined') throw new Error('Bukti hanya bisa dibuat di browser.');
  await document.fonts?.ready;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung canvas.');

  const height = Math.ceil(layout(ctx, order, false));
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = C.white;
  ctx.fillRect(0, 0, WIDTH, height);
  layout(ctx, order, true);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat gambar.'))), 'image/jpeg', 0.92)
  );
}

const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/**
 * Simpan bukti pembayaran sebagai JPG. iOS memakai share sheet (bisa "Simpan Gambar" ke Foto);
 * browser lain langsung mengunduh file. Mengembalikan false bila dibatalkan pengguna.
 */
export async function saveOrderReceipt(order: OrderDetail): Promise<boolean> {
  if (Platform.OS !== 'web') throw new Error('Simpan bukti saat ini hanya tersedia di versi web.');

  const blob = await renderOrderReceipt(order);
  const fileName = `Bukti-${order.orderNumber}.jpg`;

  if (isIOS() && typeof File !== 'undefined') {
    const file = new File([blob], fileName, { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return true;
      } catch (error) {
        if ((error as Error)?.name === 'AbortError') return false;
        // Gagal share: lanjut unduh biasa
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
