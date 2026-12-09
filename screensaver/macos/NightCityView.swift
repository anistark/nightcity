// Night City as a macOS screen saver. Each display gets one of these views, and each view shows a scene in a web view.
// The scenes come from Resources/web, the bundle that scripts/saver-bundle.js builds, served from a nightcity:// address
// so a scene's workers and fetches work the same as on the website, and nothing is loaded over the network.
import AppKit
import ScreenSaver
import WebKit

private let moduleName = "dev.anirudha.nightcity.saver"
private let defaultScene = "basketball-court"

private struct Scene: Decodable { let folder: String; let title: String }

@objc(NightCityView)
final class NightCityView: ScreenSaverView {
    private var web: WKWebView?
    private var still: NSImageView?
    private var sheet: NSWindow?
    private var picker: NSPopUpButton?
    private var observer: NSObjectProtocol?

    private var bundle: Bundle { Bundle(for: NightCityView.self) }
    private var webRoot: URL { bundle.resourceURL!.appendingPathComponent("web", isDirectory: true) }
    private var defaults: UserDefaults { ScreenSaverDefaults(forModuleWithName: moduleName) ?? .standard }
    private var scene: String { defaults.string(forKey: "scene") ?? defaultScene }

    private var scenes: [Scene] {
        guard let data = try? Data(contentsOf: webRoot.appendingPathComponent("scenes.json")),
              let list = try? JSONDecoder().decode([Scene].self, from: data) else { return [] }
        return list
    }

    override init?(frame: NSRect, isPreview: Bool) {
        super.init(frame: frame, isPreview: isPreview)
        wantsLayer = true
        layer?.backgroundColor = NSColor(red: 7 / 255, green: 8 / 255, blue: 26 / 255, alpha: 1).cgColor
        // The scene runs its own frame loop in the web view, so the saver's timer has nothing to do.
        animationTimeInterval = 1
        // Since Sonoma the process that hosts screen savers keeps running after the saver stops, along with every
        // view it made. Stopping the scenes here keeps them from running on in the background.
        observer = DistributedNotificationCenter.default().addObserver(
            forName: Notification.Name("com.apple.screensaver.willstop"), object: nil, queue: .main
        ) { [weak self] _ in self?.tearDown() }
    }

    required init?(coder: NSCoder) { super.init(coder: coder) }

    deinit { if let observer { DistributedNotificationCenter.default().removeObserver(observer) } }

    override func startAnimation() {
        super.startAnimation()
        if isPreview { showStill() } else { showScene() }
    }

    override func stopAnimation() {
        super.stopAnimation()
        tearDown()
    }

    override func animateOneFrame() {}

    // The small preview in System Settings shows the scene's card still instead of running a scene in it.
    private func showStill() {
        guard still == nil else { return }
        let folder = scene == "shuffle" ? defaultScene : scene
        let image = NSImage(contentsOf: webRoot.appendingPathComponent("\(folder)/assets/images/card.webp"))
        let view = NSImageView(frame: bounds)
        view.image = image
        view.imageScaling = .scaleProportionallyUpOrDown
        view.autoresizingMask = [.width, .height]
        addSubview(view)
        still = view
    }

    private func showScene() {
        guard web == nil else { return }
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(root: webRoot), forURLScheme: "nightcity")
        config.mediaTypesRequiringUserActionForPlayback = []
        let view = WKWebView(frame: bounds, configuration: config)
        view.autoresizingMask = [.width, .height]
        view.setValue(false, forKey: "drawsBackground")
        // The screen saver's window counts as covered, so WebKit would treat the page as hidden and stop its animation
        // frames after the first one. Turning off its occlusion check keeps the scene running. The setting is private,
        // so check it exists before setting it.
        let occlusion = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
        if view.responds(to: occlusion), let method = class_getInstanceMethod(WKWebView.self, occlusion) {
            typealias Setter = @convention(c) (AnyObject, Selector, Bool) -> Void
            unsafeBitCast(method_getImplementation(method), to: Setter.self)(view, occlusion, false)
        }
        addSubview(view)
        web = view
        // Every display after the first passes its number as the salt, so two displays never show the same scene.
        let salt = window?.screen.flatMap { NSScreen.screens.firstIndex(of: $0) } ?? 0
        var parts = URLComponents(string: "nightcity://local/index.html")!
        parts.queryItems = [URLQueryItem(name: "scene", value: scene)]
        if salt > 0 { parts.queryItems!.append(URLQueryItem(name: "salt", value: String(salt))) }
        view.load(URLRequest(url: parts.url!))
    }

    private func tearDown() {
        if let web {
            web.stopLoading()
            web.loadHTMLString("", baseURL: nil)
            web.removeFromSuperview()
        }
        web = nil
        still?.removeFromSuperview()
        still = nil
    }

    // Options: which scene to show, or Shuffle for a different one each time.
    override var hasConfigureSheet: Bool { true }

    override var configureSheet: NSWindow? {
        if let sheet { return sheet }
        let win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 360, height: 150), styleMask: [.titled], backing: .buffered, defer: false)
        let content = win.contentView!
        let label = NSTextField(labelWithString: "Scene")
        label.frame = NSRect(x: 20, y: 100, width: 320, height: 20)
        let popup = NSPopUpButton(frame: NSRect(x: 20, y: 66, width: 320, height: 28), pullsDown: false)
        popup.addItem(withTitle: "Shuffle")
        popup.lastItem?.representedObject = "shuffle"
        popup.menu?.addItem(.separator())
        for s in scenes {
            popup.addItem(withTitle: s.title)
            popup.lastItem?.representedObject = s.folder
        }
        let current = scene
        if let item = popup.itemArray.first(where: { ($0.representedObject as? String) == current }) { popup.select(item) }
        let cancel = NSButton(title: "Cancel", target: self, action: #selector(closeSheet(_:)))
        cancel.frame = NSRect(x: 160, y: 16, width: 90, height: 30)
        cancel.keyEquivalent = "\u{1b}"
        let ok = NSButton(title: "OK", target: self, action: #selector(saveSheet(_:)))
        ok.frame = NSRect(x: 250, y: 16, width: 90, height: 30)
        ok.keyEquivalent = "\r"
        for v in [label, popup, cancel, ok] { content.addSubview(v) }
        picker = popup
        sheet = win
        return win
    }

    @objc private func saveSheet(_ sender: Any) {
        if let folder = picker?.selectedItem?.representedObject as? String {
            defaults.set(folder, forKey: "scene")
            defaults.synchronize()
        }
        closeSheet(sender)
        // A preview already showing the old scene's still picks up the new one.
        if isPreview { tearDown(); showStill() }
    }

    @objc private func closeSheet(_ sender: Any) {
        guard let sheet else { return }
        if let parent = sheet.sheetParent { parent.endSheet(sheet) } else { sheet.close() }
    }
}

// Serves nightcity://local/<path> from the bundled web folder. A folder address serves its index.html.
private final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: URL
    init(root: URL) { self.root = root.standardizedFileURL }

    private static let types = [
        "html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json",
        "webp": "image/webp", "png": "image/png", "jpg": "image/jpeg", "svg": "image/svg+xml", "gif": "image/gif",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        var file = root.appendingPathComponent(url.path.removingPercentEncoding ?? url.path).standardizedFileURL
        // Never serve anything outside the web folder.
        guard file.path == root.path || file.path.hasPrefix(root.path + "/") else { return task.didFailWithError(URLError(.noPermissionsToReadFile)) }
        var isDir: ObjCBool = false
        if FileManager.default.fileExists(atPath: file.path, isDirectory: &isDir), isDir.boolValue {
            file.appendPathComponent("index.html")
        }
        guard let data = try? Data(contentsOf: file) else {
            let response = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: [:])!
            task.didReceive(response)
            task.didFinish()
            return
        }
        let type = Self.types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": type, "Content-Length": String(data.count), "Cache-Control": "no-cache",
        ])!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
