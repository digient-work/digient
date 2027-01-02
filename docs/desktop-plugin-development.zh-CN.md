# digient-desktop 插件开发与桌面接入方案

原方案基于 `remote-workspace` 的 `3e777df2` 和 Pi SDK 1.10.0。当前 `main` 锁定 Pi SDK 1.12.0。先运行[书签样例](../examples/pi-review-marks/README.md)，再按第 3 节开发宿主快捷操作。欢迎页 Markdown 已实现，见第 6 节和[公告样例](../examples/pi-welcome/README.md)。

## 1. 能力与边界

| 需求 | 安装后现在就能使用 | 需要桌面宿主实现 |
| --- | --- | --- |
| 新会话欢迎页 | 在包中声明 piDesktop.welcome，副标题下自动展示 Markdown | 已实现 |
| 侧栏、顶栏、配置 | 用 `pi.registerCommand` 注册命令，`ctx.ui.select/input/confirm` 收集配置 | 将选定命令固定到侧栏或顶栏，点击后打开同一对话框 |
| 状态栏 | `ctx.ui.setStatus(key, text)` 更新输入框下方的状态行，传 `undefined` 清除 | 本例无需改造。当前状态行只显示文字，不把命令文本当按钮 |
| 气泡 | 通过 `getBranch()` 找消息，按条目 ID 记录书签。也能用 `sendMessage` 新增自定义气泡 | 在现有消息操作区加命令，自动带上该条目的 ID。常驻星标需要独立的状态投影 |
| 工作区 | 自定义气泡提供相对文件链接，用户点击后由桌面打开文件 | 如需直接打开标签页或切换面板，使用宿主已实现的工作区操作，见第 4 节 |

五项可独立使用。只做状态的扩展只需订阅生命周期并调用 setStatus。仅做配置的命令可以没有状态、消息和文件操作。没有桌面快捷操作时，标准命令仍可在 Pi CLI 运行。

[贡献范围](../CONTRIBUTING.md)排除了通用 UI 插槽系统和 Digient Web 专有扩展 API。因此建议在本分支做**用户固定现有命令**的功能。快捷操作不依赖前端脚本、桌面专用清单或额外协议字段。欢迎公告是本分支单独支持的只读包元数据。安装后自动发现命令，按钮由用户选择固定。若产品要求安装即自动占用指定位置，需要另行调整产品范围，当前方案不会自动布置按钮。

## 2. 从零到可安装的 Pi 包

1. 复制 [package.json](../examples/pi-review-marks/package.json) 和 [index.ts](../examples/pi-review-marks/index.ts)，更换包名、命令前缀、状态键、持久化类型。入口由 `pi.extensions` 指向，默认导出接收 `ExtensionAPI` 的工厂。类型用 `import type`，Pi 提供的 SDK 为 peer dependency。运行时额外依赖放 dependencies。
2. 在项目根目录运行 `pi install ./examples/pi-review-marks`、`pi list`。没有全局 Pi 时，Windows 可用仓库的 `node_modules/.bin/pi.cmd` 替换 pi。只对当前项目启用可用 `pi install -l ./examples/pi-review-marks`。本地目录安装会引用源目录，移动前先卸载。
3. 桌面「设置 → 插件」通过 [插件路由](../app/api/plugins/route.ts) 复用 Pi 的 SettingsManager 和 DefaultPackageManager。确认 CLI 与桌面服务使用同一个 agent 目录、用户和项目。远程工作区要在实际运行会话的服务端安装，客户端本地路径不会同步过去。项目级资源还需通过项目信任。不要在禁用扩展的 Chat only 模式验收。
4. 新建普通项目会话，或重启服务以重建已绑定的会话。先有一轮文本对话再测试持久化，空会话可能尚未落盘。浏览历史记录本身不会启动扩展。若命令没出现，先检查插件是否启用、加载错误、信任和实际命令名，再检查服务端目录。
5. 分发前在包目录运行 `npm pack --dry-run`，确认入口在包内且没有凭据。发布至自己的 npm 名称后，使用 `pi install npm:@your-scope/your-package@0.1.0`。示例名称仅作占位。Git 安装需让包位于独立仓库根目录，例如 `pi install git:github.com/your-org/your-package@v0.1.0`。卸载用 `pi remove <安装源>`，保持原作用域。

### 数据流

- [rpc-manager.ts](../lib/rpc-manager.ts) 在会话绑定后处理 `get_commands`，返回已解析的 invocationName、source 与 sourceInfo。[useAgentSession.ts](../hooks/useAgentSession.ts) 通过 withSessionStartStream 在加载期间接收事件。普通手输命令走现有 prompt 路径，由 Pi 解析并调用 handler。
- 对话框等待用户回答时必须保持 SSE 连接，允许 `extension_ui_response` 返回。状态由 wrapper 的 extensionStatuses 保存并通过 setStatus 事件更新，[ExtensionStatusLine](../components/ExtensionStatusLine.tsx) 负责显示。wrapper 重建后由插件在 session_start 恢复。
- 样例用 `pi.appendEntry("pi-review-marks/v1", {id, marked})` 写入确定的结果，配置写 `{visible}`。只遍历当前分支，按顺序重放，切换分支时通过 session_tree 更新计数。回到变更之前会看不到之后的书签。书签不改原文，不复制正文到持久化记录，不调用模型。对话框只展示截断的文本预览，不展示思考、工具输出或图片。
- 样例每次操作遍历分支，时间与分支文本量相关。大历史可改成先限量分页显示预览，并按会话和叶节点缓存索引，在分支变化、重新加载和关闭时失效。不要在每个流式片段上重放历史。

## 3. 桌面按钮的最小实现计划（待开发）

### A. 在客户端固定现有命令

在 [PluginsConfig](../components/PluginsConfig.tsx) 增加“固定命令”操作。读取当前项目会话已加载的命令列表，只列 source 为 extension 的项，不为展示设置而导入或运行包。无活动会话时提示先进入项目。使用现有设置控件和 AppSelect，表单由宿主渲染。以下是用户偏好的示意数据，只保存在宿主用户偏好中，禁止从插件目录读取此配置。

```ts
type Shortcut = {
  location: "sidebar" | "topbar" | "message";
  invocationName: string;
  sourceKey: string;
  argument: "none" | "entryId";
};
```

| 样例位置 | invocationName | argument | 点击结果 |
| --- | --- | --- | --- |
| 侧栏 | review-marks | none | 打开书签选择器 |
| 顶栏更多菜单 | review-settings | none | 打开显示设置 |
| 顶栏更多菜单 | review-readme | none | 确认插入项目文件链接 |
| 消息操作区 | review-marks | entryId | 只切换所点消息的书签 |

按服务连接、项目、用户隔离偏好。sourceKey 由宿主按 sourceInfo 的 scope、source、path 生成，存储时可用服务端生成的稳定不透明标识。完整路径不出现在按钮标题或日志。命令重名可能出现 `:1`、`:2`，必须同时匹配来源和实际调用名。匹配失败标为不可用，不能自动换绑。仅允许明确接受 entryId 的命令使用该参数，用户固定时选择，默认无参数。

### B. 连接 React 组件

1. [ChatWindow](../components/ChatWindow.tsx) 从 useAgentSession 取得命令和当前会话标识，向 [AppShell](../components/AppShell.tsx) 暴露当前主会话的可用操作与执行回调。切换会话立即清空旧引用，忽略迟到的异步响应。侧聊和后台会话不覆盖主会话。
2. AppShell 将侧栏操作传给 [SessionSidebar](../components/SessionSidebar.tsx)，顶栏复用 app-topbar-more-menu。空间紧张时合并进已有更多菜单。无会话、正在运行、弹窗等待或尚未绑定时禁用。不要为点击快捷方式偷偷创建会话。
3. ChatWindow 将稳定回调传给 [MessageView](../components/MessageView.tsx)，在 UserMessageView 和 AssistantMessageView 的操作区渲染。同步更新 memo 比较条件。只对已完成、带真实 entryId 的文本消息开放。用 entryIds 与消息的既有映射，不能用数组下标、DOM 文本或流式临时键。组合回合无法唯一定位原条目时隐藏。
4. 所有菜单沿用 app-menu，样式仅进 app/native-theme.css。标签、错误和无障碍名称提供 en、zh-CN、zh-TW。按[菜单审查清单](ui-menu-audit.md)验证键盘焦点、窄屏、触控和两种主题。

### C. 点击执行与失败处理

建议在 [agent POST](../app/api/agent/[id]/route.ts) 与 wrapper 内增加一个**宿主内部动作**，只供已固定命令使用。它不修改 Pi 的 ctx.ui、extension_ui_request 或包格式。示意请求如下，sessionId 已在 URL 中。

```json
{"type":"run_pinned_command","shortcutId":"local-42","entryId":"e8da01bc","expectedLeafId":"a10a1c2d"}
```

1. 服务端按当前用户、连接和项目读取 shortcutId，检查会话归属、策略、绑定完成、空闲状态和 expectedLeafId。首版仅开放普通项目，禁止未授权远程来源。服务端不接受任意命令串、正文、文件路径或客户端声明的来源。
2. 通过当前 runner.getCommand(invocationName) 重新解析并核对来源。对 entryId 参数，从当前 getBranch() 确认条目存在、角色允许且包含文本。无参数操作拒收额外参数。失效、切分支、重名或卸载时返回明确错误。禁用或更新包后使旧绑定失效，重建前拒绝执行。
3. 参考 SDK 1.12.0 的命令执行逻辑，用 runner.createCommandContext() 与已解析的 command.handler(args, ctx)。不要调用 SDK 私有方法。捕获异常并走现有扩展错误提示。直接调用绕过正常 prompt 生命周期，需显式跟踪忙碌、禁止并发、阻止空闲回收、处理关闭与取消，在 finally 解除占用并刷新会话状态和上下文。已启动的模型运行仍由原有 running-state 管理。
4. 客户端先连接 SSE，再提交一次动作。锁只覆盖同一会话的快捷操作，不能阻塞弹窗回答或取消。关闭会话时释放等待中的 UI。切换会话后的响应只更新原会话。切换书签不能盲目重试，超时先刷新。若没有实现以上保护，保留手输命令，不能把失效按钮回退到普通 prompt，否则未知命令可能成为模型输入。

首版以状态计数和选择器中的星标反馈结果。若要在气泡上常驻星标，可在宿主中为该类型单独编写投影，读取同一分支的 v1 记录，按 ID 返回布尔值，切换分支或动作完成后重算。该投影会让宿主依赖样例的数据格式，应按产品需要单独决定。不要将全部扩展私有记录下发给页面。

## 4. 工作区操作的分级实现

**现在可用的文件打开路径**。运行 `/review-readme`，确认后以 `triggerTurn: false` 插入 Markdown 气泡。CustomMessageView → [MarkdownBody](../components/MarkdownBody.tsx) → [file-links](../lib/file-links.ts) 解析相对路径 → AppShell.handleOpenFile → 文件查看器。用户点击才打开。文件不存在或无权访问时由原查看器报错。该命令不检查目录、不读取文件、不执行 Shell。自定义消息会进入后续模型上下文，所以示例只放固定链接。

**直接操作面板的后续选项**。可为宿主快捷方式增加用户选定的完成动作，例如命令成功后打开用户预选的项目相对文件。只允许宿主已支持的动作枚举，执行前重新核对 sessionId、cwd、项目类型和访问权限，再复用 handleOpenFile。拒绝跨项目、路径逃逸和未授权链接。切换工作区则打开现有项目选择器让用户选择。命令成功不等于用户确认，取消也可能正常返回，含确认的命令不可据返回值自动执行后续动作。动态文件优先使用可点击链接。

**信任边界**。Pi 扩展运行于服务端 Node 进程，可直接调用系统 API。宿主对按钮、文件路由和工具的限制不构成恶意扩展沙箱。只安装可信来源，审查依赖和版本。保持 [Chats 策略](agents/fork-chat-workspace.md)、[文件访问限制](agents/files-and-access.md) 和 [远程 relay](remote-relay.md) 的本地判定。禁止把 extension 文本当脚本、原生菜单、任意 URL 或 Tauri 指令执行。

## 5. 验收与维护

在仓库根目录运行，Windows 可调用对应的 .cmd 文件。

```sh
node --test examples/pi-review-marks/index.test.mjs
node_modules/.bin/tsc --noEmit --strict --skipLibCheck --module esnext --moduleResolution bundler --target es2022 examples/pi-review-marks/index.ts
node_modules/.bin/eslint examples/pi-review-marks/index.ts examples/pi-review-marks/index.test.mjs
```

测试使用真实 SessionManager.inMemory() 与模拟 UI。另可用独立空目录执行 `pi --agent-dir <目录> install ./examples/pi-review-marks`，随后以同一目录启动 `pi --agent-dir <目录> --mode rpc --no-session -na --no-mcp -ns -nc`。按行发送 `{"type":"get_commands"}`，应出现三个 review 命令和初始状态。发送 `{"type":"prompt","message":"/review-settings"}`，收到 select 后用它的真实 id 回复 `{"type":"extension_ui_response","id":"替换为请求ID","value":"隐藏"}`，应收到清除状态的 setStatus。完成后用相同 agent-dir 和安装源 remove。

| 阶段 | 必须验证的结果 |
| --- | --- |
| 样例桌面手测 | 选择消息后计数加一，再选恢复。隐藏、重开、显示均正常。取消插入不生成消息，确认后点击链接能查看项目 README |
| 快捷操作服务端 | 重名、禁用、切分支、过期叶节点、重复点击、断线和插件异常不会误操作或触发模型。对话框等待期间可正常回复 |
| 桌面联调 | 侧栏与顶栏复用同一绑定。气泡命令只影响所点消息，保留输入草稿和附件。刷新后计数一致，切换项目后无旧按钮残留 |
| 回归 | 运行相关 rpc-manager、会话隔离和文件链接测试，以及仓库的 e2e/send-reply.mjs 门禁。桌面与窄屏分别检查菜单和键盘操作 |

回滚时先取消固定，禁用或移除包并重建会话。历史 custom 条目和已插入的消息留在原会话，不重写 JSONL。升级 SDK 时复核命令解析、createCommandContext、生命周期和 UI 回答路径。

## 6. 新会话欢迎页 Markdown（已实现）

从仓库根目录运行 `pi install ./examples/pi-welcome`，新建会话。修改 [welcome.md](../examples/pi-welcome/welcome.md) 可更换内容。现有 Pi 包只需在 package.json 根对象中合并以下字段，并确保 npm 包的 files 包含 Markdown 文件。

```json
{
  "piDesktop": {
    "welcome": {
      "markdown": "./welcome.md",
      "order": 10
    }
  }
}
```

- **位置和生命周期**。ChatWindow 的 isEmptyNew 控制 [NewSessionWelcome](../components/NewSessionWelcome.tsx)。公告紧跟项目副标题，进入对话时一起卸载，不创建 AgentSession、不写入消息、不占用模型上下文。没有公告时维持原布局。Pi CLI 忽略 piDesktop，样例另提供标准命令 `/welcome-notice`。
- **发现**。[GET /api/plugins/welcome](../app/api/plugins/welcome/route.ts) 在检查 cwd 访问范围后，按 Pi 全局和可信项目设置查找已安装目录。无项目的聊天只用全局包。禁用包或配置 `extensions: []` 后跳过。相同真实目录去重。缺失或无效声明独立跳过，不安装依赖、不导入扩展、不拉取远程公告。
- **限制**。markdown 为包内相对 .md 文件名，使用正斜杠。禁止绝对路径、上级目录和跳出包目录的链接。包清单最多 256 KiB，单条公告最多 16 KiB。order 为数值，默认 0，升序取前 8 条，同序按全局再项目的配置顺序。长内容在区域内滚动。
- **动态内容**。[PluginWelcome](../components/PluginWelcome.tsx) 在普通文本中替换 `{{date}}`、`{{time}}`（客户端当地时间）和 `{{project}}`（项目目录名，聊天为空）。代码和链接地址不展开。实时业务数据可由已有服务定时生成 Markdown 并原子替换该文件。新建、切换项目、窗口重新聚焦或设置中的插件列表更新时重新读取，无后台轮询。包升级可能覆盖本地文件。
- **渲染**。支持常用 Markdown 与 GFM 表格、列表、删除线。仅允许显式 HTTP(S) 链接，外链使用独立窗口并隔离 opener。图片只显示替代文字，原始 HTML 不执行。不要在公告中放置凭据或私密信息，全局公告可被该服务的已授权客户端看到。
- **验证**。运行 `node --test lib/plugin-welcome.test.mjs`。手测时同时启用两份不同顺序的包，再禁用其中一份，检查公告顺序、切换项目后的内容隔离、窄屏滚动和首次发送后的隐藏行为。

### 随机诗词（Desktop v1.0.7、Web 1.0.3 起）

[一诗迎客](https://github.com/liuhongtian/pi-chinese-poetry) 在 `piDesktop.welcome` 中同时声明 `"randomPoem": true` 和 `"markdown": "./.cache/welcome.md"`。每次欢迎页请求都从包内固定文件 `.cache/poems.sqlite` 只读抽取一首。插件负责建库与同步，宿主不执行插件 SQL 或下载诗库。表名为 poems，rowid 从 1 连续递增，最大值不超过 1000 万，markdown 列为不超过 16 KiB 的文本。抽取可能重复。数据库不存在、内容无效、抽到空行或读取失败时尝试使用声明的 Markdown 文件。普通公告包无需此选项。
