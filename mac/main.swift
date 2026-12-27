import AppKit
import WebKit

@MainActor
final class GameApp: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private let name = "宣化漫游3D"
    private let screenHandler = "gameScreen"
    private var window: NSWindow?
    private var game: WKWebView?
    private var gameURL: URL?

    private func installMenu() {
        let mainMenu = NSMenu()
        func menu(_ title: String) -> NSMenu {
            let item = NSMenuItem()
            let result = NSMenu(title: title)
            mainMenu.addItem(item)
            item.submenu = result
            return result
        }

        let appMenu = menu(name)
        appMenu.addItem(withTitle: "关于" + name, action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "隐藏" + name, action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(withTitle: "退出" + name, action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        let edit = menu("编辑")
        edit.addItem(withTitle: "复制", action: NSSelectorFromString("copy:"), keyEquivalent: "c")

        let view = menu("显示")
        let full = view.addItem(withTitle: "进入全屏幕", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.control, .command]

        let windows = menu("窗口")
        windows.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: "缩放", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        windows.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        NSApp.windowsMenu = windows
        NSApp.mainMenu = mainMenu
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        installMenu()
        guard let url = Bundle.main.url(forResource: name, withExtension: "html") else {
            let alert = NSAlert()
            alert.messageText = "未找到游戏文件"
            alert.informativeText = "请重新解压完整的「宣化漫游3D」应用。"
            alert.runModal()
            NSApp.terminate(nil)
            return
        }
        gameURL = url
        let frame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 720)
        let scale = max(48, min(86, floor(min((frame.width - 40) / 16, (frame.height - 72) / 9))))
        let bounds = NSRect(x: 0, y: 0, width: 16 * scale, height: 9 * scale)
        let window = NSWindow(contentRect: bounds, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                              backing: .buffered, defer: false)
        self.window = window
        window.title = name
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.contentMinSize = NSSize(width: 800, height: 450)
        window.contentAspectRatio = NSSize(width: 16, height: 9)
        window.collectionBehavior = [.fullScreenPrimary]
        window.backgroundColor = NSColor(srgbRed: 33 / 255, green: 25 / 255, blue: 52 / 255, alpha: 1)

        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.add(self, name: screenHandler)
        let keyboard = """
        document.documentElement.style.overflow = 'hidden';
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', event => {
          if (!event.metaKey && !event.ctrlKey && !event.altKey &&
              ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code) &&
              !event.target.closest?.('input, textarea, select, [contenteditable=true]')) {
            event.preventDefault();
          }
        });
        """
        configuration.userContentController.addUserScript(
            WKUserScript(source: keyboard, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        )
        let game = WKWebView(frame: bounds, configuration: configuration)
        self.game = game
        game.underPageBackgroundColor = window.backgroundColor
        game.allowsMagnification = false
        game.allowsBackForwardNavigationGestures = false
        game.navigationDelegate = self
        window.contentView = game
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate()
        game.loadFileURL(url, allowingReadAccessTo: url)
    }

    private func isGameFile(_ url: URL?) -> Bool {
        guard let url, let gameURL, url.isFileURL else { return false }
        return url.standardizedFileURL.path == gameURL.standardizedFileURL.path
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == screenHandler, message.body as? String == "toggle",
              let game, message.webView === game, message.frameInfo.isMainFrame,
              isGameFile(message.frameInfo.request.url), isGameFile(game.url) else { return }
        window?.toggleFullScreen(nil)
    }

    func windowWillClose(_ notification: Notification) {
        game?.configuration.userContentController.removeScriptMessageHandler(forName: screenHandler)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(isGameFile(action.request.url) ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        window?.makeFirstResponder(webView)
    }

    func windowDidBecomeKey(_ notification: Notification) {
        if let game { window?.makeFirstResponder(game) }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = GameApp()
    app.setActivationPolicy(.regular)
    app.delegate = delegate
    withExtendedLifetime(delegate) { app.run() }
}
