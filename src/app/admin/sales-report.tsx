import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { GrossProfitCard } from '@/components/admin-report/GrossProfitCard';
import { MenuSalesList } from '@/components/admin-report/MenuSalesList';
import { MoneyBreakdown } from '@/components/admin-report/MoneyBreakdown';
import { ReportFilters } from '@/components/admin-report/ReportFilters';
import { SalesKpis } from '@/components/admin-report/SalesKpis';
import { SalesTrendChart } from '@/components/admin-report/SalesTrendChart';
import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { canViewSalesReport } from '@/features/auth/roles';
import { toDateKey } from '@/features/order/dateUtils';
import { formatDateRange } from '@/features/order/orderStatus';
import { periodPresets } from '@/features/report/salesReportUtils';
import { downloadSalesReport, useSalesReport } from '@/features/report/useSalesReport';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import { useAuthStore } from '@/store/useAuthStore';
import type { FulfillmentType } from '@/types/order';
import { showAlert } from '@/utils/alert';

/** Laporan Penjualan (Admin, Super Admin, Owner): angka utama, tren, menu terlaris, rincian uang masuk, Excel. Laba hanya untuk Owner & Super Admin. */
export default function SalesReportScreen() {
  const theme = useTheme();
  const allowed = useAuthStore((s) => canViewSalesReport(s.user?.roles));
  const today = toDateKey(new Date());
  const [range, setRange] = useState(() => {
    const { from, to } = periodPresets(today).find((p) => p.key === 'last30')!;
    return { from, to };
  });
  const [fulfillment, setFulfillment] = useState<FulfillmentType | undefined>(undefined);
  const [exporting, setExporting] = useState(false);
  const params = { dateFrom: range.from, dateTo: range.to, fulfillment };
  const report = useSalesReport(params, allowed);

  const runExport = async () => {
    setExporting(true);
    try {
      await downloadSalesReport(params);
    } catch (error) {
      showAlert('Gagal Mengekspor', getApiErrorMessage(error, 'File Excel tidak dapat dibuat.'), { tone: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const data = report.data;
  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.scroll}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <ThemedText style={[styles.crumb, { color: theme.textSecondary }]}>LAPORAN  /  PENJUALAN</ThemedText>
          <ThemedText style={[styles.title, { color: theme.text }]}>Laporan Penjualan</ThemedText>
          <ThemedText style={[styles.subtitle, { color: theme.textSecondary }]}>
            {data ? `Dibandingkan dengan periode sebelumnya, ${formatDateRange(data.previousFrom, data.previousTo)}.` : 'Uang masuk, tren, dan menu terlaris.'}
          </ThemedText>
        </View>
        {allowed ? (
          <Pressable
            onPress={runExport}
            disabled={exporting || !data}
            style={[styles.exportBtn, clickable, { borderColor: theme.border, backgroundColor: theme.card, opacity: exporting || !data ? 0.6 : 1 }]}
            accessibilityRole="button"
          >
            {exporting ? <ActivityIndicator size="small" color={theme.primary} /> : <AdminIcon name="download" color={theme.text} size={16} />}
            <ThemedText style={[styles.exportText, { color: theme.text }]}>Ekspor Excel</ThemedText>
          </Pressable>
        ) : null}
      </View>

      {!allowed ? (
        <View style={[styles.message, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <AdminIcon name="lock" color={theme.textSecondary} size={26} />
          <ThemedText style={[styles.messageTitle, { color: theme.text }]}>Laporan ini hanya untuk Admin dan Owner</ThemedText>
        </View>
      ) : (
        <>
          <ReportFilters
            today={today}
            from={range.from}
            to={range.to}
            onRangeChange={(from, to) => setRange({ from, to })}
            fulfillment={fulfillment}
            onFulfillmentChange={setFulfillment}
          />
          {report.isError ? (
            <View style={[styles.message, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <AdminIcon name="alert" color={theme.danger} size={26} />
              <ThemedText style={[styles.messageTitle, { color: theme.text }]}>Laporan tidak dapat dimuat</ThemedText>
              <ThemedText style={[styles.subtitle, { color: theme.textSecondary }]}>{getApiErrorMessage(report.error, 'Periksa koneksi ke server.')}</ThemedText>
              <Pressable onPress={() => report.refetch()} style={[styles.exportBtn, clickable, { borderColor: theme.primary }]} accessibilityRole="button">
                <ThemedText style={[styles.exportText, { color: theme.primary }]}>Coba lagi</ThemedText>
              </Pressable>
            </View>
          ) : !data ? (
            <ActivityIndicator style={styles.loader} color={theme.primary} />
          ) : (
            // Data periode lama tetap tampil (redup) selama periode baru dimuat
            <View style={[styles.body, report.isPlaceholderData && styles.stale]}>
              <SalesKpis report={data} />
              <SalesTrendChart daily={data.daily} />
              <View style={styles.columns}>
                <MenuSalesList menus={data.menus} showProfit={data.current.grossProfit !== null} style={styles.menus} />
                <View style={styles.money}>
                  <GrossProfitCard report={data} />
                  <MoneyBreakdown report={data} />
                </View>
              </View>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  scroll: { padding: 24, gap: 16, paddingBottom: 40, width: '100%', maxWidth: 1400, alignSelf: 'center' },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' },
  crumb: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  title: { fontSize: 26, fontWeight: '700', marginTop: 6 },
  subtitle: { fontSize: 13, marginTop: 2 },
  exportBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, height: 40 },
  exportText: { fontSize: 14, fontWeight: '600' },
  body: { gap: 16 },
  stale: { opacity: 0.55 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' },
  menus: { flexGrow: 3, flexBasis: 560 },
  money: { flexGrow: 1, flexBasis: 320, gap: 16 },
  loader: { marginVertical: 60 },
  message: { borderWidth: 1, borderRadius: 12, padding: 40, alignItems: 'center', gap: 8 },
  messageTitle: { fontSize: 16, fontWeight: '700' },
});
