# Digient Web 1.0.4 · Linux amd64

## 变更说明

- **多租户工作区预装「一诗迎客」**（`npm:pi-chinese-poetry@0.2.0`）。新建用户和升级后的现有用户无需手动安装。诗库就绪后，新会话欢迎页会随机显示古诗词。诗词不会写入对话或模型上下文。
- 每个用户独立保存诗库和字形偏好。输入 `/poetry-status` 查看同步状态，使用 `/poetry-script` 切换简体、繁体或原文。已有同名个人配置会保留，停用或卸载后不会因重启而重新启用。

## 升级说明

升级前备份管理卷和用户卷，将 runtime、admin、gateway 一起升级到 1.0.4 并重建容器。镜像包含插件和 OpenCC 依赖，未打包诗库。首次启动 Pi 会话时，插件会在后台从 [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry) 同步数据，请确保工作区可访问 GitHub，并为各用户的 home 卷预留空间。同步完成后重新打开新会话即可查看。

这次预装仅适用于多租户工作区。单实例 Web 和桌面端的默认插件列表不变。

[用户容器默认扩展](https://github.com/digient-work/digient/blob/web-v1.0.4/docs/tenant-create-user.md) · [许可证与第三方声明](https://github.com/digient-work/digient/blob/web-v1.0.4/NOTICE.md)
