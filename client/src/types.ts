export interface FileItem {
  id: number;
  name: string;
  type: 'file' | 'folder';
  mime_type: string | null;
  size: number;
  hash: string | null;
  parent_id: number | null;
  storage_path: string | null;
  is_deleted: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UploadProgress {
  fileId: string;
  fileName: string;
  progress: number;
  speed: number;
  status: 'pending' | 'hashing' | 'uploading' | 'merging' | 'complete' | 'error' | 'paused';
  error?: string;
  uploadId?: string;
  abortController?: AbortController;
}

export interface CheckResponse {
  exists: boolean;
  file?: FileItem;
}

export interface InitUploadResponse {
  uploadId: string;
}

export interface ChunksResponse {
  chunks: number[];
}

export interface MergeResponse {
  success: boolean;
  file: FileItem;
}
