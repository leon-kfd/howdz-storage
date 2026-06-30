/**
 * 清理 storage 目录中的孤立文件（数据库没有引用的文件）
 *
 * 用法: node scripts/cleanup-storage.js
 */

import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'data.db');
const STORAGE_DIR = path.join(__dirname, '..', 'storage');

if (!fs.existsSync(DB_PATH)) {
  console.error('数据库文件不存在:', DB_PATH);
  process.exit(1);
}

if (!fs.existsSync(STORAGE_DIR)) {
  console.error('存储目录不存在:', STORAGE_DIR);
  process.exit(1);
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// 获取数据库中所有引用的 storage_path
const referencedPaths = db.prepare(
  `SELECT storage_path FROM files WHERE storage_path IS NOT NULL AND is_deleted = 0`
).all().map(r => r.storage_path);

const referencedSet = new Set(referencedPaths);

// 获取 storage 目录中的所有文件
const storageFiles = fs.readdirSync(STORAGE_DIR).filter(f => f !== '.gitkeep');

let deletedCount = 0;
let keptCount = 0;

for (const file of storageFiles) {
  const filePath = path.join(STORAGE_DIR, file);
  if (referencedSet.has(filePath)) {
    keptCount++;
  } else {
    console.log(`删除孤立文件: ${file}`);
    fs.unlinkSync(filePath);
    deletedCount++;
  }
}

console.log(`\n清理完成:`);
console.log(`  保留: ${keptCount} 个文件`);
console.log(`  删除: ${deletedCount} 个孤立文件`);

db.close();
