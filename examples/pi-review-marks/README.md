# Pi Review Marks

在已有文本对话的项目会话里，输入 `/review-marks`，选一条消息加星。再次选择同一条即可取消。状态栏显示当前分支的书签数。

在 pi-agent-desktop 仓库根目录运行以下命令。使用与桌面服务相同的用户和 Pi 配置目录，保留样例目录。

```sh
pi install ./examples/pi-review-marks
pi list
```

重启桌面服务或新建项目会话，在输入框键入 `/review-` 检查命令。已有同名命令时按列表里的实际名称调用。仅在当前项目试用可改用 `pi install -l ./examples/pi-review-marks`，需要信任该项目。

| 命令 | 效果 |
| --- | --- |
| `/review-marks` | 按时间倒序选择用户或助手的文本消息，★ 表示已收藏 |
| `/review-marks <entryId>` | 填入选择列表中的真实 ID，直接切换该消息的书签 |
| `/review-settings` | 显示或隐藏书签计数，取消时保留原设置 |
| `/review-readme` | 确认后插入可点击的 README.md 链接。请在根目录有此文件的项目中测试 |

书签和显示偏好随当前分支记录，不写入模型上下文。README 链接会进入后续上下文，不自动发起模型请求。插件不检查文件是否存在，也不读取其内容。CLI 的链接行为取决于终端。当前桌面版通过命令操作，尚无专用侧栏、顶栏或气泡按钮。

从仓库根目录卸载，项目级安装需在 remove 后同样加 `-l`。

```sh
pi remove ./examples/pi-review-marks
```

卸载不会清理历史会话。开发、测试与快捷按钮接入见[实施文档](../../docs/desktop-plugin-development.zh-CN.md)。
