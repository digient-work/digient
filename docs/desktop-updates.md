# Digient Desktop 签名发布

桌面端在 [digient-work/digient](https://github.com/digient-work/digient) 的 main 分支维护。桌面发布由维护者手动触发。推送代码或打标签不会自动发布。Web 的私有部署和独立版本管理详见 [版本管理](release.md)。

## 首次配置

在可信设备上使用本项目安装的 Tauri CLI 生成专属密钥。以下 PowerShell 示例在用户目录写入密钥，不使用覆盖参数。已有正式密钥时应继续使用，不要重新生成。

```powershell
New-Item -ItemType Directory -Force -Path "$HOME/.tauri"
npm exec -- tauri signer generate -w "$HOME/.tauri/digient-desktop.key"
```

按提示设置密码。将私钥和密码安全备份至受控位置，不要提交到仓库。将以下三项配置到新仓库的 GitHub Actions Secrets。

| 名称 | 内容 |
|---|---|
| `DIGIENT_TAURI_SIGNING_PRIVATE_KEY` | 私钥文件内容 |
| `DIGIENT_TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | 生成密钥时设置的密码 |
| `DIGIENT_TAURI_UPDATER_PUBLIC_KEY` | 对应 .pub 文件的完整 Base64 文本 |

Tauri 更新签名用于验证应用更新包。Apple Developer ID、公证和 Windows 代码签名需分别配置。应用内更新开关位于 `lib/app-update-policy.ts`，目前关闭。正式构建仍生成签名更新包。本地构建不需要生产密钥。

## 发布步骤

1. 在 main 核对版本，执行 `npm ci`、`npm run release:verify -- --offline`、测试和类型检查。提交并推送审核通过的版本文件及组件清单。
2. 在 Actions 中选择 **Publish signed desktop release**，从 main 手动运行。工作流检查签名配置和桌面版本，再构建 macOS ARM64、macOS Intel、Windows x64 和 Linux x64。
3. 所有平台成功后，工作流上传组件清单并发布正式 Release。检查安装包、签名以及 `latest.json`。构建失败时保留草稿，修复问题后再发布。
4. Homebrew 任务读取两份已发布 DMG 的 SHA-256，用 `Casks/digient.rb.in` 生成 `Casks/digient.rb` 并回写 main。首次成功前没有可用配方。若分支保护阻止回写，使用已发布的两个摘要运行 `node scripts/update-homebrew-cask.mjs X.Y.Z ARM_SHA256 INTEL_SHA256`，审核生成结果后按仓库规则合入。
