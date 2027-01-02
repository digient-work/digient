# Digient Web 1.0.3 · Linux amd64

## 变更说明

- **新会话欢迎页支持 Markdown 插件。** 单实例和多租户工作区可在问候语下方展示公告、链接、日期、时间和项目名称。插件按设定顺序显示，开始对话后自动隐藏。欢迎内容不会写入会话或模型上下文。
- **支持“一诗迎客”随机古诗词。** 每次加载欢迎页时，服务端从插件目录内的 SQLite 诗库只读抽取一首。诗库缺失或读取失败时，尝试显示插件声明的 Markdown 文件。无需额外应用补丁。

升级前请备份持久化数据。单实例使用 web 镜像，多租户请将 runtime、admin 和 gateway 一起升级到 1.0.3。镜像不预装诗词插件或诗库。需要此功能时，请在对应服务端工作区的插件设置中安装 `npm:pi-chinese-poetry`，再重新加载扩展或重启该工作区。首次同步需要访问 GitHub，并为插件目录提供可写的持久化空间。

[欢迎页插件开发指南](https://github.com/digient-work/digient/blob/web-v1.0.3/docs/desktop-plugin-development.zh-CN.md) · [许可证与第三方声明](https://github.com/digient-work/digient/blob/web-v1.0.3/NOTICE.md)
