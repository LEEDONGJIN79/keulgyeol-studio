// 글결 스튜디오 v2. 아이콘을 누르면 도우미를 켜고 대시보드를 기본 브라우저로 연다.
import Cocoa

let base = "http://127.0.0.1:8765"

final class App: NSObject, NSApplicationDelegate {
    var child: Process?
    var item: NSStatusItem!
    var opening = false
    var quitting = false

    func applicationDidFinishLaunching(_ n: Notification) {
        buildMenus()
        // 설치 파일이 설치를 마치고 열 때는 "setup"을 붙여 연다. 그때는 대시보드 대신 설정 화면을 보여 준다
        go(CommandLine.arguments.dropFirst().contains("setup") ? "/setup" : "/open")
    }
    func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows f: Bool) -> Bool { go("/open"); return false }
    func applicationWillTerminate(_ n: Notification) { quitting = true; child?.terminate() }

    /// 설정 화면에서 고른 언어의 문구. 한국어 원문이 열쇠이고, 없으면 한국어 그대로 쓴다. 앱을 켤 때 한 번 읽는다.
    lazy var words: [String: String] = {
        let conf = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/GeulgyeolHelper/config.json")
        guard let c = try? Data(contentsOf: conf), let o = (try? JSONSerialization.jsonObject(with: c)) as? [String: Any],
              let l = o["lang"] as? String, ["en", "ja", "de", "zh"].contains(l),
              let d = try? Data(contentsOf: Bundle.main.resourceURL!.appendingPathComponent("helper/lang-\(l).json")),
              let m = (try? JSONSerialization.jsonObject(with: d)) as? [String: String] else { return [:] }
        return m
    }()
    func L(_ s: String) -> String { words[s] ?? s }

    func buildMenus() {
        func rows(_ m: NSMenu) {
            for (t, s, k) in [(L("대시보드 열기"), #selector(dashboard), "o"), (L("AI 로그인"), #selector(ai), "l"), (L("구글 설정 · 처음부터 다시"), #selector(setup), ",")] {
                let i = NSMenuItem(title: t, action: s, keyEquivalent: k); i.target = self; m.addItem(i)
            }
            m.addItem(.separator())
            m.addItem(NSMenuItem(title: L("글결 스튜디오 v2 끄기"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
        }
        let bar = NSMenu(), first = NSMenuItem(), sub = NSMenu()
        rows(sub); first.submenu = sub; bar.addItem(first); NSApp.mainMenu = bar
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.title = L("글결")
        let m = NSMenu(); rows(m); item.menu = m
    }
    @objc func dashboard() { go("/open") }
    @objc func ai() { go("/") }
    @objc func setup() { go("/setup") }

    /// 도우미가 답하는지 본다. 다른 프로그램이 같은 자리를 쓰고 있으면 foreign 이다.
    enum State { case ours, old, foreign, none }
    func look(_ done: @escaping (State) -> Void) {
        var r = URLRequest(url: URL(string: base + "/setup")!); r.timeoutInterval = 2; r.cachePolicy = .reloadIgnoringLocalCacheData
        URLSession.shared.dataTask(with: r) { _, res, _ in
            var s = State.none
            if let h = res as? HTTPURLResponse {
                let mine = (h.value(forHTTPHeaderField: "Server") ?? "").hasPrefix("Geulgyeol")
                s = !mine ? .foreign : h.statusCode == 200 ? .ours : .old
            }
            DispatchQueue.main.async { done(s) }
        }.resume()
    }
    func start() throws {
        let res = Bundle.main.resourceURL!, p = Process()
        p.executableURL = res.appendingPathComponent("python/bin/python3")
        p.arguments = ["-B", res.appendingPathComponent("helper/helper.py").path, "--no-browser"]
        var e = ProcessInfo.processInfo.environment.filter { !$0.key.hasPrefix("PYTHON") }
        e["PYTHONHOME"] = res.appendingPathComponent("python").path
        e["PYTHONNOUSERSITE"] = "1"; e["PYTHONUTF8"] = "1"; e["GEULGYEOL_APP"] = "1"
        p.environment = e
        p.standardInput = FileHandle.nullDevice; p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice
        p.terminationHandler = { q in DispatchQueue.main.async {
            if self.child === q { self.child = nil }
            // 화면에서 [끄기]를 눌렀을 때는 앱도 함께 끈다
            if !self.quitting && q.terminationStatus == 0 && !self.opening { NSApp.terminate(nil) }
        } }
        try p.run(); child = p
    }
    func go(_ path: String) {
        if opening { return }
        opening = true
        look { s in
            switch s {
            case .ours: self.show(path)
            case .old: self.fail(self.L("예전 글결 AI 도우미가 켜져 있습니다. 도우미 창에서 [도우미 끄기]를 누르거나 컴퓨터를 다시 켠 뒤 열어 주세요."))
            case .foreign: self.fail(self.L("다른 프로그램이 글결 스튜디오의 연결 자리(#)를 쓰고 있습니다. 컴퓨터를 다시 켠 뒤 열어 주세요.").replacingOccurrences(of: "#", with: "8765"))
            case .none:
                do { if self.child == nil { try self.start() } } catch { self.fail(self.L("도우미를 켜지 못했습니다. 글결 스튜디오를 다시 설치해 주세요.")); return }
                self.wait(path, 80)
            }
        }
    }
    func wait(_ path: String, _ left: Int) {
        look { s in
            if s == .ours { self.show(path) }
            else if left == 0 || s != .none { self.fail(self.L("도우미가 켜지지 않았습니다. 글결 스튜디오를 껐다가 다시 열어 주세요.")) }
            else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self.wait(path, left - 1) } }
        }
    }
    func show(_ path: String) { opening = false; NSWorkspace.shared.open(URL(string: base + path)!) }
    func fail(_ t: String) {
        opening = false
        let a = NSAlert(); a.messageText = L("글결 스튜디오를 열지 못했습니다"); a.informativeText = t
        NSApp.activate(ignoringOtherApps: true); a.runModal()
    }
}
let app = NSApplication.shared, me = App()
app.setActivationPolicy(.regular); app.delegate = me; app.run()
