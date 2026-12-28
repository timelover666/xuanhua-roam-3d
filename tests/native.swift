import AppKit
import WebKit

@MainActor
final class Preview: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var web: WKWebView!
    let mobile = CommandLine.arguments.contains("--mobile")
    func applicationDidFinishLaunching(_ n: Notification) {
        let bounds = NSRect(x: 0, y: 0, width: mobile ? 390 : 1024, height: mobile ? 844 : 576)
        window = NSWindow(contentRect: bounds, styleMask: [.borderless], backing: .buffered, defer: false)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        if mobile {
            config.userContentController.addUserScript(WKUserScript(source: "Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5})", injectionTime:.atDocumentStart, forMainFrameOnly:true))
        }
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
            if mobile {
              let touch = try await w.evaluateJavaScript("""
              (() => {
                const $=id=>document.getElementById(id),g=window.currentGame
                $('drive').click()
                window.pressButton=(name,id,dx=0,kind='pointerdown')=>{
                  let el=$(name),r=el.getBoundingClientRect()
                  el.dispatchEvent(new PointerEvent(kind,{pointerType:'touch',pointerId:id,bubbles:true,cancelable:true,clientX:r.left+r.width*(.5+dx),clientY:r.top+r.height*.5}))
                }
                window.stepGame=n=>{for(let j=0;j<n;j++)g.update(1/75)}
                let pad=$('stick').getBoundingClientRect()
                pressButton('goTouch',11);pressButton('stick',12,.28)
                stepGame(65)
                return innerHeight>innerWidth && pad.width>=80 && g.speed>1 && g.car.rotation.y<-.05 && g.keys.has('KeyW') && g.stick.x<-.35
              })()
              """)
              print("WebKit mobile viewport, throttle + steering", touch as? Bool ?? false)
              guard (touch as? Bool)==true else {exit(6)}
              window.setContentSize(NSSize(width:844,height:390))
              w.frame=NSRect(x:0,y:0,width:844,height:390)
              try await Task.sleep(nanoseconds: 520000000)
              let reset = try await w.evaluateJavaScript("""
              (() => {
                const $=id=>document.getElementById(id),g=window.currentGame
                if(innerWidth<innerHeight||g.keys.size||g.stick.x!==0)return ['resize',innerWidth,innerHeight,[...g.keys],g.stick.x]
                if(g.mode==='pause')$('close').click()
                pressButton('brakeTouch',13);stepGame(100);pressButton('brakeTouch',13,0,'pointerup')
                $('rideTouch').click()
                if(g.driving||Math.abs(g.speed)>.01)return ['ride',g.mode,g.speed,g.driving]
                pressButton('brakeTouch',14);stepGame(14);pressButton('brakeTouch',14,0,'pointerup')
                if(g.p.position.y<.1)return ['jump',g.p.position.y,g.mode]
                stepGame(75);$('rideTouch').click()
                if(!g.driving)return ['ride2',g.mode]
                $('map').click()
                document.querySelector('[data-spot="2"]').click()
                document.querySelector('[data-do="KeyF"]').click()
                if(g.mode!=='photo'||!g.album[2])return ['photo',g.mode]
                $('close').click();$('pause').click()
                return g.mode==='pause'?true:g.mode
              })()
              """)
              print("WebKit rotation, brake, walk, jump, ride, map, photo & pause",String(describing:reset))
              exit((reset as? Bool)==true ? 0:7)
            }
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
              advance(26,'KeyW','KeyA')
              advance(440,'KeyW')
              const prev=game.car.position.clone()
              // Only count recovery if the bike stopped against the south gate.
              if(Math.abs(prev.z-189.90)>.08||Math.abs(prev.x)<3.5||Math.abs(game.speed)>.2)return -1
              advance(180,'KeyS')
              game.keys.clear()
              return game.car.position.z-prev.z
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
