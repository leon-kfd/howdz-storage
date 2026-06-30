# Howdz Storage - 本地网盘

一个基于 Vue 3 + Node.js + SQLite 的本地网盘系统，支持断点续传、秒传、回收站等功能。

## 功能特性

- 📁 文件上传（支持拖拽、选择文件夹）
- ⚡ 断点续传（大文件分片上传，支持中断后继续）
- 🚀 秒传（基于文件哈希去重）
- 📥 文件下载
- 🗑️ 回收站（软删除与恢复）
- 📂 文件夹管理（创建、重命名、删除）
- 🔄 文件重命名

## 技术栈

- **前端:** Vue 3 + TypeScript + Vite
- **后端:** Node.js + Express
- **数据库:** SQLite (better-sqlite3)
- **文件哈希:** spark-md5 (Web Worker)

## 快速开始

### 1. 启动后端

```bash
cd server
npm install
npm run dev
```

后端将在 `http://localhost:3000` 启动。

### 2. 启动前端

```bash
cd client
npm install
npm run dev
```

前端将在 `http://localhost:5173` 启动。

### 3. 访问应用

打开浏览器访问 `http://localhost:5173`

## 项目结构

```
howdz-storage/
├── server/                # 后端
│   ├── src/
│   │   ├── app.js         # Express 入口
│   │   ├── db.js          # 数据库初始化
│   │   ├── storage.js     # 文件存储工具
│   │   └── routes/        # API 路由
│   ├── storage/           # 文件存储目录
│   └── uploads/           # 分片上传临时目录
├── client/                # 前端
│   ├── src/
│   │   ├── api/           # API 调用封装
│   │   ├── components/    # Vue 组件
│   │   ├── composables/   # 组合式函数
│   │   └── utils/         # 工具函数
│   └── ...
└── tasks/                 # 项目文档
```

## API 接口

### 文件管理
- `GET /api/files?parentId=` - 获取目录内容
- `POST /api/files/folder` - 创建文件夹
- `PUT /api/files/:id/rename` - 重命名
- `DELETE /api/files/:id` - 删除（移入回收站）
- `POST /api/files/:id/restore` - 恢复
- `DELETE /api/files/:id/permanent` - 永久删除

### 回收站
- `GET /api/recycle` - 获取回收站列表
- `DELETE /api/recycle` - 清空回收站

### 上传
- `POST /api/upload/check` - 秒传检查
- `POST /api/upload/init` - 初始化分片上传
- `GET /api/upload/chunks?uploadId=` - 查询已上传分片
- `POST /api/upload/chunk` - 上传分片
- `POST /api/upload/merge` - 合并分片

### 下载
- `GET /api/download/:fileId` - 下载文件

## 许可证

MIT
