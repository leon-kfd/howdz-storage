<script setup lang="ts">
import { ref } from 'vue';
import FileList from './components/FileList.vue';
import Breadcrumb from './components/Breadcrumb.vue';
import UploadPanel from './components/UploadPanel.vue';
import RecycleBin from './components/RecycleBin.vue';
import NewFolderModal from './components/NewFolderModal.vue';
import RenameModal from './components/RenameModal.vue';
import RemixIcon from './components/icons/RemixIcon.vue';
import { useUpload } from './composables/useUpload';
import { copyFiles, moveFiles } from './api';
import type { FileItem } from './types';

const { uploads, uploadFile, pauseUpload, resumeUpload, removeUpload, clearCompleted } = useUpload();

const currentParentId = ref<number | null>(null);
const showRecycleBin = ref(false);
const showNewFolderModal = ref(false);
const showRenameModal = ref(false);
const fileToRename = ref<FileItem | null>(null);
const isDragOver = ref(false);
const refreshKey = ref(0);

// Clipboard state for copy/cut/paste
const clipboard = ref<{ ids: number[]; mode: 'copy' | 'cut' } | null>(null);

const fileInput = ref<HTMLInputElement | null>(null);

function handleCopy(ids: number[]) {
  clipboard.value = { ids, mode: 'copy' };
}

function handleCut(ids: number[]) {
  clipboard.value = { ids, mode: 'cut' };
}

async function handlePaste() {
  if (!clipboard.value) return;
  const { ids, mode } = clipboard.value;
  try {
    if (mode === 'copy') {
      await copyFiles(ids, currentParentId.value);
    } else {
      await moveFiles(ids, currentParentId.value);
      clipboard.value = null;
    }
    refreshKey.value++;
  } catch (err) {
    alert('操作失败: ' + (err instanceof Error ? err.message : 'Unknown error'));
  }
}

function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files) {
    uploadFiles(Array.from(input.files));
    input.value = '';
  }
}

async function uploadFiles(files: File[]) {
  for (const file of files) {
    try {
      await uploadFile(file, currentParentId.value);
      refreshKey.value++;
    } catch (error) {
      console.error('Upload failed:', error);
    }
  }
}

function handleDrop(event: DragEvent) {
  event.preventDefault();
  isDragOver.value = false;

  const files = event.dataTransfer?.files;
  if (files) {
    uploadFiles(Array.from(files));
  }
}

function handleDragOver(event: DragEvent) {
  event.preventDefault();
  isDragOver.value = true;
}

function handleDragLeave() {
  isDragOver.value = false;
}

function navigateToFolder(folderId: number | null) {
  currentParentId.value = folderId;
}

function handleRename(file: FileItem) {
  fileToRename.value = file;
  showRenameModal.value = true;
}

function openUploadDialog() {
  fileInput.value?.click();
}

function goHome() {
  currentParentId.value = null;
  showRecycleBin.value = false;
}
</script>

<template>
  <div
    class="app"
    @drop="handleDrop"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
  >
    <!-- Header -->
    <header class="header">
      <div class="logo" @click="goHome" style="cursor: pointer">
        <RemixIcon name="storage" :size="24" color="#4f46e5" />
        <span>Howdz Storage</span>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" @click="openUploadDialog">
          <RemixIcon name="upload" :size="16" />
          <span>上传文件</span>
        </button>
        <button class="btn btn-secondary" @click="showNewFolderModal = true">
          <RemixIcon name="folder-add" :size="16" />
          <span>新建文件夹</span>
        </button>
        <button
          class="btn"
          :class="showRecycleBin ? 'btn-primary' : 'btn-secondary'"
          @click="showRecycleBin = !showRecycleBin"
        >
          <RemixIcon :name="showRecycleBin ? 'folder' : 'recycle-bin'" :size="16" />
          <span>{{ showRecycleBin ? '返回文件列表' : '回收站' }}</span>
        </button>
      </div>
    </header>

    <!-- Main Content -->
    <main class="main" :class="{ 'drag-over': isDragOver }">
      <!-- Drop zone overlay -->
      <div v-if="isDragOver" class="drop-overlay">
        <div class="drop-message">
          <RemixIcon name="upload" :size="48" color="#4f46e5" />
          <span>拖放文件到这里上传</span>
        </div>
      </div>

      <!-- Breadcrumb -->
      <Breadcrumb
        v-if="!showRecycleBin"
        :current-parent-id="currentParentId"
        @navigate="navigateToFolder"
      />

      <!-- File List or Recycle Bin -->
      <FileList
        v-if="!showRecycleBin"
        :parent-id="currentParentId"
        :refresh-key="refreshKey"
        :clipboard="clipboard"
        @navigate="navigateToFolder"
        @rename="handleRename"
        @new-folder="showNewFolderModal = true"
        @upload="openUploadDialog"
        @copy="handleCopy"
        @cut="handleCut"
        @paste="handlePaste"
      />

      <RecycleBin v-else />
    </main>

    <!-- Upload Panel -->
    <UploadPanel
      :uploads="uploads"
      @remove="removeUpload"
      @pause="pauseUpload"
      @resume="resumeUpload"
      @clear-completed="clearCompleted"
    />

    <!-- Hidden file input -->
    <input
      ref="fileInput"
      type="file"
      multiple
      style="display: none"
      @change="handleFileSelect"
    />

    <!-- Modals -->
    <NewFolderModal
      v-if="showNewFolderModal"
      :parent-id="currentParentId"
      @close="showNewFolderModal = false"
      @created="refreshKey++"
    />

    <RenameModal
      v-if="showRenameModal && fileToRename"
      :file="fileToRename"
      @close="showRenameModal = false"
      @renamed="refreshKey++"
    />
  </div>
</template>

<style scoped>
.app {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #f5f7fa;
}

.header {
  background: white;
  padding: 16px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  position: sticky;
  top: 0;
  z-index: 100;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 20px;
  font-weight: 600;
  color: #333;
}

.header-actions {
  display: flex;
  gap: 12px;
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
  transition: all 0.2s;
}

.btn-primary {
  background: #4f46e5;
  color: white;
}

.btn-primary:hover {
  background: #4338ca;
}

.btn-secondary {
  background: #e5e7eb;
  color: #374151;
}

.btn-secondary:hover {
  background: #d1d5db;
}

.btn-secondary.active {
  background: #4f46e5;
  color: white;
}

.main {
  flex: 1;
  padding: 24px;
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
}

.main.drag-over {
  background: #e0e7ff;
}

.drop-overlay {
  position: absolute;
  inset: 0;
  background: rgba(79, 70, 229, 0.1);
  border: 3px dashed #4f46e5;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  pointer-events: none;
}

.drop-message {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  font-size: 18px;
  font-weight: 500;
  color: #4f46e5;
}
</style>
