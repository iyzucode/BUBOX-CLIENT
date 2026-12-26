import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';

import { api } from '@/services/api';
import { ApiErrorBody } from '@/services/apiError';
import type { AdminKnowledge, Knowledge, SaveKnowledgeInput } from '@/types/knowledge';

type ApiError = AxiosError<ApiErrorBody>;

const KEY = ['knowledge'] as const;

/** Materi yang tampil di menu Profil > Pengetahuan (tanpa login). */
export const useKnowledges = () =>
  useQuery<Knowledge[], ApiError>({
    queryKey: [...KEY, 'published'],
    queryFn: async () => (await api.get<Knowledge[]>('/Knowledge/GetPublished')).data,
  });

export const useAdminKnowledges = () =>
  useQuery<AdminKnowledge[], ApiError>({
    queryKey: [...KEY, 'admin'],
    queryFn: async () => (await api.get<AdminKnowledge[]>('/Knowledge/GetAll')).data,
  });

const useKnowledgeMutation = <T>(mutationFn: (input: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation<unknown, ApiError, T>({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
};

export const useSaveKnowledge = () =>
  useKnowledgeMutation<SaveKnowledgeInput>(({ id, title, file }) => {
    const form = new FormData();
    form.append('title', title);
    if (file) form.append('file', file, file.name);
    // Header multipart wajib: tanpa ini axios mengubah FormData menjadi JSON (lihat useAvatar)
    const config = { headers: { 'Content-Type': 'multipart/form-data' } };
    return id ? api.put('/Knowledge/Update', form, { ...config, params: { id } }) : api.post('/Knowledge/Create', form, config);
  });

export const useSetKnowledgeActive = () =>
  useKnowledgeMutation<{ id: string; isActive: boolean }>(({ id, isActive }) =>
    api.put('/Knowledge/SetActive', { isActive }, { params: { id } })
  );

export const useReorderKnowledge = () => useKnowledgeMutation<string[]>((ids) => api.put('/Knowledge/Reorder', { ids }));

export const useDeleteKnowledge = () => useKnowledgeMutation<string>((id) => api.delete('/Knowledge/Delete', { params: { id } }));
