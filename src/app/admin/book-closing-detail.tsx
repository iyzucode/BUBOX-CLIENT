import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ClosingTotalsCard } from '@/components/admin-report/ClosingTotalsCard';
import { MenuSalesList } from '@/components/admin-report/MenuSalesList';
import { ReportMessage } from '@/components/admin-report/ReportMessage';
import { SalesTrendChart } from '@/components/admin-report/SalesTrendChart';
import { ReasonModal } from '@/components/order/ReasonModal';
import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { canViewProfit } from '@/features/auth/roles';
import { formatLongDateTime } from '@/features/order/orderStatus';
import { formatPeriod } from '@/features/report/salesReportUtils';
import { downloadBookClosing, useBookClosing, useReopenBook } from '@/features/report/useBookClosing';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import { useAuthStore } from '@/store/useAuthStore';
import { showAlert } from '@/utils/alert';

/** Satu tutup buku, seluruhnya dari data tersimpan: angka, tren, menu, Excel, dan pembatalan (khusus yang terakhir). */
export default function BookClosingDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const allowed = useAuthStore((s) => canViewProfit(s.user?.roles));
  const query = useBookClosing(id, allowed);
  const reopen = useReopenBook();
  const [reasonOpen, setReasonOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const closing = query.data?.closing;
  const muted = { color: theme.textSecondary };

  const runExport = async () => {
    if (!closing) return;
    setExporting(true);
    try {
      await downloadBookClosing(closing);
    } catch (error) {
      showAlert('Gagal Mengekspor', getApiErrorMessage(error, 'File Excel tidak dapat dibuat.'), { tone: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const runReopen = (reason: string) =>
    closing &&
    reopen.mutate(
      { id: closing.id, reason },
      {
        onSuccess: () => {
          setReasonOpen(false);
          showAlert('Tutup Buku Dibatalkan', `Periode ${formatPeriod(closing.dateFrom, closing.dateTo)} bisa ditutup lagi.`, { tone: 'success' });
        },
        onError: (error) => showAlert('Gagal Membatalkan', getApiErrorMessage(error, 'Tutup buku tidak dapat dibatalkan.'), { tone: 'error' }),
      }
    );

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Pressable onPress={() => router.navigate('/admin/book-closing')} style={[styles.back, clickable]} accessibilityRole="link">
            <AdminIcon name="chevronLeft" color={theme.textSecondary} size={14} />
            <ThemedText style={[styles.crumb, muted]}>TUTUP BUKU</ThemedText>
          </Pressable>
          <ThemedText style={[styles.title, { color: theme.text }]}>{closing ? formatPeriod(closing.dateFrom, closing.dateTo) : 'Tutup Buku'}</ThemedText>
          {closing ? (
            <ThemedText style={[styles.subtitle, muted]}>
              Ditutup {formatLongDateTime(closing.closedAt)} oleh {closing.closedByName}.{closing.note ? ` Catatan: ${closing.note}` : ''}
            </ThemedText>
          ) : null}
        </View>
        {closing?.canReopen ? (
          <Pressable onPress={() => setReasonOpen(true)} style={[styles.btn, clickable, { borderColor: theme.border, backgroundColor: theme.card }]} accessibilityRole="button">
            <ThemedText style={[styles.btnText, { color: theme.danger }]}>Batalkan tutup buku</ThemedText>
          </Pressable>
        ) : null}
        {closing ? (
          <Pressable
            onPress={runExport}
            disabled={exporting}
            style={[styles.btn, clickable, { borderColor: theme.border, backgroundColor: theme.card, opacity: exporting ? 0.6 : 1 }]}
            accessibilityRole="button"
          >
            {exporting ? <ActivityIndicator size="small" color={theme.primary} /> : <AdminIcon name="download" color={theme.text} size={16} />}
            <ThemedText style={[styles.btnText, { color: theme.text }]}>Ekspor Excel</ThemedText>
          </Pressable>
        ) : null}
      </View>

      {!allowed ? (
        <ReportMessage icon="lock" title="Tutup buku hanya untuk Owner dan Super Admin" />
      ) : query.isError || !id ? (
        <ReportMessage
          icon="alert"
          title="Tutup buku tidak dapat dimuat"
          detail={getApiErrorMessage(query.error, 'Tutup buku tidak ditemukan.')}
          onRetry={id ? () => query.refetch() : undefined}
        />
      ) : !query.data || !closing ? (
        <ActivityIndicator style={styles.loader} color={theme.primary} />
      ) : (
        <>
          {closing.reopenedAt ? (
            <View style={[styles.cancelled, { backgroundColor: theme.card, borderColor: theme.danger }]}>
              <AdminIcon name="alert" color={theme.danger} size={18} />
              <ThemedText style={[styles.cancelledText, { color: theme.text }]}>
                Dibatalkan {formatLongDateTime(closing.reopenedAt)} oleh {closing.reopenedByName}. Alasan: {closing.reopenReason}
              </ThemedText>
            </View>
          ) : null}
          <ClosingTotalsCard title="Hasil tutup buku" totals={closing.totals} />
          <SalesTrendChart daily={query.data.report.daily} />
          <MenuSalesList menus={query.data.report.menus} showProfit />
        </>
      )}

      <ReasonModal
        visible={reasonOpen}
        title="Batalkan tutup buku?"
        description="Periode ini kembali terbuka dan bisa ditutup lagi dengan angka terbaru. Data yang dibatalkan tetap ada di riwayat."
        placeholder="Alasan pembatalan…"
        confirmLabel="Batalkan"
        maxLength={300}
        isSubmitting={reopen.isPending}
        onCancel={() => setReasonOpen(false)}
        onSubmit={runReopen}
      />
    </ScrollView>
  );
}

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  scroll: { padding: 24, gap: 16, paddingBottom: 40, width: '100%', maxWidth: 1400, alignSelf: 'center' },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  crumb: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  title: { fontSize: 26, fontWeight: '700', marginTop: 6 },
  subtitle: { fontSize: 13, marginTop: 2 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, height: 40 },
  btnText: { fontSize: 14, fontWeight: '600' },
  loader: { marginVertical: 60 },
  cancelled: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 14 },
  cancelledText: { flex: 1, fontSize: 14 },
});
