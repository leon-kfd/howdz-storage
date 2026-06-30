<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import RemixIcon from './icons/RemixIcon.vue';
import { listFiles } from '../api';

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
    // Fetch all folders to build the path
    const allFolders = await listFoldersUpTo(props.currentParentId);
    items.push(...allFolders);
  }

  breadcrumbs.value = items;
}

async function listFoldersUpTo(targetId: number): Promise<BreadcrumbItem[]> {
  const items: BreadcrumbItem[] = [];
  let currentId: number | null = targetId;

  while (currentId !== null) {
    // This is a simplified approach - in production you'd want a dedicated API
    // For now, we'll just show the current folder
    const files = await listFiles(null);
    const folder = files.find(f => f.id === currentId && f.type === 'folder');
    if (folder) {
      items.unshift({ id: folder.id, name: folder.name });
      currentId = folder.parent_id;
    } else {
      break;
    }
  }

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
      <RemixIcon v-if="index < breadcrumbs.length - 1" name="file" :size="14" class="separator" />
    </template>
  </nav>
</template>

<style scoped>
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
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
  color: #9ca3af;
}
</style>
