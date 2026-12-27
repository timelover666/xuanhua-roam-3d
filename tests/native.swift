import AppKit
import WebKit

@MainActor
final class Preview: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var web: WKWebView!
    func applicationDidFinishLaunching(_ n: Notification) {
        let bounds = NSRect(x: 0, y: 0, width: 1024, height: 576)
        window = NSWindow(contentRect: bounds, styleMask: [.borderless], backing: .buffered, defer: false)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let probe = """
        Object.defineProperty(window,'makeUI',{set(fn){this.reader=(game,...args)=>{window.currentGame=game;return fn(game,...args)}},get(){return this.reader}})
        """
        config.userContentController.addUserScript(WKUserScript(source: probe, injectionTime:.atDocumentStart, forMainFrameOnly:true))
        web = WKWebView(frame: bounds, configuration: config)
        window.contentView = web
        window.ignoresMouseEvents = true
        window.alphaValue = 0.01
        window.orderBack(nil)
        web.navigationDelegate = self
        let page = URL(fileURLWithPath: "宣化漫游3D.app/Contents/Resources/宣化漫游3D.html").standardizedFileURL
        web.loadFileURL(page,allowingReadAccessTo: page)
        DispatchQueue.main.asyncAfter(deadline: .now()+14){print("WebKit timeout");exit(2)}
    }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        Task { @MainActor in
          do {
            try await Task.sleep(nanoseconds: 1600000000)
            let result = try await w.evaluateJavaScript("""
            (() => {
              let c=document.getElementById('screen')
              return !!(window.THREE&&document.getElementById('loading').hidden&&c.getContext('webgl2')&&document.getElementById('drive').offsetWidth>170)
            })()
            """)
            print("WebKit home",result as? Bool ?? false)
            guard (result as? Bool)==true else {exit(3)}
            let shot=WKSnapshotConfiguration()
            shot.snapshotWidth=1024
            let img=try await w.takeSnapshot(configuration:shot)
            if let data=img.tiffRepresentation, let png=NSBitmapImageRep(data:data)?.representation(using:.png,properties:[:]){
              try png.write(to:URL(fileURLWithPath:"build/native.png"))
            }
            _ = try await w.evaluateJavaScript("document.getElementById('drive').click(); window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'})); true")
            try await Task.sleep(nanoseconds: 1300000000)
            let result2 = try await w.evaluateJavaScript("""
            (() => {
              const speed=Number(document.getElementById('kph').textContent)
              const playing=!document.getElementById('hud').hidden
              window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
              document.getElementById('pause').click()
              return speed>0 && playing && document.getElementById('heading').textContent==='已暂停'
            })()
            """)
            print("WebKit driving & pause",result2 as? Bool ?? false)
            guard (result2 as? Bool)==true else {exit(4)}
            let recovery = try await w.evaluateJavaScript("""
            (() => {
              const game = window.currentGame
              function advance(n,...codes){
                game.keys.clear()
                codes.forEach(c=>game.keys.add(c))
                for(let j=0;j<n;j++)game.update(1/75)
              }
              game.start(true)
              advance(1,'KeyW')
              advance(13,'KeyW','KeyA')
              advance(239,'KeyW')
              const prev=game.car.position.clone()
              advance(160,'KeyS')
              game.keys.clear()
              return game.car.position.distanceTo(prev)
            })()
            """)
            let moved = recovery as? Double ?? 0
            print("WebKit reversed after gate impact (m)", moved)
            exit(moved > 4 ? 0:5)
          }catch{print(error);exit(5)}
        }
    }
}
MainActor.assumeIsolated {
 let app=NSApplication.shared
 let delegate=Preview()
 app.setActivationPolicy(.accessory)
 app.delegate=delegate
 withExtendedLifetime(delegate){app.run()}
}
