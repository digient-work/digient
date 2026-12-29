# Digient Desktop 签名发布

桌面端在 [digient-work/digient](https://github.com/digient-work/digient) 的 main 分支维护。桌面发布由维护者手动触发。推送代码或打标签不会自动发布。Web 的私有部署和独立版本管理详见 [版本管理](release.md)。

## 1.0.0 发布准备记录

2026-12-28 核对了 `digient-work/digient` 的 `main`（`d4bdd77f`）。三项仓库级 Secrets 已存在，本机完成过临时文件签名和验签。核对时尚无已发布的 GitHub Release，也没有可安装的 Homebrew 配方。**现有项目跳过密钥生成，直接做发布前检查。** 这是准备记录，不代表正式安装包已签名或已通过跨平台验收。

### 密钥保管与故障处理

本次 Windows 签名工作站使用当前用户的 `$HOME\.tauri`。私钥为 `digient-desktop.key`，对应公钥为 `digient-desktop.key.pub`，随机密码由 Windows DPAPI 保护，保存在 `digient-desktop.key.password.dpapi`。以下 PowerShell 命令只检查文件是否存在和远端密钥名称，不输出内容。

```powershell
$dir = Join-Path $HOME '.tauri'
'digient-desktop.key','digient-desktop.key.pub','digient-desktop.key.password.dpapi' |
  ForEach-Object { [pscustomobject]@{ File = $_; Present = Test-Path -LiteralPath (Join-Path $dir $_) } }
gh secret list --repo digient-work/digient --json name,updatedAt --jq '.[] | select(.name | startswith("DIGIENT_TAURI_"))'
```

- DPAPI 文件依赖原 Windows 用户的解密环境。换机、重装系统或删除用户前，先通过受控的密码管理器完成可恢复备份，分开保管私钥和密码。在隔离设备上验证能用原私钥签名并由原公钥验签。仅复制三个文件或看到 GitHub 上的 Secret 名称不能证明能异机恢复。
- 不在工单、终端输出、Git 仓库、镜像或发布附件中放私钥、明文密码或 DPAPI 文件。GitHub 中保存的是签名所需密码，不能将本机 DPAPI 密文直接填入密码 Secret。
- 缺少密钥、签名失败或公私钥不匹配时先暂停发布，核对组织、仓库、工作流使用的 Secret 名和原始备份。不要为排障随手生成替代密钥。旧客户端依赖原公钥，丢失私钥时需单独规划受信任的迁移流程。

## 仅限全新项目的首次配置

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

Tauri 更新签名用于验证应用更新包。Apple Developer ID、公证和 Windows 代码签名需分别配置。应用内更新开关位于 `lib/app-update-policy.ts`，默认开启，修改后需重新构建。桌面端每 24 小时通过 [GitHub Releases API](https://api.github.com/repos/digient-work/digient/releases/latest) 检查正式版本。用户确认安装后，Tauri 从[更新清单](https://github.com/digient-work/digient/releases/latest/download/latest.json) 获取对应平台的下载地址和签名。首次正式发布前，两个地址均会返回 404。本地构建不需要生产密钥。

## 发布步骤

1. 在 main 核对版本，执行 `npm ci`、`npm run release:verify -- --offline`、测试和类型检查。提交并推送审核通过的版本文件及组件清单。
2. 在 Actions 中选择 **Publish signed desktop release**，从 main 手动运行。工作流检查签名配置和桌面版本，再构建 macOS ARM64、macOS Intel、Windows x64 和 Linux x64。
3. 所有平台成功后，工作流上传组件清单并发布正式 Release。检查安装包、签名以及 `latest.json`。构建失败时检查 Actions 摘要和残留草稿。若已有草稿，不要手工发布缺少平台附件的版本。
4. Homebrew 任务读取两份已发布 DMG 的 SHA-256，用 `Casks/digient.rb.in` 生成 `Casks/digient.rb` 并回写 main。首次成功前没有可用配方。若此步骤失败，先核查 Release 是否已经发布。不要为修复配方重复发布同一版本。若分支保护阻止回写，使用已发布的两个摘要运行 `node scripts/update-homebrew-cask.mjs X.Y.Z ARM_SHA256 INTEL_SHA256`，审核生成结果后按仓库规则合入。
