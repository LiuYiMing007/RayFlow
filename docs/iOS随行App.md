# RayFlow 随行 · iOS 0.1.0 预览

本次新增可独立构建的 iOS App，最低部署版本 iOS 16。SwiftUI + WKWebView 宿主复用项目现有 React 材料查询界面和 `materialAt`，全部资源内置，不需要电脑、本地 HTTP 服务或静态网站。桌面产品版本仍为 0.3.2；本次不创建正式 Release 标签。

## 界面与功能

底部只有三个入口，采用浅灰绿色背景、白色分组列表和绿色操作按钮。

- **材料**：1,211 条完整目录，默认显示 1,186 条可用记录。支持搜索、来源筛选、逐波长 n/k 查询、原始数据和来源查看。25 条异常记录单独标注，禁止数值查询。
- **膜系**：通过系统“文件”选择桌面导出的项目 JSON；支持 v1 / v2、正背面膜层、有限基底参数、组系数后的有效厚度和总厚度。重复 ID 拒绝覆盖。合成示例可以帮助体验本机保存和分享，不包含用户实验资料。
- **设置**：显示内置离线状态、数据来源和功能范围。

导入内容保存在 Application Support 目录，通过原子写入保存；损坏的存储报错，不静默重建。分享通过 iOS 系统分享面板导出 JSON，保留完整项目及来源字段；取消或完成分享后清理临时导出副本。移除手机副本不影响电脑文件。卸载 App 会删除本机副本，请另行保存导出的备份。

## 开发与安装

在项目根目录执行：

```sh
npm ci
npm run ios:prepare
open ios/RayFlow.xcodeproj
```

`ios:prepare` 先进行 TypeScript 检查和手机生产构建，再复制到 `ios/RayFlow/Web`，并从现有项目图标生成 Xcode 需要的 1024px 无透明通道图标。生成资源、编译产物和本机签名配置均不进入 Git。

在 Xcode 选择 **RayFlow** scheme 和 iPhone 模拟器运行。也可以使用：

```sh
npm run ios:build
npm run ios:test
```

自动测试脚本默认使用本机 iPhone 18 Pro 模拟器；其它环境可在 Xcode 选择已安装的模拟器，或修改 `xcodebuild -destination`。真机运行需要在 Xcode 的 Signing & Capabilities 选择自己的 Team，连接 iPhone 后运行。仓库不包含 Apple 签名身份、证书或描述文件。初版仅有模拟器验收；后续按用户提供的 `com.liuxiaojian.rayflow` 配置 TestFlight 构建，发布结果见 [Build 1 记录](更新报告/iOS-0.1.0-TestFlight-Build1.md)。TestFlight 上传不代表 App Store 正式上架。

网页预览仍可用 `npm run mobile:dev`，它采用 IndexedDB 存储和 HTTPS Service Worker 离线安装，与原生 App 的本机资料独立。

## 架构与边界

`SwiftUI → WKWebView → rayflow://app/ 内置资源 → 现有材料查询与项目验证`。

原生桥仅支持本机项目读取、保存、移除及系统分享，仅接受主框架的 App 内置来源。网页导航限制在内置资源源站；本机文件访问限制在 Web 资源目录内。没有监听端口或桌面服务连接。Python Optical Core 保持原样。

当前属于**查阅版**：不支持膜层编辑、薄膜 R/T/A 光谱计算、直接读取 TFD / SQLite Workspace 或云同步。桌面项目文件不包含已计算光谱，手机不生成模拟结果。后续若增加计算，需要独立验证移动计算路线。

## 验证

本次本机验证、截图和待测边界见 [iOS 0.1.0 更新报告](更新报告/iOS-0.1.0预览更新报告.md)。
