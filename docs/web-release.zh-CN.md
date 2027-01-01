# Digient Web 容器发版与升级

桌面端使用 `vX.Y.Z` 和 GitHub Latest。服务端独立使用 `web-vX.Y.Z`。GitHub Release 公开版本说明和镜像摘要，GHCR 镜像保持私有。发版不会部署服务器。

## 发布新版本

1. 在 main 上运行 `npm run sync`。选择未使用且高于上次 Web 发布的版本，执行 `npm run version:web -- 1.0.2`（换成目标版本）。执行 `npm run release:verify -- --offline` 校验组件清单。在线校验还要求桌面版升版，单独发布 Web 时无需运行。
2. 执行 `node --test scripts/tenants.test.mjs scripts/tenant-admin.test.mjs scripts/tenant-extensions.test.mjs scripts/release-workflows.test.mjs`，检查差异后将根目录 package.json、package-lock.json 和 src-tauri/resources/component-versions.json 随功能改动提交并推送。
3. 在 [Publish private Digient Web images](https://github.com/digient-work/digient/actions/workflows/release-web.yml) 选择 main 手动运行，也可以执行 `gh workflow run release-web.yml --ref main`。工作流使用仓库令牌，组织需允许创建私有容器包，已有包需关联本仓库并授予其 Actions 写权限。
4. 确认四个镜像的版本标签和 latest 指向相同摘要，检查 [发布列表](https://github.com/digient-work/digient/releases) 中 Web 标签对应构建提交，Latest 仍为桌面版。中途失败先查看日志，同一提交可重跑并复用已推送的固定版本。若已有同名标签或其他提交的镜像，先核对已发布内容，使用新版本修复，不覆盖旧版本。

## 使用私有镜像

当前提供 Linux x86-64 镜像。其他架构可沿用[源码部署](deployment.md)。使用 Docker Compose 2.36+。部署账号需有对应包的读取权限，使用带 `read:packages` 的经典个人访问令牌，见 [GitHub 容器仓库认证](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry#authenticating-to-the-container-registry)。在部署主机执行 `docker login ghcr.io -u 你的GitHub用户名`，按提示输入令牌。不要把令牌写进 Compose 文件或传给租户容器。

从对应 Git 标签获取 Compose 文件。首次部署先按[部署指南](deployment.md)准备密码、域名和目录。升级前按[运维手册](operations.md)备份，记录原版本、Compose 项目名、环境文件和数据卷，选择没有运行任务的维护时段。下面的 Bash 示例从仓库根目录开始，二选一。

### 单实例

沿用根目录 .env 和原项目名。覆盖文件只替换镜像来源，保留原挂载和回环端口。

```bash
export DIGIENT_WEB_VERSION=1.0.2
dc=(docker compose -f compose.yaml -f compose.ghcr.yaml)
"${dc[@]}" config --quiet
"${dc[@]}" pull
"${dc[@]}" up -d --no-build --pull never
"${dc[@]}" ps
"${dc[@]}" exec -T pi-web node -e "fetch('http://127.0.0.1:30141/api/web-auth').then(r=>r.json()).then(console.log)"
```

在容器内确认 enabled 为 true。经反向代理访问时，将实际域名加入 PI_WEB_ALLOWED_HOSTS，保留原始 Host，再通过该域名登录检查历史会话。经 Docker 网桥转发时使用回环地址作为 Host 可能返回 403。

### 多租户

```bash
cd deploy/tenants
export DIGIENT_WEB_VERSION=1.0.2
dc=(docker compose -f compose.yaml -f compose.ghcr.yaml)
"${dc[@]}" config --quiet
"${dc[@]}" pull
"${dc[@]}" up -d --no-build --pull never
"${dc[@]}" ps -a
"${dc[@]}" logs --tail 30 admin
```

宿主机预拉取 runtime、gateway、admin 和 Caddy。runtime、gateway、tls 准备服务成功退出属于正常现象。admin 启动时会用同版本镜像同步工作区和网关，无需向容器传入 GHCR 凭据。检查管理页同步状态并用测试账号验证工作区和消息流。FRP 或离线部署请沿用[专用流程](tenant-frp.md)，不要直接套用上面的双文件命令。

## 升级和回滚

生产环境建议固定版本。可将 DIGIENT_WEB_VERSION 写入原项目 .env，避免下次维护时丢失。升级或回滚时选择目标版本配套的 Compose 文件，在同一项目目录中设置目标版本，再执行上面的 pull 和 up 命令。使用 latest 时若只更新了工作区镜像，请重建 admin 并核对工作区同步状态。不要执行 down -v。镜像回滚不会还原数据，涉及格式变更时应先确认兼容性，必要时恢复对应备份。回到源码部署时取消 DIGIENT_WEB_VERSION，去掉 compose.ghcr.yaml 并按原流程重新构建。
