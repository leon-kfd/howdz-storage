<script setup lang="ts">
import { computed } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import { getDownloadUrl } from '../api';
import type { FileItem } from '../types';

const props = defineProps<{
  file: FileItem;
}>();

const emit = defineEmits<{
  delete: [];
  rename: [];
  download: [];
  preview: [];
  contextmenu: [event: MouseEvent];
}>();

const icon = computed(() => {
  if (props.file.type === 'folder') return 'folder';

  const ext = props.file.name.split('.').pop()?.toLowerCase() || '';
  const iconMap: Record<string, string> = {
    jpg: 'image',
    jpeg: 'image',
    png: 'image',
    gif: 'image',
    svg: 'image',
    webp: 'image',
    pdf: 'pdf',
    doc: 'document',
    docx: 'document',
    xls: 'document',
    xlsx: 'document',
    txt: 'file',
    zip: 'archive',
    rar: 'archive',
    '7z': 'archive',
    mp4: 'video',
    avi: 'video',
    mkv: 'video',
    mov: 'video',
    mp3: 'music',
    wav: 'music',
    flac: 'music',
  };
  return iconMap[ext] || 'file';
});

const formattedSize = computed(() => {
  if (props.file.type === 'folder') return '-';
  const size = props.file.size;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
});

const formattedDate = computed(() => {
  const date = new Date(props.file.updated_at);
  return date.toLocaleString('zh-CN');
});

const isPreviewable = computed(() => {
  if (props.file.type === 'folder') return false;
  const ext = props.file.name.split('.').pop()?.toLowerCase() || '';
  return ['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'bmp', 'ico',
    'mp4', 'webm', 'ogg', 'mov', 'avi',
    'mp3', 'wav', 'flac', 'aac',
    'txt', 'json', 'js', 'ts', 'vue', 'css', 'html', 'xml', 'yaml', 'yml',
    'md', 'markdown', 'py', 'java', 'c', 'cpp', 'go', 'rs', 'sh', 'sql', 'log', 'csv',
    'ini', 'conf', 'env', 'pdf'
  ].includes(ext);
});

function handleContextMenu(event: MouseEvent) {
  event.preventDefault();
  emit('contextmenu', event);
}

function handleDownload(event: Event) {
  event.stopPropagation();
  const url = getDownloadUrl(props.file.id);
  const a = document.createElement('a');
  a.href = url;
  a.download = props.file.name;
  a.click();
}
</script>

<template>
  <tr class="file-item" @contextmenu="handleContextMenu">
    <td class="col-name">
      <span class="file-icon" :class="`icon-${icon}`">
        <RemixIcon :name="icon" :size="20" />
      </span>
      <span class="file-name">{{ file.name }}</span>
    </td>
    <td class="col-size">{{ formattedSize }}</td>
    <td class="col-date">{{ formattedDate }}</td>
    <td class="col-actions">
      <button
        v-if="isPreviewable"
        class="action-btn"
        title="预览"
        @click.stop="$emit('preview')"
      >
        <RemixIcon name="file" :size="16" />
      </button>
      <button
        v-if="file.type === 'file'"
        class="action-btn"
        title="下载"
        @click="handleDownload"
      >
        <RemixIcon name="download" :size="16" />
      </button>
      <button class="action-btn" title="重命名" @click.stop="$emit('rename')">
        <RemixIcon name="edit" :size="16" />
      </button>
      <button class="action-btn delete" title="删除" @click.stop="$emit('delete')">
        <RemixIcon name="delete" :size="16" />
      </button>
    </td>
  </tr>
</template>

<style scoped>
.file-item {
  cursor: pointer;
  transition: background 0.15s;
}

.file-item:hover {
  background: #f9fafb;
}

.file-item td {
  padding: 12px 16px;
  border-bottom: 1px solid #f3f4f6;
}

.col-name {
  display: flex;
  align-items: center;
  gap: 12px;
}

.file-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: #f3f4f6;
}

.icon-folder {
  background: #fef3c7;
  color: #d97706;
}

.icon-file {
  background: #e5e7eb;
  color: #6b7280;
}

.icon-image {
  background: #dbeafe;
  color: #2563eb;
}

.icon-video {
  background: #fce7f3;
  color: #db2777;
}

.icon-music {
  background: #ede9fe;
  color: #7c3aed;
}

.icon-archive {
  background: #d1fae5;
  color: #059669;
}

.icon-pdf {
  background: #fee2e2;
  color: #dc2626;
}

.icon-document {
  background: #dbeafe;
  color: #2563eb;
}

.file-name {
  font-weight: 500;
  color: #1f2937;
}

.col-size,
.col-date {
  color: #6b7280;
  font-size: 14px;
}

.col-actions {
  text-align: right;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  cursor: pointer;
  width: 28px;
  height: 28px;
  border-radius: 4px;
  color: #6b7280;
  transition: all 0.15s;
}

.action-btn:hover {
  background: #f3f4f6;
  color: #374151;
}

.action-btn.delete:hover {
  background: #fee2e2;
  color: #dc2626;
}
</style>
