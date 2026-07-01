import axios from 'axios';
import type { FileItem, CheckResponse, InitUploadResponse, ChunksResponse, MergeResponse } from '../types';

const api = axios.create({
  baseURL: '/api',
});

// Files API
export async function listFiles(parentId: number | null = null): Promise<FileItem[]> {
  const params = parentId !== null ? { parentId } : {};
  const { data } = await api.get('/files', { params });
  return data;
}

export async function createFolder(name: string, parentId: number | null = null): Promise<FileItem> {
  const { data } = await api.post('/files/folder', { name, parentId });
  return data;
}

export async function renameFile(id: number, name: string): Promise<FileItem> {
  const { data } = await api.put(`/files/${id}/rename`, { name });
  return data;
}

export async function deleteFile(id: number): Promise<void> {
  await api.delete(`/files/${id}`);
}

export async function restoreFile(id: number): Promise<FileItem> {
  const { data } = await api.post(`/files/${id}/restore`);
  return data;
}

export async function permanentDeleteFile(id: number): Promise<void> {
  await api.delete(`/files/${id}/permanent`);
}

// Recycle bin API
export async function listRecycleBin(): Promise<FileItem[]> {
  const { data } = await api.get('/files/recycle');
  return data;
}

export async function emptyRecycleBin(): Promise<void> {
  await api.delete('/files/recycle');
}

// Upload API
export async function checkFileHash(hash: string): Promise<CheckResponse> {
  const { data } = await api.post('/upload/check', { hash });
  return data;
}

export async function initUpload(fileName: string, fileSize: number, fileHash: string, parentId: number | null, totalChunks: number): Promise<InitUploadResponse> {
  const { data } = await api.post('/upload/init', { fileName, fileSize, fileHash, parentId, totalChunks });
  return data;
}

export async function getUploadedChunks(uploadId: string): Promise<ChunksResponse> {
  const { data } = await api.get('/upload/chunks', { params: { uploadId } });
  return data;
}

export async function uploadChunk(uploadId: string, chunkIndex: number, fileHash: string, chunk: Blob): Promise<void> {
  const formData = new FormData();
  formData.append('uploadId', uploadId);
  formData.append('chunkIndex', chunkIndex.toString());
  formData.append('fileHash', fileHash);
  formData.append('chunk', chunk);
  await api.post('/upload/chunk', formData);
}

export async function mergeChunks(uploadId: string, fileName: string, fileHash: string, fileSize: number, parentId: number | null, totalChunks: number): Promise<MergeResponse> {
  const { data } = await api.post('/upload/merge', { uploadId, fileName, fileHash, fileSize, parentId, totalChunks });
  return data;
}

// Download API
export function getDownloadUrl(fileId: number): string {
  return `/api/download/${fileId}`;
}

// Batch Operations API
export async function batchDeleteFiles(ids: number[]): Promise<void> {
  await api.post('/files/batch-delete', { ids });
}

export async function copyFiles(ids: number[], targetParentId: number | null): Promise<FileItem[]> {
  const { data } = await api.post('/files/copy', { ids, targetParentId });
  return data.copied;
}

export async function moveFiles(ids: number[], targetParentId: number | null): Promise<FileItem[]> {
  const { data } = await api.post('/files/move', { ids, targetParentId });
  return data.moved;
}
