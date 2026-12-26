import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleProp, StyleSheet, TextInput, View, ViewStyle } from 'react-native';

import { DateField } from '@/components/admin-orders/BoardTopBar';
import { ReportCard } from '@/components/admin-report/ReportCard';
import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { formatRupiah } from '@/features/order/orderStatus';
import { formatPeriod, formatSignedRupiah } from '@/features/report/salesReportUtils';
import { useCloseBook } from '@/features/report/useBookClosing';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import type { BookClosingDraft } from '@/types/bookClosing';
import { confirmAction, showAlert } from '@/utils/alert';

interface CloseBookFormProps {
  draft: BookClosingDraft;
  /** true = angka untuk tanggal yang baru dipilih masih dimuat. */
  loading: boolean;
  onDateToChange: (dateTo: string) => void;
  onClosed: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Pilih tanggal akhir, periksa hal yang perlu dibereskan, lalu tutup buku. */
export const CloseBookForm: React.FC<CloseBookFormProps> = ({ draft, loading, onDateToChange, onClosed, style }) => {
  const theme = useTheme();
  const router = useRouter();
  const closeBook = useCloseBook(onClosed);
  const [dateText, setDateText] = useState(draft.dateTo);
  const [note, setNote] = useState('');

  const { dateFrom, maxDateTo, menusWithoutCost, paymentsToReview, report, totals } = draft;
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(dateText) && dateText >= dateFrom && dateText <= maxDateTo;
  const ready = dateValid && dateText === draft.dateTo && !loading && menusWithoutCost.length === 0 && !closeBook.isPending;

  const changeDate = (value: string) => {
    setDateText(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(value) && value >= dateFrom && value <= maxDateTo) onDateToChange(value);
  };

  const submit = async () => {
    const period = formatPeriod(dateFrom, draft.dateTo);
    const agreed = await confirmAction(
      `Tutup buku ${period}?`,
      `Laba kotor ${formatSignedRupiah(totals.result.grossProfit ?? 0)} akan disimpan dan tidak berubah lagi. Hanya tutup buku terakhir yang bisa dibatalkan.`,
      { confirmText: 'Tutup buku', tone: 'info' }
    );
    if (!agreed) return;
    // mutateAsync: form ini diganti form periode berikutnya sebelum callback mutate sempat jalan
    try {
      await closeBook.mutateAsync({
        dateFrom,
        dateTo: draft.dateTo,
        expectedNetSales: totals.result.netSales,
        expectedGrossProfit: totals.result.grossProfit ?? 0,
        note: note.trim() || undefined,
      });
      showAlert('Buku Ditutup', `Hasil ${period} sudah tersimpan di riwayat.`, { tone: 'success' });
    } catch (error) {
      showAlert('Buku Belum Ditutup', getApiErrorMessage(error, 'Tutup buku gagal disimpan.'), { tone: 'error' });
    }
  };

  const warnings = [
    report.pendingRefundDays > 0
      ? `${report.pendingRefundDays} hari kirim menunggu refund, perkiraan ${formatRupiah(report.pendingRefundAmount)}. Bila ditandai nanti, refund masuk ke periode berikutnya.`
      : null,
    paymentsToReview > 0 ? `${paymentsToReview} pembayaran masih perlu ditinjau dan tidak terhitung sebagai penjualan.` : null,
  ].filter((w): w is string => !!w);
  const inputColors = { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement };

  return (
    <ReportCard style={style} title="Tutup buku" subtitle="Tanggal awal mengikuti tutup buku terakhir. Tanggal akhir paling lambat kemarin.">
      <View style={styles.dates}>
        <View style={styles.from}>
          <ThemedText style={[styles.caption, { color: theme.textSecondary }]}>MULAI</ThemedText>
          <ThemedText style={[styles.fromText, { color: theme.text }]}>{formatPeriod(dateFrom, dateFrom)}</ThemedText>
        </View>
        <DateField label="SAMPAI" value={dateText} onChange={changeDate} min={dateFrom} max={maxDateTo} />
      </View>
      {!dateValid ? (
        <ThemedText style={[styles.small, { color: theme.danger }]}>
          Pilih tanggal antara {formatPeriod(dateFrom, dateFrom)} dan {formatPeriod(maxDateTo, maxDateTo)}.
        </ThemedText>
      ) : null}

      {menusWithoutCost.length > 0 ? (
        <View style={[styles.note, { backgroundColor: theme.backgroundElement }]}>
          <AdminIcon name="alert" color={theme.danger} size={16} />
          <View style={styles.flex}>
            <ThemedText style={[styles.small, { color: theme.text }]}>
              <ThemedText style={[styles.small, styles.bold]}>Isi HPP dulu.</ThemedText> {report.portionsWithoutCost?.toLocaleString('id-ID')} porsi terjual belum punya HPP: {menusWithoutCost.join(', ')}.
            </ThemedText>
            <Pressable onPress={() => router.push('/admin/menu-costs')} style={clickable} accessibilityRole="link">
              <ThemedText style={[styles.small, styles.bold, { color: theme.primary }]}>Isi HPP menu</ThemedText>
            </Pressable>
          </View>
        </View>
      ) : null}
      {warnings.map((w) => (
        <View key={w} style={[styles.note, { backgroundColor: theme.backgroundElement }]}>
          <AdminIcon name="note" color={theme.textSecondary} size={16} />
          <ThemedText style={[styles.small, styles.flex, { color: theme.text }]}>{w}</ThemedText>
        </View>
      ))}

      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Catatan (opsional)"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Catatan tutup buku"
        maxLength={300}
        multiline
        style={[styles.input, inputColors]}
      />
      <Pressable
        onPress={submit}
        disabled={!ready}
        style={[styles.button, clickable, { backgroundColor: theme.primary, opacity: ready ? 1 : 0.5 }]}
        accessibilityRole="button"
      >
        {closeBook.isPending || loading ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
        <ThemedText style={styles.buttonText}>Tutup buku</ThemedText>
      </Pressable>
    </ReportCard>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dates: { flexDirection: 'row', gap: 12 },
  from: { flex: 1, gap: 4 },
  caption: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  fromText: { fontSize: 14, fontWeight: '600', paddingVertical: 8 },
  small: { fontSize: 13, lineHeight: 19 },
  bold: { fontWeight: '700' },
  note: { flexDirection: 'row', gap: 8, borderRadius: 8, padding: 10 },
  input: { minHeight: 64, borderWidth: 1, borderRadius: 10, padding: 10, fontSize: 14, textAlignVertical: 'top' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 10, height: 42 },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
