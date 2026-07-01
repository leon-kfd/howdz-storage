<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import FileItemComponent from './FileItem.vue';
import ContextMenu from './ContextMenu.vue';
import PreviewModal from './PreviewModal.vue';
import RemixIcon from './icons/RemixIcon.vue';
import { listFiles, deleteFile, batchDeleteFiles } from '../api';
import type { FileItem } from '../types';

const props = defineProps<{
  parentId: number | null;
  refreshKey?: number;
  clipboard?: { ids: number[]; mode: 'copy' | 'cut' } | null;
}>();

const emit = defineEmits<{
  navigate: [folderId: number];
  rename: [file: FileItem];
  delete: [file: FileItem];
  'new-folder': [];
  upload: [];
  'copy': [ids: number[]];
  'cut': [ids: number[]];
  'paste': [];
}>();

const files = ref<FileItem[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const sortBy = ref<'name' | 'size' | 'updated_at'>('name');
const sortOrder = ref<'asc' | 'desc'>('asc');
const viewMode = ref<'list' | 'grid'>('list');

// Selection state
const multiSelectMode = ref(false);
const selectedIds = ref<Set<number>>(new Set());
const lastClickedIndex = ref(-1);

const hasSelection = computed(() => selectedIds.value.size > 0);
const selectedCount = computed(() => selectedIds.value.size);
const allSelected = computed(() => sortedFiles.value.length > 0 && sortedFiles.value.every(f => selectedIds.value.has(f.id)));

function toggleMultiSelect() {
  multiSelectMode.value = !multiSelectMode.value;
  if (!multiSelectMode.value) {
    clearSelection();
  }
}

function toggleSelect(file: FileItem, event: MouseEvent) {
  // Multi-select OFF: do nothing, no selection state
  if (!multiSelectMode.value) return;

  const newSet = new Set(selectedIds.value);

  if (event.ctrlKey || event.metaKey) {
    // Ctrl/Cmd+click: toggle individual item
    if (newSet.has(file.id)) {
      newSet.delete(file.id);
    } else {
      newSet.add(file.id);
    }
  } else if (event.shiftKey && lastClickedIndex.value >= 0) {
    // Shift+click: range select
    const currentIndex = sortedFiles.value.findIndex(f => f.id === file.id);
    const start = Math.min(lastClickedIndex.value, currentIndex);
    const end = Math.max(lastClickedIndex.value, currentIndex);
    for (let i = start; i <= end; i++) {
      newSet.add(sortedFiles.value[i].id);
    }
  } else {
    // Plain click: toggle this item, keep others
    if (newSet.has(file.id)) {
      newSet.delete(file.id);
    } else {
      newSet.add(file.id);
    }
  }

  selectedIds.value = newSet;
  lastClickedIndex.value = sortedFiles.value.findIndex(f => f.id === file.id);
}

function toggleSelectAll() {
  if (allSelected.value) {
    selectedIds.value = new Set();
  } else {
    selectedIds.value = new Set(sortedFiles.value.map(f => f.id));
  }
}

function clearSelection() {
  selectedIds.value = new Set();
  lastClickedIndex.value = -1;
}

async function handleBatchDelete() {
  const count = selectedIds.value.size;
  if (!confirm(`确定要删除选中的 ${count} 个项目吗？`)) return;
  try {
    await batchDeleteFiles(Array.from(selectedIds.value));
    clearSelection();
    await loadFiles();
  } catch (err) {
    alert('删除失败: ' + (err instanceof Error ? err.message : 'Unknown error'));
  }
}

function handleCopy() {
  emit('copy', Array.from(selectedIds.value));
  clearSelection();
}

function handleCut() {
  emit('cut', Array.from(selectedIds.value));
  clearSelection();
}

// Keyboard shortcuts
function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    clearSelection();
  }
  if (multiSelectMode.value && (event.ctrlKey || event.metaKey) && event.key === 'a') {
    event.preventDefault();
    toggleSelectAll();
  }
  if ((event.ctrlKey || event.metaKey) && event.key === 'c' && hasSelection.value) {
    event.preventDefault();
    handleCopy();
  }
  if ((event.ctrlKey || event.metaKey) && event.key === 'x' && hasSelection.value) {
    event.preventDefault();
    handleCut();
  }
  if ((event.ctrlKey || event.metaKey) && event.key === 'v') {
    event.preventDefault();
    emit('paste');
  }
  if (event.key === 'Delete' && hasSelection.value) {
    event.preventDefault();
    handleBatchDelete();
  }
}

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
  if (multiSelectMode.value) return;
  if (file.type === 'folder') {
    emit('navigate', file.id);
  } else {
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

function handleContextMenuAction(action: 'rename' | 'delete' | 'download' | 'preview' | 'copy' | 'cut' | 'new-folder' | 'upload' | 'paste') {
  switch (action) {
    case 'new-folder':
      emit('new-folder');
      break;
    case 'upload':
      emit('upload');
      break;
    case 'paste':
      emit('paste');
      break;
    case 'rename':
      if (contextMenu.value.file) emit('rename', contextMenu.value.file);
      break;
    case 'delete':
      if (contextMenu.value.file) handleDelete(contextMenu.value.file);
      break;
    case 'download':
      if (contextMenu.value.file?.type === 'file') {
        const a = document.createElement('a');
        a.href = `/api/download/${contextMenu.value.file.id}`;
        a.download = contextMenu.value.file.name;
        a.click();
      }
      break;
    case 'preview':
      if (contextMenu.value.file) handlePreview(contextMenu.value.file);
      break;
    case 'copy': {
      // If items are selected, copy all selected; otherwise copy just the right-clicked item
      const ids = hasSelection.value
        ? Array.from(selectedIds.value)
        : contextMenu.value.file ? [contextMenu.value.file.id] : [];
      emit('copy', ids);
      break;
    }
    case 'cut': {
      const ids = hasSelection.value
        ? Array.from(selectedIds.value)
        : contextMenu.value.file ? [contextMenu.value.file.id] : [];
      emit('cut', ids);
      break;
    }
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
  if ((event.target as HTMLElement).closest('.list-row, .grid-item')) return;

  contextMenu.value = {
    visible: true,
    file: null,
    x: event.clientX,
    y: event.clientY,
  };
}

onMounted(() => {
  loadFiles();
  document.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown);
});

watch(() => props.parentId, () => {
  clearSelection();
  loadFiles();
});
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
    <!-- Toolbar -->
    <div class="list-toolbar">
      <div class="toolbar-left">
        <!-- Selection toolbar -->
        <template v-if="hasSelection">
          <div class="selection-bar">
            <button class="sel-btn" title="取消选择 (Esc)" @click="clearSelection">
              <RemixIcon name="close" :size="16" />
            </button>
            <span class="sel-count">已选 {{ selectedCount }} 项</span>
            <div class="sel-divider"></div>
            <button class="sel-btn" title="复制 (Ctrl+C)" @click="handleCopy">
              <RemixIcon name="copy" :size="16" />
              <span>复制</span>
            </button>
            <button class="sel-btn" title="剪切 (Ctrl+X)" @click="handleCut">
              <RemixIcon name="cut" :size="16" />
              <span>剪切</span>
            </button>
            <button class="sel-btn danger" title="删除 (Delete)" @click="handleBatchDelete">
              <RemixIcon name="delete" :size="16" />
              <span>删除</span>
            </button>
          </div>
        </template>
        <template v-else>
          <span class="file-count" v-if="!loading && !error">{{ sortedFiles.length }} 个项目</span>
        </template>
      </div>
      <div class="toolbar-right">
        <!-- Sort buttons -->
        <div class="sort-group">
          <button class="sort-btn" :class="{ active: sortBy === 'name' }" @click="handleSort('name')">
            名称
            <RemixIcon v-if="sortBy === 'name'" :name="sortOrder === 'asc' ? 'sort-asc' : 'sort-desc'" :size="12" />
          </button>
          <button class="sort-btn" :class="{ active: sortBy === 'size' }" @click="handleSort('size')">
            大小
            <RemixIcon v-if="sortBy === 'size'" :name="sortOrder === 'asc' ? 'sort-asc' : 'sort-desc'" :size="12" />
          </button>
          <button class="sort-btn" :class="{ active: sortBy === 'updated_at' }" @click="handleSort('updated_at')">
            修改时间
            <RemixIcon v-if="sortBy === 'updated_at'" :name="sortOrder === 'asc' ? 'sort-asc' : 'sort-desc'" :size="12" />
          </button>
        </div>
        <button
          class="multi-select-btn"
          :class="{ active: multiSelectMode }"
          :title="multiSelectMode ? '关闭多选' : '开启多选'"
          @click="toggleMultiSelect"
        >
          <RemixIcon name="multi-select" :size="16" />
          <span style="margin-left: 4px;">多选</span>
        </button>
        <div class="view-toggle">
          <button
            class="toggle-btn"
            :class="{ active: viewMode === 'list' }"
            title="列表视图"
            @click="viewMode = 'list'"
          >
            <RemixIcon name="list-view" :size="16" />
          </button>
          <button
            class="toggle-btn"
            :class="{ active: viewMode === 'grid' }"
            title="图标视图"
            @click="viewMode = 'grid'"
          >
            <RemixIcon name="grid-view" :size="16" />
          </button>
        </div>
      </div>
    </div>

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

    <!-- List View -->
    <template v-else-if="viewMode === 'list'">
      <div class="table-header">
        <div v-if="multiSelectMode" class="th-cell col-check">
          <span class="checkbox" :class="{ checked: allSelected }" @click="toggleSelectAll">
            <RemixIcon v-if="allSelected" name="check" :size="12" />
          </span>
        </div>
        <div class="th-cell col-name">名称</div>
        <div class="th-cell col-size">大小</div>
        <div class="th-cell col-date">修改时间</div>
        <div class="th-cell col-actions">操作</div>
      </div>
      <div class="table-body">
        <FileItemComponent
          v-for="file in sortedFiles"
          :key="file.id"
          :file="file"
          view-mode="list"
          :selected="selectedIds.has(file.id)"
          :multi-select="multiSelectMode"
          @toggle-select="toggleSelect(file, $event)"
          @range-select="toggleSelect(file, $event)"
          @dblclick="handleDoubleClick(file)"
          @delete="handleDelete(file)"
          @rename="emit('rename', file)"
          @preview="handlePreview(file)"
          @contextmenu="(e: MouseEvent) => handleContextMenu(file, e)"
        />
      </div>
    </template>

    <!-- Grid View -->
    <div v-else class="file-grid">
      <FileItemComponent
        v-for="file in sortedFiles"
        :key="file.id"
        :file="file"
        view-mode="grid"
        :selected="selectedIds.has(file.id)"
        :multi-select="multiSelectMode"
        @toggle-select="toggleSelect(file, $event)"
        @range-select="toggleSelect(file, $event)"
        @dblclick="handleDoubleClick(file)"
        @delete="handleDelete(file)"
        @rename="emit('rename', file)"
        @preview="handlePreview(file)"
        @contextmenu="(e: MouseEvent) => handleContextMenu(file, e)"
      />
    </div>

    <!-- Context Menu -->
    <ContextMenu
      v-if="contextMenu.visible"
      :file="contextMenu.file"
      :x="contextMenu.x"
      :y="contextMenu.y"
      :has-clipboard="!!clipboard"
      :has-selection="hasSelection"
      @rename="handleContextMenuAction('rename')"
      @delete="handleContextMenuAction('delete')"
      @download="handleContextMenuAction('download')"
      @preview="handleContextMenuAction('preview')"
      @copy="handleContextMenuAction('copy')"
      @cut="handleContextMenuAction('cut')"
      @new-folder="handleContextMenuAction('new-folder')"
      @upload="handleContextMenuAction('upload')"
      @paste="handleContextMenuAction('paste')"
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
  flex: 1;
  display: flex;
  flex-direction: column;
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  overflow: hidden;
  min-height: 0;
}

/* Toolbar */
.list-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid #f3f4f6;
  background: #fafbfc;
  flex-shrink: 0;
}

/* States */
.loading,
.error,
.empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px;
  color: #6b7280;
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

/* List View - Table Header */
.table-header {
  display: flex;
  padding: 0 16px;
  background: #fafbfc;
  border-bottom: 1px solid #e5e7eb;
  flex-shrink: 0;
}

.th-cell.col-check {
  width: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
}

.th-cell {
  padding: 10px 0;
  font-weight: 600;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #9ca3af;
}

.th-cell.col-name {
  flex: 5;
}

.th-cell.col-size {
  flex: 1.5;
}

.th-cell.col-date {
  flex: 2;
}

.th-cell.col-actions {
  flex: 1.5;
  text-align: right;
}

/* List View - Scrollable Table Body */
.table-body {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

/* List View - Table Row (div-based) */
.table-row {
  display: flex;
  align-items: center;
  padding: 0 16px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid #f3f4f6;
}

.table-row:hover {
  background: #f9fafb;
}

.table-row .cell {
  padding: 12px 0;
}

/* Grid */
.file-grid {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 4px;
  padding: 16px;
  align-content: start;
}

.toolbar-left {
  display: flex;
  align-items: center;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.file-count {
  font-size: 13px;
  color: #9ca3af;
}

/* Selection bar */
.selection-bar {
  display: flex;
  align-items: center;
  gap: 6px;
}

.sel-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border: none;
  border-radius: 6px;
  background: #f3f4f6;
  color: #374151;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}

.sel-btn:hover {
  background: #e5e7eb;
}

.sel-btn.danger {
  color: #dc2626;
}

.sel-btn.danger:hover {
  background: #fee2e2;
}

.sel-count {
  font-size: 13px;
  font-weight: 600;
  color: #4f46e5;
  padding: 0 4px;
}

.sel-divider {
  width: 1px;
  height: 18px;
  background: #e5e7eb;
  margin: 0 2px;
}

.checkbox {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: 2px solid #d1d5db;
  border-radius: 4px;
  background: white;
  cursor: pointer;
  transition: all 0.15s;
  flex-shrink: 0;
}

.checkbox:hover {
  border-color: #4f46e5;
}

.checkbox.checked {
  background: #4f46e5;
  border-color: #4f46e5;
  color: white;
}

.sort-group {
  display: flex;
  align-items: center;
  gap: 2px;
  background: #f3f4f6;
  border-radius: 6px;
  padding: 2px;
}

.sort-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #6b7280;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}

.sort-btn:hover {
  color: #374151;
}

.sort-btn.active {
  background: white;
  color: #4f46e5;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.view-toggle {
  display: flex;
  align-items: center;
  gap: 2px;
  background: #f3f4f6;
  border-radius: 6px;
  padding: 2px;
}

.toggle-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 26px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.15s;
}

.toggle-btn:hover {
  color: #6b7280;
}

.toggle-btn.active {
  background: white;
  color: #4f46e5;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.multi-select-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 10px;
  height: 28px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: white;
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.15s;
}

.multi-select-btn:hover {
  border-color: #d1d5db;
  color: #6b7280;
}

.multi-select-btn.active {
  background: #4f46e5;
  border-color: #4f46e5;
  color: white;
}

/* States */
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

/* Buttons */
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
