import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { get } from '../db.js';

const router = Router();

// GET /api/download/:fileId — Download file
router.get('/:fileId', (req, res) => {
  try {
    const { fileId } = req.params;

    const file = get(
      `SELECT * FROM files WHERE id = ? AND type = 'file' AND is_deleted = 0`,
      fileId
    );

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (!file.storage_path || !fs.existsSync(file.storage_path)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    // Set headers for file download
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.name)}"`);
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', file.size);

    // Stream the file
    const fileStream = fs.createReadStream(file.storage_path);
    fileStream.pipe(res);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/download/:fileId/preview — Preview file (inline)
router.get('/:fileId/preview', (req, res) => {
  try {
    const { fileId } = req.params;

    const file = get(
      `SELECT * FROM files WHERE id = ? AND type = 'file' AND is_deleted = 0`,
      fileId
    );

    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    if (!file.storage_path || !fs.existsSync(file.storage_path)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    // Set headers for inline preview
    res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');

    // Stream the file
    const fileStream = fs.createReadStream(file.storage_path);
    fileStream.pipe(res);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
