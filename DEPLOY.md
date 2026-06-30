# Howdz Storage 部署指南

> 本文档介绍如何将 Howdz Storage 部署到云服务器。

---

## 一、环境要求

| 项目 | 要求 |
|------|------|
| **操作系统** | Ubuntu 20.04+ / Debian 11+ / CentOS 7+ |
| **Node.js** | >= 18.x |
| **npm** | >= 8.x |
| **内存** | >= 1GB |
| **磁盘** | 根据存储需求，建议 >= 20GB |

---

## 二、服务器准备

### 2.1 安装 Node.js

**Ubuntu / Debian：**

```bash
# 安装 Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# 验证
node -v  # 应显示 v20.x.x
npm -v   # 应显示 10.x.x
```

**CentOS / RHEL：**

```bash
# 安装 Node.js 20.x
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo yum install -y nodejs

# 验证
node -v
npm -v
```

### 2.2 安装 PM2（进程管理）

```bash
sudo npm install -g pm2
```

### 2.3 安装 Nginx（反向代理）

```bash
# Ubuntu / Debian
sudo apt update
sudo apt install -y nginx

# CentOS
sudo yum install -y nginx

# 启动并设置开机自启
sudo systemctl start nginx
sudo systemctl enable nginx
```

---

## 三、上传项目

### 3.1 方式一：Git 克隆

```bash
# 在服务器上克隆项目
cd /opt
git clone https://github.com/your-username/howdz-storage.git
cd howdz-storage
```

### 3.2 方式二：SCP 上传

```bash
# 在本地执行
scp -r ./howdz-storage user@your-server-ip:/opt/
```

### 3.3 方式三：打包上传

```bash
# 本地打包
tar -czf howdz-storage.tar.gz howdz-storage/

# 上传到服务器
scp howdz-storage.tar.gz user@your-server-ip:/opt/

# 服务器上解压
cd /opt
tar -xzf howdz-storage.tar.gz
```

---

## 四、安装依赖与构建

```bash
cd /opt/howdz-storage

# 安装后端依赖
cd server
npm install --production

# 安装前端依赖并构建
cd ../client
npm install
npm run build

# 返回项目根目录
cd ..
```

构建完成后，前端文件会生成在 `client/dist/` 目录。

---

## 五、配置后端

### 5.1 设置环境变量

```bash
# 创建环境变量文件
cat > server/.env << 'EOF'
PORT=3000
NODE_ENV=production
EOF
```

### 5.2 修改后端启动入口

编辑 `server/src/app.js`，添加环境变量读取：

```javascript
const PORT = process.env.PORT || 3000;
```

（已支持，无需修改）

### 5.3 创建存储目录

```bash
mkdir -p server/storage
mkdir -p server/uploads
```

---

## 六、使用 PM2 管理进程

### 6.1 创建 PM2 配置文件

```bash
cat > ecosystem.config.cjs << 'EOF'
module.exports = {
  apps: [
    {
      name: 'howdz-storage',
      script: './server/src/app.js',
      cwd: '/opt/howdz-storage',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      max_memory_restart: '500M',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: './logs/error.log',
      out_file: './logs/out.log',
    },
  ],
};
EOF

# 创建日志目录
mkdir -p logs
```

### 6.2 启动服务

```bash
# 启动
pm2 start ecosystem.config.cjs

# 查看状态
pm2 status

# 查看日志
pm2 logs howdz-storage

# 设置开机自启
pm2 save
pm2 startup
```

### 6.3 PM2 常用命令

```bash
pm2 restart howdz-storage    # 重启
pm2 stop howdz-storage       # 停止
pm2 delete howdz-storage     # 删除
pm2 monit                    # 监控面板
```

---

## 七、配置 Nginx 反向代理

### 7.1 创建 Nginx 配置

```bash
sudo cat > /etc/nginx/sites-available/howdz-storage << 'EOF'
server {
    listen 80;
    server_name your-domain.com;  # 替换为你的域名或 IP

    # 前端静态文件
    location / {
        root /opt/howdz-storage/client/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # 后端 API 代理
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # 文件上传大小限制
        client_max_body_size 2G;
    }
}
EOF
```

### 7.2 启用配置

```bash
# 创建软链接
sudo ln -s /etc/nginx/sites-available/howdz-storage /etc/nginx/sites-enabled/

# 删除默认配置（可选）
sudo rm /etc/nginx/sites-enabled/default

# 测试配置
sudo nginx -t

# 重启 Nginx
sudo systemctl restart nginx
```

---

## 八、配置防火墙

### 8.1 Ubuntu (UFW)

```bash
# 允许 SSH
sudo ufw allow 22/tcp

# 允许 HTTP
sudo ufw allow 80/tcp

# 允许 HTTPS（如果需要）
sudo ufw allow 443/tcp

# 启用防火墙
sudo ufw enable

# 查看状态
sudo ufw status
```

### 8.2 CentOS (firewalld)

```bash
# 允许 HTTP
sudo firewall-cmd --permanent --add-service=http

# 允许 HTTPS
sudo firewall-cmd --permanent --add-service=https

# 重新加载
sudo firewall-cmd --reload

# 查看状态
sudo firewall-cmd --list-all
```

---

## 九、配置 HTTPS（可选）

### 9.1 使用 Let's Encrypt 免费证书

```bash
# 安装 Certbot
sudo apt install -y certbot python3-certbot-nginx  # Ubuntu
# sudo yum install -y certbot python3-certbot-nginx  # CentOS

# 获取证书并自动配置 Nginx
sudo certbot --nginx -d your-domain.com

# 测试自动续期
sudo certbot renew --dry-run
```

### 9.2 更新 Nginx 配置（HTTPS）

如果使用 HTTPS，Nginx 配置会自动更新。手动配置示例：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # 前端静态文件
    location / {
        root /opt/howdz-storage/client/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # 后端 API 代理
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        client_max_body_size 2G;
    }
}
```

---

## 十、验证部署

### 10.1 检查服务状态

```bash
# 检查 PM2
pm2 status

# 检查 Nginx
sudo systemctl status nginx

# 检查端口
ss -tlnp | grep -E ':(80|3000)'
```

### 10.2 访问测试

```bash
# 本地测试
curl http://localhost
curl http://localhost/api/files

# 远程测试（替换为你的服务器 IP）
curl http://your-server-ip
```

### 10.3 浏览器访问

打开浏览器访问：
- HTTP: `http://your-server-ip` 或 `http://your-domain.com`
- HTTPS: `https://your-domain.com`

---

## 十一、常见问题

### 11.1 上传大文件失败

**问题**：上传大文件时报 413 错误

**解决**：修改 Nginx 配置，增加 `client_max_body_size`：

```nginx
client_max_body_size 2G;  # 设置为需要的最大值
```

然后重启 Nginx：

```bash
sudo systemctl restart nginx
```

### 11.2 文件权限问题

**问题**：无法写入文件到 storage 目录

**解决**：

```bash
# 设置正确的权限
sudo chown -R node:node /opt/howdz-storage/server/storage
sudo chown -R node:node /opt/howdz-storage/server/uploads
sudo chmod -R 755 /opt/howdz-storage/server/storage
sudo chmod -R 755 /opt/howdz-storage/server/uploads
```

### 11.3 数据库被锁定

**问题**：报错 `SQLITE_BUSY` 或 `EBUSY`

**解决**：

```bash
# 重启服务
pm2 restart howdz-storage

# 如果仍然报错，删除数据库重新开始（会丢失数据）
rm /opt/howdz-storage/server/data.db
pm2 restart howdz-storage
```

### 11.4 CORS 错误

**问题**：前端无法调用后端 API

**解决**：确保后端已配置 CORS（默认已配置）。如果仍有问题，检查 Nginx 代理配置是否正确。

### 11.5 端口被占用

**问题**：启动时报 `EADDRINUSE` 错误

**解决**：

```bash
# 查找占用端口的进程
lsof -i :3000

# 杀死进程
kill -9 <PID>

# 或修改 .env 文件使用其他端口
PORT=3001
```

---

## 十二、更新部署

当代码有更新时，执行以下步骤：

```bash
cd /opt/howdz-storage

# 拉取最新代码
git pull

# 安装后端依赖
cd server
npm install --production

# 重新构建前端
cd ../client
npm install
npm run build

# 重启服务
cd ..
pm2 restart howdz-storage
```

---

## 十三、卸载

```bash
# 停止并删除 PM2 进程
pm2 stop howdz-storage
pm2 delete howdz-storage
pm2 save

# 删除项目文件
sudo rm -rf /opt/howdz-storage

# 删除 Nginx 配置
sudo rm /etc/nginx/sites-available/howdz-storage
sudo rm /etc/nginx/sites-enabled/howdz-storage
sudo systemctl restart nginx

# 删除 PM2
npm uninstall -g pm2
```

---

## 十四、安全建议

1. **不要以 root 运行服务**：创建专用用户运行 Node.js
2. **启用 HTTPS**：使用 Let's Encrypt 免费证书
3. **限制访问**：配置防火墙只开放必要端口
4. **定期备份**：备份 `server/data.db` 和 `server/storage/` 目录
5. **更新依赖**：定期运行 `npm update` 修复安全漏洞
6. **监控日志**：使用 `pm2 logs` 或搭建日志收集系统

---

*最后更新：2026-06-30*
