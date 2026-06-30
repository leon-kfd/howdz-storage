import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';

// Mock axios
vi.mock('axios', () => {
  const mockAxios = {
    create: vi.fn(() => mockAxios),
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  };
  return { default: mockAxios };
});

// Import after mocking
import {
  listFiles,
  createFolder,
  renameFile,
  deleteFile,
  restoreFile,
  permanentDeleteFile,
  listRecycleBin,
  emptyRecycleBin,
  checkFileHash,
  initUpload,
  getUploadedChunks,
  uploadChunk,
  mergeChunks,
  getDownloadUrl,
} from '../api';

const mockApi = vi.mocked(axios);

describe('API Layer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Files API', () => {
    it('should list files', async () => {
      const mockFiles = [
        { id: 1, name: 'test.txt', type: 'file' },
        { id: 2, name: 'docs', type: 'folder' },
      ];
      mockApi.get.mockResolvedValue({ data: mockFiles });

      const result = await listFiles(null);

      expect(result).toEqual(mockFiles);
    });

    it('should list files with parentId', async () => {
      const mockFiles = [{ id: 3, name: 'child.txt', type: 'file' }];
      mockApi.get.mockResolvedValue({ data: mockFiles });

      const result = await listFiles(1);

      expect(result).toEqual(mockFiles);
    });

    it('should create folder', async () => {
      const mockFolder = { id: 1, name: 'New Folder', type: 'folder' };
      mockApi.post.mockResolvedValue({ data: mockFolder });

      const result = await createFolder('New Folder', null);

      expect(result).toEqual(mockFolder);
    });

    it('should rename file', async () => {
      const mockFile = { id: 1, name: 'renamed.txt', type: 'file' };
      mockApi.put.mockResolvedValue({ data: mockFile });

      const result = await renameFile(1, 'renamed.txt');

      expect(result).toEqual(mockFile);
    });

    it('should delete file', async () => {
      mockApi.delete.mockResolvedValue({ data: { success: true } });

      await deleteFile(1);

      expect(mockApi.delete).toHaveBeenCalledWith('/files/1');
    });

    it('should restore file', async () => {
      const mockFile = { id: 1, name: 'restored.txt', type: 'file', is_deleted: 0 };
      mockApi.post.mockResolvedValue({ data: mockFile });

      const result = await restoreFile(1);

      expect(result).toEqual(mockFile);
    });

    it('should permanently delete file', async () => {
      mockApi.delete.mockResolvedValue({ data: { success: true } });

      await permanentDeleteFile(1);

      expect(mockApi.delete).toHaveBeenCalledWith('/files/1/permanent');
    });
  });

  describe('Recycle Bin API', () => {
    it('should list recycle bin', async () => {
      const mockFiles = [{ id: 1, name: 'deleted.txt', is_deleted: 1 }];
      mockApi.get.mockResolvedValue({ data: mockFiles });

      const result = await listRecycleBin();

      expect(result).toEqual(mockFiles);
    });

    it('should empty recycle bin', async () => {
      mockApi.delete.mockResolvedValue({ data: { success: true } });

      await emptyRecycleBin();

      expect(mockApi.delete).toHaveBeenCalledWith('/files/recycle');
    });
  });

  describe('Upload API', () => {
    it('should check file hash', async () => {
      const mockResult = { exists: false };
      mockApi.post.mockResolvedValue({ data: mockResult });

      const result = await checkFileHash('abc123');

      expect(result).toEqual(mockResult);
    });

    it('should initialize upload', async () => {
      const mockResult = { uploadId: 'upload-123' };
      mockApi.post.mockResolvedValue({ data: mockResult });

      const result = await initUpload('test.txt', 1024, 'hash123', null, 1);

      expect(result).toEqual(mockResult);
    });

    it('should get uploaded chunks', async () => {
      const mockResult = { chunks: [0, 1, 2] };
      mockApi.get.mockResolvedValue({ data: mockResult });

      const result = await getUploadedChunks('upload-123');

      expect(result).toEqual(mockResult);
    });

    it('should upload chunk', async () => {
      mockApi.post.mockResolvedValue({ data: { success: true } });

      const chunk = new Blob(['chunk data']);
      await uploadChunk('upload-123', 0, 'hash123', chunk);

      expect(mockApi.post).toHaveBeenCalled();
    });

    it('should merge chunks', async () => {
      const mockResult = { success: true, file: { id: 1, name: 'test.txt' } };
      mockApi.post.mockResolvedValue({ data: mockResult });

      const result = await mergeChunks('upload-123', 'test.txt', 'hash123', 1024, null, 1);

      expect(result).toEqual(mockResult);
    });
  });

  describe('Download API', () => {
    it('should generate download URL', () => {
      const url = getDownloadUrl(123);

      expect(url).toBe('/api/download/123');
    });
  });
});
