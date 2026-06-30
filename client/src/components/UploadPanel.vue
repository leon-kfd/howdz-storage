<script setup lang="ts">
import { ref, computed } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import type { UploadProgress } from '../types';

const props = defineProps<{
  uploads: UploadProgress[];
}>();

const emit = defineEmits<{
  remove: [fileId: string];
  pause: [fileId: string];
  resume: [fileId: string];
  clearCompleted: [];
}>();

const expanded = ref(true);

const activeUploads = computed(() =>
  props.uploads.filter((u) => u.status !== 'complete')
);

const hasCompleted = computed(() =>
  props.uploads.some((u) => u.status === 'complete')
);

const isVisible = computed(() => props.uploads.length > 0);

const currentProgress = computed(() => {
  if (activeUploads.value.length === 0) return 100;
  const total = activeUploads.value.reduce((sum, u) => sum + u.progress, 0);
  return Math.round(total / activeUploads.value.length);
});

function getStatusText(status: UploadProgress['status']): string {
  const statusMap: Record<UploadProgress['status'], string> = {
    pending: '等待中',
    hashing: '计算哈希',
    uploading: '上传中',
    merging: '合并中',
    complete: '完成',
    error: '失败',
    paused: '已暂停',
  };
  return statusMap[status];
}

function getStatusColor(status: UploadProgress['status']): string {
  const colorMap: Record<UploadProgress['status'], string> = {
    pending: '#9ca3af',
    hashing: '#f59e0b',
    uploading: '#3b82f6',
    merging: '#8b5cf6',
    complete: '#10b981',
    error: '#ef4444',
    paused: '#f97316',
  };
  return colorMap[status];
}
</script>

<template>
  <div v-if="isVisible" class="upload-fab">
    <!-- Collapsed: floating button -->
    <div class="fab-button" @click="expanded = !expanded">
      <RemixIcon name="upload" :size="20" color="white" />
      <span v-if="activeUploads.length > 0" class="fab-badge">{{ activeUploads.length }}</span>
      <div v-if="activeUploads.length > 0" class="fab-progress-ring">
        <svg viewBox="0 0 36 36">
          <circle class="ring-bg" cx="18" cy="18" r="16" />
          <circle
            class="ring-fill"
            cx="18" cy="18" r="16"
            :stroke-dasharray="`${currentProgress} 100`"
          />
        </svg>
      </div>
    </div>

    <!-- Expanded: task list -->
    <Transition name="panel">
      <div v-if="expanded" class="upload-panel">
        <div class="panel-header">
          <span class="panel-title">上传任务 ({{ activeUploads.length }})</span>
          <div class="header-actions">
            <button
              v-if="hasCompleted"
              class="clear-btn"
              @click="emit('clearCompleted')"
            >
              清除已完成
            </button>
            <button class="close-btn" @click="expanded = false">
              <RemixIcon name="close" :size="16" />
            </button>
          </div>
        </div>

        <div class="upload-list">
          <div
            v-for="upload in uploads"
            :key="upload.fileId"
            class="upload-item"
          >
            <div class="upload-info">
              <span class="upload-name">{{ upload.fileName }}</span>
              <span
                class="upload-status"
                :style="{ color: getStatusColor(upload.status) }"
              >
                {{ getStatusText(upload.status) }}
              </span>
            </div>

            <div class="progress-bar">
              <div
                class="progress-fill"
                :style="{
                  width: `${upload.progress}%`,
                  background: getStatusColor(upload.status),
                }"
              ></div>
            </div>

            <div class="upload-actions">
              <span class="progress-text">{{ Math.round(upload.progress) }}%</span>
              <div class="action-buttons">
                <!-- Pause button -->
                <button
                  v-if="upload.status === 'uploading' || upload.status === 'hashing'"
                  class="action-btn pause-btn"
                  title="暂停"
                  @click="emit('pause', upload.fileId)"
                >
                  <RemixIcon name="pause" :size="12" />
                </button>
                <!-- Resume button -->
                <button
                  v-if="upload.status === 'paused'"
                  class="action-btn resume-btn"
                  title="继续"
                  @click="emit('resume', upload.fileId)"
                >
                  <RemixIcon name="play" :size="12" />
                </button>
                <!-- Remove button -->
                <button
                  v-if="upload.status !== 'complete'"
                  class="action-btn remove-btn"
                  title="取消"
                  @click="emit('remove', upload.fileId)"
                >
                  <RemixIcon name="close" :size="14" />
                </button>
              </div>
            </div>

            <div v-if="upload.error" class="upload-error">
              <RemixIcon name="alert" :size="14" color="#ef4444" />
              <span>{{ upload.error }}</span>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.upload-fab {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 200;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
}

.fab-button {
  position: relative;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #4f46e5;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(79, 70, 229, 0.4);
  transition: all 0.2s;
}

.fab-button:hover {
  background: #4338ca;
  transform: scale(1.05);
}

.fab-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: #ef4444;
  color: white;
  font-size: 11px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fab-progress-ring {
  position: absolute;
  inset: -4px;
  pointer-events: none;
}

.fab-progress-ring svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.ring-bg {
  fill: none;
  stroke: #e5e7eb;
  stroke-width: 2;
}

.ring-fill {
  fill: none;
  stroke: #10b981;
  stroke-width: 2;
  stroke-linecap: round;
  transition: stroke-dasharray 0.3s ease;
}

.upload-panel {
  width: 360px;
  max-height: 400px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
  background: #f9fafb;
  flex-shrink: 0;
}

.panel-title {
  font-weight: 600;
  font-size: 14px;
  color: #374151;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.clear-btn {
  background: none;
  border: none;
  color: #6b7280;
  cursor: pointer;
  font-size: 12px;
}

.clear-btn:hover {
  color: #374151;
}

.close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  color: #9ca3af;
  cursor: pointer;
  width: 24px;
  height: 24px;
  border-radius: 4px;
}

.close-btn:hover {
  background: #f3f4f6;
  color: #374151;
}

.upload-list {
  padding: 8px;
  overflow-y: auto;
  flex: 1;
}

.upload-item {
  padding: 10px 12px;
  border-radius: 8px;
  background: #f9fafb;
  margin-bottom: 8px;
}

.upload-item:last-child {
  margin-bottom: 0;
}

.upload-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.upload-name {
  font-weight: 500;
  font-size: 13px;
  color: #1f2937;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 65%;
}

.upload-status {
  font-size: 11px;
  font-weight: 500;
}

.progress-bar {
  height: 4px;
  background: #e5e7eb;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 6px;
}

.progress-fill {
  height: 100%;
  transition: width 0.3s ease;
  border-radius: 2px;
}

.upload-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 4px;
}

.progress-text {
  font-size: 11px;
  color: #6b7280;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  cursor: pointer;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  transition: all 0.15s;
}

.pause-btn {
  color: #f97316;
}

.pause-btn:hover {
  background: #fff7ed;
  color: #ea580c;
}

.resume-btn {
  color: #10b981;
}

.resume-btn:hover {
  background: #ecfdf5;
  color: #059669;
}

.remove-btn {
  color: #9ca3af;
}

.remove-btn:hover {
  background: #fee2e2;
  color: #ef4444;
}

.upload-error {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 6px;
  font-size: 11px;
  color: #ef4444;
}

/* Panel transition */
.panel-enter-active,
.panel-leave-active {
  transition: all 0.2s ease;
}

.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.95);
}
</style>
