<script setup lang="ts">
import { computed } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import { getDownloadUrl } from '../api';
import type { FileItem } from '../types';

const props = defineProps<{
  file: FileItem;
  viewMode?: 'list' | 'grid';
  selected?: boolean;
  multiSelect?: boolean;
}>();

const emit = defineEmits<{
  delete: [];
  rename: [];
  download: [];
  preview: [];
  contextmenu: [event: MouseEvent];
  'toggle-select': [event: MouseEvent];
  'range-select': [event: MouseEvent];
}>();

const icon = computed(() => {
  if (props.file.type === 'folder') return 'folder';

  const ext = props.file.name.split('.').pop()?.toLowerCase() || '';
  const iconMap: Record<string, string> = {
    // Images
    jpg: 'image',
    jpeg: 'image',
    png: 'image',
    gif: 'image',
    svg: 'image',
    webp: 'image',
    bmp: 'image',
    ico: 'image',
    tiff: 'image',
    tif: 'image',
    // Videos
    mp4: 'video',
    avi: 'video',
    mkv: 'video',
    mov: 'video',
    webm: 'video',
    flv: 'video',
    wmv: 'video',
    // Audio
    mp3: 'music',
    wav: 'music',
    flac: 'music',
    aac: 'music',
    ogg: 'music',
    wma: 'music',
    m4a: 'music',
    // Archives
    zip: 'archive',
    rar: 'archive',
    '7z': 'archive',
    tar: 'archive',
    gz: 'archive',
    bz2: 'archive',
    xz: 'archive',
    // PDF
    pdf: 'pdf',
    // Documents
    doc: 'document',
    docx: 'document',
    rtf: 'document',
    odt: 'document',
    // Spreadsheets
    xls: 'spreadsheet',
    xlsx: 'spreadsheet',
    csv: 'spreadsheet',
    ods: 'spreadsheet',
    // Presentations
    ppt: 'presentation',
    pptx: 'presentation',
    odp: 'presentation',
    // Code
    js: 'code',
    ts: 'code',
    jsx: 'code',
    tsx: 'code',
    vue: 'code',
    html: 'code',
    css: 'code',
    scss: 'code',
    less: 'code',
    py: 'code',
    java: 'code',
    c: 'code',
    cpp: 'code',
    h: 'code',
    hpp: 'code',
    cs: 'code',
    go: 'code',
    rs: 'code',
    rb: 'code',
    php: 'code',
    swift: 'code',
    kt: 'code',
    scala: 'code',
    sh: 'code',
    bash: 'code',
    zsh: 'code',
    ps1: 'code',
    bat: 'code',
    sql: 'code',
    r: 'code',
    lua: 'code',
    pl: 'code',
    ex: 'code',
    exs: 'code',
    erl: 'code',
    hs: 'code',
    ml: 'code',
    dart: 'code',
    // Config / Data
    json: 'data',
    xml: 'data',
    yaml: 'data',
    yml: 'data',
    toml: 'data',
    ini: 'data',
    conf: 'data',
    cfg: 'data',
    env: 'data',
    // Text / Docs
    txt: 'text',
    md: 'text',
    markdown: 'text',
    log: 'text',
    // Fonts
    ttf: 'font',
    otf: 'font',
    woff: 'font',
    woff2: 'font',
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
  <!-- List View -->
  <div
    v-if="viewMode === 'list'"
    class="list-row"
    :class="{ selected }"
    @click.exact="$emit('toggle-select', $event)"
    @click.ctrl="$emit('range-select', $event)"
    @click.meta="$emit('range-select', $event)"
    @contextmenu="handleContextMenu"
  >
    <div v-if="multiSelect || selected" class="cell col-check">
      <span class="checkbox" :class="{ checked: selected }">
        <RemixIcon v-if="selected" name="check" :size="12" />
      </span>
    </div>
    <div class="cell col-name">
      <span class="file-icon" :class="`icon-${icon}`">
        <RemixIcon :name="icon" :size="20" />
      </span>
      <span class="file-name">{{ file.name }}</span>
    </div>
    <div class="cell col-size">{{ formattedSize }}</div>
    <div class="cell col-date">{{ formattedDate }}</div>
    <div class="cell col-actions">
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
    </div>
  </div>

  <!-- Grid View -->
  <div
    v-else
    class="grid-item"
    :class="{ selected }"
    @click.exact="$emit('toggle-select', $event)"
    @click.ctrl="$emit('range-select', $event)"
    @click.meta="$emit('range-select', $event)"
    @contextmenu="handleContextMenu"
  >
    <span v-if="multiSelect || selected" class="grid-checkbox" :class="{ checked: selected }">
      <RemixIcon v-if="selected" name="check" :size="12" />
    </span>
    <div class="grid-icon" :class="`icon-${icon}`">
      <RemixIcon :name="icon" :size="40" />
    </div>
    <div class="grid-name" :title="file.name">{{ file.name }}</div>
    <div class="grid-meta">
      <span v-if="file.type === 'file'" class="grid-size">{{ formattedSize }}</span>
      <span v-else class="grid-size">文件夹</span>
    </div>
  </div>
</template>

<style scoped>
/* ========== Checkbox ========== */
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

.grid-checkbox {
  position: absolute;
  top: 8px;
  left: 8px;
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
  z-index: 1;
}

.grid-checkbox.checked {
  opacity: 1;
}

.grid-checkbox.checked {
  background: #4f46e5;
  border-color: #4f46e5;
  color: white;
}

/* ========== List View ========== */
.list-row {
  display: flex;
  align-items: center;
  padding: 0 16px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid #f3f4f6;
}

.list-row:hover {
  background: #f9fafb;
}

.list-row.selected {
  background: #eef2ff;
}

.list-row.selected:hover {
  background: #e0e7ff;
}

.cell {
  padding: 12px 0;
}

.col-check {
  width: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
}

.col-name {
  flex: 5;
  display: flex;
  align-items: center;
  gap: 12px;
}

.col-size {
  flex: 1.5;
  color: #6b7280;
  font-size: 14px;
}

.col-date {
  flex: 2;
  color: #6b7280;
  font-size: 14px;
}

.col-actions {
  flex: 1.5;
  text-align: right;
}

.file-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: #f3f4f6;
  flex-shrink: 0;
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

.icon-code {
  background: #f3e8ff;
  color: #7c3aed;
}

.icon-data {
  background: #d1fae5;
  color: #059669;
}

.icon-text {
  background: #e5e7eb;
  color: #4b5563;
}

.icon-spreadsheet {
  background: #d1fae5;
  color: #059669;
}

.icon-presentation {
  background: #ffedd5;
  color: #ea580c;
}

.icon-font {
  background: #fce7f3;
  color: #db2777;
}

.file-name {
  font-weight: 500;
  color: #1f2937;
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

/* ========== Grid View ========== */
.grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 12px 12px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
  width: 100%;
  position: relative;
}

.grid-item:hover {
  background: #f3f4f6;
}

.grid-item.selected {
  background: #eef2ff;
}

.grid-item.selected:hover {
  background: #e0e7ff;
}

.grid-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 12px;
  flex-shrink: 0;
}

.grid-name {
  font-size: 13px;
  font-weight: 500;
  color: #1f2937;
  text-align: center;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.4;
}

.grid-meta {
  font-size: 12px;
  color: #9ca3af;
}
</style>
