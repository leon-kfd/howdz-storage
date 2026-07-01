<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import type { FileItem } from '../types';

const props = defineProps<{
  file: FileItem | null;
  x: number;
  y: number;
  hasClipboard?: boolean;
  hasSelection?: boolean;
}>();

const emit = defineEmits<{
  rename: [];
  delete: [];
  download: [];
  preview: [];
  copy: [];
  cut: [];
  'new-folder': [];
  upload: [];
  paste: [];
  close: [];
}>();

const menuRef = ref<HTMLDivElement | null>(null);

function handleClickOutside(event: MouseEvent) {
  if (menuRef.value && !menuRef.value.contains(event.target as Node)) {
    emit('close');
  }
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    emit('close');
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
  document.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('keydown', handleKeyDown);
});

const isPreviewable = computed(() => {
  if (!props.file || props.file.type === 'folder') return false;
  const ext = props.file.name.split('.').pop()?.toLowerCase() || '';
  return ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'bmp', 'ico',
    'mp4', 'webm', 'ogg', 'mov', 'avi',
    'mp3', 'wav', 'flac', 'aac',
    'txt', 'json', 'js', 'ts', 'vue', 'css', 'html', 'xml', 'yaml', 'yml',
    'md', 'markdown', 'py', 'java', 'c', 'cpp', 'go', 'rs', 'sh', 'sql', 'log', 'csv',
    'ini', 'conf', 'env', 'pdf'
  ].includes(ext);
});
</script>

<template>
  <div
    ref="menuRef"
    class="context-menu"
    :style="{ left: `${x}px`, top: `${y}px` }"
  >
    <template v-if="file">
      <button v-if="isPreviewable" class="menu-item" @click="emit('preview')">
        <RemixIcon name="file" :size="16" />
        <span>预览</span>
      </button>
      <button v-if="file.type === 'file'" class="menu-item" @click="emit('download')">
        <RemixIcon name="download" :size="16" />
        <span>下载</span>
      </button>
      <button class="menu-item" @click="emit('rename')">
        <RemixIcon name="edit" :size="16" />
        <span>重命名</span>
      </button>
      <div class="menu-divider"></div>
      <button class="menu-item" @click="emit('copy')">
        <RemixIcon name="copy" :size="16" />
        <span>复制</span>
      </button>
      <button class="menu-item" @click="emit('cut')">
        <RemixIcon name="cut" :size="16" />
        <span>剪切</span>
      </button>
      <button v-if="hasClipboard" class="menu-item" @click="emit('paste')">
        <RemixIcon name="clipboard" :size="16" />
        <span>粘贴</span>
      </button>
      <div class="menu-divider"></div>
      <button class="menu-item danger" @click="emit('delete')">
        <RemixIcon name="delete" :size="16" />
        <span>删除</span>
      </button>
    </template>
    <template v-else>
      <button class="menu-item" @click="emit('new-folder')">
        <RemixIcon name="folder-add" :size="16" />
        <span>新建文件夹</span>
      </button>
      <button class="menu-item" @click="emit('upload')">
        <RemixIcon name="upload" :size="16" />
        <span>上传文件</span>
      </button>
      <button v-if="hasClipboard" class="menu-item" @click="emit('paste')">
        <RemixIcon name="clipboard" :size="16" />
        <span>粘贴</span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.context-menu {
  position: fixed;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  min-width: 160px;
  padding: 4px;
  z-index: 1000;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: none;
  cursor: pointer;
  font-size: 14px;
  color: #374151;
  border-radius: 4px;
  transition: background 0.15s;
}

.menu-item:hover {
  background: #f3f4f6;
}

.menu-item.danger {
  color: #dc2626;
}

.menu-item.danger:hover {
  background: #fef2f2;
}

.menu-divider {
  height: 1px;
  background: #e5e7eb;
  margin: 4px 0;
}
</style>
