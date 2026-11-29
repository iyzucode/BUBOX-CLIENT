import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { OrderDetailPanel } from '@/components/admin-orders/OrderDetailPanel';
import { KitchenIcon, groupIconName, type KitchenIconName } from '@/components/kitchen/KitchenIcons';
import { KitchenDateNav, KitchenRecapList } from '@/components/kitchen/KitchenParts';
import { ThemedText } from '@/components/themed-text';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SelectModalPicker } from '@/components/ui/SelectModalPicker';
import { useThemeContext } from '@/context/ThemeContext';
import { useDrivers, useSetDayDriver } from '@/features/delivery/useDelivery';
import { useCancelKitchenRelease, useKitchenValidation, useReleaseKitchen } from '@/features/kitchen/useKitchen';
import { useGetMenuCategories } from '@/features/menu/useMenu';
import { addDaysKey, formatTime, shortOrderNumber } from '@/features/order/adminBoardUtils';
import { toDateKey } from '@/features/order/dateUtils';
import { formatDateTime, formatLongDate, toneColors } from '@/features/order/orderStatus';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import type { KitchenIssue } from '@/types/kitchen';
import { confirmAction, showAlert } from '@/utils/alert';

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};
const ZONE_DRIVER = '__ZONE__';
/** Keterangan dari server untuk kiriman yang alamatnya belum masuk zona mana pun. */
const NO_ZONE = 'Belum ada zona';
const ISSUE_PREVIEW = 8;
const TICK_MS = 30_000;

/** Sisa waktu yang mudah dibaca: "3 jam 20 menit", "45 menit", "kurang dari 1 menit". */
function formatRemaining(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'kurang dari 1 menit';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return hours > 0 ? `${days} hari ${hours} jam` : `${days} hari`;
  if (hours > 0) return mins > 0 ? `${hours} jam ${mins} menit` : `${hours} jam`;
  return `${mins} menit`;
}

type CheckState = 'ok' | 'wait' | 'warn';

/**
 * Validasi Dapur (admin, H-1): periksa pesanan satu tanggal kirim setelah cutoff + batas waktu bayar, lalu rilis
 * ke dapur. Dapur hanya melihat tanggal yang sudah dirilis.
 */
export default function KitchenValidationScreen() {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  const [date, setDate] = useState(() => addDaysKey(toDateKey(new Date()), 1));
  const [driverIds, setDriverIds] = useState<string[] | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [detail, setDetail] = useState<{ orderId: string; dayId: string | null } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const router = useRouter();

  const { data, isPending, isError, error, refetch, isFetching } = useKitchenValidation(date);
  const { data: categories } = useGetMenuCategories();
  const release = useReleaseKitchen();
  const cancelRelease = useCancelKitchenRelease();
  const setDayDriver = useSetDayDriver();
  const drivers = useDrivers(driverIds != null);

  // Jam berjalan untuk hitung mundur cutoff & batas bayar
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // Begitu cutoff / batas bayar lewat, muat ulang agar tombol Rilis langsung aktif tanpa menunggu refresh menit berikutnya
  const cutoffMs = data ? Date.parse(data.cutoffAt) : NaN;
  const paymentClosesMs = data ? Date.parse(data.paymentClosesAt) : NaN;
  const cutoffDue = !!data && !data.cutoffPassed && now >= cutoffMs;
  const paymentDue = !!data && data.awaitingPayment.length > 0 && now >= paymentClosesMs;
  useEffect(() => {
    if (cutoffDue || paymentDue) void refetch();
  }, [cutoffDue, paymentDue, now, refetch]);

  const muted = { color: theme.textSecondary };
  const strong = { color: theme.text };
  const card = [styles.card, { backgroundColor: theme.card, borderColor: theme.border }];

  const doRelease = async () => {
    if (!data) return;
    const warnings = [
      data.needsDriver.length > 0 ? `${data.needsDriver.length} kiriman belum punya driver` : null,
      data.paymentReview.length > 0 ? `${data.paymentReview.length} pembayaran perlu ditinjau` : null,
    ].filter(Boolean);
    const ok = await confirmAction(
      data.release ? 'Rilis Ulang ke Dapur?' : 'Rilis ke Dapur?',
      [
        `${data.packages} paket · ${data.portions} porsi untuk ${formatLongDate(date)}.`,
        warnings.length > 0 ? `Masih ada: ${warnings.join(', ')}.` : 'Semua pemeriksaan sudah beres.',
      ].join('\n'),
      { confirmText: 'Rilis', tone: warnings.length > 0 ? 'warning' : 'info' }
    );
    if (!ok) return;
    release.mutate(
      { date },
      {
        onSuccess: () => showAlert('Dirilis ke Dapur', `Dapur sudah bisa melihat daftar ${formatLongDate(date)}.`, { tone: 'success' }),
        onError: (e) => showAlert('Gagal Merilis', getApiErrorMessage(e, 'Daftar tidak dapat dirilis.'), { tone: 'error' }),
      }
    );
  };

  const doCancelRelease = async () => {
    const ok = await confirmAction(
      'Batalkan Rilis?',
      'Dapur tidak lagi melihat daftar tanggal ini sampai dirilis ulang. Paket yang sudah ditandai siap tetap siap.',
      { confirmText: 'Batalkan rilis' }
    );
    if (!ok) return;
    cancelRelease.mutate(
      { date },
      { onError: (e) => showAlert('Gagal Membatalkan', getApiErrorMessage(e, 'Rilis tidak dapat dibatalkan.'), { tone: 'error' }) }
    );
  };

  const assignDriver = (driverUserId: string | null) => {
    if (!driverIds) return;
    const ids = driverIds;
    setDriverIds(null);
    setDayDriver.mutate(
      { orderDayIds: ids, driverUserId, reason: null },
      { onError: (e) => showAlert('Gagal Mengatur Driver', getApiErrorMessage(e, 'Driver tidak dapat diatur.'), { tone: 'error' }) }
    );
  };

  const checkIcon = (state: CheckState): KitchenIconName => (state === 'ok' ? 'checkCircle' : state === 'wait' ? 'clock' : 'alert');
  const checkColor = (state: CheckState) =>
    state === 'ok' ? toneColors('success', isDark).text : state === 'wait' ? theme.textSecondary : toneColors('warning', isDark).text;

  /** Daftar pesanan bermasalah: tiap baris membuka detail pesanan; lebih dari 8 bisa dibuka semua. */
  const issueList = (key: string, issues: KitchenIssue[]) => {
    const open = expanded[key] ?? false;
    const shown = open ? issues : issues.slice(0, ISSUE_PREVIEW);
    const hidden = issues.length - shown.length;
    return (
      <View style={styles.issueList}>
        {shown.map((i) => (
          <Pressable
            key={`${i.orderId}-${i.orderDayId ?? ''}`}
            onPress={() => setDetail({ orderId: i.orderId, dayId: i.orderDayId })}
            style={[styles.issueRow, clickable]}
            accessibilityRole="link"
            accessibilityLabel={`Buka pesanan ${i.orderNumber}`}
          >
            <ThemedText style={[styles.issueNo, { color: theme.primary }]}>{shortOrderNumber(i.orderNumber)}</ThemedText>
            <ThemedText style={[styles.issue, strong, styles.flex]} numberOfLines={1}>
              {i.name}
              {i.detail ? <ThemedText style={[styles.issue, muted]}>{` · ${i.detail}`}</ThemedText> : null}
            </ThemedText>
            <KitchenIcon name="chevronRight" color={theme.textSecondary} size={16} />
          </Pressable>
        ))}
        {issues.length > ISSUE_PREVIEW ? (
          <Pressable onPress={() => setExpanded((prev) => ({ ...prev, [key]: !open }))} style={[styles.moreBtn, clickable]} accessibilityRole="button">
            <ThemedText style={[styles.moreText, { color: theme.primary }]}>{open ? 'Tampilkan lebih sedikit' : `+${hidden} lainnya`}</ThemedText>
          </Pressable>
        ) : null}
      </View>
    );
  };

  const renderBody = () => {
    if (isPending) return <ActivityIndicator style={styles.loader} color={theme.primary} />;
    if (isError || !data) {
      return (
        <Pressable onPress={() => refetch()} style={card}>
          <ThemedText style={muted}>{getApiErrorMessage(error, 'Data validasi tidak dapat dimuat.')} Ketuk untuk coba lagi.</ThemedText>
        </Pressable>
      );
    }

    const noZoneCount = data.needsDriver.filter((i) => i.detail === NO_ZONE).length;

    const checks: { key: string; state: CheckState; title: string; blocking: boolean; body?: React.ReactNode }[] = [
      {
        key: 'cutoff',
        state: data.cutoffPassed ? 'ok' : 'wait',
        blocking: true,
        title: data.cutoffPassed || now >= cutoffMs
          ? `Cutoff ${formatDateTime(data.cutoffAt)} sudah lewat`
          : `Cutoff dalam ${formatRemaining(cutoffMs - now)} (${formatDateTime(data.cutoffAt)}): pesanan masih bisa masuk`,
      },
      {
        key: 'awaiting',
        state: data.awaitingPayment.length === 0 ? 'ok' : 'wait',
        blocking: true,
        title:
          data.awaitingPayment.length === 0
            ? 'Tidak ada pesanan yang menunggu pembayaran'
            : `${data.awaitingPayment.length} pesanan masih menunggu pembayaran (paling lambat ${formatTime(data.paymentClosesAt)}${now < paymentClosesMs ? `, ${formatRemaining(paymentClosesMs - now)} lagi` : ''})`,
        body: data.awaitingPayment.length > 0 ? (
          <>
            {issueList('awaiting', data.awaitingPayment)}
            <ThemedText style={[styles.issue, muted]}>Yang tidak dibayar akan kedaluwarsa otomatis.</ThemedText>
          </>
        ) : undefined,
      },
      {
        key: 'driver',
        state: data.needsDriver.length === 0 ? 'ok' : 'warn',
        blocking: false,
        title: data.needsDriver.length === 0 ? 'Semua Pesan Antar sudah punya driver' : `${data.needsDriver.length} kiriman belum punya driver`,
        body: data.needsDriver.length > 0 ? (
          <>
            {issueList('driver', data.needsDriver)}
            <View style={styles.actionRow}>
              <Pressable
                onPress={() => setDriverIds(data.needsDriver.map((i) => i.orderDayId).filter((x): x is string => !!x))}
                style={[styles.smallBtn, clickable, { backgroundColor: theme.primary }]}
                accessibilityRole="button"
              >
                <ThemedText style={styles.smallBtnText}>Atur driver ({data.needsDriver.length})</ThemedText>
              </Pressable>
              {noZoneCount > 0 ? (
                <Pressable
                  onPress={() => router.push('/admin/delivery-areas')}
                  style={[styles.smallOutlineBtn, clickable, { borderColor: theme.primary }]}
                  accessibilityRole="link"
                >
                  <ThemedText style={[styles.smallOutlineText, { color: theme.primary }]}>Atur wilayah zona</ThemedText>
                </Pressable>
              ) : null}
            </View>
            {noZoneCount > 0 ? (
              <ThemedText style={[styles.issue, muted]}>
                {noZoneCount} alamat belum masuk zona mana pun. Tambahkan wilayahnya ke zona agar driver zona terpasang otomatis, atau atur driver manual.
              </ThemedText>
            ) : null}
          </>
        ) : undefined,
      },
      {
        key: 'review',
        state: data.paymentReview.length === 0 ? 'ok' : 'warn',
        blocking: false,
        title: data.paymentReview.length === 0 ? 'Tidak ada pembayaran yang perlu ditinjau' : `${data.paymentReview.length} pembayaran perlu ditinjau`,
        body: data.paymentReview.length > 0 ? (
          <>
            {issueList('review', data.paymentReview)}
            <ThemedText style={[styles.issue, muted]}>Cocokkan di dashboard Midtrans, lihat detailnya di menu Pesanan.</ThemedText>
          </>
        ) : undefined,
      },
    ];

    const relTone = toneColors(data.release ? 'success' : 'neutral', isDark);
    const busy = release.isPending || cancelRelease.isPending;

    return (
      <>
        {/* Status rilis */}
        <View style={[styles.banner, { backgroundColor: data.release ? relTone.bg : theme.backgroundElement }]}>
          <View style={styles.flex}>
            <View style={styles.iconRow}>
              <KitchenIcon name={data.release ? 'checkCircle' : 'lock'} color={data.release ? relTone.text : theme.text} size={20} />
              <ThemedText style={[styles.bannerTitle, { color: data.release ? relTone.text : theme.text }]}>
                {data.release ? 'Sudah dirilis ke dapur' : 'Belum dirilis ke dapur'}
              </ThemedText>
            </View>
            <ThemedText style={[styles.small, { color: data.release ? relTone.text : theme.textSecondary }]}>
              {data.release
                ? `${formatDateTime(data.release.releasedAt)}${data.release.releasedByName ? ` oleh ${data.release.releasedByName}` : ''} · ${data.release.dayCount} paket, ${data.release.portions} porsi`
                : 'Dapur belum bisa melihat daftar tanggal ini.'}
            </ThemedText>
          </View>
          {data.release ? (
            <Pressable onPress={doCancelRelease} disabled={busy} style={[styles.outlineBtn, clickable, { borderColor: theme.danger }]} accessibilityRole="button">
              <ThemedText style={[styles.outlineBtnText, { color: theme.danger }]}>Batalkan rilis</ThemedText>
            </Pressable>
          ) : null}
        </View>

        {/* Ceklis */}
        <View style={card}>
          <ThemedText style={[styles.cardTitle, strong]}>Pemeriksaan</ThemedText>
          {checks.map((c) => (
            <View key={c.key} style={styles.check}>
              <View style={styles.checkIcon}>
                <KitchenIcon name={checkIcon(c.state)} color={checkColor(c.state)} size={20} />
              </View>
              <View style={styles.flex}>
                <ThemedText style={[styles.checkTitle, strong]}>
                  {c.title}
                  {c.state !== 'ok' ? (
                    <ThemedText style={[styles.tag, { color: checkColor(c.state) }]}>{c.blocking ? '  · wajib beres' : '  · peringatan'}</ThemedText>
                  ) : null}
                </ThemedText>
                {c.body}
              </View>
            </View>
          ))}
        </View>

        {/* Ringkasan per kelompok */}
        <View style={card}>
          <View style={styles.cardHead}>
            <ThemedText style={[styles.cardTitle, strong]}>Per outlet & zona</ThemedText>
            <ThemedText style={[styles.small, muted]}>{data.packages} paket · {data.portions} porsi</ThemedText>
          </View>
          {data.groups.length === 0 ? (
            <ThemedText style={[styles.small, muted]}>Belum ada pesanan yang dibayar untuk tanggal ini.</ThemedText>
          ) : (
            data.groups.map((g) => (
              <View key={g.key} style={[styles.groupRow, { borderTopColor: theme.border }]}>
                <KitchenIcon name={groupIconName(g.kind)} color={theme.textSecondary} size={22} />
                <View style={styles.flex}>
                  <ThemedText style={[styles.groupName, strong]}>{g.name}</ThemedText>
                  {g.subtitle ? <ThemedText style={[styles.small, muted]}>{g.subtitle}</ThemedText> : null}
                </View>
                <ThemedText style={[styles.groupCount, strong]}>{g.packages} paket · {g.portions} porsi</ThemedText>
              </View>
            ))
          )}
        </View>

        {/* Rekap masak */}
        <View style={card}>
          <View style={styles.iconRow}>
            <KitchenIcon name="pot" color={theme.text} size={20} />
            <ThemedText style={[styles.cardTitle, strong]}>Rekap masak</ThemedText>
          </View>
          <KitchenRecapList recap={data.recap} categories={categories} />
        </View>

        {/* Rilis */}
        <View style={styles.releaseBar}>
          {data.blockers.length > 0 ? (
            <ThemedText style={[styles.small, muted, styles.flex]}>{data.blockers.join(' ')}</ThemedText>
          ) : (
            <View style={styles.flex} />
          )}
          <Pressable
            onPress={doRelease}
            disabled={!data.canRelease || busy}
            style={[styles.releaseBtn, clickable, { backgroundColor: theme.primary }, (!data.canRelease || busy) && styles.disabled]}
            accessibilityRole="button"
          >
            {release.isPending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <ThemedText style={styles.releaseBtnText}>{data.release ? 'Rilis ulang ke dapur' : 'Rilis ke dapur'}</ThemedText>
            )}
          </Pressable>
        </View>
      </>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Validasi Dapur" subtitle="Periksa pesanan H-1 lalu rilis ke dapur" fallbackHref="/admin" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <KitchenDateNav date={date} onChange={setDate} />
        {isFetching && !isPending ? <ThemedText style={[styles.small, muted]}>Memperbarui…</ThemedText> : null}
        {renderBody()}
      </ScrollView>

      {detail ? (
        <OrderDetailPanel
          orderId={detail.orderId}
          focusDayId={detail.dayId}
          canManage={false}
          canAdvance={false}
          busyDayId={null}
          onClose={() => setDetail(null)}
          onAdvanceDay={() => {}}
          onAssignDriver={(ids) => setDriverIds(ids)}
          onCancelDay={() => {}}
          onCancelOrder={() => {}}
          onMarkRefund={() => {}}
        />
      ) : null}

      <SelectModalPicker
        visible={driverIds != null}
        title={driverIds && driverIds.length > 1 ? `Driver untuk ${driverIds.length} kiriman` : 'Pilih driver'}
        isLoading={drivers.isPending}
        items={[
          { value: ZONE_DRIVER, label: 'Ikuti zona', subtitle: 'Hapus penugasan manual, kembali ke driver zona' },
          ...(drivers.data ?? []).map((d) => ({
            value: d.userId,
            label: d.fullName,
            subtitle: d.zones.length > 0 ? `Zona: ${d.zones.join(', ')}` : 'Belum memegang zona',
          })),
        ]}
        onSelect={(item) => assignDriver(item.value === ZONE_DRIVER ? null : item.value)}
        onClose={() => setDriverIds(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 40, maxWidth: 900, width: '100%', alignSelf: 'center' },
  flex: { flex: 1 },
  loader: { marginTop: 40 },
  small: { fontSize: 13 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, padding: 14 },
  bannerTitle: { fontSize: 15, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  check: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  checkIcon: { width: 22, alignItems: 'center', paddingTop: 1 },
  checkTitle: { fontSize: 15, fontWeight: '600' },
  tag: { fontSize: 13, fontWeight: '700' },
  issueList: { marginTop: 6, gap: 2 },
  issueRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 8 },
  issueNo: { fontSize: 13, fontWeight: '700', minWidth: 64 },
  issue: { fontSize: 13, marginTop: 3 },
  moreBtn: { alignSelf: 'flex-start', paddingVertical: 6 },
  moreText: { fontSize: 13, fontWeight: '700' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' },
  smallBtn: { borderRadius: 9, paddingHorizontal: 14, height: 36, justifyContent: 'center' },
  smallBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  smallOutlineBtn: { borderWidth: 1.5, borderRadius: 9, paddingHorizontal: 14, height: 36, justifyContent: 'center' },
  smallOutlineText: { fontSize: 13, fontWeight: '700' },
  outlineBtn: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 14, height: 40, justifyContent: 'center' },
  outlineBtnText: { fontSize: 13, fontWeight: '700' },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  groupName: { fontSize: 15, fontWeight: '600' },
  groupCount: { fontSize: 14, fontWeight: '600' },
  releaseBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  releaseBtn: { borderRadius: 12, paddingHorizontal: 22, height: 48, minWidth: 180, alignItems: 'center', justifyContent: 'center' },
  releaseBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.45 },
});
