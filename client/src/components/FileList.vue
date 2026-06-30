<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import FileItemComponent from './FileItem.vue';
import ContextMenu from './ContextMenu.vue';
import PreviewModal from './PreviewModal.vue';
import RemixIcon from './icons/RemixIcon.vue';
import { listFiles, deleteFile } from '../api';
import type { FileItem } from '../types';

const props = defineProps<{
  parentId: number | null;
  refreshKey?: number;
}>();

const emit = defineEmits<{
  navigate: [folderId: number];
  rename: [file: FileItem];
  delete: [file: FileItem];
  contextmenu: [file: FileItem, event: MouseEvent];
}>();

const files = ref<FileItem[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const sortBy = ref<'name' | 'size' | 'updated_at'>('name');
const sortOrder = ref<'asc' | 'desc'>('asc');

// Context menu state
const contextMenu = ref<{
  visible: boolean;
  file: FileItem | null;
  x: number;
  y: number;
}>({
  visible: false,
  file: null,
  x: 0,
  y: 0,
});

// Preview state
const previewFile = ref<FileItem | null>(null);

async function loadFiles() {
  loading.value = true;
  error.value = null;
  try {
    files.value = await listFiles(props.parentId);
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Failed to load files';
  } finally {
    loading.value = false;
  }
}

function handleSort(field: 'name' | 'size' | 'updated_at') {
  if (sortBy.value === field) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortBy.value = field;
    sortOrder.value = 'asc';
  }
}

async function handleDelete(file: FileItem) {
  if (!confirm(`确定要删除 "${file.name}" 吗？`)) {
    return;
  }
  try {
    await deleteFile(file.id);
    await loadFiles();
  } catch (err) {
    alert('删除失败: ' + (err instanceof Error ? err.message : 'Unknown error'));
  }
}

function handleDoubleClick(file: FileItem) {
  if (file.type === 'folder') {
    emit('navigate', file.id);
  } else {
    // Preview file on double click
    previewFile.value = file;
  }
}

function handleContextMenu(file: FileItem, event: MouseEvent) {
  contextMenu.value = {
    visible: true,
    file,
    x: event.clientX,
    y: event.clientY,
  };
}

function handleContextMenuAction(action: 'rename' | 'delete' | 'download' | 'preview') {
  if (!contextMenu.value.file) return;

  switch (action) {
    case 'rename':
      emit('rename', contextMenu.value.file);
      break;
    case 'delete':
      handleDelete(contextMenu.value.file);
      break;
    case 'download':
      if (contextMenu.value.file.type === 'file') {
        const a = document.createElement('a');
        a.href = `/api/download/${contextMenu.value.file.id}`;
        a.download = contextMenu.value.file.name;
        a.click();
      }
      break;
    case 'preview':
      handlePreview(contextMenu.value.file);
      break;
  }

  closeContextMenu();
}

function closeContextMenu() {
  contextMenu.value.visible = false;
}

function handlePreview(file: FileItem) {
  previewFile.value = file;
}

function closePreview() {
  previewFile.value = null;
}

function handleBackgroundContextMenu(event: MouseEvent) {
  event.preventDefault();
  // Only show context menu on background, not on file items
  if ((event.target as HTMLElement).closest('.file-item')) return;

  contextMenu.value = {
    visible: true,
    file: null,
    x: event.clientX,
    y: event.clientY,
  };
}

onMounted(loadFiles);

watch(() => props.parentId, loadFiles);
watch(() => props.refreshKey, loadFiles);

const sortedFiles = ref<FileItem[]>([]);

watch([files, sortBy, sortOrder], () => {
  const sorted = [...files.value].sort((a, b) => {
    // Folders first
    if (a.type === 'folder' && b.type !== 'folder') return -1;
    if (a.type !== 'folder' && b.type === 'folder') return 1;

    let comparison = 0;
    switch (sortBy.value) {
      case 'name':
        comparison = a.name.localeCompare(b.name);
        break;
      case 'size':
        comparison = a.size - b.size;
        break;
      case 'updated_at':
        comparison = new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
        break;
    }
    return sortOrder.value === 'asc' ? comparison : -comparison;
  });
  sortedFiles.value = sorted;
}, { immediate: true });
</script>

<template>
  <div class="file-list" @contextmenu="handleBackgroundContextMenu">
    <!-- Loading state -->
    <div v-if="loading" class="loading">
      <div class="spinner"></div>
      <span>加载中...</span>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="error">
      <RemixIcon name="alert" :size="32" color="#ef4444" />
      <span>{{ error }}</span>
      <button class="btn btn-secondary" @click="loadFiles">重试</button>
    </div>

    <!-- Empty state -->
    <div v-else-if="sortedFiles.length === 0" class="empty">
      <RemixIcon name="empty" :size="48" color="#9ca3af" />
      <span>这里还没有文件</span>
    </div>

    <!-- File table -->
    <table v-else class="file-table">
      <thead>
        <tr>
          <th class="col-name" @click="handleSort('name')">
            名称
            <RemixIcon v-if="sortBy === 'name'" :name="sortOrder === 'asc' ? 'sort-asc' : 'sort-desc'" :size="14" />
          </th>
          <th class="col-size" @click="handleSort('size')">
            大小
            <RemixIcon v-if="sortBy === 'size'" :name="sortOrder === 'asc' ? 'sort-asc' : 'sort-desc'" :size="14" />
          </th>
          <th class="col-date" @click="handleSort('updated_at')">
            修改时间
            <RemixIcon v-if="sortBy === 'updated_at'" :name="sortOrder === 'asc' ? 'sort-asc' : 'sort-desc'" :size="14" />
          </th>
          <th class="col-actions">操作</th>
        </tr>
      </thead>
      <tbody>
        <FileItemComponent
          v-for="file in sortedFiles"
          :key="file.id"
          :file="file"
          @dblclick="handleDoubleClick(file)"
          @delete="handleDelete(file)"
          @rename="emit('rename', file)"
          @preview="handlePreview(file)"
          @contextmenu="(e: MouseEvent) => handleContextMenu(file, e)"
        />
      </tbody>
    </table>

    <!-- Context Menu -->
    <ContextMenu
      v-if="contextMenu.visible"
      :file="contextMenu.file"
      :x="contextMenu.x"
      :y="contextMenu.y"
      @rename="handleContextMenuAction('rename')"
      @delete="handleContextMenuAction('delete')"
      @download="handleContextMenuAction('download')"
      @preview="handleContextMenuAction('preview')"
      @close="closeContextMenu"
    />

    <!-- Preview Modal -->
    <PreviewModal
      v-if="previewFile"
      :file="previewFile"
      @close="closePreview"
    />
  </div>
</template>

<style scoped>
.file-list {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  overflow: hidden;
}

.loading,
.error,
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

.file-table {
  width: 100%;
  border-collapse: collapse;
}

.file-table th {
  padding: 12px 16px;
  text-align: left;
  font-weight: 600;
  color: #6b7280;
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
  cursor: pointer;
  user-select: none;
}

.file-table th:hover {
  background: #f3f4f6;
}

.sort-icon {
  margin-left: 4px;
  color: #4f46e5;
}

.col-name {
  width: 50%;
}

.col-size {
  width: 15%;
}

.col-date {
  width: 20%;
}

.col-actions {
  width: 15%;
  text-align: right;
}

.btn {
  padding: 6px 12px;
  border-radius: 6px;
  border: none;
  cursor: pointer;
  font-size: 13px;
}

.btn-secondary {
  background: #e5e7eb;
  color: #374151;
}

.btn-secondary:hover {
  background: #d1d5db;
}
</style>
