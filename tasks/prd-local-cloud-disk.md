# PRD: 本地网盘项目 (Local Cloud Disk)

## 1. Introduction / 概述

构建一个本地部署的网盘系统，提供类似百度网盘/Google Drive 的核心文件管理功能。用户通过 Web 界面进行文件的上传、下载、删除、浏览等操作。系统支持断点续传（大文件分片上传）、秒传（基于文件哈希去重）、回收站（软删除与恢复）等常见网盘特性。

**技术栈：** Vue 3 + TypeScript（前端）| Node.js + Express（后端）| SQLite（数据库）| 本地文件系统（存储）

## 2. Goals / 目标

- 实现文件的上传（支持拖拽、选择文件夹）、下载、删除基本操作
- 实现断点续传：大文件分片上传，支持中断后从断点继续
- 实现秒传：基于文件内容哈希（MD5/SHA-256）判断文件是否已存在，已存在则直接关联，无需重复上传
- 实现回收站：删除的文件移入回收站，支持恢复和永久删除
- 实现文件夹管理：创建、重命名、删除文件夹，支持层级浏览
- 提供清晰的 Web UI，支持文件列表、面包屑导航、上传进度显示
- 数据持久化：文件元数据存储在 SQLite，文件内容存储在本地磁盘

## 3. User Stories / 用户故事

### US-001: 文件上传（基础）
**Description:** As a user, I want to upload files to the disk so that I can store them remotely.

**Acceptance Criteria:**
- [ ] 支持选择单个或多个文件上传
- [ ] 支持拖拽文件到页面上传
- [ ] 上传过程中显示进度条（百分比 + 速度）
- [ ] 上传完成后文件出现在当前目录列表中
- [ ] 上传失败时显示错误提示，支持重试
- [ ] 前端通过 API 与后端交互，文件存储到后端指定文件夹下
- [ ] Verify in browser using dev-browser skill

### US-002: 断点续传（分片上传）
**Description:** As a user, I want interrupted uploads to resume from where they left off so that I don't have to re-upload large files.

**Acceptance Criteria:**
- [ ] 大文件（>5MB）自动分片上传，每片 2MB
- [ ] 上传前先查询后端已接收的分片列表
- [ ] 跳过已上传的分片，只上传剩余部分
- [ ] 所有分片上传完成后，后端合并分片为完整文件
- [ ] 上传中断后刷新页面，重新选择同一文件可继续上传
- [ ] 前端通过 API 与后端交互，文件存储到后端指定文件夹下
- [ ] Verify in browser using dev-browser skill

### US-003: 秒传（文件去重）
**Description:** As a user, I want duplicate files to be detected instantly so that storage is not wasted on copies.

**Acceptance Criteria:**
- [ ] 上传前计算文件的哈希值（MD5 或 SHA-256）
- [ ] 将哈希值发送给后端查询是否已存在相同文件
- [ ] 若已存在，直接创建文件引用（软链接或记录映射），不重复存储
- [ ] 秒传成功时前端提示"秒传完成"
- [ ] 哈希计算在前端 Worker 中进行，不阻塞 UI
- [ ] 前端通过 API 与后端交互，文件存储到后端指定文件夹下
- [ ] Verify in browser using dev-browser skill

### US-004: 文件下载
**Description:** As a user, I want to download files from the disk to my local machine.

**Acceptance Criteria:**
- [ ] 点击文件可触发下载
- [ ] 支持单文件下载
- [ ] 下载时浏览器正确接收文件流
- [ ] 文件名和 MIME 类型正确
- [ ] 前端通过 API 与后端交互，文件存储到后端指定文件夹下
- [ ] Verify in browser using dev-browser skill

### US-005: 文件删除与回收站
**Description:** As a user, I want to delete files to a recycle bin and restore them if needed.

**Acceptance Criteria:**
- [ ] 删除操作将文件移入回收站（软删除），不立即从磁盘移除
- [ ] 回收站页面显示已删除的文件列表
- [ ] 支持从回收站恢复文件到原位置
- [ ] 支持在回收站中永久删除文件（从磁盘彻底移除）
- [ ] 支持清空回收站
- [ ] 回收站显示删除时间
- [ ] 前端通过 API 与后端交互，文件存储到后端指定文件夹下
- [ ] Verify in browser using dev-browser skill

### US-006: 文件夹管理
**Description:** As a user, I want to organize files into folders so that my disk is structured.

**Acceptance Criteria:**
- [ ] 支持创建新文件夹
- [ ] 支持重命名文件夹
- [ ] 支持删除文件夹（文件夹内有文件时需确认）
- [ ] 点击文件夹可进入查看内容
- [ ] 面包屑导航显示当前路径，可点击返回上级
- [ ] 前端通过 API 与后端交互，文件存储到后端指定文件夹下
- [ ] Verify in browser using dev-browser skill

### US-007: 文件列表与浏览
**Description:** As a user, I want to see all files and folders in the current directory with key information.

**Acceptance Criteria:**
- [ ] 文件列表显示：文件名、大小、修改时间、类型图标
- [ ] 支持按名称、大小、修改时间排序
- [ ] 空目录显示空状态提示
- [ ] 加载中显示骨架屏或 loading 状态
- [ ] 前端通过 API 与后端交互，文件存储到后端指定文件夹下
- [ ] Verify in browser using dev-browser skill

### US-008: 文件重命名
**Description:** As a user, I want to rename files so that I can organize them better.

**Acceptance Criteria:**
- [ ] 右键或点击重命名按钮触发重命名
- [ ] 显示输入框，预填当前文件名
- [ ] 确认后更新文件名
- [ ] 重名时提示错误
- [ ] 前端通过 API 与后端交互，文件存储到后端指定文件夹下
- [ ] Verify in browser using dev-browser skill

## 4. Functional Requirements / 功能需求

### 文件存储
- FR-1: 文件内容存储在后端服务器的本地文件夹中（如 `./storage/`）
- FR-2: 文件元数据（名称、路径、大小、哈希、创建时间等）存储在 SQLite 数据库
- FR-3: 存储目录结构在数据库中以 `parent_id` 实现层级关系
- FR-4: 文件在磁盘上的实际存储路径使用 UUID 避免命名冲突，原始文件名仅作为显示名

### 上传功能
- FR-5: 支持 multipart/form-data 方式上传文件
- FR-6: 小文件（≤5MB）一次性上传
- FR-7: 大文件（>5MB）分片上传，每片 2MB，使用 FormData 附加 `uploadId`、`chunkIndex`、`totalChunks` 参数
- FR-8: 上传前调用 `/api/upload/check` 接口查询文件哈希，若已存在则秒传
- FR-9: 分片上传前调用 `/api/upload/chunks` 接口查询已上传分片列表
- FR-10: 所有分片上传完成后调用 `/api/upload/merge` 接口合并分片
- FR-11: 前端使用 Web Worker 计算文件哈希，避免阻塞主线程

### 下载功能
- FR-12: 提供 `/api/download/:fileId` 接口返回文件流
- FR-13: 设置正确的 `Content-Disposition` 和 `Content-Type` 响应头

### 删除与回收站
- FR-14: 删除操作设置 `is_deleted = 1` 和 `deleted_at` 时间戳，不移除磁盘文件
- FR-15: 回收站查询条件：`is_deleted = 1`
- FR-16: 恢复操作设置 `is_deleted = 0`，清空 `deleted_at`
- FR-17: 永久删除同时移除数据库记录和磁盘文件
- FR-18: 删除文件夹时递归标记其下所有子文件和子文件夹为已删除

### 文件夹
- FR-19: 文件夹在数据库中标记 `type = 'folder'`
- FR-20: 文件夹内不允许同名文件或子文件夹
- FR-21: 删除非空文件夹需前端二次确认

### API 设计
- FR-22: `GET /api/files?parentId=` — 获取目录内容
- FR-23: `POST /api/files/folder` — 创建文件夹
- FR-24: `PUT /api/files/:id/rename` — 重命名
- FR-25: `DELETE /api/files/:id` — 删除（移入回收站）
- FR-26: `POST /api/files/:id/restore` — 恢复
- FR-27: `DELETE /api/files/:id/permanent` — 永久删除
- FR-28: `GET /api/recycle` — 获取回收站列表
- FR-29: `DELETE /api/recycle` — 清空回收站
- FR-30: `POST /api/upload/check` — 秒传检查（接收文件哈希）
- FR-31: `POST /api/upload/init` — 初始化分片上传（返回 uploadId）
- FR-32: `GET /api/upload/chunks?uploadId=` — 查询已上传分片
- FR-33: `POST /api/upload/chunk` — 上传单个分片
- FR-34: `POST /api/upload/merge` — 合并分片
- FR-35: `GET /api/download/:fileId` — 下载文件

## 5. Non-Goals / 不在范围内

- **用户认证系统：** MVP 版本不包含登录注册，所有操作无需身份验证
- **文件分享/外链：** 不支持生成分享链接
- **文件预览：** 不支持在线预览图片、视频、文档等
- **在线编辑：** 不支持在线编辑文件
- **多用户/权限管理：** 单用户使用，无权限控制
- **文件版本管理：** 不支持文件版本历史
- **搜索功能：** 不支持文件名搜索
- **批量操作：** 不支持批量选择/删除/移动
- **文件移动：** 不支持文件在文件夹间移动（MVP）
- **存储空间限制：** 不做配额管理

## 6. Design Considerations / 设计考虑

### UI 布局
- 左侧：无侧边栏（MVP 简化），顶部面包屑导航
- 主区域：文件列表（表格或卡片视图）
- 顶部工具栏：上传按钮、新建文件夹按钮、回收站入口
- 右键菜单：重命名、删除、下载

### 交互设计
- 拖拽上传：拖拽文件到主区域触发上传
- 上传面板：底部浮动面板显示上传进度
- 确认弹窗：删除文件夹、永久删除等危险操作需二次确认

### 视觉风格
- 简洁现代风格，参考主流网盘 UI
- 文件类型图标区分：文件夹、图片、视频、文档、其他
- 操作反馈：成功/失败 toast 提示

## 7. Technical Considerations / 技术考虑

### 项目结构
```
howdz-storage/
├── server/                # 后端 Node.js + Express
│   ├── src/
│   │   ├── routes/        # API 路由
│   │   ├── db/            # SQLite 数据库初始化与操作
│   │   ├── storage/       # 文件存储逻辑
│   │   └── app.js         # Express 入口
│   ├── storage/           # 实际文件存储目录
│   ├── package.json
│   └── tsconfig.json
├── client/                # 前端 Vue 3 + TypeScript
│   ├── src/
│   │   ├── components/    # Vue 组件
│   │   ├── views/         # 页面视图
│   │   ├── api/           # API 调用封装
│   │   ├── utils/         # 工具函数（哈希计算等）
│   │   └── App.vue
│   ├── package.json
│   └── vite.config.ts
├── tasks/                 # PRD 等文档
└── README.md
```

### 数据库 Schema
```sql
-- 文件/文件夹表
CREATE TABLE files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,              -- 显示名称
  type TEXT NOT NULL,              -- 'file' | 'folder'
  mime_type TEXT,                  -- MIME 类型（文件）
  size INTEGER DEFAULT 0,         -- 文件大小（字节）
  hash TEXT,                       -- 文件哈希（SHA-256）
  parent_id INTEGER,              -- 父文件夹 ID，NULL 为根目录
  storage_path TEXT,              -- 磁盘存储路径（UUID 命名）
  is_deleted INTEGER DEFAULT 0,  -- 是否在回收站
  deleted_at DATETIME,           -- 删除时间
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_id) REFERENCES files(id)
);

-- 分片上传记录表
CREATE TABLE upload_chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  upload_id TEXT NOT NULL,        -- 上传会话 ID
  file_hash TEXT NOT NULL,       -- 文件哈希
  chunk_index INTEGER NOT NULL,  -- 分片序号
  chunk_path TEXT,               -- 分片存储路径
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(upload_id, chunk_index)
);
```

### 关键技术点
- **哈希计算：** 前端使用 Web Worker + spark-md5 计算文件 MD5，避免大文件阻塞 UI
- **分片上传：** 使用 FormData 逐片上传，支持并发控制（最多 3 个并发）
- **秒传逻辑：** 上传前查询文件哈希，若数据库中已存在相同哈希的文件，直接创建新记录指向同一存储路径
- **文件存储：** 实际文件以 UUID 重命名存储，避免文件名冲突和路径穿越问题
- **并发控制：** 分片上传使用信号量限制并发数，避免服务器过载

### 依赖
- 后端：`express`、`better-sqlite3`、`multer`、`uuid`、`cors`
- 前端：`vue`、`vue-router`、`axios`、`spark-md5`

## 8. Success Metrics / 成功指标

- 文件上传成功率 > 99%（网络正常情况下）
- 大文件（100MB+）断点续传成功率 100%
- 秒传检测准确率 100%（相同文件内容必定秒传）
- 页面加载时间 < 2s
- 文件列表加载时间 < 1s（1000 文件以内）
- 上传速度达到磁盘/网络瓶颈（无应用层明显损耗）

## 9. Open Questions / 待确认问题

- 存储目录路径是否需要通过环境变量配置？
- 是否需要支持文件上传大小限制？（建议默认 2GB）
- 回收站文件是否需要自动清理机制？（如 30 天后自动永久删除）
- 是否需要在 README 中提供快速启动指南？
