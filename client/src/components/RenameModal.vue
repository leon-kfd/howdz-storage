<script setup lang="ts">
import { ref } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import { renameFile } from '../api';
import type { FileItem } from '../types';

const props = defineProps<{
  file: FileItem;
}>();

const emit = defineEmits<{
  close: [];
  renamed: [];
}>();

const newName = ref(props.file.name);
const loading = ref(false);
const error = ref<string | null>(null);

async function handleSubmit() {
  if (!newName.value.trim()) {
    error.value = '请输入名称';
    return;
  }

  if (newName.value.trim() === props.file.name) {
    emit('close');
    return;
  }

  loading.value = true;
  error.value = null;

  try {
    await renameFile(props.file.id, newName.value.trim());
    emit('renamed');
    emit('close');
  } catch (err) {
    error.value = err instanceof Error ? err.message : '重命名失败';
  } finally {
    loading.value = false;
  }
}

function handleBackdropClick(event: MouseEvent) {
  if (event.target === event.currentTarget) {
    emit('close');
  }
}
</script>

<template>
  <div class="modal-overlay" @click="handleBackdropClick">
    <div class="modal">
      <div class="modal-header">
        <div class="header-title">
          <RemixIcon name="edit" :size="20" />
          <h3>重命名</h3>
        </div>
        <button class="close-btn" @click="emit('close')">
          <RemixIcon name="close" :size="18" />
        </button>
      </div>

      <form @submit.prevent="handleSubmit" class="modal-body">
        <div class="form-group">
          <label for="newName">新名称</label>
          <input
            id="newName"
            v-model="newName"
            type="text"
            placeholder="请输入新名称"
            autofocus
          />
          <span v-if="error" class="error-text">{{ error }}</span>
        </div>

        <div class="modal-actions">
          <button
            type="button"
            class="btn btn-secondary"
            @click="emit('close')"
          >
            取消
          </button>
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="loading"
          >
            {{ loading ? '保存中...' : '保存' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 300;
}

.modal {
  background: white;
  border-radius: 12px;
  width: 100%;
  max-width: 400px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #e5e7eb;
}

.modal-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #1f2937;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.close-btn {
  background: none;
  border: none;
  font-size: 18px;
  color: #9ca3af;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
}

.close-btn:hover {
  background: #f3f4f6;
  color: #374151;
}

.modal-body {
  padding: 20px;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: #374151;
}

.form-group input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 14px;
  transition: border-color 0.15s;
}

.form-group input:focus {
  outline: none;
  border-color: #4f46e5;
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
}

.error-text {
  display: block;
  margin-top: 8px;
  font-size: 13px;
  color: #ef4444;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.btn {
  padding: 10px 20px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: all 0.15s;
}

.btn-primary {
  background: #4f46e5;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #4338ca;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: #e5e7eb;
  color: #374151;
}

.btn-secondary:hover {
  background: #d1d5db;
}
</style>
