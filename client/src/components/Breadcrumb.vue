<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import { listFiles } from '../api';
import type { FileItem } from '../types';

const props = defineProps<{
  currentParentId: number | null;
}>();

const emit = defineEmits<{
  navigate: [folderId: number | null];
}>();

interface BreadcrumbItem {
  id: number | null;
  name: string;
}

const breadcrumbs = ref<BreadcrumbItem[]>([]);

async function buildBreadcrumb() {
  const items: BreadcrumbItem[] = [{ id: null, name: '全部文件' }];

  if (props.currentParentId !== null) {
    const path = await buildPath(props.currentParentId);
    items.push(...path);
  }

  breadcrumbs.value = items;
}

async function buildPath(targetId: number): Promise<BreadcrumbItem[]> {
  const items: BreadcrumbItem[] = [];

  // Recursively fetch folder tree from root, tracking the path to targetId
  async function walk(parentId: number | null, pathSoFar: BreadcrumbItem[]): Promise<boolean> {
    const files = await listFiles(parentId);
    const folders = files.filter(f => f.type === 'folder');

    for (const folder of folders) {
      const currentPath = [...pathSoFar, { id: folder.id, name: folder.name }];

      if (folder.id === targetId) {
        items.push(...currentPath);
        return true;
      }

      // Recurse into this folder
      const found = await walk(folder.id, currentPath);
      if (found) return true;
    }

    return false;
  }

  await walk(null, []);
  return items;
}

onMounted(buildBreadcrumb);

watch(() => props.currentParentId, buildBreadcrumb);
</script>

<template>
  <nav class="breadcrumb">
    <template v-for="(item, index) in breadcrumbs" :key="item.id">
      <span
        class="breadcrumb-item"
        :class="{ active: index === breadcrumbs.length - 1 }"
        @click="emit('navigate', item.id)"
      >
        <RemixIcon v-if="index === 0" name="folder" :size="16" />
        <span>{{ item.name }}</span>
      </span>
      <RemixIcon v-if="index < breadcrumbs.length - 1" name="chevron-right" :size="14" class="separator" />
    </template>
  </nav>
</template>

<style scoped>
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 12px 0;
  font-size: 14px;
}

.breadcrumb-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #4f46e5;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background 0.15s;
  font-weight: 500;
}

.breadcrumb-item:hover {
  background: #e0e7ff;
}

.breadcrumb-item.active {
  color: #374151;
  cursor: default;
}

.breadcrumb-item.active:hover {
  background: transparent;
}

.separator {
  color: #d1d5db;
  flex-shrink: 0;
}
</style>
