# Pi Welcome

在 Digient 新会话的欢迎语下方展示一段 Markdown。在源码仓库根目录使用与服务端相同的 Pi 配置运行：

```sh
pi install ./examples/pi-welcome
pi list
```

新建会话即可查看。修改同目录的 `welcome.md`，再切回窗口或新建会话即可刷新。项目专用安装使用 `pi install -l ./examples/pi-welcome`，并在应用中信任该项目。远程工作区在运行服务的机器上安装。保留本地包目录。

- `{{date}}`、`{{time}}`、`{{project}}` 可用于普通文字，非项目聊天的项目名为空。
- 在 Pi CLI 中输入 `/welcome-notice` 查看文本通知。CLI 不会自动显示欢迎页。
- 在设置中禁用插件，或用 `pi remove ./examples/pi-welcome` 卸载。项目安装在 remove 后也加 `-l`。
- 仅安装可信插件。欢迎页读取文件时不会执行入口代码，但启动普通 Pi 会话后 Pi 可以执行扩展。

本地开发的完整规则见[插件开发文档](../../docs/desktop-plugin-development.zh-CN.md)。
