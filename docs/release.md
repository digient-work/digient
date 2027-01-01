# Digient Works 版本管理与私有部署

发布桌面安装包请按 [GitHub 发版操作手册](release-runbook.zh-CN.md) 执行，包含版本选择、手动触发、验收和失败重试。

Digient Desktop 与 Digient Web 都从 1.0.0 开始，版本号独立。桌面安装包内也包含对应版本的 Web 服务。GitHub Release 标签 `vX.Y.Z` 只表示桌面版本。

| 组件 | 版本来源 | 更新方式 |
|---|---|---|
| Digient Desktop | `src-tauri/digient-desktop-package.json`、Cargo 清单及锁文件 | `npm run version:desktop -- 1.0.1` |
| Digient Web | 根目录 `package.json` 和 `package-lock.json` | `npm run version:web -- 1.1.0` |
| Pi SDK | `@earendil-works/*` 精确依赖 | `npm run sdk:upgrade -- X.Y.Z` |

以上版本仅为示例。执行前请在项目根目录安装依赖。各命令更新本地文件和 `src-tauri/resources/component-versions.json`，不创建 Git 标签、不推送、不发布。SDK 升级会安装指定版本并检查依赖树，详见 [Pi SDK 维护](fork-sync.zh-CN.md)。

## Digient Web 私有部署

首次安装按[部署指南](deployment.md)选型。维护在用实例时先按[运维手册](operations.md)核对项目名、数据挂载和备份。

Web 仅供私有部署。根包保留 `private: true`，不发布 npm 包。使用 [GHCR 公开镜像部署](ghcr-deployment.zh-CN.md)或[服务端发版、升级与回滚](web-release.zh-CN.md) 或按以下步骤从源码构建。

1. 在目标主机的项目目录运行 `npm ci`。使用生产构建前先停止同目录的开发服务器。
2. 运行 `npm run build`，然后运行 `npm start`。默认监听 `127.0.0.1:30141`。使用专用非特权账号运行，明确其 HOME 和 `PI_CODING_AGENT_DIR`。通过服务管理器提供 `PI_WEB_PASSWORD` 等环境变量，不在命令行或 Git 中保存凭据。执行 `curl -fsS http://127.0.0.1:30141/api/web-auth` 确认密码登录已开启。
3. 如需容器，按 [本地 Compose 部署](docker.md) 从源码构建。多用户环境参阅 [租户部署](tenant-deployment.md)。不要将含生产配置的本地镜像上传到公共仓库。
4. 远程访问请配置密码、访问控制和 HTTPS 或 VPN。升级时记录当前提交、备份持久化数据，在目标主机重新构建，验证后切换服务。回滚使用上一份部署及匹配的数据备份。

默认没有遥测接收地址。只有显式配置 `PI_WEB_TELEMETRY_URL` 且允许遥测时才会上传。设置 `PI_WEB_TELEMETRY=0` 可关闭遥测。模型、插件与外部工具的网络访问另行管理。

## 发布前校验

运行 `npm run release:verify -- --offline` 检查本地组件清单、锁文件和已安装依赖。省略 `--offline` 时还会校验桌面版本高于本仓库最新稳定版。详见 [Digient Desktop 签名发布](desktop-updates.md)。
