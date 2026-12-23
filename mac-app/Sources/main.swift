// petStore: a home for your pet on the desktop.
import AppKit
import ServiceManagement
import WebKit

// MARK: - What is remembered

/// The height of the line in points, the height of the home in points (everything else follows it), and where each thing stands along the line.
struct Spot: Codable { var base: Double; var size: Double; var things: [Double]?; var climb: Bool? }

enum Memory {
    private static let store = UserDefaults.standard
    static var spot: Spot? {
        get { store.data(forKey: "spot").flatMap { try? JSONDecoder().decode(Spot.self, from: $0) } }
        set { store.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "spot") }
    }
    /// Which pet lives here, and what it is called.
    static var pet: String? { get { store.string(forKey: "pet") } set { store.set(newValue, forKey: "pet") } }
    static var name: String? { get { store.string(forKey: "name").map { String($0.prefix(5)) } } set { store.set(newValue.map { String($0.trimmingCharacters(in: .whitespacesAndNewlines).prefix(5)) }, forKey: "name") } }
    static var startsFrom: String? { get { store.string(forKey: "startsFrom") } set { store.set(newValue, forKey: "startsFrom") } }
    static var screen: String? { get { store.string(forKey: "screen") } set { store.set(newValue, forKey: "screen") } }
}

extension NSScreen {
    /// Stays the same for a display after a restart, unlike its number.
    var id: String {
        guard let n = deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? CGDirectDisplayID, let u = CGDisplayCreateUUIDFromDisplayID(n)?.takeRetainedValue() else { return "" }
        return CFUUIDCreateString(nil, u) as String
    }
    static var underPointer: NSScreen? { screens.first { NSMouseInRect(NSEvent.mouseLocation, $0.frame, false) } }
    /// How far the Dock reaches up from the bottom edge, 0 when it is hidden or at a side.
    var dock: Double { max(0, visibleFrame.minY - frame.minY) }
}

// MARK: - Pages

/// Serves the pages inside the app bundle, so nothing is ever loaded from the internet.
final class Pages: NSObject, WKURLSchemeHandler {
    static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "png": "image/png"]
    let root = Bundle.main.resourceURL!.appendingPathComponent("Web").standardizedFileURL
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let type = Self.types[file.pathExtension], let data = try? Data(contentsOf: file) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type.hasPrefix("text") ? type + "; charset=utf-8" : type, "Content-Length": "\(data.count)"])!)
        task.didReceive(data); task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class PageView: WKWebView, WKScriptMessageHandler, WKNavigationDelegate {
    private var page = ""
    var heard: (String, [String: Any]) -> Void = { _, _ in }

    init(_ page: String, frame: NSRect) {
        let c = WKWebViewConfiguration(); c.setURLSchemeHandler(Pages(), forURLScheme: "petstore"); c.websiteDataStore = .nonPersistent()
        super.init(frame: frame, configuration: c)
        self.page = page; autoresizingMask = [.width, .height]; navigationDelegate = self
        setValue(false, forKey: "drawsBackground"); allowsMagnification = false
        c.userContentController.add(self, name: "petStore"); drawWhenCovered(); open()
    }
    required init?(coder: NSCoder) { nil }
    /// The page has to be ready on the desktop even when other windows cover it from the first moment, as they may after a restart.
    private func drawWhenCovered() {
        let s = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:"); guard responds(to: s), let f = method(for: s) else { return }
        unsafeBitCast(f, to: (@convention(c) (NSObject, Selector, Bool) -> Void).self)(self, s, false)
    }
    func open() { load(URLRequest(url: URL(string: "petstore://app/\(page)")!)) }
    func close() { configuration.userContentController.removeAllScriptMessageHandlers(); heard = { _, _ in } }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override var needsPanelToBecomeKey: Bool { false }                                       // throwing a ball never takes the keyboard away from what you are typing in

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let body = m.body as? [String: Any], let name = body["name"] as? String else { return }
        heard(name, body)
    }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) { decisionHandler(a.request.url?.scheme == "petstore" ? .allow : .cancel) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { open() }           // the system may drop a page to save memory: it comes straight back
    func call(_ function: String, _ value: [String: Any]) {
        guard let d = try? JSONSerialization.data(withJSONObject: value), let s = String(data: d, encoding: .utf8) else { return }
        evaluateJavaScript("petStore.\(function)(\(s)); null")
    }
}

// MARK: - The desktop

/// One see-through window over the whole screen. It lies on the desktop, behind every other window, and lets all clicks through;
/// while the home is being placed it comes to the front. Only the pet, its home, the balls and the food packet on it answer to the mouse, and that never takes you out of the app you are in.
final class Desktop: NSPanel {
    private var view: PageView!
    private(set) var placing = false
    private var ready = false, hidden: [NSRunningApplication] = [], areas: [NSRect] = [], watch: [Any] = []
    var saved: () -> Void = {}, cancelled: () -> Void = {}

    init(on screen: NSScreen) {
        super.init(contentRect: screen.frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        isOpaque = false; backgroundColor = .clear; hasShadow = false; isReleasedWhenClosed = false; animationBehavior = .none; hidesOnDeactivate = false; isFloatingPanel = false; becomesKeyOnlyIfNeeded = true; acceptsMouseMovedEvents = true
        title = "petStore home"; isExcludedFromWindowsMenu = true
        view = PageView("desktop.html", frame: NSRect(origin: .zero, size: screen.frame.size)); contentView = view
        view.heard = { [weak self] in self?.heard($0, $1) }
        // it belongs to the desktop itself, like a window there: so it is seen while swiping between screens, and never on top of a fullscreen app
        collectionBehavior = [.stationary, .ignoresCycle, .fullScreenNone]
        lie(); setFrame(screen.frame, display: false); orderFrontRegardless()
        let moves: NSEvent.EventTypeMask = [.mouseMoved, .leftMouseUp]
        watch = [NSEvent.addGlobalMonitorForEvents(matching: moves) { [weak self] _ in self?.feel() }, NSEvent.addLocalMonitorForEvents(matching: moves) { [weak self] e in DispatchQueue.main.async { self?.feel() }; return e }].compactMap { $0 }
        NotificationCenter.default.addObserver(self, selector: #selector(looked), name: NSWindow.didChangeOcclusionStateNotification, object: self)
    }
    /// Behind a fullscreen window nothing has to be drawn, which saves the battery.
    @objc private func looked() { if ready { view.call("seen", ["on": placing || occlusionState.contains(.visible)]) } }
    override var canBecomeKey: Bool { placing }
    override var canBecomeMain: Bool { placing }
    override func constrainFrameRect(_ r: NSRect, to screen: NSScreen?) -> NSRect { r }           // right up to the edges, menu bar and Dock included

    private func lie() {
        level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1); ignoresMouseEvents = true
    }
    /// Takes the mouse only while it is over the pet, its home, a ball or the packet; everywhere else the desktop below is as usual.
    func feel(at p: NSPoint = NSEvent.mouseLocation) {
        guard !placing, NSEvent.pressedMouseButtons == 0 else { return }
        let here = NSPoint(x: p.x - frame.minX, y: frame.maxY - p.y), over = areas.contains { $0.contains(here) }
        if ignoresMouseEvents == over { ignoresMouseEvents = !over }
    }
    private var state: [String: Any] {
        let dock = (screen ?? .main)?.dock ?? 0, s = Memory.spot ?? Spot(base: dock, size: frame.height*0.1724)
        return ["base": s.base, "size": s.size, "things": s.things as Any? ?? NSNull(), "climb": s.climb ?? false, "name": Memory.name ?? "", "dock": dock, "top": screen.map { max(0, $0.frame.maxY - $0.visibleFrame.maxY) } ?? 0, "saved": Memory.spot != nil, "edit": placing]
    }
    private func heard(_ name: String, _ body: [String: Any]) {
        switch name {
        case "ready": ready = true; if Memory.spot != nil || placing { view.call("show", state) }; looked()
        case "save":
            guard let b = body["base"] as? Double, let s = body["size"] as? Double else { return }
            Memory.spot = Spot(base: b, size: s, things: body["things"] as? [Double], climb: body["climb"] as? Bool); Memory.screen = screen?.id; if let n = body["called"] as? String, !n.isEmpty { Memory.name = n }; rest(); saved(); looked()
        case "areas": let a = body["areas"] as? [Double] ?? []; areas = stride(from: 0, to: a.count - 3, by: 4).map { NSRect(x: a[$0], y: a[$0 + 1], width: a[$0 + 2], height: a[$0 + 3]) }; feel()
        case "cancel": rest(); cancelled()
        case "quit": NSApp.terminate(nil)
        default: break
        }
    }

    func place() {
        guard !placing else { return takeKeys() }
        placing = true; looked(); level = .popUpMenu; ignoresMouseEvents = false
        NSApp.setActivationPolicy(.regular)                  // as an ordinary app it makes the system leave a fullscreen app and slide over to the desktop
        takeKeys(); arrive(tries: 40)
    }
    /// Waits until the desktop is in front, then clears it and brings in the line and the card.
    private func arrive(tries: Int) {
        guard placing else { return }
        takeKeys()
        if !isOnActiveSpace, tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [weak self] in self?.arrive(tries: tries - 1) }; return }
        clearDesktop(); if ready { view.call("show", state) }
        for wait in [0.3, 0.8] { DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in self?.clearDesktop(); self?.takeKeys() } }          // a window may still have been on its way
    }
    /// Puts away every app that has a window on this desktop. Fullscreen apps on their own screens are left alone.
    private func clearDesktop() {
        guard placing, isOnActiveSpace, let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else { return }
        let owners = Set(list.filter { (0..<20).contains($0[kCGWindowLayer as String] as? Int ?? -1) }.compactMap { $0[kCGWindowOwnerPID as String] as? pid_t })
        for a in NSWorkspace.shared.runningApplications where owners.contains(a.processIdentifier) && a != .current && a.activationPolicy == .regular && !a.isHidden { a.hide(); if !hidden.contains(a) { hidden.append(a) } }
    }
    private func takeKeys() {
        guard placing, !(isKeyWindow && NSApp.isActive) else { return }
        NSApp.activate(ignoringOtherApps: true); makeKeyAndOrderFront(nil); makeFirstResponder(view)
    }
    private func rest() {
        guard placing else { return }
        placing = false; lie(); orderFrontRegardless(); letOthersBack()
        NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.finder").first?.activate(options: [])          // stay on the desktop, to see the home standing there
        NSApp.setActivationPolicy(.accessory)
    }
    func letOthersBack() {
        hidden.filter { !$0.isTerminated }.forEach { $0.unhide() }; hidden = []
    }
    func fit(_ screen: NSScreen) { guard frame != screen.frame || !placing else { return }; setFrame(screen.frame, display: true); if ready, Memory.spot != nil, !placing { view.call("show", state) } }
}

// MARK: - Choosing a pet, naming it, and how to set up the desktop

final class Welcome: NSWindow, NSWindowDelegate {
    private var view: PageView!
    init(done: @escaping () -> Void) {
        let size = NSSize(width: 660, height: 610)
        super.init(contentRect: NSRect(origin: .zero, size: size), styleMask: [.titled, .closable, .fullSizeContentView], backing: .buffered, defer: false)
        title = "petStore"; titleVisibility = .hidden; titlebarAppearsTransparent = true; isMovableByWindowBackground = true; isReleasedWhenClosed = false
        backgroundColor = NSColor(red: 0.992, green: 0.976, blue: 0.945, alpha: 1); appearance = NSAppearance(named: .aqua); collectionBehavior = [.managed, .fullScreenNone]
        standardWindowButton(.miniaturizeButton)?.isHidden = true; standardWindowButton(.zoomButton)?.isHidden = true
        view = PageView(Memory.spot == nil ? "welcome.html" : "welcome.html?known", frame: NSRect(origin: .zero, size: size)); contentView = view; delegate = self; alphaValue = 0; center()
        view.heard = { [weak self] name, body in
            guard let self else { return }
            if name == "ready" { self.fade(to: 1) {} }
            if name == "welcomed" {
                Memory.pet = body["pet"] as? String ?? "shihtzu"; Memory.name = body["called"] as? String
                self.fade(to: 0) { self.delegate = nil; self.view.close(); self.close(); done() } }
        }
    }
    private func fade(to a: CGFloat, then: @escaping () -> Void) { NSAnimationContext.runAnimationGroup({ $0.duration = 0.28; animator().alphaValue = a }, completionHandler: then) }
    func windowWillClose(_ n: Notification) { NSApp.terminate(nil) }                // closed before it was set up
}

// MARK: - The app

final class App: NSObject, NSApplicationDelegate {
    private var desktop: Desktop?, welcome: Welcome?

    func applicationWillFinishLaunching(_ n: Notification) { NSApp.mainMenu = menu(); NSApp.disableRelaunchOnLogin() }       // it is opened by its login item, not once more by the system

    func applicationDidFinishLaunching(_ n: Notification) {
        let atLogin = openedAtLogin
        if !atLogin, Bundle.main.bundlePath.hasPrefix("/Volumes/") || Bundle.main.bundlePath.contains("/AppTranslocation/") { return askToInstall() }
        NotificationCenter.default.addObserver(self, selector: #selector(screensChanged), name: NSApplication.didChangeScreenParametersNotification, object: nil)
        if Memory.spot == nil || Memory.name == nil { greet() } else { showDesktop(); if !atLogin { desktop?.place() } }
    }
    /// Opening petStore again while it is running brings the settings back: base, size and positions.
    func applicationShouldHandleReopen(_ app: NSApplication, hasVisibleWindows: Bool) -> Bool {
        if let w = welcome { w.makeKeyAndOrderFront(nil); app.activate(ignoringOtherApps: true) } else { showDesktop(underPointer: true); desktop?.place() }
        return false
    }
    func applicationWillTerminate(_ n: Notification) { desktop?.letOthersBack() }
    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    private func greet() {
        NSApp.setActivationPolicy(.regular)
        let w = Welcome { [weak self] in self?.welcome = nil; let known = Memory.spot != nil; self?.showDesktop(underPointer: !known); if known { NSApp.setActivationPolicy(.accessory) } else { self?.desktop?.place() } }
        welcome = w; w.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true)
    }
    private var homeScreen: NSScreen? { NSScreen.screens.first { $0.id == Memory.screen } ?? NSScreen.screens.first }
    private func showDesktop(underPointer: Bool = false) {
        guard let s = (underPointer ? NSScreen.underPointer : nil) ?? homeScreen else { return }
        if let d = desktop { if !d.placing { d.fit(s) }; return }
        let d = Desktop(on: s); d.saved = { [weak self] in self?.openAtLogin() }; d.cancelled = { [weak self] in self?.screensChanged() }; desktop = d
    }
    @objc private func screensChanged() { if let s = homeScreen { desktop?.fit(s) } }

    /// Makes sure petStore starts together with the Mac, unless that was switched off in System Settings.
    private func openAtLogin() {
        let item = SMAppService.mainApp, here = Bundle.main.bundlePath, moved = Memory.startsFrom != here
        guard ProcessInfo.processInfo.environment["PETSTORE_TEST"] == nil, item.status != .requiresApproval, item.status != .enabled || moved else { return }
        if item.status == .enabled { try? item.unregister() }          // it was moved, to Applications for one: start it from its new place
        do { try item.register(); Memory.startsFrom = here } catch { NSLog("petStore: could not be added to the login items: \(error.localizedDescription)") }
    }
    private var openedAtLogin: Bool {
        if CommandLine.arguments.contains("--at-login") { return true }
        guard let e = NSAppleEventManager.shared().currentAppleEvent, e.eventID == AEEventID(kAEOpenApplication) else { return false }
        return e.paramDescriptor(forKeyword: AEKeyword(keyAEPropData))?.enumCodeValue == OSType(keyAELaunchedAsLogInItem)
    }

    private func askToInstall() {
        let a = NSAlert(); a.messageText = "Move petStore to Applications first"
        a.informativeText = "Drag petStore onto the Applications folder, then open it from there. That way it can open by itself when your Mac starts."
        a.addButton(withTitle: "OK"); NSApp.activate(ignoringOtherApps: true); a.runModal(); NSApp.terminate(nil)
    }
    private func menu() -> NSMenu {
        let bar = NSMenu(), item = NSMenuItem(), m = NSMenu(); bar.addItem(item); item.submenu = m
        m.addItem(withTitle: "About petStore", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: ""); m.addItem(.separator())
        m.addItem(withTitle: "Quit petStore", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"); return bar
    }
}

let app = NSApplication.shared, delegate = App()
app.delegate = delegate; app.setActivationPolicy(.accessory); app.run()
