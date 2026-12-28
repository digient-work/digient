# Digient Works 运维手册

适用范围为当前 [部署指南](deployment.md)中的 Linux 容器部署。下面的示例使用 Bash。桌面签名故障见[桌面发布](desktop-updates.md)，账号交付见[用户开通](tenant-create-user.md)，旧 NUC6 的历史镜像、证书路径和变更记录见[现场档案](tenant-nuc6-deployment.md)。

## 先确认正在维护哪套服务

| 实例 | 操作位置 | 识别方式 |
|---|---|---|
| 单实例 | 仓库根目录 | 服务 `pi-web`，宿主机默认 `127.0.0.1:30141`。项目名受目录名、`-p` 和 `COMPOSE_PROJECT_NAME` 影响 |
| 多租户 | `deploy/tenants` | 主项目默认 `pi-tenant-server`，工作区项目为账号库中的 `pi-tenants-<12位十六进制>` |
| 源码版 FRP 内网端 | `deploy/tenants` | 主项目另加 `compose.frp.yaml`，服务名 `frpc` |
| 离线 FRP 内网端 | 同上 | 第三份覆盖文件禁止构建与拉取，启用 `tunnel` 后启动 frpc |
| FRP 云端 | 部署的边缘目录 | `edge` 和 `visitor`，不会在内网管理容器中出现 |

先执行 `docker context show` 和 `docker compose ls -a`，对照变更单中的主机和项目。进入相应目录，在本次 Bash 会话设置命令数组。若实际项目名不同，在数组中加入 `-p 实际项目名`。已有 NUC6 离线部署应先查看现场 Compose 文件与 profile，不要直接切换成仓库版。

```bash
dc=(docker compose)
# 仅仓库版 FRP 内网端改用下一行
# dc=(docker compose -f compose.yaml -f compose.frp.yaml)
# 仅离线 FRP 内网端改用下一行
# dc=(docker compose -f compose.yaml -f compose.frp.yaml -f compose.frp-offline.yaml --profile tunnel)
"${dc[@]}" config --quiet
"${dc[@]}" config --services
"${dc[@]}" config --profiles
"${dc[@]}" ps -a
"${dc[@]}" images
docker system df
df -h
```

不要把未过滤的 `docker inspect`、`docker compose config`、`/tmp/admin-url` 或 `render` 结果贴到工单里。它们可能含密码或令牌。故障排查先记时间、提交、项目名、HTTP 状态和错误摘要，日志脱敏后再分享。

## 日常巡检

### 单实例

```bash
"${dc[@]}" port pi-web 30141
"${dc[@]}" logs --since 15m --tail 100 pi-web
curl -fsS http://127.0.0.1:30141/api/web-auth
"${dc[@]}" exec -T pi-web node -p 'require("/app/package.json").version'
```

按实际端口替换 30141。容器健康检查允许小于 500 的响应，不能代替登录验收。未登录请求应返回 `enabled=true` 和 `authenticated=false`。定期用测试账号检查历史会话、工作区读写和流式响应。

### 多租户

```bash
"${dc[@]}" logs --since 15m --tail 100 admin
tenant() { "${dc[@]}" exec -T admin node scripts/tenants.mjs "$@"; }
tenant check
tenant status
tenant list
```

- `check` 校验渲染后的工作区 Compose 配置，`status` 查看实际运行的服务，`list` 查看登记账号和入口。三者需交叉核对。管理容器健康但日志出现 `Initial sync failed` 时，工作区可能仍未启动。
- `runtime`、`gateway`、`tls` 在主项目中正常退出不需要反复重启。用户容器保持运行时，其内部工作进程可在空闲 1800 秒后休眠。首个请求会唤醒它，TCP 健康检查不会。启用的定时计划、SSE、终端或任务可能阻止休眠。
- 密码模式下，用已启用用户的真实地址访问 `/api/web-auth`。FRP 部署保留端口，例如 `https://alice.pi.liuhongtian.com:8443/api/web-auth`。不要把密码写入命令行。企业 SSO 另查回调、身份映射和审计记录。
- 时间以用户容器的 `PI_TENANT_TZ` 配置为准，默认 `Asia/Shanghai`。既有任务的显式时区不会随之改变。排查定时任务时将计划时区和 UTC 日志对齐。

### 账号与入口维护

优先在管理页操作。仅在确定没有并发写入时用 CLI。停用账号的示例如下，执行前将 `alice` 替换为目标账号。

```bash
tenant disable alice
tenant check
tenant apply
tenant status
tenant list
```

CLI 的 `add`、`enable`、`disable`、`rotate` 和 `https` 先写入状态，执行 `apply` 后才同步容器和路由。密码模式下新增、恢复或轮换会把新凭据输出到当前终端。管理页操作会自动同步。失败时旧密码和路由可能仍然生效，先限制相关入口，再排查并重新应用。停用可恢复，删除或自助注销会保留卷并永久封存用户名。禁止把创建同名账号当作恢复手段。

企业配置修改后必须重建管理服务，单独 `apply` 不会重读文件。详见[企业管理](tenant-enterprise.md)。管理服务重启会改变管理链接并影响用户连接，应安排维护窗口。

## 升级前盘点和备份

记录当前源码提交、镜像 ID、Compose 项目名、配置文件位置和挂载关系。使用 Git 的部署在仓库中执行 `git rev-parse HEAD` 和 `git status --short`。离线部署记录部署包校验值及镜像标签。不要只记录可变的 `:local` 标签。

```bash
# 选择当前实例的常驻服务，单实例改为 service=pi-web
service=admin
cid=$("${dc[@]}" ps -q "$service")
docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}} {{.Image}}' "$cid"
docker inspect --format '{{range .Mounts}}{{println .Type .Name .Source "->" .Destination}}{{end}}' "$cid"
```

多租户在停止管理服务之前另取工作区项目 ID。只输出 ID，避免打印账号文件。

```bash
project=$("${dc[@]}" exec -T admin node -p 'require("/data/.pi-tenant-data/accounts.json").project')
if [[ "$project" =~ ^pi-tenants-[a-f0-9]{12}$ ]]; then
  docker volume ls --filter "label=com.docker.compose.project=$project"
  docker volume ls --format '{{.Name}}' | grep -F "${project}_"
  docker ps -a --filter "label=com.docker.compose.project=$project"
else
  echo '项目 ID 异常，停止维护并核对账号库' >&2
fi
```

| 范围 | 必须保存的内容 |
|---|---|
| 单实例 | 根目录 `.env`、Compose 覆盖文件、`pi-agent-data`、`pi-cwd-data` 的实际卷、`WORKSPACE_DIR` 及额外挂载。容器内绝对路径影响旧会话恢复 |
| 多租户控制面 | `tenant-state` 或 `PI_STATE_DIR` 绑定的完整目录，含 `accounts.json`、项目 ID、审计和企业状态。另存租户 `.env`、企业配置、实际 Compose 文件 |
| 工作区 | 全部 `<项目>_pi-<用户>-home` 和 `-work` 卷，包含停用及已删除账号遗留卷。内置 HTTPS 还要保存 `caddy-data` |
| 外部入口 | 两端 FRP 配置和凭据、信任链、Nginx 配置、证书及续期任务。按主机分别备份 |

**备份窗口**：通知用户完成任务和文件传输，暂停账号变更和新请求，记录运行中的任务与定时计划。单实例执行 `"${dc[@]}" stop pi-web`。多租户先停止入口流量，再执行 `"${dc[@]}" stop admin`。管理服务正常退出时会关闭工作区项目。再次用上面的 `docker ps -a --filter` 核对，没有写入进程后再备份。禁止使用 `down -v`、卷清理或清空状态目录来排障。

### 单个命名卷的加密备份示例

在 Linux 上使用已准备好的本地 `node:22-bookworm-slim` 镜像、GNU tar 和 GnuPG。先确认有可解密的备份密钥，接收方填写已核实的完整公钥指纹。例子只处理一个命名卷，重复覆盖盘点出的所有卷。绑定目录和配置用主机的加密备份工具另存，保留 UID、GID、权限、符号链接和绝对路径映射。

```bash
(
  set -euo pipefail
  umask 077
  : "${BACKUP_DIR:?设置仓库外的备份目录}" "${VOLUME:?设置实际卷名}" "${RECIPIENT:?设置备份公钥指纹}"
  docker volume inspect "$VOLUME" >/dev/null
  writers=$(docker ps -q --filter "volume=$VOLUME")
  test -z "$writers"
  mkdir -p "$BACKUP_DIR"
  cd "$BACKUP_DIR"
  archive="$VOLUME.tar.gpg"
  test ! -e "$archive"
  docker run --rm --pull never --network none --read-only --user 0:0 \
    --mount "type=volume,src=$VOLUME,dst=/data,readonly" \
    node:22-bookworm-slim tar -C /data -cpf - . |
    gpg --encrypt --recipient "$RECIPIENT" --output "$archive"
  sha256sum "$archive" > "$archive.sha256"
  sha256sum -c "$archive.sha256"
  gpg --decrypt "$archive" | tar -tf - >/dev/null
)
```

按次使用新的备份目录。任何一步失败都将该归档视作未完成。校验、解密和目录检查通过后，还应在隔离主机演练恢复，保留一份异机副本。加密私钥与备份分开保管。备份结束如果不升级，执行 `"${dc[@]}" start "$service"`，待服务就绪后恢复入口并验收。

## 升级与回滚

1. **选定目标**。在独立构建目录检出已审核的 `main` 提交。保留原提交、配置、镜像 ID 和备份。多租户同时准备 runtime、gateway、admin，确保管理端与 `bin/tenant-runtime.mjs` 匹配。不要在同一 Docker 主机上让试验环境覆盖生产的 `:local` 标签。
2. **核对数据位置**。保持原部署目录、项目名和挂载。换目录时显式沿用原项目名，核对所有相对路径。不要用空目录启动管理服务，否则会生成新的项目 ID。域名和 HTTPS 模式已保存在账号库中，修改 `.env` 不会迁移旧账号。
3. **切换**。完成上面的停写和备份后，用目标代码及原部署配置运行 `"${dc[@]}" config --quiet`。单实例执行 `"${dc[@]}" up -d --build --wait pi-web`。源码版多租户执行 `"${dc[@]}" up -d --build`，等待 admin 健康后检查工作区。离线 NUC6 使用[镜像导入和离线 Compose 方案](tenant-frp.md#内网离线交付)，不能直接套用源码构建命令。
4. **验收**。确认新镜像 ID 与 Web 版本，核对工作区项目 ID、账号数及卷映射。用原账号检查历史会话、工作区文件、终端、SSE、上传及计划任务。FRP 再验证外部完整 HTTPS 链路。恢复入口后观察错误日志，完成前保留旧镜像。
5. **决定回滚**。旧数据消失、用户路由错误、登录或关键操作失败时先暂停入口和写入，保存故障现场。若只是应用变更，恢复旧提交、配置和匹配镜像再重建。若状态发生不兼容变更，先保存切换后的增量，再按同一时间点恢复控制面和所有关联卷。禁止直接用旧归档覆盖现有卷。

### 在隔离环境恢复

使用单独的 Docker 主机或隔离虚拟机，阻断生产域名、外部消息和定时任务的出站路径。先校验归档，再解密到新建的空卷。下例使用已确认的归档名和新卷名，禁止复用生产卷。

```bash
(
  set -euo pipefail
  : "${BACKUP_DIR:?}" "${VOLUME:?原卷名}"
  cd "$BACKUP_DIR"
  sha256sum -c "$VOLUME.tar.gpg.sha256"
  target="restore-$(date +%s)-$VOLUME"
  if docker volume inspect "$target" >/dev/null 2>&1; then exit 1; fi
  docker volume create "$target"
  gpg --decrypt "$VOLUME.tar.gpg" |
    docker run --rm -i --pull never --network none --user 0:0 \
      --mount "type=volume,src=$target,dst=/data" \
      node:22-bookworm-slim tar -C /data --numeric-owner -xpf -
  echo "已解包到隔离卷 $target"
)
```

隔离卷只供核验，应用不会自动使用 `restore-*` 卷。完整恢复演练需在隔离环境准备原项目名和原卷名对应的空卷，按记录恢复挂载与控制面，再启动管理服务。检查原账号可用、文件权限正确、历史会话能打开、扩展链接可解析、计划任务没有重复执行。记录演练耗时、备份时间和可接受的数据缺口。

## 故障速查

| 现象 | 先检查 | 下一步 |
|---|---|---|
| 更名后数据像是空的 | 项目名、挂载源、`PI_STATE_DIR`、账号库中的项目 ID | 暂停新写入，找回原卷与路径，不要重建账号 |
| 管理页正常但用户 503 | admin 日志、`tenant check` 和 `tenant status` | 核对镜像和端口，修复后重新应用并检查实际路由 |
| 421 或 403 | 用户是否启用、域名、Host、端口、Origin | 核对代理链，不要移除访问控制 |
| 502 或 TLS 失败 | 先检查内网网关，再看 frpc、visitor 和 edge | 分别检查公网 HTTPS 与 frps 控制通道的证书、时间和信任链 |
| 登录返回 429 | 认证失败记录、客户端重试与 Retry-After | 等待限流结束，核对凭据，不要反复重试 |
| 回复集中到最后才显示 | 直接访问与代理访问的 SSE 差异 | 关闭响应缓冲并检查长连接超时 |
| 桌面连接正常但新功能 404 | 实际运行的 Web 镜像、管理镜像和客户端版本 | 按兼容性升级服务端，重新登录。两个产品的版本号可以不同 |
