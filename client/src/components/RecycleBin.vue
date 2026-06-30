<script setup lang="ts">
import { ref, onMounted } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import { listRecycleBin, restoreFile, permanentDeleteFile, emptyRecycleBin } from '../api';
import type { FileItem } from '../types';

const files = ref<FileItem[]>([]);
const loading = ref(true);

async function loadFiles() {
  loading.value = true;
  try {
    files.value = await listRecycleBin();
  } catch (err) {
    console.error('Failed to load recycle bin:', err);
  } finally {
    loading.value = false;
  }
}

async function handleRestore(file: FileItem) {
  try {
    await restoreFile(file.id);
    await loadFiles();
  } catch (err) {
    alert('恢复失败: ' + (err instanceof Error ? err.message : 'Unknown error'));
  }
}

async function handlePermanentDelete(file: FileItem) {
  if (!confirm(`确定要永久删除 "${file.name}" 吗？此操作不可恢复。`)) {
    return;
  }
  try {
    await permanentDeleteFile(file.id);
    await loadFiles();
  } catch (err) {
    alert('删除失败: ' + (err instanceof Error ? err.message : 'Unknown error'));
  }
}

async function handleEmptyRecycleBin() {
  if (!confirm('确定要清空回收站吗？所有文件将被永久删除。')) {
    return;
  }
  try {
    await emptyRecycleBin();
    await loadFiles();
  } catch (err) {
    alert('清空失败: ' + (err instanceof Error ? err.message : 'Unknown error'));
  }
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString('zh-CN');
}

onMounted(loadFiles);
</script>

<template>
  <div class="recycle-bin">
    <div class="recycle-header">
      <div class="header-title">
        <RemixIcon name="recycle-bin" :size="20" />
        <h2>回收站</h2>
      </div>
      <button
        v-if="files.length > 0"
        class="btn btn-danger"
        @click="handleEmptyRecycleBin"
      >
        <RemixIcon name="delete" :size="16" />
        <span>清空回收站</span>
      </button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="loading">
      <div class="spinner"></div>
      <span>加载中...</span>
    </div>

    <!-- Empty -->
    <div v-else-if="files.length === 0" class="empty">
      <RemixIcon name="empty" :size="48" color="#9ca3af" />
      <span>回收站是空的</span>
    </div>

    <!-- File list -->
    <div v-else class="recycle-list">
      <div v-for="file in files" :key="file.id" class="recycle-item">
        <div class="item-info">
          <span class="item-icon" :class="file.type === 'folder' ? 'icon-folder' : 'icon-file'">
            <RemixIcon :name="file.type === 'folder' ? 'folder' : 'file'" :size="20" />
          </span>
          <span class="item-name">{{ file.name }}</span>
        </div>
        <div class="item-meta">
          <span class="delete-time">删除于 {{ formatDate(file.deleted_at!) }}</span>
        </div>
        <div class="item-actions">
          <button class="action-btn restore" @click="handleRestore(file)">
            <RemixIcon name="restore" :size="16" />
            <span>恢复</span>
          </button>
          <button class="action-btn permanent" @click="handlePermanentDelete(file)">
            <RemixIcon name="delete" :size="16" />
            <span>永久删除</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.recycle-bin {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  overflow: hidden;
}

.recycle-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #e5e7eb;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-title h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #374151;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

.btn-danger {
  background: #fee2e2;
  color: #dc2626;
}

.btn-danger:hover {
  background: #fecaca;
}

.loading,
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px;
  color: #6b7280;
}

.empty-icon {
  font-size: 48px;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #e5e7eb;
  border-top-color: #4f46e5;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.recycle-list {
  padding: 8px;
}

.recycle-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-radius: 8px;
  margin-bottom: 8px;
  background: #f9fafb;
}

.recycle-item:last-child {
  margin-bottom: 0;
}

.item-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
}

.item-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 6px;
}

.icon-folder {
  background: #fef3c7;
  color: #d97706;
}

.icon-file {
  background: #e5e7eb;
  color: #6b7280;
}

.item-name {
  font-weight: 500;
  color: #1f2937;
}

.item-meta {
  margin-right: 16px;
}

.delete-time {
  font-size: 12px;
  color: #9ca3af;
}

.item-actions {
  display: flex;
  gap: 8px;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 6px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
}

.action-btn.restore {
  background: #d1fae5;
  color: #059669;
}

.action-btn.restore:hover {
  background: #a7f3d0;
}

.action-btn.permanent {
  background: #fee2e2;
  color: #dc2626;
}

.action-btn.permanent:hover {
  background: #fecaca;
}
</style>
