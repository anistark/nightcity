// Loads Night City.saver the way macOS does and runs it in a window, to check a build without installing it.
//   swift screensaver/macos/try.swift "screensaver/build/Night City.saver" [scene] [seconds] [out.png] [preview|cover]
// It sets the scene the saver will show, runs it for the given seconds, then saves a snapshot of the window.
// It also counts the page's animation frames over the last 3 seconds. cover puts another window over the saver's, as
// macOS does while a screen saver runs, which is when WebKit stops animating a page it thinks is hidden.
import AppKit
import ScreenSaver
import WebKit

let args = CommandLine.arguments
let path = args.count > 1 ? args[1] : "screensaver/build/Night City.saver"
let scene = args.count > 2 ? args[2] : "basketball-court"
let seconds = args.count > 3 ? Double(args[3]) ?? 8 : 8
let out = args.count > 4 ? args[4] : "screensaver/build/try.png"
let preview = args.count > 5 && args[5] == "preview"
let cover = args.count > 5 && args[5] == "cover"

guard let bundle = Bundle(path: path), bundle.load(), let cls = bundle.principalClass as? ScreenSaverView.Type else {
    print("Could not load \(path)"); exit(1)
}
if let d = ScreenSaverDefaults(forModuleWithName: "dev.anirudha.nightcity.saver") { d.set(scene, forKey: "scene"); d.synchronize() }

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let frame = NSRect(x: 80, y: 80, width: preview ? 296 : 960, height: preview ? 184 : 600)
let win = NSWindow(contentRect: frame, styleMask: [.titled], backing: .buffered, defer: false)
guard let view = cls.init(frame: NSRect(origin: .zero, size: frame.size), isPreview: preview) else { print("No view"); exit(1) }
win.contentView = view
win.makeKeyAndOrderFront(nil)
view.startAnimation()
print("configure sheet:", view.hasConfigureSheet, view.configureSheet != nil)
if cover {
    let lid = NSWindow(contentRect: frame.insetBy(dx: -40, dy: -40), styleMask: [.borderless], backing: .buffered, defer: false)
    lid.backgroundColor = .black
    lid.level = .floating
    lid.orderFront(nil)
}
DispatchQueue.main.asyncAfter(deadline: .now() + max(0, seconds - 3)) {
    view.subviews.compactMap { $0 as? WKWebView }.first?.evaluateJavaScript("window.__f=0;(function t(){__f++;requestAnimationFrame(t)})();0")
}

DispatchQueue.main.asyncAfter(deadline: .now() + seconds) {
    func save(_ image: NSImage) {
        let rep = NSBitmapImageRep(data: image.tiffRepresentation!)!
        try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
        print("saved", out)
        view.stopAnimation()
        print("subviews after stop:", view.subviews.count)
        exit(0)
    }
    if let web = view.subviews.compactMap({ $0 as? WKWebView }).first {
        web.evaluateJavaScript("location.href+' | '+(window.NightCity?NightCity.seed+' saver='+NightCity.SAVER+' lowq='+NightCity.LOWQ:'no runtime')") { r, e in
            print("page:", r ?? e ?? "")
            web.evaluateJavaScript("window.__f") { f, _ in print("animation frames in the last 3 s:", f ?? "none") }
            web.takeSnapshot(with: nil) { img, err in
                if let img { save(img) } else { print("snapshot failed", err ?? ""); exit(1) }
            }
        }
    } else {
        let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds)!
        view.cacheDisplay(in: view.bounds, to: rep)
        let img = NSImage(size: view.bounds.size); img.addRepresentation(rep)
        save(img)
    }
}
app.run()
