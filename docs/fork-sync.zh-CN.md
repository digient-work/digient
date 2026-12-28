# 独立维护 Pi SDK

Digient Works 的桌面和 Web 源代码均由本项目维护。旧仓库与上游项目仅用于追溯来源，详见 [项目声明](../NOTICE.md)。`npm run sync` 只同步当前项目的 origin/main。

1. 确定目标 SDK 版本，运行 `node scripts/pi-packages.mjs --install-spec X.Y.Z` 预览将升级的包。
2. 运行 `npm run sdk:upgrade -- X.Y.Z`。脚本从根包读取全部 `@earendil-works/*` 依赖并精确安装，检查锁文件，再更新组件清单。
3. 核对依赖差异。若 SDK 引入新的同作用域依赖，按依赖测试提示补齐精确版本，再运行 `npm run release:manifest`。
4. 执行 `npm test`、`npx tsc --noEmit`、`npm run lint`、`npm run desktop:prepare` 和 `npm run desktop:verify`。确认会话、工具、终端和桌面打包正常后再提交。

升级 SDK 不会合并外部源码，也不会修改任一产品版本或触发发布。
