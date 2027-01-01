# 使用 GHCR 公开镜像部署 Digient Web

适用于 Linux x86-64 服务器。镜像可以匿名拉取，无需 GitHub 账号、访问令牌、克隆仓库或本地编译。使用 Bash、Docker Engine、curl 和 OpenSSL。多租户还需 Docker Compose 2.36+ 并能从 Docker Hub 拉取 Caddy。

**镜像公开，服务仍需保护。** Digient 能执行命令和读写挂载的文件。单实例只供一个可信用户或共享同一权限的团队使用。需要独立工作区时选多租户。不要直接将 Web、管理端口或 Docker Socket 暴露到公网。

| 用途 | 公开镜像 |
| --- | --- |
| 单实例 | `ghcr.io/digient-work/digient-web:1.0.2` |
| 租户工作区 | `ghcr.io/digient-work/digient-runtime:1.0.2` |
| 租户管理 | `ghcr.io/digient-work/digient-admin:1.0.2` |
| 租户网关 | `ghcr.io/digient-work/digient-gateway:1.0.2` |

示例固定使用 [Web 1.0.2](https://github.com/digient-work/digient/releases/tag/web-v1.0.2)。四个镜像也都有 `latest` 标签。生产部署建议固定版本，记录拉取时显示的 Digest，并与对应 Web Release 的 SHA-256 核对。桌面端的版本号独立。

## 方案一　单实例直接运行

以下步骤用于全新部署。在同一个 Bash 终端中执行。已有实例请先看文末升级说明。

### 1. 准备密码和工作区

```bash
mkdir digient-web && cd digient-web
umask 077
mkdir workspace
sudo chown 1000:1000 workspace
printf 'PI_WEB_PASSWORD=%s\nPI_WEB_ALLOWED_HOSTS=digient.test\n' "$(openssl rand -hex 32)" > .env
```

仅对新建的空工作区设置属主。容器以 UID 1000 运行。请在可信终端查看并保存 .env 中的密码，升级时保留原文件。示例使用本地测试域名 `digient.test`。若有受信任的 HTTPS 反向代理，改用自己的域名，并让代理保留 Host。

### 2. 拉取并启动

```bash
VERSION=1.0.2
docker pull "ghcr.io/digient-work/digient-web:$VERSION"
docker run -d --name digient-web --restart unless-stopped \
  --env-file .env -e PI_CODING_AGENT_DIR=/home/node/.pi/agent \
  -p 127.0.0.1:30141:30141 \
  -v digient-agent:/home/node/.pi/agent \
  -v digient-cwd:/home/node/pi-cwd \
  -v "$PWD/workspace:/workspace" \
  "ghcr.io/digient-work/digient-web:$VERSION"
```

`digient-agent` 保存会话、配置和凭据，`digient-cwd` 保存默认工作目录。宿主机的 workspace 映射到容器的 /workspace。请只挂载允许应用操作的目录。

### 3. 验证和访问

```bash
docker ps --filter name=digient-web
curl -fsS --resolve digient.test:30141:127.0.0.1 --noproxy '*' http://digient.test:30141/api/web-auth
```

等待启动完成。未登录时应看到 `"enabled":true` 和 `"authenticated":false`。在浏览器所在的电脑上将 `127.0.0.1 digient.test` 加入 hosts 文件。远程服务器还需在这台电脑上建立隧道，将下面的用户名和主机名换成实际值。

```bash
ssh -N -L 127.0.0.1:30141:127.0.0.1:30141 admin@your-server
```

打开 [http://digient.test:30141](http://digient.test:30141)，使用 .env 中的密码登录。若返回 403，检查域名与 PI_WEB_ALLOWED_HOSTS 是否一致。Docker 网桥转发的请求可能无法使用回环地址作为 Host。排查启动问题可执行 `docker logs --tail 50 digient-web`。

## 方案二　多租户直接使用 Compose

选择受信任的专用主机。管理容器挂载 Docker Socket，具备控制该主机的权限。以下示例只下载版本标签对应的两份 Compose 文件，默认使用本地 HTTPS 模式。已有实例要保留原项目名和状态卷，避免生成新的账号库。

### 1. 下载配置

```bash
mkdir digient-tenants && cd digient-tenants
umask 077
mkdir enterprise
VERSION=1.0.2
BASE="https://raw.githubusercontent.com/digient-work/digient/web-v$VERSION/deploy/tenants"
curl -fsSLo compose.yaml "$BASE/compose.yaml"
curl -fsSLo compose.ghcr.yaml "$BASE/compose.ghcr.yaml"
printf 'DIGIENT_WEB_VERSION=%s\nPI_DOMAIN=pi.test\nPI_HTTPS=local\n' "$VERSION" > .env
```

首次启动前选择域名和 HTTPS 模式。本地模式下请预留回环端口 80、443。公网部署需将 PI_DOMAIN 改为实际域名，配置通配 DNS 和 PI_HTTPS=public，允许 Caddy 使用 80、443。已有 HTTPS 反向代理时选 external。具体入口和证书配置见[多租户部署](tenant-deployment.md)。FRP 部署请另按[专用流程](tenant-frp.md)准备覆盖文件。

### 2. 启动并创建账号

```bash
dc=(docker compose -f compose.yaml -f compose.ghcr.yaml)
"${dc[@]}" config --quiet
"${dc[@]}" config --images
"${dc[@]}" pull
"${dc[@]}" up -d --no-build --pull never
"${dc[@]}" ps -a
"${dc[@]}" exec -T admin cat /tmp/admin-url
```

每次开启新终端时先进入部署目录并重新定义 dc。运行时、网关和 TLS 准备服务退出码为 0 属于正常现象。admin 应保持运行。管理链接包含临时令牌，只在可信终端查看，重启后需要重新获取。远程管理时在本机建立隧道，再打开上一步输出的完整链接。

```bash
ssh -N -L 127.0.0.1:30883:127.0.0.1:30883 admin@your-server
```

在管理页创建测试账号并保存首次显示的密码。以 alice 为例，本地模式下可在服务器上导出本次部署的 CA 证书，先用 curl 验证工作区，无需修改系统信任库。

```bash
"${dc[@]}" exec -T admin node scripts/tenants.mjs ca > pi-local-ca.crt
curl -fsS --cacert pi-local-ca.crt --resolve alice.pi.test:443:127.0.0.1 --noproxy '*' https://alice.pi.test/api/web-auth
```

使用本机浏览器时将 alice.pi.test 解析到 127.0.0.1，按[多租户部署](tenant-deployment.md)核对本地 CA 后访问 https://alice.pi.test。管理隧道只转发管理页。请用实际工作区入口验证登录、发送消息和重新打开会话。

## 升级与回滚

先停止新任务，按[运维手册](operations.md)备份配置、凭据、工作区和数据卷。检查目标版本数据格式兼容性。

- **单实例**在原目录拉取新镜像，执行 `docker stop digient-web` 和 `docker rename digient-web digient-web-previous`，再用新 VERSION 运行步骤 2。保留同一 .env、卷名和工作区。回滚时先停止新容器并将它改名为未使用的名称，再将旧容器改回 digient-web 并启动。不要同时启动两个使用相同数据卷的实例。
- **多租户**备份原 Compose 文件并核对目标版本的两份配置，保留原项目名和 .env 中的其他参数。只更新 DIGIENT_WEB_VERSION，重复拉取和启动步骤。管理服务会同步子工作区。回滚时还原原配置和版本号，再次执行 pull 和 up。不要执行 `down -v`。
- 镜像回滚不会还原数据。需要时恢复对应备份。维护者发版流程见[服务端发版说明](web-release.zh-CN.md)。
