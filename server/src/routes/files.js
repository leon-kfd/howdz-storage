import { Router } from 'express';
import { run, get, all } from '../db.js';
import { deleteFileFromDisk } from '../storage.js';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

const router = Router();

// ==================== Recycle Bin (must be before :id routes) ====================

// GET /api/files/recycle — List recycle bin
router.get('/recycle', (req, res) => {
  try {
    const files = all(
      `SELECT * FROM files WHERE is_deleted = 1 ORDER BY deleted_at DESC`
    );
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/files/recycle — Empty recycle bin
router.delete('/recycle', (req, res) => {
  try {
    const deletedFiles = all(`SELECT * FROM files WHERE is_deleted = 1`);

    for (const file of deletedFiles) {
      if (file.storage_path) {
        deleteFileFromDisk(file.storage_path);
      }
    }

    run(`DELETE FROM files WHERE is_deleted = 1`);

    res.json({ success: true, deleted: deletedFiles.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== Batch Operations ====================

// POST /api/files/batch-delete — Soft delete multiple files/folders
router.post('/batch-delete', (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'ids array is required' });
    }

    for (const id of ids) {
      const file = get(`SELECT * FROM files WHERE id = ? AND is_deleted = 0`, id);
      if (!file) continue;

      // Recursively mark children deleted
      if (file.type === 'folder') {
        const markChildrenDeleted = (folderId) => {
          const children = all(`SELECT * FROM files WHERE parent_id = ? AND is_deleted = 0`, folderId);
          for (const child of children) {
            if (child.type === 'folder') {
              markChildrenDeleted(child.id);
            }
            run(`UPDATE files SET is_deleted = 1, deleted_at = CURRENT_TIMESTAMP WHERE id = ?`, child.id);
          }
        };
        markChildrenDeleted(id);
      }

      run(`UPDATE files SET is_deleted = 1, deleted_at = CURRENT_TIMESTAMP WHERE id = ?`, id);
    }

    res.json({ success: true, deleted: ids.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/files/copy — Copy files/folders to target folder
router.post('/copy', (req, res) => {
  try {
    const { ids, targetParentId } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'ids array is required' });
    }

    const copied = [];

    function copyFile(sourceFile, destParentId) {
      // Check for name conflict
      let name = sourceFile.name;
      let counter = 1;
      while (true) {
        const existing = get(
          `SELECT id FROM files WHERE name = ? AND parent_id ${destParentId ? '= ?' : 'IS NULL'} AND is_deleted = 0`,
          destParentId ? [name, destParentId] : [name]
        );
        if (!existing) break;
        const ext = path.extname(sourceFile.name);
        const base = path.basename(sourceFile.name, ext);
        name = `${base} (${counter})${ext}`;
        counter++;
      }

      // If it's a folder, copy recursively
      if (sourceFile.type === 'folder') {
        const result = run(
          `INSERT INTO files (name, type, parent_id) VALUES (?, 'folder', ?)`,
          name, destParentId || null
        );
        const newFolder = get(`SELECT * FROM files WHERE id = ?`, result.lastInsertRowid);

        // Copy all children
        const children = all(`SELECT * FROM files WHERE parent_id = ? AND is_deleted = 0`, sourceFile.id);
        for (const child of children) {
          copyFile(child, newFolder.id);
        }

        copied.push(newFolder);
      } else {
        // For files, create a new record sharing the same storage
        // Use hard link if possible, otherwise just reference same path
        let newStoragePath = sourceFile.storage_path;
        if (sourceFile.storage_path) {
          const ext = path.extname(sourceFile.storage_path);
          const newHash = crypto.randomBytes(16).toString('hex');
          const newStorageName = `${newHash}${ext}`;
          const newFullPath = path.join(path.dirname(sourceFile.storage_path), newStorageName);

          try {
            fs.copyFileSync(sourceFile.storage_path, newFullPath);
            newStoragePath = newFullPath;
          } catch (e) {
            // If copy fails, still create the DB record (fallback)
          }
        }

        const result = run(
          `INSERT INTO files (name, type, mime_type, size, hash, parent_id, storage_path) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          name, sourceFile.type, sourceFile.mime_type, sourceFile.size, sourceFile.hash, destParentId || null, newStoragePath
        );
        const newFile = get(`SELECT * FROM files WHERE id = ?`, result.lastInsertRowid);
        copied.push(newFile);
      }
    }

    for (const id of ids) {
      const file = get(`SELECT * FROM files WHERE id = ? AND is_deleted = 0`, id);
      if (!file) continue;
      copyFile(file, targetParentId || null);
    }

    res.json({ success: true, copied });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/files/move — Move files/folders to target folder
router.post('/move', (req, res) => {
  try {
    const { ids, targetParentId } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'ids array is required' });
    }

    const moved = [];

    for (const id of ids) {
      const file = get(`SELECT * FROM files WHERE id = ? AND is_deleted = 0`, id);
      if (!file) continue;

      // Prevent moving a folder into itself
      if (file.type === 'folder' && targetParentId) {
        let checkId = targetParentId;
        while (checkId) {
          if (checkId === file.id) {
            return res.status(400).json({ error: 'Cannot move a folder into itself' });
          }
          const parent = get(`SELECT parent_id FROM files WHERE id = ?`, checkId);
          checkId = parent?.parent_id;
        }
      }

      // Check for name conflict in target
      let name = file.name;
      let counter = 1;
      while (true) {
        const existing = get(
          `SELECT id FROM files WHERE name = ? AND parent_id ${targetParentId ? '= ?' : 'IS NULL'} AND is_deleted = 0 AND id != ?`,
          targetParentId ? [name, targetParentId, id] : [name, id]
        );
        if (!existing) break;
        const ext = path.extname(file.name);
        const base = path.basename(file.name, ext);
        name = `${base} (${counter})${ext}`;
        counter++;
      }

      run(`UPDATE files SET name = ?, parent_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, name, targetParentId || null, id);
      const updated = get(`SELECT * FROM files WHERE id = ?`, id);
      moved.push(updated);
    }

    res.json({ success: true, moved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== File/Folder CRUD ====================

// GET /api/files?parentId= — List directory contents
router.get('/', (req, res) => {
  try {
    const parentId = req.query.parentId || null;
    const files = all(
      `SELECT * FROM files WHERE parent_id ${parentId ? '= ?' : 'IS NULL'} AND is_deleted = 0 ORDER BY type DESC, name ASC`,
      parentId ? [parentId] : []
    );
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/files/folder — Create folder
router.post('/folder', (req, res) => {
  try {
    const { name, parentId } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Folder name is required' });
    }

    // Check for duplicate name in same directory
    const existing = get(
      `SELECT id FROM files WHERE name = ? AND parent_id ${parentId ? '= ?' : 'IS NULL'} AND is_deleted = 0`,
      parentId ? [name, parentId] : [name]
    );
    if (existing) {
      return res.status(409).json({ error: 'A folder with this name already exists' });
    }

    const result = run(
      `INSERT INTO files (name, type, parent_id) VALUES (?, 'folder', ?)`,
      name, parentId || null
    );

    const folder = get(`SELECT * FROM files WHERE id = ?`, result.lastInsertRowid);
    res.status(201).json(folder);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/files/:id/rename — Rename file/folder
router.put('/:id/rename', (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const file = get(`SELECT * FROM files WHERE id = ? AND is_deleted = 0`, id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Check for duplicate name in same directory
    const existing = get(
      `SELECT id FROM files WHERE name = ? AND parent_id ${file.parent_id ? '= ?' : 'IS NULL'} AND is_deleted = 0 AND id != ?`,
      file.parent_id ? [name, file.parent_id, id] : [name, id]
    );
    if (existing) {
      return res.status(409).json({ error: 'A file with this name already exists' });
    }

    run(`UPDATE files SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, name, id);

    const updated = get(`SELECT * FROM files WHERE id = ?`, id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/files/:id/restore — Restore from recycle bin
router.post('/:id/restore', (req, res) => {
  try {
    const { id } = req.params;

    const file = get(`SELECT * FROM files WHERE id = ? AND is_deleted = 1`, id);
    if (!file) {
      return res.status(404).json({ error: 'File not found in recycle bin' });
    }

    // Check if parent still exists and is not deleted
    if (file.parent_id) {
      const parent = get(`SELECT * FROM files WHERE id = ? AND is_deleted = 0`, file.parent_id);
      if (!parent) {
        return res.status(400).json({ error: 'Parent folder no longer exists' });
      }
    }

    // Check for name conflict in target directory
    const existing = get(
      `SELECT id FROM files WHERE name = ? AND parent_id ${file.parent_id ? '= ?' : 'IS NULL'} AND is_deleted = 0 AND id != ?`,
      file.parent_id ? [file.name, file.parent_id, id] : [file.name, id]
    );
    if (existing) {
      return res.status(409).json({ error: 'A file with this name already exists in the target folder' });
    }

    run(
      `UPDATE files SET is_deleted = 0, deleted_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      id
    );

    const restored = get(`SELECT * FROM files WHERE id = ?`, id);
    res.json(restored);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/files/:id/permanent — Permanent delete
router.delete('/:id/permanent', (req, res) => {
  try {
    const { id } = req.params;

    const file = get(`SELECT * FROM files WHERE id = ?`, id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    // If it's a folder, recursively delete all children
    if (file.type === 'folder') {
      const deleteChildren = (folderId) => {
        const children = all(`SELECT * FROM files WHERE parent_id = ?`, folderId);
        for (const child of children) {
          if (child.type === 'folder') {
            deleteChildren(child.id);
          }
          // Delete physical file if exists
          if (child.storage_path) {
            deleteFileFromDisk(child.storage_path);
          }
          run(`DELETE FROM files WHERE id = ?`, child.id);
        }
      };
      deleteChildren(id);
    }

    // Delete physical file if exists
    if (file.storage_path) {
      deleteFileFromDisk(file.storage_path);
    }

    // Delete from database
    run(`DELETE FROM files WHERE id = ?`, id);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/files/:id — Soft delete (move to recycle bin)
// IMPORTANT: This must be LAST among :id routes to avoid catching /recycle
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;

    const file = get(`SELECT * FROM files WHERE id = ? AND is_deleted = 0`, id);
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    // If it's a folder, recursively mark all children as deleted
    if (file.type === 'folder') {
      const markChildrenDeleted = (folderId) => {
        const children = all(`SELECT * FROM files WHERE parent_id = ? AND is_deleted = 0`, folderId);
        for (const child of children) {
          if (child.type === 'folder') {
            markChildrenDeleted(child.id);
          }
          run(
            `UPDATE files SET is_deleted = 1, deleted_at = CURRENT_TIMESTAMP WHERE id = ?`,
            child.id
          );
        }
      };
      markChildrenDeleted(id);
    }

    // Mark the file/folder itself as deleted
    run(
      `UPDATE files SET is_deleted = 1, deleted_at = CURRENT_TIMESTAMP WHERE id = ?`,
      id
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
