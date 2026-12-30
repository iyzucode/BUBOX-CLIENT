import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useSearchUsers } from '@/features/delivery/useDelivery';
import { useSetOutletStaff } from '@/features/outlet/useOutlets';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import type { Outlet } from '@/types/outlet';
import { confirmAction, showAlert } from '@/utils/alert';

/** Penjual sebuah outlet (admin): langsung tersimpan saat dipilih / dilepas, terpisah dari tombol Simpan outlet. */
export const OutletStaffCard: React.FC<{ outlet: Outlet }> = ({ outlet }) => {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const users = useSearchUsers(query);
  const setStaff = useSetOutletStaff();
  const staff = outlet.staff ?? [];
  const candidates = (users.data ?? []).filter((u) => !staff.some((s) => s.userId === u.userId));
  const busyId = setStaff.isPending ? setStaff.variables?.userId : undefined;
  const muted = { color: theme.textSecondary };
  const strong = { color: theme.text };

  const save = (userId: string, assign: boolean) =>
    setStaff.mutate(
      { id: outlet.id, userId, assign },
      {
        onSuccess: () => assign && setQuery(''),
        onError: (error) => showAlert('Gagal Menyimpan Penjual', getApiErrorMessage(error, 'Penjual tidak dapat diubah.'), { tone: 'error' }),
      }
    );

  const remove = async (userId: string, name: string) => {
    const ok = await confirmAction('Lepas Penjual?', `${name} tidak bisa lagi membuka pesanan ${outlet.name}.`, { confirmText: 'Lepas' });
    if (ok) save(userId, false);
  };

  const row = (id: string, name: string, detail: string, button: React.ReactNode) => (
    <View key={id} style={[styles.row, { borderBottomColor: theme.border }]}>
      <View style={styles.flex}>
        <ThemedText style={[styles.small, styles.bold, strong]}>{name}</ThemedText>
        <ThemedText style={[styles.tiny, muted]}>{detail}</ThemedText>
      </View>
      {busyId === id ? <ActivityIndicator size="small" color={theme.primary} /> : button}
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <ThemedText style={[styles.small, styles.bold, strong]}>Penjual outlet</ThemedText>
      <ThemedText style={[styles.tiny, muted]}>
        Penjual membuka pesanan outlet ini di HP lewat layar Outlet. Perubahan langsung tersimpan; penjual baru perlu keluar lalu masuk lagi.
      </ThemedText>

      {staff.length === 0 ? <ThemedText style={[styles.small, muted]}>Belum ada penjual.</ThemedText> : null}
      {staff.map((s) =>
        row(
          s.userId,
          s.fullName,
          [s.email, s.phoneNumber].filter(Boolean).join(' · '),
          <Pressable
            onPress={() => remove(s.userId, s.fullName)}
            disabled={setStaff.isPending}
            style={[styles.btn, clickable, { borderColor: theme.danger }]}
            accessibilityRole="button"
            accessibilityLabel={`Lepas ${s.fullName}`}
          >
            <ThemedText style={[styles.small, styles.bold, { color: theme.danger }]}>Lepas</ThemedText>
          </Pressable>
        )
      )}

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Tambah penjual: cari nama, email, atau username"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Cari pengguna untuk dijadikan penjual"
        style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement }]}
      />
      {query.trim().length < 3 ? null : users.isLoading ? (
        <ActivityIndicator color={theme.primary} />
      ) : users.isError ? (
        <ThemedText style={[styles.tiny, muted]}>{getApiErrorMessage(users.error, 'Gagal mencari pengguna.')}</ThemedText>
      ) : candidates.length === 0 ? (
        <ThemedText style={[styles.tiny, muted]}>Tidak ada pengguna lain yang cocok. Calon penjual harus sudah mendaftar.</ThemedText>
      ) : (
        candidates.map((u) =>
          row(
            u.userId,
            u.fullName,
            u.email,
            <Pressable
              onPress={() => save(u.userId, true)}
              disabled={setStaff.isPending}
              style={[styles.btn, clickable, { borderColor: theme.primary, backgroundColor: theme.primary }]}
              accessibilityRole="button"
              accessibilityLabel={`Jadikan ${u.fullName} penjual`}
            >
              <ThemedText style={[styles.small, styles.bold, { color: theme.onPrimary }]}>Jadikan penjual</ThemedText>
            </Pressable>
          )
        )
      )}
    </View>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' } as object, default: {} }) as object;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  small: { fontSize: 13, lineHeight: 18 },
  tiny: { fontSize: 11, lineHeight: 15 },
  bold: { fontWeight: '700' },
  btn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, marginTop: 4 },
});
