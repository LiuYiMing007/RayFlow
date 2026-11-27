# iOS 0.1.0 · TestFlight Build 1

2026-11-28，按用户提供的 App Store Connect 新应用配置准备内测构建。

## 发布配置

- Bundle ID：`com.liuxiaojian.rayflow`（用户确认），UI 测试 Bundle ID 相应调整。
- iOS 营销版本 `0.1.0`，工程 Build `1`；上传时由 Xcode 检查/管理构建号，最终以 Apple 接收记录为准。
- Xcode 自动签名，沿用本机已有开发者团队。仓库不保存证书、私钥、账号登录数据或描述文件。
- 复用现有光学图标，使用 CoreGraphics 生成 1024×1024 无 alpha 图标，满足 App Store 资源校验要求。
- 补齐 iPad 全方向配置和 `LSRequiresIPhoneOS`。功能仍为材料与膜系查阅版，不包含手机光谱计算或膜层编辑。

## 本机验证

- 手机生产构建、5 项项目/离线单元检查、完整 1,211 条材料构建校验通过。
- 图标尺寸 1024×1024，`hasAlpha: no`；Info.plist 语法检查通过。
- arm64 真机 Release 归档成功，归档元数据核对为 `com.liuxiaojian.rayflow` / `0.1.0` / `1`。
- 新 Bundle ID 下的 3 项模拟器 UI 测试全部通过，覆盖材料搜索、导航、本机项目保存、系统分享与冷启动恢复。
- 归档代码签名完整性检查和隐私清单语法检查通过。
- 06:34:32 Apple 返回 `Uploaded package is processing`、`Upload succeeded`，Xcode 返回 `EXPORT SUCCEEDED`。上传已成功，不把最初遍历账号时的失败诊断当作最终结果。
- Apple 后续处理是否完成、是否已加入 TestFlight 内测组尚未核验：当前浏览器没有可用连接，已请用户连接 Chrome 并打开 App 的 TestFlight 页面。不能把已上传说成内测组已经可安装。

## 本机产物

- 归档：`/tmp/RayFlow-TestFlight-20261128.xcarchive`
- 归档日志：`/tmp/rayflow-testflight-archive.log`
- 上传配置和日志留在 `/tmp`，不上传 GitHub。临时目录可能被系统清理。

本次不创建桌面正式版本标签，不触发 App Store 正式上架。上传成功、Apple 处理完成和加入内测组是不同步骤，以实际结果为准。

## 后续内测分发

Apple 处理完成后，在 App Store Connect → RayFlow → TestFlight → 内部测试选择已有内测组并添加此构建；若没有组，需要创建组并从现有 App Store Connect 用户中选择测试者。当前尚未完成该页面操作或发送测试邀请。

请使用已有发布账号查看实际处理状态，勿仅根据上传成功推定已可安装。使用者无需在 iPhone 上安装本机归档；内测安装通过 TestFlight 完成。
