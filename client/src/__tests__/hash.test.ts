import { describe, it, expect } from 'vitest';
import { calculateFileHash, splitFileIntoChunks } from '../utils/hash';

describe('Hash Utility', () => {
  describe('calculateFileHash', () => {
    it('should calculate hash for small file', async () => {
      const content = 'Hello, World!';
      const blob = new Blob([content]);
      const file = new File([blob], 'test.txt', { type: 'text/plain' });

      const hash = await calculateFileHash(file);

      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
      expect(hash.length).toBe(32); // MD5 hash is 32 characters
    });

    it('should return same hash for same content', async () => {
      const content = 'Same content';
      const blob1 = new Blob([content]);
      const blob2 = new Blob([content]);
      const file1 = new File([blob1], 'file1.txt', { type: 'text/plain' });
      const file2 = new File([blob2], 'file2.txt', { type: 'text/plain' });

      const hash1 = await calculateFileHash(file1);
      const hash2 = await calculateFileHash(file2);

      expect(hash1).toBe(hash2);
    });

    it('should return different hash for different content', async () => {
      const blob1 = new Blob(['Content A']);
      const blob2 = new Blob(['Content B']);
      const file1 = new File([blob1], 'file1.txt', { type: 'text/plain' });
      const file2 = new File([blob2], 'file2.txt', { type: 'text/plain' });

      const hash1 = await calculateFileHash(file1);
      const hash2 = await calculateFileHash(file2);

      expect(hash1).not.toBe(hash2);
    });

    it('should call progress callback', async () => {
      const content = 'Test content';
      const blob = new Blob([content]);
      const file = new File([blob], 'test.txt', { type: 'text/plain' });

      const progressCalls: number[] = [];
      await calculateFileHash(file, (progress) => {
        progressCalls.push(progress);
      });

      expect(progressCalls.length).toBeGreaterThan(0);
      expect(progressCalls[progressCalls.length - 1]).toBe(100);
    });
  });

  describe('splitFileIntoChunks', () => {
    it('should split file into chunks', () => {
      const content = 'A'.repeat(1024 * 1024 * 5); // 5MB
      const blob = new Blob([content]);
      const file = new File([blob], 'test.bin', { type: 'application/octet-stream' });

      const chunks = splitFileIntoChunks(file, 1024 * 1024); // 1MB chunks

      expect(chunks.length).toBe(5);
    });

    it('should handle file smaller than chunk size', () => {
      const content = 'Small file';
      const blob = new Blob([content]);
      const file = new File([blob], 'test.txt', { type: 'text/plain' });

      const chunks = splitFileIntoChunks(file, 1024 * 1024);

      expect(chunks.length).toBe(1);
    });

    it('should handle empty file', () => {
      const blob = new Blob([]);
      const file = new File([blob], 'empty.txt', { type: 'text/plain' });

      const chunks = splitFileIntoChunks(file);

      expect(chunks.length).toBe(0); // Empty file creates no chunks
    });
  });
});
