import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { run, get, all } from '../db.js';
import { generateStoragePath, saveChunk, mergeChunks, cleanupChunks, getChunkPath } from '../storage.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// POST /api/upload/check — Check if file already exists (instant upload)
router.post('/check', (req, res) => {
  try {
    const { hash } = req.body;
    if (!hash) {
      return res.status(400).json({ error: 'Hash is required' });
    }

    // Find existing file with same hash (not deleted)
    const existing = get(
      `SELECT * FROM files WHERE hash = ? AND type = 'file' AND is_deleted = 0`,
      hash
    );

    if (existing) {
      res.json({ exists: true, file: existing });
    } else {
      res.json({ exists: false });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/upload/init — Initialize chunked upload
router.post('/init', (req, res) => {
  try {
    const { fileName, fileSize, fileHash, parentId, totalChunks } = req.body;

    if (!fileName || !fileHash || !totalChunks) {
      return res.status(400).json({ error: 'fileName, fileHash, and totalChunks are required' });
    }

    const uploadId = uuidv4();

    res.json({ uploadId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/upload/chunks?uploadId= — List uploaded chunks
router.get('/chunks', (req, res) => {
  try {
    const { uploadId } = req.query;
    if (!uploadId) {
      return res.status(400).json({ error: 'uploadId is required' });
    }

    const chunks = all(
      `SELECT chunk_index FROM upload_chunks WHERE upload_id = ? ORDER BY chunk_index`,
      uploadId
    );

    res.json({ chunks: chunks.map(c => c.chunk_index) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/upload/chunk — Upload single chunk
router.post('/chunk', upload.single('chunk'), (req, res) => {
  try {
    const { uploadId, chunkIndex, fileHash } = req.body;

    if (!uploadId || chunkIndex === undefined || !fileHash) {
      return res.status(400).json({ error: 'uploadId, chunkIndex, and fileHash are required' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No chunk file provided' });
    }

    // Save chunk to disk
    const chunkPath = saveChunk(uploadId, parseInt(chunkIndex), req.file.buffer);

    // Record in database
    run(
      `INSERT OR REPLACE INTO upload_chunks (upload_id, file_hash, chunk_index, chunk_path) VALUES (?, ?, ?, ?)`,
      uploadId, fileHash, parseInt(chunkIndex), chunkPath
    );

    res.json({ success: true, chunkIndex: parseInt(chunkIndex) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/upload/merge — Merge chunks into final file
router.post('/merge', (req, res) => {
  try {
    const { uploadId, fileName, fileHash, fileSize, parentId, totalChunks } = req.body;

    if (!uploadId || !fileName || !fileHash || !totalChunks) {
      return res.status(400).json({ error: 'uploadId, fileName, fileHash, and totalChunks are required' });
    }

    // Check if file with same hash already exists (before merging)
    const existing = get(
      `SELECT id FROM files WHERE hash = ? AND type = 'file' AND is_deleted = 0`,
      fileHash
    );

    let fileId;
    if (existing) {
      // File already exists, just use the existing one (instant upload)
      fileId = existing.id;
    } else {
      // Generate storage path and merge chunks
      const storagePath = generateStoragePath(fileName);
      mergeChunks(uploadId, totalChunks, storagePath);

      // Create new file record
      const result = run(
        `INSERT INTO files (name, type, mime_type, size, hash, parent_id, storage_path) VALUES (?, 'file', ?, ?, ?, ?, ?)`,
        fileName, getMimeType(fileName), fileSize, fileHash, parentId || null, storagePath
      );
      fileId = result.lastInsertRowid;
    }

    // Clean up upload chunks
    cleanupChunks(uploadId);

    const file = get(`SELECT * FROM files WHERE id = ?`, fileId);
    res.json({ success: true, file });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Helper: Get MIME type from filename
function getMimeType(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const mimeTypes = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'pdf': 'application/pdf',
    'doc': 'application/msword',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls': 'application/vnd.ms-excel',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'txt': 'text/plain',
    'zip': 'application/zip',
    'mp4': 'video/mp4',
    'mp3': 'audio/mpeg',
  };
  return mimeTypes[ext] || 'application/octet-stream';
}

export default router;
