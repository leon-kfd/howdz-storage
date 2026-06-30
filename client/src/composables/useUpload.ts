import { ref } from 'vue';
import type { UploadProgress } from '../types';
import { calculateFileHash, splitFileIntoChunks } from '../utils/hash';
import {
  checkFileHash,
  initUpload,
  getUploadedChunks,
  uploadChunk,
  mergeChunks,
} from '../api';

const CHUNK_SIZE = 2 * 1024 * 1024; // 2MB

// Store upload state for resume
interface UploadState {
  file: File;
  parentId: number | null;
  hash?: string;
  uploadId?: string;
  chunks?: Blob[];
  totalChunks?: number;
  running: boolean;
}

const uploadStates = new Map<string, UploadState>();

export function useUpload() {
  const uploads = ref<UploadProgress[]>([]);

  function updateUpload(fileId: string, updates: Partial<UploadProgress>) {
    const index = uploads.value.findIndex((u) => u.fileId === fileId);
    if (index !== -1) {
      uploads.value[index] = { ...uploads.value[index], ...updates };
    }
  }

  function getUpload(fileId: string): UploadProgress | undefined {
    return uploads.value.find((u) => u.fileId === fileId);
  }

  /**
   * Wait while paused, returns true if resumed, false if cancelled
   */
  function waitWhilePaused(fileId: string): Promise<boolean> {
    return new Promise((resolve) => {
      const check = () => {
        const upload = getUpload(fileId);
        if (!upload || upload.status === 'error') {
          resolve(false);
          return;
        }
        if (upload.status !== 'paused') {
          resolve(true);
          return;
        }
        setTimeout(check, 200);
      };
      check();
    });
  }

  /**
   * Internal: run the actual upload process for a file
   */
  async function runUpload(fileId: string) {
    const state = uploadStates.get(fileId);
    if (!state || state.running) return;
    state.running = true;

    const { file, parentId } = state;

    try {
      // Step 1: Calculate file hash (if not already done)
      if (!state.hash) {
        const hash = await calculateFileHash(file, (p) => {
          const upload = getUpload(fileId);
          if (upload?.status !== 'hashing' && upload?.status !== 'uploading') return;
          updateUpload(fileId, { progress: p * 0.3 });
        });

        // Check if paused after hash
        if (getUpload(fileId)?.status === 'paused') {
          state.hash = hash;
          state.running = false;
          const resumed = await waitWhilePaused(fileId);
          if (!resumed) return;
          state.running = true;
        } else {
          state.hash = hash;
        }
      }

      // Step 2: Check for instant upload
      updateUpload(fileId, { status: 'uploading', progress: 30 });
      const checkResult = await checkFileHash(state.hash);

      if (checkResult.exists) {
        updateUpload(fileId, { progress: 100, status: 'complete' });
        uploadStates.delete(fileId);
        return checkResult.file;
      }

      // Step 3: Initialize chunked upload (if not already done)
      if (!state.uploadId) {
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
        const { uploadId } = await initUpload(
          file.name,
          file.size,
          state.hash,
          parentId,
          totalChunks
        );
        state.uploadId = uploadId;
        state.totalChunks = totalChunks;
      }

      updateUpload(fileId, { uploadId: state.uploadId });

      // Step 4: Get already uploaded chunks (for resume)
      const { chunks: uploadedChunks } = await getUploadedChunks(state.uploadId);
      const uploadedSet = new Set(uploadedChunks);

      // Step 5: Split file into chunks (if not already done)
      if (!state.chunks) {
        state.chunks = splitFileIntoChunks(file, CHUNK_SIZE);
      }

      let completedChunks = uploadedChunks.length;

      // Step 6: Upload remaining chunks
      for (let i = 0; i < state.chunks.length; i++) {
        // Check if paused
        const currentUpload = getUpload(fileId);
        if (!currentUpload || currentUpload.status === 'error') {
          state.running = false;
          return;
        }
        if (currentUpload.status === 'paused') {
          state.running = false;
          const resumed = await waitWhilePaused(fileId);
          if (!resumed) return;
          state.running = true;
        }

        // Skip already uploaded chunks
        if (uploadedSet.has(i)) {
          continue;
        }

        await uploadChunk(state.uploadId, i, state.hash, state.chunks[i]);

        completedChunks++;
        const chunkProgress = (completedChunks / state.totalChunks!) * 70;
        updateUpload(fileId, { progress: 30 + chunkProgress });
      }

      // Step 7: Merge chunks
      updateUpload(fileId, { status: 'merging', progress: 95 });

      const result = await mergeChunks(
        state.uploadId,
        file.name,
        state.hash,
        file.size,
        parentId,
        state.totalChunks!
      );

      updateUpload(fileId, { progress: 100, status: 'complete' });
      uploadStates.delete(fileId);

      return result.file;
    } catch (error) {
      const upload = getUpload(fileId);
      if (upload?.status !== 'paused') {
        updateUpload(fileId, {
          status: 'error',
          error: error instanceof Error ? error.message : 'Upload failed',
        });
      }
      state.running = false;
      throw error;
    } finally {
      state.running = false;
    }
  }

  async function uploadFile(file: File, parentId: number | null) {
    const fileId = `${file.name}-${Date.now()}`;

    // Store state for resume
    uploadStates.set(fileId, { file, parentId, running: false });

    const initialProgress: UploadProgress = {
      fileId,
      fileName: file.name,
      progress: 0,
      speed: 0,
      status: 'hashing',
    };

    uploads.value = [...uploads.value, initialProgress];

    return await runUpload(fileId);
  }

  function pauseUpload(fileId: string) {
    const upload = getUpload(fileId);
    if (upload && (upload.status === 'uploading' || upload.status === 'hashing')) {
      updateUpload(fileId, { status: 'paused' });
    }
  }

  function resumeUpload(fileId: string) {
    const upload = getUpload(fileId);
    const state = uploadStates.get(fileId);
    if (upload && upload.status === 'paused' && state) {
      // Just change status - the waitWhilePaused in runUpload will pick it up
      updateUpload(fileId, { status: 'uploading' });
    }
  }

  function removeUpload(fileId: string) {
    updateUpload(fileId, { status: 'error' });
    uploadStates.delete(fileId);
    uploads.value = uploads.value.filter((u) => u.fileId !== fileId);
  }

  function clearCompleted() {
    uploads.value = uploads.value.filter((u) => u.status !== 'complete');
  }

  return {
    uploads,
    uploadFile,
    pauseUpload,
    resumeUpload,
    removeUpload,
    clearCompleted,
  };
}
