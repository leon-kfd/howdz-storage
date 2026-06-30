# Howdz Storage — AI 辅助构建过程

> 本文档记录了如何利用 AI（Claude）从零构建一个本地网盘项目的完整过程。

---

## 项目概览

| 项目 | 说明 |
|------|------|
| **名称** | Howdz Storage（本地网盘） |
| **技术栈** | Vue 3 + TypeScript / Node.js + Express / SQLite |
| **核心功能** | 文件上传下载、断点续传、秒传、回收站、文件预览 |
| **开发方式** | AI 对话驱动开发（AI-Assisted Development） |

---

## 一、从需求到 PRD

### 1.1 自然语言描述需求

项目始于一句简单的需求描述：

> "构建一个本地网盘项目，包含前端后端，文件存储到后端文件夹下，用户可通过界面操作进行新增删除文件等网盘操作，并含有断点续传、秒传、回收站等常见功能"

### 1.2 AI 生成 PRD

通过 `/prd` 技能，AI 首先提出 3-5 个澄清问题（技术栈、范围等），然后自动生成完整的 PRD 文档：

- **8 个用户故事**（US-001 ~ US-008）
- **35 条功能需求**（FR-1 ~ FR-35）
- **完整 API 设计**（14 个接口）
- **数据库 Schema 设计**
- **技术方案选型**

📄 PRD 文件：`tasks/prd-local-cloud-disk.md`

---

## 二、架构设计与实现

### 2.1 AI 规划项目结构

AI 根据 PRD 自动规划了前后端分离的项目结构：

```
howdz-storage/
├── server/          # Node.js + Express 后端
│   ├── src/
│   │   ├── app.js         # 入口
│   │   ├── db.js          # SQLite 数据库
│   │   ├── storage.js     # 文件存储工具
│   │   └── routes/        # API 路由
│   └── storage/           # 文件存储目录
├── client/          # Vue 3 + TypeScript 前端
│   ├── src/
│   │   ├── api/           # API 调用封装
│   │   ├── components/    # Vue 组件
│   │   ├── composables/   # 组合式函数
│   │   └── utils/         # 工具函数
└── tasks/           # PRD 文档
```

### 2.2 AI 逐步实现代码

AI 按照依赖关系，分步骤实现：

**后端（7 个文件）：**
1. `package.json` — 项目配置与依赖
2. `db.js` — SQLite 数据库初始化（files 表 + upload_chunks 表）
3. `storage.js` — UUID 文件路径生成、分片合并、文件操作
4. `routes/files.js` — 文件/文件夹 CRUD、回收站
5. `routes/upload.js` — 秒传检查、分片上传、合并
6. `routes/download.js` — 文件下载 + 预览接口
7. `app.js` — Express 入口，路由挂载

**前端（15+ 个文件）：**
1. `types.ts` — TypeScript 类型定义
2. `api/index.ts` — Axios API 封装（14 个接口）
3. `utils/hash.ts` — 文件哈希计算（spark-md5）
4. `composables/useUpload.ts` — 上传逻辑（秒传 + 分片 + 断点续传）
5. `components/icons/RemixIcon.vue` — SVG 图标组件（20+ 图标）
6. `components/FileList.vue` — 文件列表
7. `components/FileItem.vue` — 文件行项
8. `components/Breadcrumb.vue` — 路径导航
9. `components/UploadPanel.vue` — 上传任务浮窗
10. `components/RecycleBin.vue` — 回收站
11. `components/NewFolderModal.vue` — 新建文件夹弹窗
12. `components/RenameModal.vue` — 重命名弹窗
13. `components/ContextMenu.vue` — 右键菜单
14. `components/PreviewModal.vue` — 文件预览弹窗
15. `App.vue` — 主布局

---

## 三、AI 驱动的 Bug 修复

开发过程中，用户测试后反馈了多个 Bug，AI 快速定位并修复：

### 3.1 新建文件夹不刷新列表
- **原因**：`@refresh` 事件处理是空函数
- **修复**：新增 `refreshKey` 响应式变量，操作后自增触发重新加载

### 3.2 上传卡在"计算哈希 0%"
- **原因**：Web Worker 在 Vite 打包后路径解析失败
- **修复**：移除 Web Worker，改用主线程 FileReader + spark-md5 直接计算
- **二次修复**：小文件哈希计算瞬间完成，Vue 来不及渲染进度。加入 `setTimeout` 让出控制权

### 3.3 上传后文件列表不更新
- **原因**：上传完成后没有触发 FileList 刷新
- **修复**：在 `uploadFiles()` 中每次上传成功后递增 `refreshKey`

### 3.4 Vue 响应式检测不到进度更新
- **原因**：直接修改对象属性，Vue 3 Proxy 可能检测不到
- **修复**：用 `updateUpload()` 函数，每次创建新对象触发响应式

### 3.5 双击文件夹同时触发进入和重命名
- **原因**：FileItem 的 `<tr>` 上绑了 `@dblclick`，与 FileList 的双击事件冲突
- **修复**：移除 FileItem 上的 dblclick，由 FileList 统一处理

### 3.6 回收站路由冲突
- **原因**：`DELETE /:id` 先匹配了 `DELETE /recycle`
- **修复**：调整路由顺序，回收站路由移到 `:id` 路由前面

### 3.7 进入回收站后无法返回
- **修复**：按钮根据状态切换显示（回收站 ↔ 返回文件列表）

---

## 四、AI 驱动的功能迭代

用户在使用过程中提出新需求，AI 即时实现：

### 4.1 右键菜单
- 新增 `ContextMenu.vue` 组件
- 文件右键：预览、下载、重命名、删除
- 支持 ESC 和点击外部关闭

### 4.2 SVG 图标替换 Emoji
- 新增 `RemixIcon.vue` 组件，提供 20+ 种 Remix 风格 SVG 图标
- 替换所有组件中的 emoji 为统一风格图标
- 文件类型用不同颜色区分（文件夹黄、图片蓝、视频粉、音乐紫、PDF 红、压缩包绿）

### 4.3 上传任务浮窗
- 从底部固定面板改为右下角悬浮按钮
- 收起时显示圆形按钮 + 红色角标 + 环形进度条
- 展开时显示详细任务列表（带入场动画）

### 4.4 Logo 点击返回
- 点击左上角 Logo 回到根目录 + 退出回收站

### 4.5 文件预览
- 支持图片、视频、音频、PDF、文本、Markdown 预览
- Markdown 基础渲染（标题、加粗、代码块、链接）
- 深色背景代码查看器
- 双击文件或右键菜单触发

---

## 五、AI 驱动的测试

AI 自动为项目编写了完整的测试用例：

### 5.1 后端测试（19 个）
- 文件夹 CRUD 测试
- 回收站操作测试
- 上传 API 测试
- 下载 API 测试
- 错误处理测试

### 5.2 前端测试（41 个）
- 哈希工具测试（7 个）
- API 层 Mock 测试（15 个）
- FileItem 组件测试（14 个）
- useUpload 逻辑测试（5 个）

**总计 60 个测试，全部通过 ✅**

---

## 六、AI 辅助开发的优势总结

| 优势 | 说明 |
|------|------|
| **快速原型** | 从需求到可运行项目，几小时内完成 |
| **全栈实现** | 前后端、数据库、API 一次搞定 |
| **即时修复** | Bug 反馈后几分钟内定位并修复 |
| **测试覆盖** | 自动生成 60 个测试用例 |
| **代码质量** | TypeScript 类型安全、组件化架构 |
| **迭代灵活** | 新需求随时添加，无需重新规划 |

---

## 七、如何复现

### 环境要求
- Node.js >= 18
- npm >= 8

### 启动步骤

```bash
# 1. 安装后端依赖
cd server
npm install

# 2. 启动后端
npm run dev

# 3. 新开终端，安装前端依赖
cd client
npm install

# 4. 启动前端
npm run dev

# 5. 打开浏览器
# http://localhost:5173
```

### 运行测试

```bash
# 后端测试
cd server && npm test

# 前端测试
cd client && npm test
```

---

## 八、项目文件统计

| 类型 | 文件数 | 说明 |
|------|--------|------|
| 后端 JS | 5 | app, db, storage, routes×3 |
| 前端 Vue | 10 | 组件文件 |
| 前端 TS | 5 | API, types, hash, upload, tests |
| 测试文件 | 5 | 后端 1 + 前端 4 |
| 配置文件 | 6 | package.json, vite, tsconfig 等 |
| 文档 | 3 | README, PRD, AI构建过程 |
| **总计** | **~35** | |

---

*本文档由 AI（Claude）辅助生成，记录了从需求到上线的完整 AI 驱动开发过程。*
