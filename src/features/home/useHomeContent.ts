import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { api } from '@/services/api';
import { ApiErrorBody } from '@/services/apiError';
import type { HomeContent, HomePublishedContent, HomeSection, SaveHomeContentInput } from '@/types/homeContent';

type ApiError = AxiosError<ApiErrorBody>;

export const HOME_CONTENT_KEYS = {
  all: ['home-content'] as const,
  published: () => [...HOME_CONTENT_KEYS.all, 'published'] as const,
  admin: () => [...HOME_CONTENT_KEYS.all, 'admin'] as const,
};

const IMAGE_QUALITY = 0.82;

// ==========================================
// Beranda (tanpa login)
// ==========================================

/** Konten aktif beranda. Jarang berubah: disimpan 5 menit sebelum dianggap usang. */
export const usePublishedHomeContent = () =>
  useQuery<HomePublishedContent, ApiError>({
    queryKey: HOME_CONTENT_KEYS.published(),
    queryFn: async () => (await api.get<HomePublishedContent>('/HomeContent/GetPublished')).data,
    staleTime: 5 * 60 * 1000,
  });

// ==========================================
// Admin
// ==========================================

export const useAdminHomeContents = () =>
  useQuery<HomeContent[], ApiError>({
    queryKey: HOME_CONTENT_KEYS.admin(),
    queryFn: async () => (await api.get<HomeContent[]>('/HomeContent/GetAll')).data,
  });

const useInvalidate = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: HOME_CONTENT_KEYS.all });
};

/**
 * Pilih gambar dari galeri lalu perkecil (lebar maks. sesuai bagian) dan simpan sebagai JPEG.
 * Null bila dibatalkan.
 */
export async function pickHomeImage(maxWidth: number): Promise<string | null> {
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error('Izin akses galeri dibutuhkan untuk memilih gambar.');
  }
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 });
  if (result.canceled || !result.assets?.[0]) return null;

  const { uri } = result.assets[0];
  const loaded = await ImageManipulator.ImageManipulator.manipulate(uri).renderAsync();
  if (!loaded.width || !loaded.height) throw new Error('Gambar tidak bisa dibaca. Coba pilih gambar lain.');

  const context = ImageManipulator.ImageManipulator.manipulate(uri);
  if (loaded.width > maxWidth) context.resize({ width: maxWidth });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: IMAGE_QUALITY, format: ImageManipulator.SaveFormat.JPEG });
  return saved.uri;
}

async function buildForm(input: SaveHomeContentInput): Promise<FormData> {
  const form = new FormData();
  form.append('section', input.section);
  if (input.title) form.append('title', input.title);
  if (input.body) form.append('body', input.body);
  if (input.imageUri) {
    if (Platform.OS === 'web') {
      const blob = await (await fetch(input.imageUri)).blob();
      form.append('file', blob, 'image.jpg');
    } else {
      form.append('file', { uri: input.imageUri, name: 'image.jpg', type: 'image/jpeg' } as unknown as Blob);
    }
  }
  return form;
}

export const useSaveHomeContent = () => {
  const invalidate = useInvalidate();
  return useMutation<HomeContent, ApiError, SaveHomeContentInput>({
    mutationFn: async (input) => {
      const form = await buildForm(input);
      // Header multipart wajib: tanpa ini axios mengubah FormData menjadi JSON (lihat useAvatar)
      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      return input.id
        ? (await api.put<HomeContent>('/HomeContent/Update', form, { ...config, params: { id: input.id } })).data
        : (await api.post<HomeContent>('/HomeContent/Create', form, config)).data;
    },
    onSuccess: invalidate,
  });
};

export const useSetHomeContentActive = () => {
  const invalidate = useInvalidate();
  return useMutation<HomeContent, ApiError, { id: string; isActive: boolean }>({
    mutationFn: async ({ id, isActive }) => (await api.put<HomeContent>('/HomeContent/SetActive', { isActive }, { params: { id } })).data,
    onSuccess: invalidate,
  });
};

export const useReorderHomeContent = () => {
  const invalidate = useInvalidate();
  return useMutation<HomeContent[], ApiError, { section: HomeSection; ids: string[] }>({
    mutationFn: async (data) => (await api.put<HomeContent[]>('/HomeContent/Reorder', data)).data,
    onSuccess: invalidate,
  });
};

export const useDeleteHomeContent = () => {
  const invalidate = useInvalidate();
  return useMutation<unknown, ApiError, string>({
    mutationFn: async (id) => (await api.delete('/HomeContent/Delete', { params: { id } })).data,
    onSuccess: invalidate,
  });
};
