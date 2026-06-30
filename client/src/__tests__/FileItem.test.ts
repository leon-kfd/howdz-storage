import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import FileItem from '../components/FileItem.vue';
import type { FileItem as FileItemType } from '../types';

describe('FileItem', () => {
  const createFile = (overrides: Partial<FileItemType> = {}): FileItemType => ({
    id: 1,
    name: 'test.txt',
    type: 'file',
    mime_type: 'text/plain',
    size: 1024,
    hash: 'abc123',
    parent_id: null,
    storage_path: '/storage/test.txt',
    is_deleted: 0,
    deleted_at: null,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    ...overrides,
  });

  const createFolder = (overrides: Partial<FileItemType> = {}): FileItemType => ({
    id: 2,
    name: 'Documents',
    type: 'folder',
    mime_type: null,
    size: 0,
    hash: null,
    parent_id: null,
    storage_path: null,
    is_deleted: 0,
    deleted_at: null,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    ...overrides,
  });

  it('should render file name', () => {
    const file = createFile();
    const wrapper = mount(FileItem, { props: { file } });

    expect(wrapper.text()).toContain('test.txt');
  });

  it('should render folder icon class for folders', () => {
    const folder = createFolder();
    const wrapper = mount(FileItem, { props: { file: folder } });

    const icon = wrapper.find('.icon-folder');
    expect(icon.exists()).toBe(true);
  });

  it('should render file icon class for files', () => {
    const file = createFile();
    const wrapper = mount(FileItem, { props: { file } });

    const icon = wrapper.find('.icon-file');
    expect(icon.exists()).toBe(true);
  });

  it('should format file size correctly', () => {
    const file = createFile({ size: 1024 * 1024 }); // 1MB
    const wrapper = mount(FileItem, { props: { file } });

    expect(wrapper.text()).toContain('1.0 MB');
  });

  it('should show "-" for folder size', () => {
    const folder = createFolder();
    const wrapper = mount(FileItem, { props: { file: folder } });

    expect(wrapper.text()).toContain('-');
  });

  it('should show download button for files', () => {
    const file = createFile();
    const wrapper = mount(FileItem, { props: { file } });

    const downloadBtn = wrapper.find('button[title="下载"]');
    expect(downloadBtn.exists()).toBe(true);
  });

  it('should not show download button for folders', () => {
    const folder = createFolder();
    const wrapper = mount(FileItem, { props: { file: folder } });

    const downloadBtn = wrapper.find('button[title="下载"]');
    expect(downloadBtn.exists()).toBe(false);
  });

  it('should show rename button', () => {
    const file = createFile();
    const wrapper = mount(FileItem, { props: { file } });

    const renameBtn = wrapper.find('button[title="重命名"]');
    expect(renameBtn.exists()).toBe(true);
  });

  it('should show delete button', () => {
    const file = createFile();
    const wrapper = mount(FileItem, { props: { file } });

    const deleteBtn = wrapper.find('button[title="删除"]');
    expect(deleteBtn.exists()).toBe(true);
  });

  it('should emit rename event when rename button clicked', async () => {
    const file = createFile();
    const wrapper = mount(FileItem, { props: { file } });

    const renameBtn = wrapper.find('button[title="重命名"]');
    await renameBtn.trigger('click');

    expect(wrapper.emitted('rename')).toBeTruthy();
  });

  it('should emit delete event when delete button clicked', async () => {
    const file = createFile();
    const wrapper = mount(FileItem, { props: { file } });

    const deleteBtn = wrapper.find('button[title="删除"]');
    await deleteBtn.trigger('click');

    expect(wrapper.emitted('delete')).toBeTruthy();
  });

  it('should apply correct icon class for different file types', () => {
    const testCases = [
      { name: 'image.jpg', expectedClass: 'icon-image' },
      { name: 'document.pdf', expectedClass: 'icon-pdf' },
      { name: 'archive.zip', expectedClass: 'icon-archive' },
      { name: 'video.mp4', expectedClass: 'icon-video' },
      { name: 'music.mp3', expectedClass: 'icon-music' },
      { name: 'unknown.xyz', expectedClass: 'icon-file' },
    ];

    for (const { name, expectedClass } of testCases) {
      const file = createFile({ name });
      const wrapper = mount(FileItem, { props: { file } });
      const icon = wrapper.find(`.${expectedClass}`);
      expect(icon.exists()).toBe(true);
    }
  });
});
