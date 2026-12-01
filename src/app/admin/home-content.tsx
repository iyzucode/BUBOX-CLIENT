import React, { useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AdminIcon } from '@/components/ui/AdminIcon';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { HOME_SECTIONS, HomeSectionConfig, homeSectionConfig } from '@/features/home/homeSections';
import {
  pickHomeImage,
  useAdminHomeContents,
  useDeleteHomeContent,
  useReorderHomeContent,
  useSaveHomeContent,
  useSetHomeContentActive,
} from '@/features/home/useHomeContent';
import { useTheme } from '@/hooks/use-theme';
import { getApiErrorMessage } from '@/services/apiError';
import type { HomeContent, HomeSection } from '@/types/homeContent';
import { confirmAction, showAlert } from '@/utils/alert';
import { resolveApiAssetUri } from '@/utils/apiAsset';

const clickable = Platform.select({ web: { cursor: 'pointer' as const } }) ?? {};
const THUMB_HEIGHT = 120;

type FormState = { item: HomeContent | null; section: HomeSection } | null;

/**
 * Konten Beranda (Admin / Super Admin): atur gambar & teks bagian Info terbaru, Kebanggaan kami,
 * dan Testimoni di beranda. Urutan diatur dengan tombol naik/turun; nonaktif = disembunyikan dari beranda.
 */
export default function AdminHomeContentScreen() {
  const theme = useTheme();
  const [section, setSection] = useState<HomeSection>(HOME_SECTIONS[0].id);
  const [form, setForm] = useState<FormState>(null);
  const { data, isPending, isError, error, refetch } = useAdminHomeContents();
  const reorder = useReorderHomeContent();

  const config = homeSectionConfig(section);
  const items = (data ?? []).filter((c) => c.section === section);
  const activeCount = items.filter((c) => c.isActive).length;

  const move = (index: number, dir: -1 | 1) => {
    const ids = items.map((c) => c.id);
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder.mutate(
      { section, ids },
      { onError: (e) => showAlert('Gagal Mengubah Urutan', getApiErrorMessage(e, 'Urutan tidak dapat diubah.'), { tone: 'error' }) }
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Konten Beranda" subtitle="Tentang kami, Info terbaru, Kebanggaan kami, Testimoni & Pop-up promo" fallbackHref="/admin" />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Pilihan bagian */}
        <View style={[styles.tabs, { borderColor: theme.border }]} accessibilityRole="tablist">
          {HOME_SECTIONS.map((s) => {
            const selected = s.id === section;
            const count = (data ?? []).filter((c) => c.section === s.id).length;
            return (
              <Pressable
                key={s.id}
                onPress={() => setSection(s.id)}
                style={[styles.tab, clickable, { borderBottomColor: selected ? theme.primary : 'transparent' }]}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                aria-selected={selected}
              >
                <ThemedText style={[styles.tabText, { color: selected ? theme.primary : theme.text }]}>{s.label}</ThemedText>
                <View style={[styles.count, { backgroundColor: selected ? theme.primaryLight : theme.backgroundElement }]}>
                  <ThemedText style={[styles.countText, { color: selected ? theme.primary : theme.textSecondary }]}>{count}</ThemedText>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.toolbar}>
          <View style={styles.flex}>
            <ThemedText style={[styles.body, { color: theme.text }]}>
              {activeCount} dari {items.length} {config.itemName} tampil di beranda.
            </ThemedText>
            <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
              {config.imageHint} {items.length > 0 ? 'Bagian ini disembunyikan dari beranda bila tidak ada yang aktif.' : ''}
            </ThemedText>
          </View>
          <Pressable
            onPress={() => setForm({ item: null, section })}
            style={({ pressed }) => [styles.addBtn, clickable, { backgroundColor: theme.primary, opacity: pressed ? 0.85 : 1 }]}
            accessibilityRole="button"
          >
            <AdminIcon name="plus" color="#FFFFFF" size={18} />
            <ThemedText style={styles.addText}>Tambah {config.itemName}</ThemedText>
          </Pressable>
        </View>

        {isPending ? (
          <ActivityIndicator style={styles.loader} color={theme.primary} />
        ) : isError ? (
          <Pressable onPress={() => refetch()} style={[styles.emptyCard, { borderColor: theme.border, backgroundColor: theme.card }]}>
            <ThemedText style={[styles.body, { color: theme.textSecondary }]}>
              {getApiErrorMessage(error, 'Gagal memuat konten beranda.')} Klik untuk coba lagi.
            </ThemedText>
          </Pressable>
        ) : items.length === 0 ? (
          <View style={[styles.emptyCard, { borderColor: theme.border, backgroundColor: theme.card }]}>
            <AdminIcon name="image" color={theme.textSecondary} size={32} />
            <ThemedText style={[styles.emptyTitle, { color: theme.text }]}>Belum ada {config.itemName}</ThemedText>
            <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
              Bagian &quot;{config.label}&quot; tidak tampil di beranda sampai ada {config.itemName} yang aktif.
            </ThemedText>
          </View>
        ) : (
          <View style={styles.list}>
            {items.map((item, index) => (
              <ContentRow
                key={item.id}
                item={item}
                config={config}
                position={index + 1}
                isFirst={index === 0}
                isLast={index === items.length - 1}
                busyReorder={reorder.isPending}
                onMoveUp={() => move(index, -1)}
                onMoveDown={() => move(index, 1)}
                onEdit={() => setForm({ item, section })}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {form ? <ContentFormModal state={form} onClose={() => setForm(null)} /> : null}
    </View>
  );
}

// ==========================================
// Baris konten
// ==========================================

const ContentRow: React.FC<{
  item: HomeContent;
  config: HomeSectionConfig;
  /** Urutan tampil (1 = pertama). */
  position: number;
  isFirst: boolean;
  isLast: boolean;
  busyReorder: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEdit: () => void;
}> = ({ item, config, position, isFirst, isLast, busyReorder, onMoveUp, onMoveDown, onEdit }) => {
  const theme = useTheme();
  const setActive = useSetHomeContentActive();
  const remove = useDeleteHomeContent();
  const uri = resolveApiAssetUri(item.imageUrl);
  // Teks hanya dipakai Testimoni & Tentang kami (data lama bagian lain bisa masih menyimpan judul, tidak ditampilkan)
  const title = item.section === 'TESTIMONIAL' ? item.title : null;
  const body = item.section === 'TESTIMONIAL' || item.section === 'ABOUT' ? item.body : null;

  const toggle = (isActive: boolean) =>
    setActive.mutate(
      { id: item.id, isActive },
      { onError: (e) => showAlert('Gagal Mengubah', getApiErrorMessage(e, 'Status tidak dapat diubah.'), { tone: 'error' }) }
    );

  const destroy = async () => {
    const ok = await confirmAction(
      `Hapus ${config.itemName}?`,
      config.hasImage ? 'Gambar dan teksnya dihapus permanen dari beranda.' : 'Teksnya dihapus permanen dari beranda.',
      { confirmText: 'Hapus' }
    );
    if (!ok) return;
    remove.mutate(item.id, {
      onError: (e) => showAlert('Gagal Menghapus', getApiErrorMessage(e, 'Konten tidak dapat dihapus.'), { tone: 'error' }),
    });
  };

  const iconBtn = (icon: 'chevronUp' | 'chevronDown' | 'edit' | 'trash', label: string, onPress: () => void, disabled = false, danger = false) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.iconBtn, clickable, { borderColor: theme.border }, disabled && styles.disabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <AdminIcon name={icon} color={danger ? theme.danger : theme.text} size={18} />
    </Pressable>
  );

  return (
    <View style={[styles.row, { backgroundColor: theme.card, borderColor: theme.border }, !item.isActive && styles.inactive]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={[
            styles.thumb,
            { width: THUMB_HEIGHT * config.aspectRatio, backgroundColor: theme.backgroundElement },
            item.section === 'TESTIMONIAL' && { borderRadius: THUMB_HEIGHT / 2 },
          ]}
          resizeMode="cover"
          accessibilityLabel={item.title ?? config.label}
        />
      ) : null}

      <View style={styles.flex}>
        {title ? <ThemedText style={[styles.rowTitle, { color: theme.text }]}>{title}</ThemedText> : null}
        {body ? (
          <ThemedText style={[styles.body, { color: theme.textSecondary }]} numberOfLines={3}>
            {item.section === 'TESTIMONIAL' ? `“${body}”` : body}
          </ThemedText>
        ) : null}
        {!title && !body ? (
          <ThemedText style={[styles.rowTitle, { color: theme.text }]}>
            {item.section === 'PRIDE' ? 'Gambar' : item.section === 'POPUP' ? 'Promo' : 'Banner'} {position}
          </ThemedText>
        ) : null}
        <View style={styles.statusLine}>
          <View style={[styles.dot, { backgroundColor: item.isActive ? theme.success : theme.textSecondary }]} />
          <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
            {item.isActive ? 'Tampil di beranda' : 'Disembunyikan'}
          </ThemedText>
        </View>
      </View>

      <View style={styles.rowActions}>
        <Switch
          value={item.isActive}
          onValueChange={toggle}
          disabled={setActive.isPending}
          trackColor={{ true: theme.primary, false: theme.border }}
          thumbColor="#FFFFFF"
          {...({ activeThumbColor: '#FFFFFF' } as object)}
          accessibilityLabel={item.isActive ? 'Sembunyikan dari beranda' : 'Tampilkan di beranda'}
        />
        <View style={styles.iconRow}>
          {iconBtn('chevronUp', 'Pindah ke atas', onMoveUp, isFirst || busyReorder)}
          {iconBtn('chevronDown', 'Pindah ke bawah', onMoveDown, isLast || busyReorder)}
          {iconBtn('edit', 'Ubah', onEdit)}
          {iconBtn('trash', 'Hapus', destroy, remove.isPending, true)}
        </View>
      </View>
    </View>
  );
};

// ==========================================
// Form tambah / ubah
// ==========================================

const ContentFormModal: React.FC<{ state: NonNullable<FormState>; onClose: () => void }> = ({ state, onClose }) => {
  const theme = useTheme();
  const config = homeSectionConfig(state.section);
  const save = useSaveHomeContent();
  const [title, setTitle] = useState(state.item?.title ?? '');
  const [body, setBody] = useState(state.item?.body ?? '');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewUri = imageUri ?? resolveApiAssetUri(state.item?.imageUrl);
  const isEdit = !!state.item;

  const choose = async () => {
    setPicking(true);
    setError(null);
    try {
      const uri = await pickHomeImage(config.maxImageWidth);
      if (uri) setImageUri(uri);
    } catch (e) {
      setError((e as Error)?.message || 'Gambar tidak bisa dipakai.');
    } finally {
      setPicking(false);
    }
  };

  const validate = (): string | null => {
    if (config.hasImage && !previewUri) return 'Pilih gambar terlebih dahulu.';
    const t = title.trim();
    const b = body.trim();
    if (config.titleLabel && (t.length < 2 || t.length > config.titleMax)) return `${config.titleLabel} wajib diisi, 2-${config.titleMax} karakter.`;
    if (config.bodyLabel && (b.length < config.bodyMin || b.length > config.bodyMax)) {
      return `${config.bodyLabel} wajib diisi, ${config.bodyMin}-${config.bodyMax} karakter.`;
    }
    return null;
  };

  const submit = () => {
    const message = validate();
    if (message) {
      setError(message);
      return;
    }
    save.mutate(
      {
        id: state.item?.id,
        section: state.section,
        title: config.titleLabel ? title.trim() : null,
        body: config.bodyLabel ? body.trim() : null,
        imageUri,
      },
      {
        onSuccess: onClose,
        onError: (e) => setError(getApiErrorMessage(e, 'Konten tidak dapat disimpan.')),
      }
    );
  };

  const input = [styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }];
  const previewWidth = config.aspectRatio >= 1 ? 360 : 220;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.modal, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={() => {}}>
          <View style={styles.modalHead}>
            <ThemedText style={[styles.modalTitle, { color: theme.text }]}>
              {isEdit ? 'Ubah' : 'Tambah'} {config.itemName} · {config.label}
            </ThemedText>
            <Pressable onPress={onClose} style={[styles.closeBtn, clickable]} accessibilityRole="button" accessibilityLabel="Tutup">
              <AdminIcon name="x" color={theme.textSecondary} size={20} />
            </Pressable>
          </View>

          <View style={styles.formRow}>
            {/* Pratinjau dengan rasio yang sama seperti di beranda (bagian bergambar saja) */}
            {config.hasImage ? (
            <View style={styles.previewCol}>
              <Pressable
                onPress={choose}
                disabled={picking}
                style={[
                  styles.preview,
                  clickable,
                  {
                    width: previewWidth,
                    aspectRatio: config.aspectRatio,
                    borderColor: theme.border,
                    backgroundColor: theme.backgroundElement,
                    borderRadius: state.section === 'TESTIMONIAL' ? previewWidth / 2 : 14,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Pilih gambar"
              >
                {previewUri ? (
                  <Image source={{ uri: previewUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                ) : (
                  <View style={styles.previewEmpty}>
                    <AdminIcon name="image" color={theme.textSecondary} size={30} />
                    <ThemedText style={[styles.small, { color: theme.textSecondary }]}>Klik untuk memilih gambar</ThemedText>
                  </View>
                )}
                {picking ? <ActivityIndicator style={StyleSheet.absoluteFill} color={theme.primary} /> : null}
              </Pressable>
              <Pressable onPress={choose} disabled={picking} style={[styles.outlineBtn, clickable, { borderColor: theme.primary }]} accessibilityRole="button">
                <ThemedText style={[styles.outlineText, { color: theme.primary }]}>{previewUri ? 'Ganti gambar' : 'Pilih gambar'}</ThemedText>
              </Pressable>
              <ThemedText style={[styles.small, { color: theme.textSecondary, maxWidth: previewWidth }]}>{config.imageHint}</ThemedText>
            </View>
            ) : null}

            <View style={[styles.flex, styles.fields]}>
              {config.titleLabel ? (
                <View style={styles.field}>
                  <ThemedText style={[styles.label, { color: theme.text }]}>{config.titleLabel}</ThemedText>
                  <TextInput
                    value={title}
                    onChangeText={setTitle}
                    maxLength={config.titleMax}
                    placeholder="Mis. Bunda Rina, Wates"
                    placeholderTextColor={theme.textSecondary}
                    style={input}
                  />
                  <ThemedText style={[styles.counter, { color: theme.textSecondary }]}>{title.trim().length}/{config.titleMax}</ThemedText>
                </View>
              ) : null}

              {config.bodyLabel ? (
                <View style={styles.field}>
                  <ThemedText style={[styles.label, { color: theme.text }]}>{config.bodyLabel}</ThemedText>
                  <TextInput
                    value={body}
                    onChangeText={setBody}
                    maxLength={config.bodyMax}
                    multiline
                    placeholder={
                      state.section === 'ABOUT'
                        ? 'Mis. LUANNA adalah katering MPASI harian dari bahan organik pilihan, tanpa pengawet dan MSG, diantar segar setiap pagi.'
                        : 'Mis. Si kecil jadi lahap makan, menunya ganti tiap hari.'
                    }
                    placeholderTextColor={theme.textSecondary}
                    style={[input, styles.textarea]}
                  />
                  <ThemedText style={[styles.counter, { color: theme.textSecondary }]}>{body.trim().length}/{config.bodyMax}</ThemedText>
                  {state.section === 'ABOUT' ? (
                    <ThemedText style={[styles.small, { color: theme.textSecondary }]}>
                      Tampil di beranda di atas Info terbaru. Bila ada beberapa teks aktif, yang tampil hanya yang paling atas.
                    </ThemedText>
                  ) : null}
                </View>
              ) : null}

              {!config.titleLabel && !config.bodyLabel ? (
                <ThemedText style={[styles.body, { color: theme.textSecondary }]}>
                  {state.section === 'NEWS'
                    ? 'Banner Info terbaru hanya berupa gambar dan tidak bisa diklik. Tulis informasinya langsung di desain banner.'
                    : state.section === 'POPUP'
                      ? 'Pop-up promo muncul sekali per sesi saat beranda dibuka, hanya berupa gambar dan tidak bisa diklik. Bila ada beberapa promo aktif, yang tampil hanya yang paling atas.'
                      : 'Kebanggaan kami hanya berupa gambar. Tulis pesannya langsung di desain gambar.'}
                </ThemedText>
              ) : null}

              {error ? <ThemedText style={[styles.body, { color: theme.danger }]}>{error}</ThemedText> : null}

              <View style={styles.modalActions}>
                <Pressable onPress={onClose} style={[styles.secondaryBtn, clickable, { backgroundColor: theme.backgroundElement }]} accessibilityRole="button">
                  <ThemedText style={[styles.secondaryText, { color: theme.text }]}>Batal</ThemedText>
                </Pressable>
                <Pressable
                  onPress={submit}
                  disabled={save.isPending || picking}
                  style={[styles.primaryBtn, clickable, { backgroundColor: theme.primary }, (save.isPending || picking) && styles.disabled]}
                  accessibilityRole="button"
                >
                  {save.isPending ? <ActivityIndicator color="#FFFFFF" /> : <ThemedText style={styles.primaryText}>Simpan</ThemedText>}
                </Pressable>
              </View>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 24, gap: 16, paddingBottom: 48, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  flex: { flex: 1, gap: 4 },
  loader: { marginTop: 30 },
  body: { fontSize: 14, lineHeight: 20 },
  small: { fontSize: 13, lineHeight: 18 },
  tabs: { flexDirection: 'row', gap: 8, borderBottomWidth: 1 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 12, borderBottomWidth: 2 },
  tabText: { fontSize: 15, fontWeight: '600' },
  count: { borderRadius: 999, paddingHorizontal: 8, minWidth: 24, alignItems: 'center' },
  countText: { fontSize: 13, fontWeight: '700' },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, paddingHorizontal: 16, height: 42 },
  addText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  emptyCard: { borderWidth: 1, borderRadius: 14, padding: 32, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1, borderRadius: 14, padding: 12 },
  inactive: { opacity: 0.6 },
  thumb: { height: THUMB_HEIGHT, borderRadius: 10 },
  rowTitle: { fontSize: 16, fontWeight: '700' },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowActions: { alignItems: 'flex-end', gap: 10 },
  iconRow: { flexDirection: 'row', gap: 6 },
  iconBtn: { width: 36, height: 36, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modal: { width: '100%', maxWidth: 820, borderWidth: 1, borderRadius: 16, padding: 20, gap: 16 },
  modalHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalTitle: { flex: 1, fontSize: 18, fontWeight: '700' },
  closeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  formRow: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  previewCol: { gap: 10, alignItems: 'flex-start' },
  preview: { borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  previewEmpty: { alignItems: 'center', gap: 6, padding: 12 },
  outlineBtn: { borderWidth: 1.5, borderRadius: 9, paddingHorizontal: 14, height: 36, justifyContent: 'center' },
  outlineText: { fontSize: 13, fontWeight: '700' },
  fields: { gap: 14 },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  textarea: { minHeight: 110, textAlignVertical: 'top' },
  counter: { fontSize: 12, alignSelf: 'flex-end' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  secondaryBtn: { borderRadius: 10, paddingHorizontal: 18, height: 42, justifyContent: 'center' },
  secondaryText: { fontSize: 14, fontWeight: '600' },
  primaryBtn: { borderRadius: 10, paddingHorizontal: 22, height: 42, minWidth: 110, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
