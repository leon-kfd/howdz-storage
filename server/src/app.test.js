import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb, run, get, all } from './db.js';
import filesRouter from './routes/files.js';
import uploadRouter from './routes/upload.js';
import downloadRouter from './routes/download.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_STORAGE = path.join(__dirname, '..', 'test-storage');
const TEST_UPLOADS = path.join(__dirname, '..', 'test-uploads');

// Create test app
let app;

beforeAll(() => {
  // Set test environment variables
  process.env.PORT = '0';

  app = express();
  app.use(express.json());
  app.use('/api/files', filesRouter);
  app.use('/api/upload', uploadRouter);
  app.use('/api/download', downloadRouter);

  // Clean up database before tests
  run(`DELETE FROM files`);
  run(`DELETE FROM upload_chunks`);
});

afterAll(() => {
  // Clean up test database (ignore errors if locked)
  const dbPath = path.join(__dirname, '..', 'data.db');
  try {
    if (fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath);
    }
  } catch (e) {
    // Ignore EBUSY errors
  }
});

describe('Files API', () => {
  let rootFolderId;

  it('should create a folder', async () => {
    const res = await request(app)
      .post('/api/files/folder')
      .send({ name: 'Test Folder', parentId: null });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Test Folder');
    expect(res.body.type).toBe('folder');
    rootFolderId = res.body.id;
  });

  it('should list files in root directory', async () => {
    const res = await request(app)
      .get('/api/files')
      .query({ parentId: null });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.some(f => f.name === 'Test Folder')).toBe(true);
  });

  it('should not allow duplicate folder names', async () => {
    const res = await request(app)
      .post('/api/files/folder')
      .send({ name: 'Test Folder', parentId: null });

    expect(res.status).toBe(409);
  });

  it('should rename a folder', async () => {
    const res = await request(app)
      .put(`/api/files/${rootFolderId}/rename`)
      .send({ name: 'Renamed Folder' });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Renamed Folder');
  });

  it('should create a subfolder', async () => {
    const res = await request(app)
      .post('/api/files/folder')
      .send({ name: 'Sub Folder', parentId: rootFolderId });

    expect(res.status).toBe(201);
    expect(res.body.parent_id).toBe(rootFolderId);
  });

  it('should delete a folder (soft delete)', async () => {
    const res = await request(app)
      .delete(`/api/files/${rootFolderId}`);

    expect(res.status).toBe(200);

    // Verify folder is in recycle bin
    const listRes = await request(app)
      .get('/api/files/recycle');

    expect(listRes.status).toBe(200);
    expect(listRes.body.some(f => f.id === rootFolderId)).toBe(true);
  });

  it('should restore a folder from recycle bin', async () => {
    const res = await request(app)
      .post(`/api/files/${rootFolderId}/restore`);

    expect(res.status).toBe(200);

    // Verify folder is back in root
    const listRes = await request(app)
      .get('/api/files')
      .query({ parentId: null });

    expect(listRes.status).toBe(200);
    expect(listRes.body.some(f => f.id === rootFolderId)).toBe(true);
  });

  it('should permanently delete a folder', async () => {
    // First soft delete
    await request(app)
      .delete(`/api/files/${rootFolderId}`);

    // Then permanently delete
    const res = await request(app)
      .delete(`/api/files/${rootFolderId}/permanent`);

    expect(res.status).toBe(200);

    // Verify folder is gone
    const listRes = await request(app)
      .get('/api/files/recycle');

    expect(listRes.body.some(f => f.id === rootFolderId)).toBe(false);
  });
});

describe('Recycle Bin API', () => {
  let testFolderId;

  beforeEach(async () => {
    // Create a folder for testing
    const res = await request(app)
      .post('/api/files/folder')
      .send({ name: 'Recycle Test Folder', parentId: null });

    testFolderId = res.body.id;
  });

  it('should list recycle bin contents', async () => {
    // Delete the folder
    await request(app)
      .delete(`/api/files/${testFolderId}`);

    const res = await request(app)
      .get('/api/files/recycle');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('should empty recycle bin', async () => {
    // Delete the folder
    await request(app)
      .delete(`/api/files/${testFolderId}`);

    // Empty recycle bin
    const res = await request(app)
      .delete('/api/files/recycle');

    expect(res.status).toBe(200);

    // Verify recycle bin is empty
    const listRes = await request(app)
      .get('/api/files/recycle');

    expect(listRes.body.length).toBe(0);
  });
});

describe('Upload API', () => {
  it('should check file hash (instant upload check)', async () => {
    const res = await request(app)
      .post('/api/upload/check')
      .send({ hash: 'test-hash-123' });

    expect(res.status).toBe(200);
    expect(res.body.exists).toBe(false);
  });

  it('should initialize chunked upload', async () => {
    const res = await request(app)
      .post('/api/upload/init')
      .send({
        fileName: 'test.txt',
        fileSize: 1024,
        fileHash: 'test-hash-456',
        parentId: null,
        totalChunks: 1
      });

    expect(res.status).toBe(200);
    expect(res.body.uploadId).toBeDefined();
  });

  it('should list uploaded chunks', async () => {
    // First init an upload
    const initRes = await request(app)
      .post('/api/upload/init')
      .send({
        fileName: 'test2.txt',
        fileSize: 2048,
        fileHash: 'test-hash-789',
        parentId: null,
        totalChunks: 2
      });

    const { uploadId } = initRes.body;

    const res = await request(app)
      .get('/api/upload/chunks')
      .query({ uploadId });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.chunks)).toBe(true);
  });
});

describe('Download API', () => {
  it('should return 404 for non-existent file', async () => {
    const res = await request(app)
      .get('/api/download/99999');

    expect(res.status).toBe(404);
  });
});

describe('Error Handling', () => {
  it('should return 400 for missing folder name', async () => {
    const res = await request(app)
      .post('/api/files/folder')
      .send({ parentId: null });

    expect(res.status).toBe(400);
  });

  it('should return 400 for missing rename name', async () => {
    const res = await request(app)
      .put('/api/files/1/rename')
      .send({});

    expect(res.status).toBe(400);
  });

  it('should return 404 for non-existent file', async () => {
    const res = await request(app)
      .delete('/api/files/99999');

    expect(res.status).toBe(404);
  });

  it('should return 400 for missing upload hash', async () => {
    const res = await request(app)
      .post('/api/upload/check')
      .send({});

    expect(res.status).toBe(400);
  });

  it('should return 400 for missing upload init params', async () => {
    const res = await request(app)
      .post('/api/upload/init')
      .send({ fileName: 'test.txt' });

    expect(res.status).toBe(400);
  });
});
