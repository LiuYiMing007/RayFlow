import SwiftUI
import WebKit
import UniformTypeIdentifiers

@main
struct RayFlowApp: App {
    var body: some Scene {
        WindowGroup {
            PocketView().background(Color(red: 0.96, green: 0.965, blue: 0.957))
                .ignoresSafeArea(edges: .bottom)
                .preferredColorScheme(.light)
        }
    }
}

/// Local bundle origin. No HTTP server, desktop connection or remote scripts.
final class BundleScheme: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let root = Bundle.main.url(forResource: "Web", withExtension: nil),
              let request = task.request.url, request.host == "app" else {
            task.didFailWithError(URLError(.badURL)); return
        }
        let url = root.appendingPathComponent(request.path).standardizedFileURL
        guard url.path.hasPrefix(root.path + "/"),
              let data = try? Data(contentsOf: url) else {
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        let mime = ["html": "text/html", "js": "application/javascript", "css": "text/css",
                    "json": "application/json", "png": "image/png", "svg": "image/svg+xml",
                    "webmanifest": "application/manifest+json"][url.pathExtension] ?? "application/octet-stream"
        task.didReceive(URLResponse(url: request, mimeType: mime, expectedContentLength: data.count, textEncodingName: "utf-8"))
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

struct PocketView: UIViewRepresentable {
    func makeCoordinator() -> Host { Host() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleScheme(), forURLScheme: "rayflow")
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "rayflow")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.backgroundColor = .clear
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.allowsBackForwardNavigationGestures = true
        view.load(URLRequest(url: URL(string: "rayflow://app/mobile.html")!))
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Host: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
        private var storeURL: URL {
            get throws {
                let directory = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
                return directory.appendingPathComponent("pocket-projects.json")
            }
        }
        private func readProjects() throws -> [[String: Any]] {
            let url = try storeURL
            guard FileManager.default.fileExists(atPath: url.path) else { return [] }
            // Corrupt storage is an error, never silently replaced with an empty collection.
            guard let projects = try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [[String: Any]] else {
                throw CocoaError(.fileReadCorruptFile)
            }
            return projects
        }
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            decisionHandler(action.request.url?.scheme == "rayflow" && action.request.url?.host == "app" ? .allow : .cancel)
        }
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                                   replyHandler reply: @escaping (Any?, String?) -> Void) {
            guard message.frameInfo.isMainFrame,
                  message.frameInfo.securityOrigin.protocol == "rayflow",
                  message.frameInfo.securityOrigin.host == "app",
                  let body = message.body as? [String: Any] else {
                reply(nil, "不允许访问本机资料"); return
            }
            do {
                switch body["op"] as? String {
                case "projects":
                    var projects = try readProjects()
                    if let save = body["save"] as? [String: Any] {
                        guard let project = save["project"] as? [String: Any], let id = project["id"] as? String,
                              !id.isEmpty, save["importedAt"] is String else {
                            reply(nil, "项目资料不完整"); return
                        }
                        let data = try JSONSerialization.data(withJSONObject: save)
                        guard data.count <= 10_100_000 else { reply(nil, "项目文件不能超过 10 MB"); return }
                        projects.removeAll { ($0["project"] as? [String: Any])?["id"] as? String == id }
                        projects.append(save)
                    }
                    if let id = body["remove"] as? String {
                        projects.removeAll { ($0["project"] as? [String: Any])?["id"] as? String == id }
                    }
                    if body["save"] != nil || body["remove"] != nil {
                        try JSONSerialization.data(withJSONObject: projects).write(to: storeURL, options: [.atomic, .completeFileProtection])
                    }
                    reply(projects, nil)
                case "export":
                    guard let text = body["content"] as? String, text.utf8.count <= 10_000_000,
                          let scene = message.webView?.window?.windowScene,
                          let root = scene.windows.first(where: \.isKeyWindow)?.rootViewController else {
                        reply(nil, "无法打开分享"); return
                    }
                    let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
                    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
                    let name = ((body["name"] as? String) ?? "项目").components(separatedBy: CharacterSet(charactersIn: "/\\:*?\"<>|\n\r")).joined(separator: "_")
                    let file = directory.appendingPathComponent(String(name.prefix(80)) + ".json")
                    try Data(text.utf8).write(to: file, options: .atomic)
                    let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
                    share.popoverPresentationController?.sourceView = root.view
                    share.popoverPresentationController?.sourceRect = CGRect(x: root.view.bounds.midX, y: root.view.bounds.midY, width: 1, height: 1)
                    share.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: directory) }
                    var presenter = root
                    while let presented = presenter.presentedViewController { presenter = presented }
                    guard !presenter.isBeingDismissed, !(presenter is UIActivityViewController) else {
                        try? FileManager.default.removeItem(at: directory)
                        reply(nil, "请先关闭当前分享"); return
                    }
                    presenter.present(share, animated: true)
                    reply(true, nil)
                default: reply(nil, "未知操作")
                }
            } catch { reply(nil, "本机资料操作失败：\(error.localizedDescription)") }
        }
    }
}
