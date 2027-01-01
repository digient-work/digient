# Digient Works 部署指南

适用于 [digient-work/digient 的 main 分支](https://github.com/digient-work/digient)。Digient Desktop 与 Digient Web 当前均为 1.0.1，独立维护版本，当前源码锁定 Pi SDK 1.12.0。升级源码依赖不会自动更新已部署的实例。以实际部署提交的 [组件清单](../src-tauri/resources/component-versions.json) 为准。

**已经运行服务的主机先看[运维手册](operations.md)。** 首次安装会初始化状态。直接在新路径启动，可能得到空数据卷，或与旧实例竞争端口。

## 选择部署方式

| 需求 | 起点 | 登录与数据边界 |
|---|---|---|
| 一台电脑本地使用 | [Digient Desktop](desktop.zh-CN.md) | 桌面包自带本机服务，使用本机 Pi 数据，不需要额外部署 Web |
| 单人通过浏览器或远程桌面连接 | 本文的单实例 Compose | 一套登录密码和一份共享工作区。需要独立账号时使用多租户 |
| 一人一套凭据、会话及工作区 | 本文的多租户 Compose | 每人独立容器、网络及 home、work 卷，由管理容器维护 |
| 已有内网 NUC6 与公网入口 | [现场记录](tenant-nuc6-deployment.md)和[运维手册](operations.md) | 先核对实际 Compose 文件、项目 ID 和隧道，保留历史域名与端口 |
| 需要 SSO、模型网关、配额或审计 | [企业管理](tenant-enterprise.md) | 基于多租户部署，企业配置独立保管 |

仓库公开，Digient Web 可从源码或 [GHCR 公开镜像](ghcr-deployment.zh-CN.md) 部署，不发布 npm 包。不要把生产配置、证书、卷备份或签名材料放进仓库或 Docker 构建上下文。产品更名后仍使用 `PI_WEB_*`、`PI_TENANT_*`、`pi-web` 服务名及原有数据路径。不要按新品牌批量改名。

## 部署前

以下命令按 Linux 主机和 Bash 编写。准备 Docker Engine、Compose 2.36+ 和 Git。构建会访问镜像源、npm 及系统软件源。多租户部署需要 Docker Socket，应使用受信任的专用主机。宿主机直接运行 Node 的步骤见[私有部署说明](release.md)。

```bash
git clone --branch main https://github.com/digient-work/digient.git
cd digient
git rev-parse HEAD
git status --short
docker compose version
docker info --format '{{.OSType}}'
```

确认输出为 `linux`。记录提交号和安装路径。首次部署可在仓库外准备受控的配置和备份目录。已有安装不要覆盖现有 `.env`，也不要把根目录的 `.env` 当作租户配置。

## 单实例 Compose

在仓库根目录执行。复制后先编辑 `.env`，将示例密码换成独立的随机密码。使用密码管理器生成并保存。生产环境建议将 `WORKSPACE_DIR` 指向仓库外的绝对路径，避免提交用户数据。工作区默认为 `./workspace`，容器内为 `/workspace`，确认容器内 UID 1000 可读写。

```bash
umask 077
cp -n .env.example .env
mkdir -p workspace
```

配置好密码后执行以下命令。若修改了 `PI_WEB_PORT`，同步替换检查地址中的端口。

```bash
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
docker compose port pi-web 30141
curl -fsS http://127.0.0.1:30141/api/web-auth
```

默认只发布到宿主机回环地址。未带 Cookie 和认证头的请求应返回 HTTP 200，且 `enabled=true`、`authenticated=false`。若 `enabled=false`，先排查密码配置，暂勿开放访问。可通过 SSH 本地转发供管理员访问。远程工作区需要受信任的 HTTPS 入口，保留 Host 和转发协议头，并关闭 SSE 缓冲。详见[容器配置](docker.md)和[远程连接](remote-workspaces.md)。

持久化包括两个命名卷和一处宿主机挂载。旧项目移动目录后，Compose 默认项目名可能变化。若旧服务已有数据，请先按[运维手册](operations.md)确认原项目名和挂载路径。

## 多租户 Compose

本节命令从仓库根目录开始。默认使用 `pi.test` 和本地 CA。首次启动前决定入口和状态目录。内网 FRP 部署请**直接使用下方 FRP 方案**，不要先运行默认模式初始化账号库。

| 入口 | 配置及监听 | 注意事项 |
|---|---|---|
| 本机试用 | `PI_HTTPS=local`，回环 80、443 | 将测试子域名解析到本机，按[租户指南](tenant-deployment.md#本机试用)导出 CA |
| 已有反向代理 | `PI_HTTPS=external`，回环 30880 | 外层代理负责 TLS，按用户子域名转发 |
| 内置 Caddy 公网入口 | `PI_HTTPS=public`，所有接口 80、443 | 仅在明确需要时启用，确认 DNS、证书和访问控制 |
| 内网 FRP | [两份 Compose 文件](tenant-frp.md)，公网默认 8443 | 当前覆盖文件固定业务域名，复用其他域名需同步调整两端配置 |

普通模式在 `deploy/tenants` 创建 `.env`。以下是本机试用值，`PI_SELF_LIMIT` 只限定自助注册额度。默认自助注册关闭。

```dotenv
PI_DOMAIN=pi.test
PI_HTTPS=local
PI_TENANT_TZ=Asia/Shanghai
PI_TENANT_IDLE_SECONDS=1800
PI_SELF_LIMIT=10
```

```bash
cd deploy/tenants
docker compose config --quiet
docker compose up -d --build
docker compose ps -a
docker compose exec -T admin node scripts/tenants.mjs check
docker compose exec -T admin node scripts/tenants.mjs status
```

等待 `admin` 健康后再执行最后两条。首次启动时 `runtime`、`gateway`、`tls` 三个准备容器应以 0 退出。实际网关和用户容器由 `admin` 在另一 Compose 项目中启动。仅检查主项目不能证明用户工作区可用。

仅在可信终端执行 `docker compose exec -T admin cat /tmp/admin-url` 获取本次管理链接。令牌随进程重启失效。管理面只在回环 30883，远程管理用 SSH 隧道。30884 是独立自助入口，30885 用于内部企业服务。不要把管理端口或 Docker Socket 暴露给用户。

**FRP 专用路径**：源码模式的内网在 `deploy/tenants` 使用 `docker compose -f compose.yaml -f compose.frp.yaml`，云端在独立目录运行 `edge`、`visitor`。先按[FRP 方案](tenant-frp.md)配置两侧凭据、证书和域名。内网服务名为 `frpc`。若使用预载镜像，按[离线交付](tenant-frp.md#内网离线交付)再叠加 `compose.frp-offline.yaml` 并启用 `tunnel` profile。以后每次操作都沿用同一组文件。

## 交付验收

1. 用管理页新建测试账号。在已启用的个人域名检查 `/api/web-auth`，密码模式下先验证未登录，再实际登录。启用 SSO 时走企业登录回调，见[企业管理](tenant-enterprise.md)。
2. 在 Digient Desktop 的远程工作区填写个人 HTTPS 地址，保留非标准端口。确认登录后选中远程 `/workspace`。单实例和多租户均应验证浏览器及桌面端需要的访问方式。
3. 在测试目录新建文件，刷新后读取，打开终端确认工作目录。有已授权模型时发送一条无敏感内容的测试消息，确认流式输出和重连。多用户场景再用第二个账号检查隔离。
4. 维护窗口内重启并确认登录、文件和会话仍可用。登记提交号、部署路径、Compose 项目名、卷清单、实际入口、验收结果和备份位置。交接资料不写密码或管理链接。

截至上述核对日期，GitHub 尚无已发布的桌面 Release。需要体验桌面端时可[本地构建](desktop.zh-CN.md)。首次签名发布及 Homebrew 生成见[发布手册](desktop-updates.md)。
