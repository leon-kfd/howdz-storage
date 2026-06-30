import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORAGE_DIR = path.join(__dirname, '..', 'storage');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

// Ensure directories exist
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Generate a unique storage path for a file using UUID
 */
export function generateStoragePath(originalName) {
  const ext = path.extname(originalName);
  const uuid = uuidv4();
  return path.join(STORAGE_DIR, `${uuid}${ext}`);
}

/**
 * Generate a directory path for upload chunks
 */
export function generateChunkDir(uploadId) {
  const dir = path.join(UPLOADS_DIR, uploadId);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Get the path for a specific chunk
 */
export function getChunkPath(uploadId, chunkIndex) {
  const dir = generateChunkDir(uploadId);
  return path.join(dir, `chunk_${chunkIndex}`);
}

/**
 * Save a chunk to disk
 */
export function saveChunk(uploadId, chunkIndex, buffer) {
  const chunkPath = getChunkPath(uploadId, chunkIndex);
  fs.writeFileSync(chunkPath, buffer);
  return chunkPath;
}

/**
 * Merge all chunks into a single file
 */
export function mergeChunks(uploadId, totalChunks, destPath) {
  const writeStream = fs.createWriteStream(destPath);

  for (let i = 0; i < totalChunks; i++) {
    const chunkPath = getChunkPath(uploadId, i);
    if (!fs.existsSync(chunkPath)) {
      throw new Error(`Chunk ${i} not found`);
    }
    const data = fs.readFileSync(chunkPath);
    writeStream.write(data);
  }

  writeStream.end();

  // Clean up chunks
  cleanupChunks(uploadId);

  return destPath;
}

/**
 * Clean up chunk directory after merge
 */
export function cleanupChunks(uploadId) {
  const dir = path.join(UPLOADS_DIR, uploadId);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Delete a file from disk
 */
export function deleteFileFromDisk(filePath) {
  if (filePath && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    return true;
  }
  return false;
}

/**
 * Check if a file exists on disk
 */
export function fileExists(filePath) {
  return fs.existsSync(filePath);
}
