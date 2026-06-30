<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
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
  // Simple markdown rendering for .md files
  if (fileType.value === 'text' && (props.file.name.endsWith('.md') || props.file.name.endsWith('.markdown'))) {
    return renderMarkdown(content.value);
  }
  return escapeHtml(content.value);
});

function renderMarkdown(text: string): string {
  let html = escapeHtml(text);
  // Headers
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Italic
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  // Code blocks
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>');
  // Inline code
  html = html.replace(/`(.+?)`/g, '<code>$1</code>');
  // Links
  html = html.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank">$1</a>');
  // Line breaks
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
}

function handleBackdropClick(event: MouseEvent) {
  if (event.target === event.currentTarget) {
    emit('close');
  }
}

function downloadFile() {
  const a = document.createElement('a');
  a.href = previewUrl.value;
  a.download = props.file.name;
  a.click();
}

onMounted(() => {
  document.addEventListener('keydown', handleKeyDown);
  loadTextContent();
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <div class="preview-overlay" @click="handleBackdropClick">
    <div class="preview-modal" :class="`type-${fileType}`">
      <!-- Header -->
      <div class="preview-header">
        <div class="header-info">
          <RemixIcon :name="fileType === 'image' ? 'image' : fileType === 'video' ? 'video' : fileType === 'audio' ? 'music' : fileType === 'pdf' ? 'pdf' : 'file'" :size="20" />
          <span class="file-name">{{ file.name }}</span>
        </div>
        <div class="header-actions">
          <button class="action-btn" title="下载" @click="downloadFile">
            <RemixIcon name="download" :size="18" />
          </button>
          <button class="action-btn" title="关闭" @click="emit('close')">
            <RemixIcon name="close" :size="18" />
          </button>
        </div>
      </div>

      <!-- Content -->
      <div class="preview-content">
        <!-- Image -->
        <template v-if="fileType === 'image'">
          <img :src="previewUrl" :alt="file.name" class="preview-image" />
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
            <RemixIcon name="music" :size="64" color="#4f46e5" />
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
          <div v-else-if="error" class="error">
            <RemixIcon name="alert" :size="24" color="#ef4444" />
            <span>{{ error }}</span>
          </div>
          <pre v-else class="preview-text"><code v-html="highlightedContent"></code></pre>
        </template>

        <!-- Unsupported -->
        <template v-else>
          <div class="unsupported">
            <RemixIcon name="alert" :size="48" color="#9ca3af" />
            <span>此文件类型不支持预览</span>
            <button class="btn btn-primary" @click="downloadFile">
              <RemixIcon name="download" :size="16" />
              <span>下载文件</span>
            </button>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 500;
  padding: 24px;
}

.preview-modal {
  background: white;
  border-radius: 12px;
  width: 100%;
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
  background: #f9fafb;
  flex-shrink: 0;
}

.header-info {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #374151;
}

.file-name {
  font-weight: 500;
  font-size: 14px;
  max-width: 400px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-actions {
  display: flex;
  gap: 4px;
}

.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  color: #6b7280;
  cursor: pointer;
  width: 32px;
  height: 32px;
  border-radius: 6px;
}

.action-btn:hover {
  background: #e5e7eb;
  color: #374151;
}

.preview-content {
  flex: 1;
  overflow: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1f2937;
}

/* Image */
.preview-image {
  max-width: 100%;
  max-height: calc(90vh - 60px);
  object-fit: contain;
}

/* Video */
.preview-video {
  max-width: 100%;
  max-height: calc(90vh - 60px);
}

/* Audio */
.audio-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 48px;
}

.preview-audio {
  width: 320px;
}

/* PDF */
.preview-pdf {
  width: 100%;
  height: calc(90vh - 60px);
  border: none;
}

/* Text */
.preview-text {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 20px;
  background: #1e1e1e;
  color: #d4d4d4;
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

/* Markdown styles */
.preview-text :deep(h1),
.preview-text :deep(h2),
.preview-text :deep(h3) {
  color: #569cd6;
  margin: 16px 0 8px;
}

.preview-text :deep(strong) {
  color: #ce9178;
}

.preview-text :deep(em) {
  color: #c586c0;
}

.preview-text :deep(code) {
  background: #2d2d2d;
  padding: 2px 6px;
  border-radius: 4px;
  color: #ce9178;
}

.preview-text :deep(pre) {
  background: #2d2d2d;
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
}

.preview-text :deep(a) {
  color: #4ec9b0;
}

/* Loading / Error / Unsupported */
.loading,
.error,
.unsupported {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px;
  color: #9ca3af;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #374151;
  border-top-color: #4f46e5;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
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

.btn-primary {
  background: #4f46e5;
  color: white;
}

.btn-primary:hover {
  background: #4338ca;
}
</style>
