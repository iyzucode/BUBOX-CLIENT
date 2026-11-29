import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { KitchenIcon, groupIconName, type KitchenIconName } from '@/components/kitchen/KitchenIcons';
import { KitchenDateNav, KitchenRecapList } from '@/components/kitchen/KitchenParts';
import { ThemedText } from '@/components/themed-text';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useThemeContext } from '@/context/ThemeContext';
import { useKitchenBoard, useMarkKitchenReady } from '@/features/kitchen/useKitchen';
import { useGetMenuCategories } from '@/features/menu/useMenu';
import { bulkResultMessage, shortOrderNumber } from '@/features/order/adminBoardUtils';
import { toDateKey } from '@/features/order/dateUtils';
import { formatDateTime, formatLongDate, toneColors } from '@/features/order/orderStatus';
import { useLeavePageWarning } from '@/hooks/use-leave-page-warning';
import { useTheme } from '@/hooks/use-theme';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { getApiErrorMessage } from '@/services/apiError';
import type { KitchenGroup, KitchenPackage } from '@/types/kitchen';
import { confirmAction, showAlert } from '@/utils/alert';

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};
const RECAP = 'RECAP';
const GROUP_KEY = 'bubox-kitchen-group';
const draftKey = (date: string) => `bubox-kitchen-draft:${date}`;
const ackKey = (date: string) => `bubox-kitchen-cancel-ack:${date}`;

// Penyimpanan per perangkat (kelompok terakhir, draf centang, pembatalan yang sudah dicek); aman bila localStorage tidak tersedia
const readStorage = (key: string): string | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeStorage = (key: string, value: string | null) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // tidak tersedia: cukup berlaku di sesi ini
  }
};
const readJson = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(readStorage(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
};

/**
 * Dapur (hari H): daftar yang sudah dirilis admin. "Rekap masak" = total per menu untuk dimasak;
 * per outlet / zona = paket untuk dikemas. Centangan disimpan sebagai draf di perangkat dan baru dikirim
 * lewat tombol "Simpan siap" di bar bawah. Layar dijaga tetap menyala selama halaman terbuka.
 */
export default function KitchenScreen() {
  const theme = useTheme();
  const { isDark } = useThemeContext();
  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [selected, setSelected] = useState<string>(() => readStorage(GROUP_KEY) ?? RECAP);
  const [local, setLocal] = useState(() => ({
    date,
    checks: readJson<Record<string, string[]>>(draftKey(date), {}),
    acked: readJson<string[]>(ackKey(date), []),
  }));
  const [readyOpen, setReadyOpen] = useState<Record<string, boolean>>({});

  const { data, isPending, isError, error, refetch, isFetching, dataUpdatedAt } = useKitchenBoard(date);
  const { data: categories } = useGetMenuCategories();
  const markReady = useMarkKitchenReady();
  const screenAwake = useWakeLock(!!data?.released);

  // Draf & pembatalan yang sudah dicek mengikuti tanggal: tanggal berganti → muat milik tanggal itu
  if (local.date !== date) {
    setLocal({ date, checks: readJson(draftKey(date), {}), acked: readJson(ackKey(date), []) });
  }
  const checks = local.date === date ? local.checks : {};
  const acked = new Set(local.date === date ? local.acked : []);

  const groups = data?.released ? data.groups : [];
  const group = groups.find((g) => g.key === selected) ?? null;
  const view = group ? group.key : RECAP;

  // Hanya paket yang masih bisa dicentang (belum siap, tidak batal) yang dihitung dari draf
  const checkable = (g: KitchenGroup) => new Set(g.items.filter((p) => !p.isReady && !p.cancelledAfterRelease).map((p) => p.orderDayId));
  const draftOf = (g: KitchenGroup) => {
    const ok = checkable(g);
    return (checks[g.key] ?? []).filter((id) => ok.has(id));
  };
  const totalDraft = groups.reduce((sum, g) => sum + draftOf(g).length, 0);
  useLeavePageWarning(totalDraft > 0);

  // Paket yang dibatalkan admin setelah rilis dan belum dicek dapur
  const newlyCancelled = groups.flatMap((g) =>
    g.items.filter((p) => p.cancelledAfterRelease && !acked.has(p.orderDayId)).map((p) => ({ group: g, pkg: p }))
  );

  const saveChecks = (next: Record<string, string[]>) => {
    setLocal((prev) => ({ ...prev, date, checks: next }));
    const hasAny = Object.values(next).some((ids) => ids.length > 0);
    writeStorage(draftKey(date), hasAny ? JSON.stringify(next) : null);
  };

  const ackCancelled = () => {
    const next = [...new Set([...acked, ...newlyCancelled.map((c) => c.pkg.orderDayId)])];
    setLocal((prev) => ({ ...prev, date, acked: next }));
    writeStorage(ackKey(date), JSON.stringify(next));
  };

  const choose = (key: string) => {
    setSelected(key);
    writeStorage(GROUP_KEY, key);
  };

  const toggle = (g: KitchenGroup, p: KitchenPackage) => {
    const current = checks[g.key] ?? [];
    saveChecks({ ...checks, [g.key]: current.includes(p.orderDayId) ? current.filter((x) => x !== p.orderDayId) : [...current, p.orderDayId] });
  };

  const toggleAll = (g: KitchenGroup) => {
    const all = [...checkable(g)];
    const allChecked = all.length > 0 && all.every((id) => (checks[g.key] ?? []).includes(id));
    saveChecks({ ...checks, [g.key]: allChecked ? [] : all });
  };

  const submit = async (g: KitchenGroup) => {
    const ids = draftOf(g);
    if (ids.length === 0) return;
    const ok = await confirmAction(
      `Simpan ${ids.length} Paket Siap?`,
      `${g.name}: status paket jadi Siap dan tidak bisa dikembalikan.`,
      { confirmText: 'Simpan', tone: 'info' }
    );
    if (!ok) return;
    markReady.mutate(
      { date, orderDayIds: ids },
      {
        onSuccess: (res) => {
          const failedIds = new Set(res.failed.map((f) => f.orderDayId));
          saveChecks({ ...checks, [g.key]: ids.filter((id) => failedIds.has(id)) });
          showAlert(
            res.failed.length > 0 ? 'Sebagian Gagal Disimpan' : 'Tersimpan',
            bulkResultMessage(res.succeeded, res.failed, 'ditandai siap'),
            { tone: res.failed.length > 0 ? 'warning' : 'success' }
          );
        },
        onError: (e) => showAlert('Gagal Menyimpan', getApiErrorMessage(e, 'Paket tidak dapat disimpan.'), { tone: 'error' }),
      }
    );
  };

  const muted = { color: theme.textSecondary };
  const strong = { color: theme.text };
  const card = [styles.card, { backgroundColor: theme.card, borderColor: theme.border }];
  const success = toneColors('success', isDark);
  const danger = toneColors('danger', isDark);
  const warning = toneColors('warning', isDark);

  const chip = (key: string, label: string, icon: KitchenIconName, sub: string | null, done: boolean) => {
    const active = view === key;
    const color = active ? theme.primary : theme.text;
    return (
      <Pressable
        key={key}
        onPress={() => choose(key)}
        style={[styles.chip, clickable, { borderColor: active ? theme.primary : theme.border, backgroundColor: active ? theme.primaryLight : theme.card }]}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        aria-selected={active}
      >
        <View style={styles.chipHead}>
          <KitchenIcon name={icon} color={color} size={18} />
          <ThemedText style={[styles.chipText, { color }]} numberOfLines={1}>{label}</ThemedText>
        </View>
        {sub ? (
          <View style={styles.chipHead}>
            {done ? <KitchenIcon name="checkCircle" color={success.text} size={14} /> : null}
            <ThemedText style={[styles.chipSub, { color: done ? success.text : theme.textSecondary }]}>{sub}</ThemedText>
          </View>
        ) : null}
      </Pressable>
    );
  };

  const renderPackage = (g: KitchenGroup, p: KitchenPackage) => {
    const checked = (checks[g.key] ?? []).includes(p.orderDayId);
    const locked = p.isReady || p.cancelledAfterRelease;
    const boxOn = p.isReady || checked;
    return (
      <Pressable
        key={p.orderDayId}
        onPress={() => !locked && toggle(g, p)}
        disabled={locked}
        style={[
          styles.pkg,
          !locked && clickable,
          { borderColor: checked ? theme.primary : theme.border, backgroundColor: theme.card },
          checked && { backgroundColor: theme.primaryLight },
          p.isReady && { backgroundColor: success.bg, borderColor: success.bg },
          p.cancelledAfterRelease && { backgroundColor: danger.bg, borderColor: danger.text },
        ]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: boxOn, disabled: locked }}
        aria-checked={boxOn}
        accessibilityLabel={`${p.recipientName} ${shortOrderNumber(p.orderNumber)}`}
      >
        <View
          style={[
            styles.bigBox,
            { borderColor: p.isReady ? success.text : checked ? theme.primary : theme.border, backgroundColor: p.isReady ? success.text : checked ? theme.primary : theme.card },
            p.cancelledAfterRelease && { borderColor: danger.text, backgroundColor: 'transparent' },
          ]}
        >
          {p.cancelledAfterRelease ? (
            <KitchenIcon name="x" color={danger.text} size={20} strokeWidth={3} />
          ) : boxOn ? (
            <KitchenIcon name="check" color="#FFFFFF" size={20} strokeWidth={3} />
          ) : null}
        </View>
        <View style={styles.flex}>
          <View style={styles.pkgHead}>
            <ThemedText style={[styles.pkgName, strong, p.cancelledAfterRelease && styles.strike]} numberOfLines={1}>
              {p.recipientName}
            </ThemedText>
            <ThemedText style={[styles.pkgNo, muted]}>{shortOrderNumber(p.orderNumber)}</ThemedText>
          </View>
          {p.items.map((i) => (
            <ThemedText key={`${p.orderDayId}-${i.menuName}`} style={[styles.pkgItem, strong, p.cancelledAfterRelease && styles.strike]}>
              <ThemedText style={[styles.pkgQty, { color: theme.primary }]}>{i.qty}×</ThemedText> {i.menuName}
            </ThemedText>
          ))}
          {p.notes ? (
            <View style={[styles.note, { borderColor: theme.warning, backgroundColor: warning.bg }]}>
              <KitchenIcon name="note" color={warning.text} size={18} />
              <ThemedText style={[styles.noteText, { color: warning.text }]}>{p.notes}</ThemedText>
            </View>
          ) : null}
          {p.isReady ? (
            <View style={styles.pkgStateRow}>
              <KitchenIcon name="checkCircle" color={success.text} size={16} />
              <ThemedText style={[styles.pkgState, { color: success.text }]}>Siap</ThemedText>
            </View>
          ) : null}
          {p.cancelledAfterRelease ? (
            <View style={styles.pkgStateRow}>
              <KitchenIcon name="alert" color={danger.text} size={16} />
              <ThemedText style={[styles.pkgState, { color: danger.text }]}>Dibatalkan admin setelah dirilis, jangan dikemas</ThemedText>
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };

  const renderGroup = (g: KitchenGroup) => {
    const draft = draftOf(g);
    const remaining = checkable(g).size;
    const allChecked = remaining > 0 && draft.length === remaining;
    // Yang dibatalkan paling atas (harus dipisahkan), lalu yang belum siap; yang sudah siap dilipat di bawah
    const cancelled = g.items.filter((p) => p.cancelledAfterRelease);
    const pending = g.items.filter((p) => !p.isReady && !p.cancelledAfterRelease);
    const ready = g.items.filter((p) => p.isReady && !p.cancelledAfterRelease);
    const showReady = readyOpen[g.key] ?? false;
    return (
      <>
        <View style={card}>
          <View style={styles.groupHead}>
            <View style={[styles.groupIconWrap, { backgroundColor: theme.backgroundElement }]}>
              <KitchenIcon name={groupIconName(g.kind)} color={theme.text} size={26} />
            </View>
            <View style={styles.flex}>
              <ThemedText style={[styles.groupName, strong]}>{g.name}</ThemedText>
              {g.subtitle ? <ThemedText style={[styles.small, muted]}>{g.subtitle}</ThemedText> : null}
            </View>
            <View style={styles.groupStats}>
              <ThemedText style={[styles.groupProgress, { color: g.readyPackages === g.packages && g.packages > 0 ? success.text : theme.text }]}>
                {g.readyPackages}/{g.packages} siap
              </ThemedText>
              <ThemedText style={[styles.small, muted]}>{g.portions} porsi</ThemedText>
            </View>
          </View>
          <View style={styles.miniRecap}>
            {g.recap.map((m) => (
              <View key={m.menuId} style={[styles.miniChip, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText style={[styles.miniText, strong]}>
                  {m.menuName} <ThemedText style={[styles.miniQty, { color: theme.primary }]}>{m.qty}</ThemedText>
                </ThemedText>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.listHead}>
          <ThemedText style={[styles.listTitle, strong]}>
            Perlu dikemas ({pending.length}){cancelled.length > 0 ? ` · ${cancelled.length} batal` : ''}
          </ThemedText>
          {remaining > 0 ? (
            <Pressable
              onPress={() => toggleAll(g)}
              style={[styles.outlineBtn, clickable, { borderColor: theme.primary }]}
              accessibilityRole="button"
            >
              <ThemedText style={[styles.outlineBtnText, { color: theme.primary }]}>{allChecked ? 'Batal centang semua' : 'Centang semua'}</ThemedText>
            </Pressable>
          ) : null}
        </View>
        {cancelled.length + pending.length > 0 ? (
          <View style={styles.pkgList}>
            {cancelled.map((p) => renderPackage(g, p))}
            {pending.map((p) => renderPackage(g, p))}
          </View>
        ) : (
          <View style={[card, styles.allDone, { backgroundColor: success.bg, borderColor: success.bg }]}>
            <KitchenIcon name="checkCircle" color={success.text} size={22} />
            <ThemedText style={[styles.allDoneText, { color: success.text }]}>Semua paket kelompok ini sudah siap.</ThemedText>
          </View>
        )}

        {ready.length > 0 ? (
          <>
            <Pressable
              onPress={() => setReadyOpen((prev) => ({ ...prev, [g.key]: !showReady }))}
              style={[styles.readyToggle, clickable, { borderColor: theme.border, backgroundColor: theme.card }]}
              accessibilityRole="button"
              accessibilityState={{ expanded: showReady }}
              aria-expanded={showReady}
            >
              <KitchenIcon name="checkCircle" color={success.text} size={20} />
              <ThemedText style={[styles.readyToggleText, strong, styles.flex]}>Sudah siap ({ready.length})</ThemedText>
              <ThemedText style={[styles.small, muted]}>{showReady ? 'Sembunyikan' : 'Tampilkan'}</ThemedText>
              <KitchenIcon name={showReady ? 'chevronUp' : 'chevronDown'} color={theme.textSecondary} size={18} />
            </Pressable>
            {showReady ? <View style={styles.pkgList}>{ready.map((p) => renderPackage(g, p))}</View> : null}
          </>
        ) : null}
      </>
    );
  };

  const renderCancelledBanner = () => {
    if (newlyCancelled.length === 0) return null;
    return (
      <View style={[styles.alertBanner, { backgroundColor: danger.bg, borderColor: danger.text }]} accessibilityRole="alert" aria-live="polite">
        <View style={styles.alertHead}>
          <KitchenIcon name="alert" color={danger.text} size={24} />
          <ThemedText style={[styles.alertTitle, { color: danger.text }]}>
            {newlyCancelled.length} paket dibatalkan admin setelah dirilis, jangan dikemas
          </ThemedText>
        </View>
        {newlyCancelled.map(({ group: g, pkg: p }) => (
          <Pressable key={p.orderDayId} onPress={() => choose(g.key)} style={[styles.alertRow, clickable]} accessibilityRole="link">
            <KitchenIcon name={groupIconName(g.kind)} color={danger.text} size={18} />
            <ThemedText style={[styles.alertRowText, { color: danger.text }]}>
              {p.recipientName} · {shortOrderNumber(p.orderNumber)} · {g.name}
            </ThemedText>
          </Pressable>
        ))}
        <Pressable onPress={ackCancelled} style={[styles.alertBtn, clickable, { backgroundColor: danger.text }]} accessibilityRole="button">
          <ThemedText style={styles.alertBtnText}>Sudah dipisahkan</ThemedText>
        </Pressable>
      </View>
    );
  };

  const renderBody = () => {
    if (isPending) return <ActivityIndicator style={styles.loader} color={theme.primary} />;
    if (isError || !data) {
      return (
        <Pressable onPress={() => refetch()} style={card}>
          <ThemedText style={muted}>{getApiErrorMessage(error, 'Data dapur tidak dapat dimuat.')} Ketuk untuk coba lagi.</ThemedText>
        </Pressable>
      );
    }
    if (!data.released) {
      return (
        <View style={[card, styles.emptyCard]}>
          <KitchenIcon name="lock" color={theme.textSecondary} size={36} />
          <ThemedText style={[styles.emptyTitle, strong]}>Belum dirilis admin</ThemedText>
          <ThemedText style={[styles.body, muted, styles.center]}>
            Daftar masak {formatLongDate(date)} akan muncul di sini setelah admin memvalidasi dan merilisnya.
          </ThemedText>
        </View>
      );
    }

    return (
      <>
        <View style={[styles.summary, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <ThemedText style={[styles.summaryText, strong]}>
            {data.packages} paket · {data.portions} porsi ·{' '}
            <ThemedText style={[styles.summaryText, { color: data.readyPackages === data.packages && data.packages > 0 ? success.text : theme.primary }]}>
              {data.readyPackages}/{data.packages} siap
            </ThemedText>
          </ThemedText>
          {data.release ? (
            <ThemedText style={[styles.small, muted]}>
              Dirilis {formatDateTime(data.release.releasedAt)}{data.release.releasedByName ? ` oleh ${data.release.releasedByName}` : ''}
            </ThemedText>
          ) : null}
        </View>

        {renderCancelledBanner()}

        <View style={styles.chips}>
          {chip(RECAP, 'Rekap masak', 'pot', `${data.portions} porsi`, false)}
          {groups.map((g) =>
            chip(g.key, g.name, groupIconName(g.kind), `${g.readyPackages}/${g.packages} siap`, g.packages > 0 && g.readyPackages === g.packages)
          )}
        </View>

        {group ? (
          renderGroup(group)
        ) : (
          <View style={card}>
            <View style={styles.cardTitleRow}>
              <KitchenIcon name="pot" color={theme.text} size={22} />
              <ThemedText style={[styles.cardTitle, strong]}>Total yang dimasak</ThemedText>
            </View>
            <KitchenRecapList recap={data.recap} categories={categories} large />
          </View>
        )}
      </>
    );
  };

  // Bar simpan menempel di bawah selama kelompok yang dibuka masih punya paket yang bisa dicentang
  const barGroup = group && checkable(group).size > 0 ? group : null;
  const barDraft = barGroup ? draftOf(barGroup).length : 0;
  const otherDraft = totalDraft - barDraft;
  const barDisabled = barDraft === 0 || markReady.isPending;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Dapur" subtitle="Masak & kemas per outlet dan zona" fallbackHref="/admin" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <KitchenDateNav date={date} onChange={setDate} />
        {renderBody()}
        <View style={styles.footer}>
          {screenAwake ? (
            <View style={styles.footerItem}>
              <KitchenIcon name="sun" color={theme.textSecondary} size={14} />
              <ThemedText style={[styles.small, muted]}>Layar dijaga tetap menyala</ThemedText>
            </View>
          ) : null}
          <ThemedText style={[styles.small, muted]}>
            {isFetching ? 'Memperbarui…' : dataUpdatedAt ? `Diperbarui otomatis tiap menit · terakhir ${formatDateTime(new Date(dataUpdatedAt).toISOString())}` : ''}
          </ThemedText>
        </View>
      </ScrollView>

      {barGroup ? (
        <View style={[styles.saveBar, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
          <View style={styles.saveBarInner}>
            <View style={styles.flex}>
              <ThemedText style={[styles.saveBarTitle, strong]}>
                {barDraft} dari {checkable(barGroup).size} paket dicentang · {barGroup.name}
              </ThemedText>
              <ThemedText style={[styles.small, muted]}>
                {barDraft > 0 ? 'Belum tersimpan sampai tombol ditekan.' : 'Centang paket yang sudah selesai dikemas.'}
                {otherDraft > 0 ? ` ${otherDraft} paket lain dicentang di kelompok lain.` : ''}
              </ThemedText>
            </View>
            <Pressable
              onPress={() => submit(barGroup)}
              disabled={barDisabled}
              style={[styles.saveBtn, clickable, { backgroundColor: theme.primary }, barDisabled && styles.disabled]}
              accessibilityRole="button"
              accessibilityState={{ disabled: barDisabled, busy: markReady.isPending }}
            >
              {markReady.isPending ? <ActivityIndicator color="#FFFFFF" /> : <ThemedText style={styles.saveBtnText}>Simpan siap ({barDraft} paket)</ThemedText>}
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 32, maxWidth: 900, width: '100%', alignSelf: 'center' },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  loader: { marginTop: 40 },
  small: { fontSize: 13 },
  body: { fontSize: 14 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  footerItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 12 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  emptyCard: { alignItems: 'center', paddingVertical: 36 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  summary: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
  summaryText: { fontSize: 17, fontWeight: '700' },
  alertBanner: { borderWidth: 1.5, borderRadius: 14, padding: 16, gap: 8 },
  alertHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  alertTitle: { fontSize: 16, fontWeight: '800', flex: 1 },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 34, paddingVertical: 4 },
  alertRowText: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  alertBtn: { alignSelf: 'flex-start', marginLeft: 34, marginTop: 4, borderRadius: 10, paddingHorizontal: 16, height: 40, justifyContent: 'center' },
  alertBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, minWidth: 140, gap: 2 },
  chipHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  chipSub: { fontSize: 13, fontWeight: '600' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  groupIconWrap: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  groupName: { fontSize: 19, fontWeight: '800' },
  groupStats: { alignItems: 'flex-end' },
  groupProgress: { fontSize: 17, fontWeight: '800' },
  miniRecap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  miniText: { fontSize: 14, fontWeight: '500' },
  miniQty: { fontSize: 15, fontWeight: '800' },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  listTitle: { fontSize: 16, fontWeight: '700' },
  outlineBtn: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 16, height: 40, justifyContent: 'center' },
  outlineBtnText: { fontSize: 14, fontWeight: '700' },
  pkgList: { gap: 10 },
  pkg: { flexDirection: 'row', gap: 14, borderWidth: 1.5, borderRadius: 14, padding: 16, alignItems: 'flex-start' },
  bigBox: { width: 34, height: 34, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  pkgHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  pkgName: { fontSize: 18, fontWeight: '700', flexShrink: 1 },
  pkgNo: { fontSize: 14, fontWeight: '600' },
  pkgItem: { fontSize: 16, marginTop: 4 },
  pkgQty: { fontSize: 16, fontWeight: '800' },
  pkgStateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  pkgState: { fontSize: 14, fontWeight: '700' },
  strike: { textDecorationLine: 'line-through' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginTop: 8 },
  noteText: { fontSize: 15, fontWeight: '700', flex: 1 },
  allDone: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  allDoneText: { fontSize: 15, fontWeight: '700' },
  readyToggle: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, height: 52 },
  readyToggleText: { fontSize: 15, fontWeight: '700' },
  saveBar: { borderTopWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  saveBarInner: { flexDirection: 'row', alignItems: 'center', gap: 16, maxWidth: 900, width: '100%', alignSelf: 'center' },
  saveBarTitle: { fontSize: 15, fontWeight: '700' },
  saveBtn: { borderRadius: 12, paddingHorizontal: 22, height: 52, minWidth: 240, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.45 },
});
