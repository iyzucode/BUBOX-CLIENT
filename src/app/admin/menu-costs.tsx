import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { canViewProfit } from '@/features/auth/roles';
import { formatRupiah } from '@/features/order/orderStatus';
import { formatMargin, formatSignedRupiah } from '@/features/report/salesReportUtils';
import { useMenuCosts, useUpdateMenuCosts } from '@/features/report/useMenuCosts';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import { useAuthStore } from '@/store/useAuthStore';
import type { MenuCost } from '@/types/menuCost';
import { showAlert } from '@/utils/alert';

const toCost = (digits: string) => (digits === '' ? null : Number(digits));

/** HPP per porsi tiap menu (Owner & Super Admin), diisi sekaligus dalam satu tabel. */
export default function MenuCostsScreen() {
  const theme = useTheme();
  const allowed = useAuthStore((s) => canViewProfit(s.user?.roles));
  const query = useMenuCosts(allowed);
  const save = useUpdateMenuCosts();
  // Hanya isian yang disentuh; baris lain mengikuti data server
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [onlyMissing, setOnlyMissing] = useState(false);

  const menus = query.data ?? [];
  const costOf = (m: MenuCost) => (m.menuId in drafts ? toCost(drafts[m.menuId]) : m.cost);
  const changes = menus.filter((m) => costOf(m) !== m.cost).map((m) => ({ menuId: m.menuId, cost: costOf(m) }));
  // Menurut data tersimpan, agar baris tidak hilang saat sedang diketik
  const missing = menus.filter((m) => m.cost === null);
  const shown = onlyMissing && missing.length > 0 ? missing : menus;

  const submit = () =>
    save.mutate(changes, {
      onSuccess: () => setDrafts({}),
      onError: (error) => showAlert('Gagal Menyimpan HPP', getApiErrorMessage(error, 'HPP tidak dapat disimpan.'), { tone: 'error' }),
    });

  const muted = { color: theme.textSecondary };
  const strong = { color: theme.text };
  const card = { backgroundColor: theme.card, borderColor: theme.border };

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={styles.flex}>
          <ThemedText style={[styles.crumb, muted]}>LAPORAN  /  HPP MENU</ThemedText>
          <ThemedText style={[styles.title, strong]}>HPP Menu</ThemedText>
          <ThemedText style={[styles.subtitle, muted]}>
            Modal per porsi, termasuk bahan dan kemasan. Perubahan berlaku untuk pesanan baru.
          </ThemedText>
        </View>
        {allowed && query.data ? (
          <View style={styles.actions}>
            {missing.length > 0 ? (
              <Pressable
                onPress={() => setOnlyMissing((v) => !v)}
                style={[styles.btn, clickable, { borderColor: onlyMissing ? theme.primary : theme.border, backgroundColor: theme.card }]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: onlyMissing }}
              >
                <ThemedText style={[styles.btnText, { color: onlyMissing ? theme.primary : theme.text }]}>Belum diisi ({missing.length})</ThemedText>
              </Pressable>
            ) : null}
            <Pressable
              onPress={submit}
              disabled={changes.length === 0 || save.isPending}
              style={[styles.btn, clickable, { backgroundColor: theme.primary, borderColor: theme.primary, opacity: changes.length === 0 || save.isPending ? 0.5 : 1 }]}
              accessibilityRole="button"
            >
              {save.isPending ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
              <ThemedText style={[styles.btnText, { color: '#FFFFFF' }]}>
                {changes.length > 0 ? `Simpan ${changes.length} perubahan` : 'Simpan'}
              </ThemedText>
            </Pressable>
          </View>
        ) : null}
      </View>

      {!allowed ? (
        <View style={[styles.message, card]}>
          <AdminIcon name="lock" color={theme.textSecondary} size={26} />
          <ThemedText style={[styles.messageTitle, strong]}>HPP menu hanya untuk Owner dan Super Admin</ThemedText>
        </View>
      ) : query.isError ? (
        <View style={[styles.message, card]}>
          <AdminIcon name="alert" color={theme.danger} size={26} />
          <ThemedText style={[styles.messageTitle, strong]}>HPP menu tidak dapat dimuat</ThemedText>
          <ThemedText style={[styles.subtitle, muted]}>{getApiErrorMessage(query.error, 'Periksa koneksi ke server.')}</ThemedText>
          <Pressable onPress={() => query.refetch()} style={[styles.btn, clickable, { borderColor: theme.primary }]} accessibilityRole="button">
            <ThemedText style={[styles.btnText, { color: theme.primary }]}>Coba lagi</ThemedText>
          </Pressable>
        </View>
      ) : !query.data ? (
        <ActivityIndicator style={styles.loader} color={theme.primary} />
      ) : (
        <View style={[styles.table, card]}>
          <View style={[styles.row, styles.headRow, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText style={[styles.menuCol, styles.head, muted]}>Menu</ThemedText>
            <ThemedText style={[styles.numCol, styles.head, muted]}>Harga jual</ThemedText>
            <ThemedText style={[styles.costCol, styles.head, muted]}>HPP per porsi</ThemedText>
            <ThemedText style={[styles.numCol, styles.head, muted]}>Laba per porsi</ThemedText>
            <ThemedText style={[styles.marginCol, styles.head, muted]}>Margin</ThemedText>
          </View>
          {shown.map((m) => {
            const cost = costOf(m);
            const digits = m.menuId in drafts ? drafts[m.menuId] : m.cost === null ? '' : String(m.cost);
            const profit = cost === null ? null : m.price - cost;
            const profitColor = profit !== null && profit < 0 ? theme.danger : theme.text;
            return (
              <View key={m.menuId} style={[styles.row, { borderTopWidth: 1, borderTopColor: theme.border }]}>
                <View style={styles.menuCol}>
                  <ThemedText style={[styles.menu, strong]} numberOfLines={1}>{m.menuName}</ThemedText>
                  <ThemedText style={[styles.small, muted]}>{m.categoryName}{m.isActive ? '' : ' · tidak aktif'}</ThemedText>
                </View>
                <ThemedText style={[styles.numCol, styles.number, strong]}>{formatRupiah(m.price)}</ThemedText>
                <View style={styles.costCol}>
                  <View style={[styles.inputBox, { borderColor: cost !== m.cost ? theme.primary : theme.border, backgroundColor: theme.background }]}>
                    <ThemedText style={[styles.number, muted]}>Rp</ThemedText>
                    <TextInput
                      value={digits === '' ? '' : Number(digits).toLocaleString('id-ID')}
                      onChangeText={(text) => setDrafts((d) => ({ ...d, [m.menuId]: text.replace(/\D/g, '').slice(0, 7) }))}
                      placeholder="Belum diisi"
                      placeholderTextColor={theme.textSecondary}
                      inputMode="numeric"
                      editable={!save.isPending}
                      accessibilityLabel={`HPP ${m.menuName}`}
                      style={[styles.input, strong]}
                    />
                  </View>
                </View>
                <ThemedText style={[styles.numCol, styles.number, { color: profitColor }]}>{profit === null ? '–' : formatSignedRupiah(profit)}</ThemedText>
                <ThemedText style={[styles.marginCol, styles.number, { color: profitColor }]}>{profit === null ? '–' : formatMargin(profit, m.price)}</ThemedText>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  scroll: { padding: 24, gap: 16, paddingBottom: 40, width: '100%', maxWidth: 1100, alignSelf: 'center' },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' },
  crumb: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
  title: { fontSize: 26, fontWeight: '700', marginTop: 6 },
  subtitle: { fontSize: 13, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, height: 40 },
  btnText: { fontSize: 14, fontWeight: '600' },
  table: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 10 },
  headRow: { paddingVertical: 12 },
  head: { fontSize: 13, fontWeight: '600' },
  menuCol: { flex: 1, minWidth: 200 },
  numCol: { width: 130, textAlign: 'right' },
  costCol: { width: 180, textAlign: 'right' },
  marginCol: { width: 80, textAlign: 'right' },
  menu: { fontSize: 14, fontWeight: '600' },
  small: { fontSize: 12 },
  number: { fontSize: 14, fontVariant: ['tabular-nums'] },
  inputBox: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 9, paddingHorizontal: 10 },
  input: { flex: 1, minWidth: 0, paddingVertical: 8, fontSize: 14, textAlign: 'right', fontVariant: ['tabular-nums'] },
  loader: { marginVertical: 60 },
  message: { borderWidth: 1, borderRadius: 12, padding: 40, alignItems: 'center', gap: 8 },
  messageTitle: { fontSize: 16, fontWeight: '700' },
});
