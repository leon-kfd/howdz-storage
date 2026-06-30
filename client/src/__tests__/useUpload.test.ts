import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useUpload } from '../composables/useUpload';
import type { FileItem } from '../types';

// Mock the API functions
const mockCheckFileHash = vi.fn();
const mockInitUpload = vi.fn();
const mockGetUploadedChunks = vi.fn();
const mockUploadChunk = vi.fn();
const mockMergeChunks = vi.fn();

vi.mock('../api', () => ({
  checkFileHash: (...args: any[]) => mockCheckFileHash(...args),
  initUpload: (...args: any[]) => mockInitUpload(...args),
  getUploadedChunks: (...args: any[]) => mockGetUploadedChunks(...args),
  uploadChunk: (...args: any[]) => mockUploadChunk(...args),
  mergeChunks: (...args: any[]) => mockMergeChunks(...args),
}));

// Mock the hash utility
vi.mock('../utils/hash', () => ({
  calculateFileHash: vi.fn().mockResolvedValue('mock-hash-123'),
  splitFileIntoChunks: vi.fn().mockReturnValue([new Blob(['chunk1']), new Blob(['chunk2'])]),
}));

describe('useUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should initialize with empty uploads', () => {
    const { uploads } = useUpload();

    expect(uploads.value).toEqual([]);
  });

  it('should upload file successfully (instant upload)', async () => {
    const mockFile = new File(['content'], 'test.txt', { type: 'text/plain' });
    mockCheckFileHash.mockResolvedValue({ exists: true, file: { id: 1, name: 'test.txt' } as FileItem });

    const { uploadFile, uploads } = useUpload();

    const result = await uploadFile(mockFile, null);

    expect(result).toEqual({ id: 1, name: 'test.txt' });
    expect(uploads.value.length).toBe(1);
    expect(uploads.value[0].status).toBe('complete');
  });

  it('should upload file with chunked upload', async () => {
    const mockFile = new File(['content'], 'test.txt', { type: 'text/plain' });
    mockCheckFileHash.mockResolvedValue({ exists: false });
    mockInitUpload.mockResolvedValue({ uploadId: 'upload-123' });
    mockGetUploadedChunks.mockResolvedValue({ chunks: [] });
    mockUploadChunk.mockResolvedValue(undefined);
    mockMergeChunks.mockResolvedValue({
      success: true,
      file: { id: 1, name: 'test.txt' } as FileItem,
    });

    const { uploadFile, uploads } = useUpload();

    const result = await uploadFile(mockFile, null);

    expect(result).toEqual({ id: 1, name: 'test.txt' });
    expect(uploads.value.length).toBe(1);
    expect(uploads.value[0].status).toBe('complete');
    expect(mockCheckFileHash).toHaveBeenCalledWith('mock-hash-123');
    expect(mockInitUpload).toHaveBeenCalled();
    expect(mockMergeChunks).toHaveBeenCalled();
  });

  it('should skip already uploaded chunks', async () => {
    const mockFile = new File(['content'], 'test.txt', { type: 'text/plain' });
    mockCheckFileHash.mockResolvedValue({ exists: false });
    mockInitUpload.mockResolvedValue({ uploadId: 'upload-123' });
    mockGetUploadedChunks.mockResolvedValue({ chunks: [0] }); // First chunk already uploaded
    mockUploadChunk.mockResolvedValue(undefined);
    mockMergeChunks.mockResolvedValue({
      success: true,
      file: { id: 1, name: 'test.txt' } as FileItem,
    });

    const { uploadFile } = useUpload();

    await uploadFile(mockFile, null);

    // Should only upload 1 chunk (chunk 1), not chunk 0
    expect(mockUploadChunk).toHaveBeenCalledTimes(1);
    expect(mockUploadChunk).toHaveBeenCalledWith('upload-123', 1, 'mock-hash-123', expect.any(Blob));
  });

  it('should handle upload error', async () => {
    const mockFile = new File(['content'], 'test.txt', { type: 'text/plain' });
    mockCheckFileHash.mockRejectedValue(new Error('Network error'));

    const { uploadFile, uploads } = useUpload();

    await expect(uploadFile(mockFile, null)).rejects.toThrow('Network error');
    expect(uploads.value[0].status).toBe('error');
    expect(uploads.value[0].error).toBe('Network error');
  });

  it('should remove upload from list', () => {
    const { uploads, removeUpload } = useUpload();

    // Manually add an upload
    uploads.value.push({
      fileId: 'test-123',
      fileName: 'test.txt',
      progress: 100,
      speed: 0,
      status: 'complete',
    });

    removeUpload('test-123');

    expect(uploads.value.length).toBe(0);
  });

  it('should clear completed uploads', () => {
    const { uploads, clearCompleted } = useUpload();

    // Manually add uploads
    uploads.value.push(
      { fileId: '1', fileName: 'a.txt', progress: 100, speed: 0, status: 'complete' },
      { fileId: '2', fileName: 'b.txt', progress: 50, speed: 0, status: 'uploading' },
      { fileId: '3', fileName: 'c.txt', progress: 100, speed: 0, status: 'complete' }
    );

    clearCompleted();

    expect(uploads.value.length).toBe(1);
    expect(uploads.value[0].fileId).toBe('2');
  });
});
