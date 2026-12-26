import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { CloseBookForm } from '@/components/admin-report/CloseBookForm';
import { ClosingHistory } from '@/components/admin-report/ClosingHistory';
import { ClosingTotalsCard } from '@/components/admin-report/ClosingTotalsCard';
import { ReportMessage } from '@/components/admin-report/ReportMessage';
import { ThemedText } from '@/components/themed-text';
import { canViewProfit } from '@/features/auth/roles';
import { formatPeriod } from '@/features/report/salesReportUtils';
import { useBookClosingPreview, useBookClosings } from '@/features/report/useBookClosing';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import { useAuthStore } from '@/store/useAuthStore';

/** Tutup Buku (Owner & Super Admin): pratinjau periode berikutnya, tutup, dan riwayatnya. */
export default function BookClosingScreen() {
  const theme = useTheme();
  const allowed = useAuthStore((s) => canViewProfit(s.user?.roles));
  // undefined = pilihan server (akhir bulan, paling lambat kemarin)
  const [dateTo, setDateTo] = useState<string | undefined>(undefined);
  const preview = useBookClosingPreview(dateTo, allowed);
  const closings = useBookClosings(allowed);
  const error = preview.error ?? closings.error;
  const draft = preview.data?.draft;

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View>
        <ThemedText style={[styles.crumb, { color: theme.textSecondary }]}>LAPORAN  /  TUTUP BUKU</ThemedText>
        <ThemedText style={[styles.title, { color: theme.text }]}>Tutup Buku</ThemedText>
        <ThemedText style={[styles.subtitle, { color: theme.textSecondary }]}>
          Simpan hasil satu periode. Perubahan HPP, menu, atau pesanan sesudahnya tidak mengubah angkanya.
        </ThemedText>
      </View>

      {!allowed ? (
        <ReportMessage icon="lock" title="Tutup buku hanya untuk Owner dan Super Admin" />
      ) : error ? (
        <ReportMessage
          icon="alert"
          title="Tutup buku tidak dapat dimuat"
          detail={getApiErrorMessage(error, 'Periksa koneksi ke server.')}
          onRetry={() => {
            // Tanggal pilihan bisa sudah ditutup dari perangkat lain
            setDateTo(undefined);
            preview.refetch();
            closings.refetch();
          }}
        />
      ) : !preview.data || !closings.data ? (
        <ActivityIndicator style={styles.loader} color={theme.primary} />
      ) : (
        <>
          {draft ? (
            <View style={styles.columns}>
              <ClosingTotalsCard
                title={formatPeriod(draft.dateFrom, draft.dateTo)}
                totals={draft.totals}
                style={[styles.totals, preview.isPlaceholderData && styles.stale]}
              />
              {/* Form dimulai ulang untuk periode berikutnya setelah buku ditutup */}
              <CloseBookForm
                key={draft.dateFrom}
                draft={draft}
                loading={preview.isPlaceholderData}
                onDateToChange={setDateTo}
                onClosed={() => setDateTo(undefined)}
                style={styles.form}
              />
            </View>
          ) : (
            <ReportMessage icon="checkCircle" title={preview.data.unavailableReason ?? 'Belum ada yang bisa ditutup.'} />
          )}
          <ClosingHistory closings={closings.data} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 24, gap: 16, paddingBottom: 40, width: '100%', maxWidth: 1400, alignSelf: 'center' },
  crumb: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  title: { fontSize: 26, fontWeight: '700', marginTop: 6 },
  subtitle: { fontSize: 13, marginTop: 2 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' },
  totals: { flexGrow: 3, flexBasis: 560 },
  form: { flexGrow: 1, flexBasis: 320 },
  stale: { opacity: 0.55 },
  loader: { marginVertical: 60 },
});
