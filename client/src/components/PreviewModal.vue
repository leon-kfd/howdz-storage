<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import type { FileItem } from '../types';

const props = defineProps<{
  file: FileItem;
}>();

const emit = defineEmits<{
  close: [];
}>();

const content = ref<string | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);

// Image zoom state
const scale = ref(1);
const rotation = ref(0);
const isDragging = ref(false);
const dragStart = ref({ x: 0, y: 0 });
const translate = ref({ x: 0, y: 0 });
const lastTranslate = ref({ x: 0, y: 0 });
const imageRef = ref<HTMLImageElement | null>(null);

const MIN_SCALE = 0.1;
const MAX_SCALE = 10;
const SCALE_STEP = 0.2;

const previewUrl = computed(() => `/api/download/${props.file.id}/preview`);

const fileType = computed(() => {
  const ext = props.file.name.split('.').pop()?.toLowerCase() || '';
  if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'bmp', 'ico'].includes(ext)) return 'image';
  if (['mp4', 'webm', 'ogg', 'mov', 'avi'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'ogg', 'flac', 'aac'].includes(ext)) return 'audio';
  if (['txt', 'json', 'js', 'ts', 'vue', 'css', 'html', 'xml', 'yaml', 'yml', 'md', 'markdown', 'py', 'java', 'c', 'cpp', 'go', 'rs', 'sh', 'sql', 'log', 'csv', 'ini', 'conf', 'env'].includes(ext)) return 'text';
  if (ext === 'pdf') return 'pdf';
  return 'unknown';
});

const highlightedContent = computed(() => {
  if (!content.value) return '';
  if (fileType.value === 'text' && (props.file.name.endsWith('.md') || props.file.name.endsWith('.markdown'))) {
    return renderMarkdown(content.value);
  }
  return escapeHtml(content.value);
});

const imageTransform = computed(() => {
  return `translate(${translate.value.x}px, ${translate.value.y}px) scale(${scale.value}) rotate(${rotation.value}deg)`;
});

function renderMarkdown(text: string): string {
  let html = escapeHtml(text);
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>');
  html = html.replace(/`(.+?)`/g, '<code>$1</code>');
  html = html.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank">$1</a>');
  html = html.replace(/\n/g, '<br>');
  return html;
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function loadTextContent() {
  if (fileType.value !== 'text') return;
  loading.value = true;
  error.value = null;
  try {
    const response = await fetch(previewUrl.value);
    if (!response.ok) throw new Error('Failed to load file');
    content.value = await response.text();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载失败';
  } finally {
    loading.value = false;
  }
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    emit('close');
  }
  if (fileType.value === 'image') {
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoomIn();
    }
    if (event.key === '-') {
      event.preventDefault();
      zoomOut();
    }
    if (event.key === '0') {
      event.preventDefault();
      resetZoom();
    }
  }
}

// Zoom controls
function zoomIn() {
  scale.value = Math.min(MAX_SCALE, scale.value + SCALE_STEP);
}

function zoomOut() {
  scale.value = Math.max(MIN_SCALE, scale.value - SCALE_STEP);
}

function resetZoom() {
  scale.value = 1;
  rotation.value = 0;
  translate.value = { x: 0, y: 0 };
  lastTranslate.value = { x: 0, y: 0 };
}

function rotateLeft() {
  rotation.value -= 90;
}

function rotateRight() {
  rotation.value += 90;
}

function handleWheel(event: WheelEvent) {
  if (fileType.value !== 'image') return;
  event.preventDefault();
  const delta = event.deltaY > 0 ? -SCALE_STEP : SCALE_STEP;
  scale.value = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale.value + delta));
}

// Drag to pan
function handleMouseDown(event: MouseEvent) {
  if (fileType.value !== 'image' || scale.value <= 1) return;
  event.preventDefault();
  isDragging.value = true;
  dragStart.value = { x: event.clientX, y: event.clientY };
}

function handleMouseMove(event: MouseEvent) {
  if (!isDragging.value) return;
  const dx = event.clientX - dragStart.value.x;
  const dy = event.clientY - dragStart.value.y;
  translate.value = {
    x: lastTranslate.value.x + dx,
    y: lastTranslate.value.y + dy,
  };
}

function handleMouseUp() {
  if (!isDragging.value) return;
  isDragging.value = false;
  lastTranslate.value = { ...translate.value };
}

function downloadFile() {
  const a = document.createElement('a');
  a.href = previewUrl.value;
  a.download = props.file.name;
  a.click();
}

// Reset transform when file changes
watch(() => props.file.id, () => {
  resetZoom();
});

onMounted(() => {
  document.addEventListener('keydown', handleKeyDown);
  loadTextContent();
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <div
    class="preview-overlay"
    @mousemove="handleMouseMove"
    @mouseup="handleMouseUp"
    @mouseleave="handleMouseUp"
  >
    <!-- Top Toolbar -->
    <div class="preview-toolbar">
      <div class="toolbar-left">
        <RemixIcon
          :name="fileType === 'image' ? 'image' : fileType === 'video' ? 'video' : fileType === 'audio' ? 'music' : fileType === 'pdf' ? 'pdf' : 'file'"
          :size="18"
        />
        <span class="file-name">{{ file.name }}</span>
      </div>

      <div class="toolbar-center" v-if="fileType === 'image'">
        <button class="tool-btn" title="缩小 (-)" @click="zoomOut">
          <RemixIcon name="zoom-out" :size="18" />
        </button>
        <span class="zoom-label">{{ Math.round(scale * 100) }}%</span>
        <button class="tool-btn" title="放大 (+)" @click="zoomIn">
          <RemixIcon name="zoom-in" :size="18" />
        </button>
        <div class="toolbar-divider"></div>
        <button class="tool-btn" title="向左旋转" @click="rotateLeft">
          <RemixIcon name="rotate-left" :size="18" />
        </button>
        <button class="tool-btn" title="向右旋转" @click="rotateRight">
          <RemixIcon name="rotate-right" :size="18" />
        </button>
        <div class="toolbar-divider"></div>
        <button class="tool-btn" title="重置 (0)" @click="resetZoom">
          <RemixIcon name="refresh" :size="18" />
        </button>
      </div>

      <div class="toolbar-right">
        <button class="tool-btn" title="下载" @click="downloadFile">
          <RemixIcon name="download" :size="18" />
        </button>
        <button class="tool-btn close-btn" title="关闭 (Esc)" @click="emit('close')">
          <RemixIcon name="close" :size="18" />
        </button>
      </div>
    </div>

    <!-- Content Area -->
    <div class="preview-content">
      <!-- Image -->
      <template v-if="fileType === 'image'">
        <div
          class="image-container"
          :class="{ dragging: isDragging, zoomable: scale > 1 }"
          @mousedown="handleMouseDown"
          @wheel.prevent="handleWheel"
        >
          <img
            ref="imageRef"
            :src="previewUrl"
            :alt="file.name"
            class="preview-image"
            :style="{ transform: imageTransform }"
            draggable="false"
          />
        </div>
      </template>

      <!-- Video -->
      <template v-else-if="fileType === 'video'">
        <video :src="previewUrl" controls class="preview-video">
          您的浏览器不支持视频播放
        </video>
      </template>

      <!-- Audio -->
      <template v-else-if="fileType === 'audio'">
        <div class="audio-container">
          <RemixIcon name="music" :size="80" color="#818cf8" />
          <audio :src="previewUrl" controls class="preview-audio">
            您的浏览器不支持音频播放
          </audio>
        </div>
      </template>

      <!-- PDF -->
      <template v-else-if="fileType === 'pdf'">
        <iframe :src="previewUrl" class="preview-pdf"></iframe>
      </template>

      <!-- Text / Markdown -->
      <template v-else-if="fileType === 'text'">
        <div v-if="loading" class="loading">
          <div class="spinner"></div>
          <span>加载中...</span>
        </div>
        <div v-else-if="error" class="error-state">
          <RemixIcon name="alert" :size="32" color="#ef4444" />
          <span>{{ error }}</span>
        </div>
        <pre v-else class="preview-text"><code v-html="highlightedContent"></code></pre>
      </template>

      <!-- Unsupported -->
      <template v-else>
        <div class="unsupported">
          <RemixIcon name="alert" :size="48" color="#6b7280" />
          <span>此文件类型不支持预览</span>
          <button class="btn btn-primary" @click="downloadFile">
            <RemixIcon name="download" :size="16" />
            <span>下载文件</span>
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.preview-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.95);
  display: flex;
  flex-direction: column;
  z-index: 1000;
  user-select: none;
}

/* Toolbar */
.preview-toolbar {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.7) 0%, rgba(0, 0, 0, 0) 100%);
  color: #e5e7eb;
  flex-shrink: 0;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-center {
  display: flex;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(8px);
  border-radius: 8px;
  padding: 4px 8px;
}

.file-name {
  font-size: 14px;
  font-weight: 500;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zoom-label {
  font-size: 12px;
  color: #d1d5db;
  min-width: 40px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.tool-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  color: #d1d5db;
  cursor: pointer;
  width: 36px;
  height: 36px;
  border-radius: 8px;
  transition: all 0.15s ease;
}

.tool-btn:hover {
  background: rgba(255, 255, 255, 0.15);
  color: #ffffff;
}

.tool-btn:active {
  transform: scale(0.92);
}

.close-btn:hover {
  background: rgba(239, 68, 68, 0.8);
  color: #ffffff;
}

.toolbar-divider {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.2);
  margin: 0 4px;
}

/* Content */
.preview-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  position: relative;
}

/* Image */
.image-container {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  cursor: default;
}

.image-container.zoomable {
  cursor: grab;
}

.image-container.dragging {
  cursor: grabbing;
}

.preview-image {
  max-width: 90%;
  max-height: 90%;
  object-fit: contain;
  transition: transform 0.1s ease-out;
  pointer-events: none;
}

/* Video */
.preview-video {
  max-width: 90%;
  max-height: 90%;
}

/* Audio */
.audio-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 32px;
}

.preview-audio {
  width: 360px;
}

/* PDF */
.preview-pdf {
  width: 100%;
  height: 100%;
  border: none;
}

/* Text */
.preview-text {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 24px;
  background: #ffffff;
  color: #1f2937;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.6;
  overflow: auto;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.preview-text code {
  font-family: inherit;
}

.preview-text :deep(h1),
.preview-text :deep(h2),
.preview-text :deep(h3) {
  color: #111827;
  margin: 16px 0 8px;
}

.preview-text :deep(strong) {
  color: #111827;
}

.preview-text :deep(em) {
  color: #6b7280;
}

.preview-text :deep(code) {
  background: #f3f4f6;
  padding: 2px 6px;
  border-radius: 4px;
  color: #dc2626;
}

.preview-text :deep(pre) {
  background: #f9fafb;
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
  border: 1px solid #e5e7eb;
}

.preview-text :deep(a) {
  color: #2563eb;
}

/* Loading / Error / Unsupported */
.loading,
.error-state,
.unsupported {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 48px;
  color: #9ca3af;
}

.spinner {
  width: 36px;
  height: 36px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: #818cf8;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

.btn-primary {
  background: #4f46e5;
  color: white;
}

.btn-primary:hover {
  background: #4338ca;
}
</style>
