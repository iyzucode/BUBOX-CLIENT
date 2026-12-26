import React, { useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AdminIcon, AdminIconName } from '@/components/ui/AdminIcon';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { formatFileSize, MAX_PDF_BYTES, openKnowledgePreview, pickPdf } from '@/features/knowledge/knowledgeFile';
import {
  useAdminKnowledges,
  useDeleteKnowledge,
  useReorderKnowledge,
  useSaveKnowledge,
  useSetKnowledgeActive,
} from '@/features/knowledge/useKnowledge';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import type { AdminKnowledge } from '@/types/knowledge';
import { confirmAction, showAlert } from '@/utils/alert';

const TITLE_MIN = 3;
const TITLE_MAX = 100;

/** Pengetahuan (Admin / Super Admin): materi PDF yang tampil di menu Profil pelanggan. */
export default function AdminKnowledgeScreen() {
  const theme = useTheme();
  // null = form tertutup; item null = tambah
  const [form, setForm] = useState<{ item: AdminKnowledge | null } | null>(null);
  const { data, isError, error, refetch } = useAdminKnowledges();
  const reorder = useReorderKnowledge();
  const items = data ?? [];

  const move = (index: number, dir: -1 | 1) => {
    const ids = items.map((k) => k.id);
    [ids[index], ids[index + dir]] = [ids[index + dir], ids[index]];
    reorder.mutate(ids, {
      onError: (e) => showAlert('Gagal Mengubah Urutan', getApiErrorMessage(e, 'Urutan tidak dapat diubah.'), { tone: 'error' }),
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Pengetahuan" subtitle="Materi PDF di menu Profil pelanggan" fallbackHref="/admin" />

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.toolbar}>
          <ThemedText style={[styles.flex, styles.body, { color: theme.text }]}>
            {data ? `${items.filter((k) => k.isActive).length} dari ${items.length} materi tampil untuk pelanggan.` : ''}
          </ThemedText>
          <Pressable
            onPress={() => setForm({ item: null })}
            style={[styles.addBtn, clickable, { backgroundColor: theme.primary }]}
            accessibilityRole="button"
          >
            <AdminIcon name="plus" color="#FFFFFF" size={18} />
            <ThemedText style={styles.primaryText}>Tambah materi</ThemedText>
          </Pressable>
        </View>

        {isError ? (
          <Pressable onPress={() => refetch()} style={[styles.emptyCard, clickable, { borderColor: theme.border, backgroundColor: theme.card }]}>
            <ThemedText style={[styles.body, { color: theme.textSecondary }]}>
              {getApiErrorMessage(error, 'Gagal memuat materi.')} Klik untuk coba lagi.
            </ThemedText>
          </Pressable>
        ) : !data ? (
          <ActivityIndicator style={styles.loader} color={theme.primary} />
        ) : items.length === 0 ? (
          <View style={[styles.emptyCard, { borderColor: theme.border, backgroundColor: theme.card }]}>
            <AdminIcon name="note" color={theme.textSecondary} size={32} />
            <ThemedText style={[styles.rowTitle, { color: theme.text }]}>Belum ada materi</ThemedText>
            <ThemedText style={[styles.small, { color: theme.textSecondary }]}>Tambahkan judul dan file PDF untuk mulai.</ThemedText>
          </View>
        ) : (
          items.map((item, index) => (
            <KnowledgeRow
              key={item.id}
              item={item}
              onMoveUp={index > 0 && !reorder.isPending ? () => move(index, -1) : undefined}
              onMoveDown={index < items.length - 1 && !reorder.isPending ? () => move(index, 1) : undefined}
              onEdit={() => setForm({ item })}
            />
          ))
        )}
      </ScrollView>

      {form ? <KnowledgeForm item={form.item} onClose={() => setForm(null)} /> : null}
    </View>
  );
}

const KnowledgeRow: React.FC<{
  item: AdminKnowledge;
  /** undefined = tidak bisa dipindah ke arah itu. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onEdit: () => void;
}> = ({ item, onMoveUp, onMoveDown, onEdit }) => {
  const theme = useTheme();
  const setActive = useSetKnowledgeActive();
  const remove = useDeleteKnowledge();

  const toggle = (isActive: boolean) =>
    setActive.mutate(
      { id: item.id, isActive },
      { onError: (e) => showAlert('Gagal Mengubah', getApiErrorMessage(e, 'Status tidak dapat diubah.'), { tone: 'error' }) }
    );

  const preview = () =>
    openKnowledgePreview(item.id).catch(() => showAlert('Gagal Membuka PDF', 'PDF tidak dapat dimuat. Coba lagi.', { tone: 'error' }));

  const destroy = async () => {
    const ok = await confirmAction('Hapus materi?', `"${item.title}" dan PDF-nya dihapus permanen.`, { confirmText: 'Hapus' });
    if (!ok) return;
    remove.mutate(item.id, {
      onError: (e) => showAlert('Gagal Menghapus', getApiErrorMessage(e, 'Materi tidak dapat dihapus.'), { tone: 'error' }),
    });
  };

  const iconBtn = (icon: AdminIconName, label: string, onPress: (() => void) | undefined, color = theme.text) => (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.iconBtn, { borderColor: theme.border }, onPress ? clickable : styles.disabled]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${item.title}`}
    >
      <AdminIcon name={icon} color={color} size={18} />
    </Pressable>
  );

  return (
    <View style={[styles.row, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={[styles.flex, !item.isActive && styles.inactive]}>
        <ThemedText style={[styles.rowTitle, { color: theme.text }]}>{item.title}</ThemedText>
        <ThemedText style={[styles.small, { color: theme.textSecondary }]} numberOfLines={1}>
          {item.fileName} · {formatFileSize(item.fileSize)}{item.isActive ? '' : ' · Disembunyikan'}
        </ThemedText>
      </View>
      <Pressable onPress={preview} style={[styles.outlineBtn, clickable, { borderColor: theme.border }]} accessibilityRole="button">
        <ThemedText style={[styles.outlineText, { color: theme.text }]}>Lihat PDF</ThemedText>
      </Pressable>
      <Switch
        value={item.isActive}
        onValueChange={toggle}
        disabled={setActive.isPending}
        trackColor={{ true: theme.primary, false: theme.border }}
        thumbColor="#FFFFFF"
        {...({ activeThumbColor: '#FFFFFF' } as object)}
        accessibilityLabel={`${item.isActive ? 'Sembunyikan' : 'Tampilkan'}: ${item.title}`}
      />
      <View style={styles.iconRow}>
        {iconBtn('chevronUp', 'Pindah ke atas', onMoveUp)}
        {iconBtn('chevronDown', 'Pindah ke bawah', onMoveDown)}
        {iconBtn('edit', 'Ubah', onEdit)}
        {iconBtn('trash', 'Hapus', remove.isPending ? undefined : destroy, theme.danger)}
      </View>
    </View>
  );
};

const KnowledgeForm: React.FC<{ item: AdminKnowledge | null; onClose: () => void }> = ({ item, onClose }) => {
  const theme = useTheme();
  const save = useSaveKnowledge();
  const [title, setTitle] = useState(item?.title ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shownFile = file ? { name: file.name, size: file.size } : item ? { name: item.fileName, size: item.fileSize } : null;
  // Selama mengunggah, modal tidak bisa ditutup agar hasilnya tidak terlewat
  const close = save.isPending ? undefined : onClose;

  const choose = async () => {
    setError(null);
    try {
      const picked = await pickPdf();
      if (picked) setFile(picked);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const submit = () => {
    const clean = title.trim();
    if (clean.length < TITLE_MIN) return setError(`Judul wajib diisi, ${TITLE_MIN}-${TITLE_MAX} karakter.`);
    if (!shownFile) return setError('Pilih file PDF terlebih dahulu.');
    setError(null);
    save.mutate(
      { id: item?.id, title: clean, file },
      { onSuccess: onClose, onError: (e) => setError(getApiErrorMessage(e, 'Materi tidak dapat disimpan.')) }
    );
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable style={[styles.modal, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={() => {}}>
          <ThemedText style={[styles.modalTitle, { color: theme.text }]}>{item ? 'Ubah materi' : 'Tambah materi'}</ThemedText>

          <View style={styles.field}>
            <ThemedText style={[styles.label, { color: theme.text }]}>Judul</ThemedText>
            <TextInput
              value={title}
              onChangeText={setTitle}
              maxLength={TITLE_MAX}
              autoFocus
              placeholder="Mis. Panduan MPASI 6 bulan"
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel="Judul"
              style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
            />
          </View>

          <View style={styles.field}>
            <ThemedText style={[styles.label, { color: theme.text }]}>Materi (PDF)</ThemedText>
            <Pressable
              onPress={choose}
              disabled={save.isPending}
              style={[styles.fileBox, clickable, { borderColor: theme.border, backgroundColor: theme.background }]}
              accessibilityRole="button"
            >
              <AdminIcon name="note" color={theme.textSecondary} size={22} />
              <View style={styles.flex}>
                <ThemedText style={[styles.body, { color: shownFile ? theme.text : theme.textSecondary }]} numberOfLines={1}>
                  {shownFile?.name ?? 'Klik untuk memilih file'}
                </ThemedText>
                <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
                  {shownFile ? formatFileSize(shownFile.size) : `PDF, maksimal ${formatFileSize(MAX_PDF_BYTES)}`}
                </ThemedText>
              </View>
              {shownFile ? <ThemedText style={[styles.outlineText, { color: theme.primary }]}>Ganti</ThemedText> : null}
            </Pressable>
          </View>

          {error ? <ThemedText style={[styles.body, { color: theme.danger }]}>{error}</ThemedText> : null}

          <View style={styles.modalActions}>
            <Pressable onPress={close} disabled={!close} style={[styles.modalBtn, clickable, { backgroundColor: theme.backgroundElement }]} accessibilityRole="button">
              <ThemedText style={[styles.outlineText, { color: theme.text }]}>Batal</ThemedText>
            </Pressable>
            <Pressable
              onPress={submit}
              disabled={save.isPending}
              style={[styles.modalBtn, clickable, { backgroundColor: theme.primary, opacity: save.isPending ? 0.6 : 1 }]}
              accessibilityRole="button"
            >
              {save.isPending ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
              <ThemedText style={styles.primaryText}>{save.isPending ? 'Menyimpan…' : 'Simpan'}</ThemedText>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 24, gap: 12, paddingBottom: 48, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  flex: { flex: 1, minWidth: 0 },
  loader: { marginTop: 30 },
  body: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 13, lineHeight: 18 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 4 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, paddingHorizontal: 16, height: 42 },
  emptyCard: { borderWidth: 1, borderRadius: 14, padding: 32, alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1, borderRadius: 14, padding: 16 },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  inactive: { opacity: 0.6 },
  iconRow: { flexDirection: 'row', gap: 6 },
  iconBtn: { width: 36, height: 36, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
  outlineBtn: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 14, height: 36, justifyContent: 'center' },
  outlineText: { fontSize: 13, fontWeight: '600' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modal: { width: '100%', maxWidth: 520, borderWidth: 1, borderRadius: 16, padding: 20, gap: 16, cursor: 'auto' },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  fileBox: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 10, padding: 12 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalBtn: { flexDirection: 'row', gap: 8, borderRadius: 10, paddingHorizontal: 20, height: 42, minWidth: 100, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
