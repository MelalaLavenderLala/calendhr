// Calendhr — a cozy week calendar for after-school online classes.
// Build with ./build.sh (needs Xcode Command Line Tools: `xcode-select --install`). macOS 14+.

import SwiftUI
import AppKit
import UserNotifications
import UniformTypeIdentifiers
import WidgetKit
import CryptoKit

// MARK: - App

/// The app used to be called Homeroom. The first time Calendhr opens, it copies the old data folder
/// (classes, homework and sign-in) and settings over to the new names. They're copies, so the old
/// ones stay where they were as a backup, and nothing is copied twice.
enum RenameMigration {
    static func run() {
        let fm = FileManager.default
        let support = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let old = support.appendingPathComponent("Homeroom", isDirectory: true)
        let new = support.appendingPathComponent("Calendhr", isDirectory: true)
        if !fm.fileExists(atPath: new.path), fm.fileExists(atPath: old.path) {
            try? fm.copyItem(at: old, to: new)
        }
        let d = UserDefaults.standard
        guard !d.bool(forKey: "migratedFromHomeroom") else { return }
        for (k, v) in d.persistentDomain(forName: "local.homeroom.calendar") ?? [:] where d.object(forKey: k) == nil {
            d.set(v, forKey: k)
        }
        d.set(true, forKey: "migratedFromHomeroom")
    }
}

@main
struct CalendhrApp: App {
    init() { RenameMigration.run() }

    @StateObject private var model = AppModel()
    @AppStorage("showMenuBar") private var showMenuBar = true

    var body: some Scene {
        Window("Calendhr", id: "main") {
            MainView()
                .environmentObject(model)
                .frame(minWidth: 900, minHeight: 580)
        }
        .defaultSize(width: 1280, height: 840)
        .commands {
            CommandGroup(replacing: .newItem) {
                Button("New Class") { model.newClass() }.keyboardShortcut("n")
            }
            CommandGroup(replacing: .importExport) {
                Button("Export Backup…") { model.exportBackup() }
                Button("Import Backup…") { model.importBackup() }
                Divider()
                Button("Import Calendar…") { model.showingImport = true }
            }
            CommandMenu("Go") {
                Button("Today") { model.goToday() }.keyboardShortcut("t")
                Button("Previous Week") { model.shiftWeek(-1) }.keyboardShortcut("[")
                Button("Next Week") { model.shiftWeek(1) }.keyboardShortcut("]")
            }
            CommandGroup(after: .toolbar) {
                Toggle("Show Exact Times", isOn: $model.exactTimes).keyboardShortcut("e", modifiers: [.command, .shift])
                Divider()
                Button("Taller Hours") { model.zoom(1) }.keyboardShortcut("=").disabled(!model.canZoomIn)
                Button("Shorter Hours") { model.zoom(-1) }.keyboardShortcut("-").disabled(!model.canZoomOut)
                Button("Default Hour Height") { model.resetZoom() }.keyboardShortcut("0")
                Divider()
            }
        }

        Settings {
            SettingsView().environmentObject(model).appearance()
                .background(HideWindowTitle())
        }

        MenuBarExtra("Calendhr", systemImage: "graduationcap", isInserted: $showMenuBar) {
            MenuBarView().environmentObject(model).appearance()
        }
        .menuBarExtraStyle(.window)
    }
}

// MARK: - Theme
//
// Paper and ink rather than white and black: a cream page, a slightly deeper beige sidebar,
// warm brown text, and muted class colors that sit on the page like highlighter, not neon.

extension NSColor {
    convenience init(hex: UInt32) {
        self.init(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
                  blue: CGFloat(hex & 0xFF) / 255, alpha: 1)
    }
    func mixed(_ fraction: CGFloat, with other: NSColor) -> NSColor { blended(withFraction: fraction, of: other) ?? self }
}

extension Color {
    init(hex: UInt32) { self.init(nsColor: NSColor(hex: hex)) }
    init(light: UInt32, dark: UInt32) { self.init(light: NSColor(hex: light), dark: NSColor(hex: dark)) }
    init(light: NSColor, dark: NSColor) {
        self.init(nsColor: NSColor(name: nil) { ap in
            ap.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? dark : light
        })
    }
}

/// A theme is a whole look, not just colors: its own fonts, corner shapes, button style and a few
/// touches of its own (ruled notebook lines, typewriter labels…). Colors are page, sidebar, today, lines,
/// ink (three strengths), accent and accent-on-ink, in a light and a dark version. Same as the website.
struct ThemeSpec {
    enum Look { case paper, notebook, typewriter, studio, library }
    let id: String
    let name: String
    let look: Look
    /// Font family for headings (nil = the Mac's rounded system face, SF Rounded) and for everything else (nil = San Francisco).
    let display: String?
    let body: String?
    /// Corners are multiplied by this: 0 is square, 1 is the usual soft rounding.
    let corners: CGFloat
    let light: [UInt32]
    let dark: [UInt32]
}

enum Theme {
    static let themes: [ThemeSpec] = [
        ThemeSpec(id: "paper", name: "Paper", look: .paper, display: nil, body: nil, corners: 1,
                  light: [0xF8FAFB, 0xEEF2F4, 0xEDF6F2, 0xDFE5E9, 0x1C2428, 0x64707A, 0xA3AEB6, 0x23866A, 0xA6DCCB],
                  dark: [0x14181B, 0x101315, 0x17221F, 0x242B30, 0xE5EAEC, 0x8E99A1, 0x56616A, 0x4FC09A, 0x1C6A53]),
        ThemeSpec(id: "notebook", name: "Notebook", look: .notebook, display: "Noteworthy", body: "Avenir Next", corners: 0.5,
                  light: [0xFDFBF5, 0xF6F2E6, 0xF8F3E6, 0xE4E0D2, 0x26314A, 0x6E7690, 0xA9AEBE, 0x3C6DB4, 0xBCD1F0],
                  dark: [0x1E2622, 0x19201C, 0x232C27, 0x2E3832, 0xE9EEE6, 0x9DA89F, 0x5F6B63, 0x8FB8E8, 0x2F5C94]),
        ThemeSpec(id: "typewriter", name: "Typewriter", look: .typewriter, display: "American Typewriter", body: "American Typewriter", corners: 0,
                  light: [0xF3F0E8, 0xE9E5DA, 0xEEEADF, 0xD8D2C4, 0x1F1D1A, 0x6D675E, 0xA8A196, 0xC2392C, 0xF2B3AB],
                  dark: [0x171615, 0x121110, 0x1D1B19, 0x2C2925, 0xECE6DA, 0x9A9387, 0x625C53, 0xE8685B, 0x8E2A20]),
        ThemeSpec(id: "studio", name: "Studio", look: .studio, display: "Avenir Next", body: "Avenir Next", corners: 1.7,
                  light: [0xF7F7FA, 0xEEEEF4, 0xF1F0F8, 0xE2E1EA, 0x22212C, 0x74727F, 0xAEACB8, 0x6E5BD0, 0xCEC6F2],
                  dark: [0x16151C, 0x121117, 0x1C1B24, 0x282633, 0xE9E8F0, 0x9897A6, 0x5D5B6A, 0xA596F0, 0x4E3EAE]),
        ThemeSpec(id: "library", name: "Library", look: .library, display: "Baskerville", body: "Iowan Old Style", corners: 0.4,
                  light: [0xF7F1E6, 0xEDE4D3, 0xF2EADB, 0xE2D6C1, 0x36291F, 0x85735F, 0xB9A891, 0x9C3D33, 0xE7B3A9],
                  dark: [0x1F1914, 0x1A1511, 0x261F18, 0x33291F, 0xEDE1CF, 0xA59580, 0x6B5D4C, 0xD07A6C, 0x8A3028]),
    ]
    static var current: ThemeSpec {
        let id = UserDefaults.standard.string(forKey: "theme") ?? "paper"
        return themes.first { $0.id == id } ?? themes[0]
    }
    /// The theme color from the wheel tints the whole theme: page, sidebar, lines, text and buttons, each a
    /// soft mix of your color into the right light or dark base. The theme's fonts and shapes stay. Same as the website.
    static func tinted(_ c: UInt32, dark: Bool) -> [UInt32] {
        func m(_ b: UInt32, _ f: CGFloat) -> UInt32 {
            let x = NSColor(hex: c).mixed(f, with: NSColor(hex: b)).usingColorSpace(.sRGB) ?? .gray
            func q(_ v: CGFloat) -> UInt32 { UInt32((max(0, min(1, v)) * 255).rounded()) }
            return q(x.redComponent) << 16 | q(x.greenComponent) << 8 | q(x.blueComponent)
        }
        return dark
            ? [m(0x161616, 0.9), m(0x111111, 0.9), m(0x1C1C1C, 0.86), m(0x262626, 0.84),
               m(0xF0F0F0, 0.88), m(0x999999, 0.84), m(0x5A5A5A, 0.84), m(0xFFFFFF, 0.2), m(0x000000, 0.35)]
            : [m(0xFFFFFF, 0.94), m(0xFFFFFF, 0.87), m(0xFFFFFF, 0.9), m(0xDDDDDD, 0.8),
               m(0x1A1A1A, 0.82), m(0x777777, 0.8), m(0xB0B0B0, 0.8), c, m(0xFFFFFF, 0.6)]
    }
    static func colors(dark: Bool) -> [UInt32] {
        if let a = customAccent { return tinted(a, dark: dark) }
        return dark ? current.dark : current.light
    }
    private static func c(_ i: Int) -> Color { Color(light: colors(dark: false)[i], dark: colors(dark: true)[i]) }
    private static var paperLight: UInt32 { colors(dark: false)[0] }
    private static var paperDark: UInt32 { colors(dark: true)[0] }

    static var paper: Color { c(0) }
    static var sidebar: Color { c(1) }
    static var todayTint: Color { c(2) }
    static var line: Color { c(3) }
    static var ink: Color { c(4) }
    static var inkSoft: Color { c(5) }
    static var inkFaint: Color { c(6) }
    /// Your own accent from the color wheel ("#RRGGBB"), or nil for the theme's.
    static var customAccent: UInt32? {
        let s = UserDefaults.standard.string(forKey: "accentHex") ?? ""
        guard s.count == 7, s.hasPrefix("#"), let v = UInt32(s.dropFirst(), radix: 16) else { return nil }
        return v
    }
    static var accent: Color { c(7) }
    static var accentOnInk: Color { c(8) }
    /// Warnings (overlaps, homework that's due or late): a brick red in every theme, so they never look
    /// like the theme's green, blue or purple accent. Same as the website's --alert.
    static var alert: Color { Color(light: 0xC2452D, dark: 0xF07A62) }
    /// Dark or white text, whichever reads better on a filled color (WCAG contrast).
    static func onColor(_ c: Color) -> Color {
        guard let n = NSColor(c).usingColorSpace(.sRGB) else { return .white }
        func lin(_ v: CGFloat) -> CGFloat { v <= 0.03928 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
        let l = 0.2126 * lin(n.redComponent) + 0.7152 * lin(n.greenComponent) + 0.0722 * lin(n.blueComponent)
        return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? .white : Color(red: 0.114, green: 0.102, blue: 0.09)
    }
    static var look: ThemeSpec.Look { current.look }

    private static func has(_ family: String) -> Bool { NSFont(name: family, size: 12) != nil || NSFontManager.shared.availableMembers(ofFontFamily: family) != nil }
    /// Headings: the theme's display face, or SF Rounded.
    static func display(_ size: CGFloat, _ weight: Font.Weight = .semibold) -> Font {
        let t = current
        if let f = t.display, has(f) {
            // Studio headings are heavy; Typewriter's are set lighter, like struck keys.
            let w: Font.Weight = t.look == .studio ? .heavy : t.look == .typewriter ? .medium : weight
            return .custom(f, size: size * (t.look == .notebook ? 1.08 : 1)).weight(w)
        }
        return .system(size: size, weight: weight, design: .rounded)
    }
    /// Everything else: the theme's text face, or San Francisco.
    static func body(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        let t = current
        if let f = t.body, has(f) {
            // Avenir runs light, so nudge regular text up a step.
            let w: Font.Weight = f == "Avenir Next" && weight == .regular ? .medium : weight
            return .custom(f, size: size).weight(w)
        }
        return .system(size: size, weight: weight)
    }
    /// Corner radius for this theme.
    static func r(_ base: CGFloat) -> CGFloat { base * current.corners }

    static let palette: [(name: String, hex: UInt32)] = [
        ("Clay", 0xC9805F), ("Honey", 0xCB9D45), ("Sage", 0x7C9E78), ("Moss", 0x939B5A),
        ("Lake", 0x6B90B1), ("Plum", 0x9A7BA4), ("Rose", 0xC98894), ("Stone", 0x8D8984),
    ]
    static func index(_ i: Int) -> Int { ((i % palette.count) + palette.count) % palette.count }
    /// A class color is a palette slot (0–7) or, from the color wheel, any color: stored in the same number
    /// as custom + 0xRRGGBB, so the saved file and sync stay the same shape. Same as the website.
    static let custom = 0x1000000
    static func isCustom(_ i: Int) -> Bool { i >= custom && i < custom * 2 }
    static func hex(_ i: Int) -> UInt32 { isCustom(i) ? UInt32(i - custom) : palette[index(i)].hex }
    static func color(_ i: Int) -> Color { Color(hex: hex(i)) }

    /// The block's fill: the class color mixed into the paper, solid (no see-through layering).
    static func fill(_ i: Int, strong: Bool = false) -> Color {
        let c = NSColor(hex: hex(i))
        return Color(light: c.mixed(strong ? 0.70 : 0.78, with: NSColor(hex: paperLight)),
                     dark: c.mixed(strong ? 0.58 : 0.68, with: NSColor(hex: paperDark)))
    }
    /// Text on a block: a deeper shade of the class's own color, so blocks read as one piece.
    static func ink(_ i: Int) -> Color {
        let c = NSColor(hex: hex(i))
        return Color(light: c.mixed(0.55, with: NSColor(hex: 0x2A231E)),
                     dark: c.mixed(0.55, with: NSColor(hex: 0xF6EFE6)))
    }

    static let serif = Font.Design.serif
}

/// Applies the Appearance setting (Paper, Evening or the system's).
struct AppearanceModifier: ViewModifier {
    @AppStorage("appearance") private var appearance = "light"
    @AppStorage("theme") private var theme = "paper"
    @AppStorage("accentHex") private var accentHex = ""
    func body(content: Content) -> some View {
        // Set on the whole app (not per view), so every open window, popover and the menu bar switch together,
        // including back to the Mac's own setting, which a per-view color scheme doesn't always pick up.
        // A new theme redraws everything, so every color picks it up.
        content
            .id(theme + accentHex)
            .onAppear { AppearanceModifier.apply(appearance) }
            .onChange(of: appearance) { _, new in AppearanceModifier.apply(new) }
    }
    static func apply(_ value: String) {
        NSApp.appearance = value == "light" ? NSAppearance(named: .aqua)
            : value == "dark" ? NSAppearance(named: .darkAqua) : nil
    }
}
extension View {
    func appearance() -> some View { modifier(AppearanceModifier()) }
}

/// Small icon and text buttons: they take the accent color with a soft highlight behind them on hover,
/// and darken a little while pressed, so it's clear what the pointer is over.
struct HoverButtonStyle: ButtonStyle {
    var base: Color = Theme.inkSoft
    var hover: Color = Theme.accent
    var padH: CGFloat = 5
    var padV: CGFloat = 3
    func makeBody(configuration: Configuration) -> some View {
        HoverButtonBody(configuration: configuration, style: self)
    }
}
private struct HoverButtonBody: View {
    let configuration: ButtonStyle.Configuration
    let style: HoverButtonStyle
    @State private var hovering = false
    @Environment(\.isEnabled) private var enabled
    var body: some View {
        let on = hovering && enabled
        configuration.label
            .foregroundStyle(on ? style.hover : style.base)
            .padding(.horizontal, style.padH).padding(.vertical, style.padV)
            .background(RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous)
                .fill(style.hover.opacity(configuration.isPressed && enabled ? 0.22 : on ? 0.13 : 0)))
            .contentShape(RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous))
            .opacity(enabled ? 1 : 0.45)
            .onHover { hovering = $0 }
            .animation(.easeOut(duration: 0.12), value: on)
    }
}

/// Regular buttons (Save, Cancel, Join…). Primary ones are filled with the accent or the class color;
/// secondary ones are a quiet outline. On hover they brighten and rise a touch, and they press in when clicked.
struct CozyButtonStyle: ButtonStyle {
    enum Kind { case primary, secondary }
    var kind: Kind = .secondary
    var color: Color = Theme.accent
    var small = false
    func makeBody(configuration: Configuration) -> some View {
        CozyButtonBody(configuration: configuration, style: self)
    }
}
private struct CozyButtonBody: View {
    let configuration: ButtonStyle.Configuration
    let style: CozyButtonStyle
    @State private var hovering = false
    @Environment(\.isEnabled) private var enabled
    var body: some View {
        let on = hovering && enabled
        let pressed = configuration.isPressed && enabled
        let primary = style.kind == .primary
        let look = Theme.look
        let shape = RoundedRectangle(cornerRadius: look == .studio ? 100 : Theme.r(style.small ? 6 : 7), style: .continuous)
        // Typewriter buttons are inked boxes with a hard shadow; Notebook ones are drawn in pen.
        let inked = look == .typewriter || look == .notebook
        configuration.label
            .font(Theme.body(style.small ? 12 : 13, primary ? .semibold : .medium))
            .foregroundStyle(primary ? Theme.onColor(style.color) : (on ? style.color : Theme.ink))
            .padding(.horizontal, style.small ? 10 : 14)
            .padding(.vertical, style.small ? 4 : 6)
            .background {
                if primary {
                    shape.fill(style.color)
                        .overlay(shape.fill(Color.white.opacity(on && !pressed ? 0.22 : 0)))
                        .overlay(shape.strokeBorder(Color.white.opacity(on && !pressed ? 0.35 : 0), lineWidth: 1))
                        .overlay(shape.fill(Color.black.opacity(pressed ? 0.12 : 0)))
                } else {
                    shape.fill(look == .typewriter ? Theme.paper : Color.clear)
                        .overlay(shape.fill(on ? style.color.opacity(pressed ? 0.2 : 0.11) : Theme.ink.opacity(inked ? 0.02 : 0.06)))
                        .overlay(shape.strokeBorder(on ? style.color.opacity(0.45) : inked ? Theme.ink.opacity(0.75) : Theme.line,
                                                    lineWidth: inked ? 1.3 : 1))
                }
            }
            .contentShape(shape)
            .background {
                if look == .typewriter { shape.fill(Theme.ink).offset(x: pressed ? 0 : on ? 3 : 2, y: pressed ? 0 : on ? 3 : 2) }
            }
            .offset(x: look == .typewriter && pressed ? 2 : 0, y: look == .typewriter && pressed ? 2 : 0)
            .shadow(color: .black.opacity(look != .typewriter && on && !pressed ? (primary ? 0.28 : 0.12) : 0), radius: 6, y: 3)
            .scaleEffect(look == .typewriter ? 1 : pressed ? 0.96 : on ? 1.04 : 1)
            .opacity(enabled ? 1 : 0.45)
            .onHover { hovering = $0 }
            .animation(.easeOut(duration: 0.12), value: on)
            .animation(.easeOut(duration: 0.08), value: pressed)
    }
}

/// Hides a window's title text (the Settings page draws its own heading) so nothing sits on the title bar edge.
struct HideWindowTitle: NSViewRepresentable {
    func makeNSView(context: Context) -> NSView {
        let v = NSView()
        DispatchQueue.main.async {
            guard let w = v.window else { return }
            w.titleVisibility = .hidden
            w.titlebarAppearsTransparent = true
            // Let the page's own colors run up under the title bar, so there's no separate strip.
            w.styleMask.insert(.fullSizeContentView)
        }
        return v
    }
    func updateNSView(_ nsView: NSView, context: Context) {}
}

struct SectionLabel: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        switch Theme.look {
        case .notebook:
            Text(text).font(Theme.display(14, .bold)).foregroundStyle(Theme.accent)
        case .typewriter:
            Text(text.uppercased()).font(Theme.body(10.5, .semibold)).tracking(1.6).foregroundStyle(Theme.inkSoft)
        case .studio:
            Text(text.uppercased()).font(Theme.body(10.5, .bold)).tracking(1).foregroundStyle(Theme.inkSoft)
        case .library:
            Text(text).font(Theme.display(13.5, .semibold)).italic().foregroundStyle(Theme.inkSoft)
        case .paper:
            Text(text).font(Theme.body(12, .semibold)).foregroundStyle(Theme.inkSoft)
        }
    }
}

/// How tall an hour is, in steps the zoom buttons move through.
let hourHeightSteps: [CGFloat] = [40, 48, 56, 68, 84, 104, 128]
let defaultHourHeight: CGFloat = 56
/// A short class is drawn at least this tall so its name stays readable (Exact Times adds a bracket for the real length).
let minReadableHeight: CGFloat = 44
let gutterWidth: CGFloat = 64
/// Settings read straight from the defaults (changed in Settings, used on the next drag or click).
var snapMinutes: Int {
    let v = UserDefaults.standard.integer(forKey: "snapMinutes")
    return [5, 10, 15, 30].contains(v) ? v : 15
}
var newClassMinutes: Int {
    let v = UserDefaults.standard.integer(forKey: "newClassMinutes")
    return v >= 15 ? v : 60
}

func snap(_ m: Int) -> Int { Int((Double(m) / Double(snapMinutes)).rounded()) * snapMinutes }

// MARK: - Dates and times

enum Day {
    static let cal = Calendar.current
    private static let fmt: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()
    static func key(_ d: Date) -> String { fmt.string(from: d) }
    static func date(_ k: String) -> Date { fmt.date(from: k).map { cal.startOfDay(for: $0) } ?? cal.startOfDay(for: Date()) }
    static func weekday(_ k: String) -> Int { cal.component(.weekday, from: date(k)) }  // 1 = Sunday
    static func add(_ k: String, _ days: Int) -> String { key(cal.date(byAdding: .day, value: days, to: date(k))!) }
    static func at(_ k: String, minutes m: Int) -> Date {
        cal.date(byAdding: .day, value: m / 1440,
                 to: cal.date(bySettingHour: (m % 1440) / 60, minute: m % 60, second: 0, of: date(k))!)!
    }
    static var weekStartsMonday: Bool { UserDefaults.standard.bool(forKey: "weekStartsMonday") }
    static func startOfWeek(_ d: Date) -> Date {
        let sod = cal.startOfDay(for: d)
        let wd = cal.component(.weekday, from: sod)
        let back = weekStartsMonday ? (wd + 5) % 7 : wd - 1
        return cal.date(byAdding: .day, value: -back, to: sod)!
    }
    static var weekdayOrder: [Int] { weekStartsMonday ? [2, 3, 4, 5, 6, 7, 1] : [1, 2, 3, 4, 5, 6, 7] }
}

func clockString(_ m: Int) -> String {
    Calendar.current.date(bySettingHour: (m / 60) % 24, minute: m % 60, second: 0, of: Date())!
        .formatted(date: .omitted, time: .shortened)
}
func rangeString(_ s: Int, _ e: Int) -> String { "\(clockString(s)) – \(clockString(e))" }
func durationString(_ m: Int) -> String {
    let h = m / 60, r = m % 60
    if h == 0 { return "\(r) min" }
    return r == 0 ? "\(h) hr" : "\(h) hr \(r) min"
}
func hourLabel(_ h: Int) -> String {
    if h == 12 { return "Noon" }
    return Calendar.current.date(bySettingHour: h, minute: 0, second: 0, of: Date())!.formatted(.dateTime.hour())
}
func shortDay(_ k: String) -> String { Day.date(k).formatted(.dateTime.weekday(.abbreviated).month(.abbreviated).day()) }
func joinedList(_ items: [String]) -> String {
    guard items.count > 1 else { return items.first ?? "" }
    return items.dropLast().joined(separator: ", ") + " & " + items.last!
}
func spelledCount(_ n: Int) -> String {
    let words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"]
    return n < words.count ? words[n] : "\(n)"
}

// MARK: - Data

struct ClassLink: Codable, Hashable, Identifiable {
    var id = UUID()
    var label = ""
    var url = ""

    var host: String { URL(string: url)?.host?.replacingOccurrences(of: "www.", with: "") ?? url }
    var title: String { label.isEmpty ? host : label }
    var isVideo: Bool { ["zoom", "meet.google", "teams", "webex", "whereby"].contains { url.lowercased().contains($0) } }
    func open() { if let u = URL(string: url) { NSWorkspace.shared.open(u) } }
    func copy() { NSPasteboard.general.clearContents(); NSPasteboard.general.setString(url, forType: .string) }
}

struct ClassEvent: Codable, Hashable, Identifiable {
    var id = UUID()
    var name: String
    var topic = ""
    var colorIndex = 0
    var date: String              // the day, or the first day of a weekly class (yyyy-MM-dd)
    var start: Int                // minutes after midnight
    var end: Int
    var repeatsWeekly = false
    var weekdays: [Int] = []      // 1 = Sunday … 7 = Saturday
    var until: String?
    var exceptions: [String] = [] // weekly days that were removed or moved
    var links: [ClassLink] = []
    var notes = ""
    /// How long the block is drawn, when it was made taller than the class without changing its time.
    var boxMinutes: Int?

    var key: String { name.trimmingCharacters(in: .whitespaces).lowercased() }
    var color: Color { Theme.color(colorIndex) }

    func occurs(on k: String) -> Bool {
        guard repeatsWeekly else { return date == k }
        return k >= date && (until.map { k <= $0 } ?? true)
            && weekdays.contains(Day.weekday(k)) && !exceptions.contains(k)
    }

    var dayNames: [String] {
        Day.weekdayOrder.filter { weekdays.contains($0) }.map { Calendar.current.shortWeekdaySymbols[$0 - 1] }
    }

    var repeatText: String {
        var s = "Every " + joinedList(dayNames)
        if let u = until { s += " until " + Day.date(u).formatted(.dateTime.month(.abbreviated).day()) }
        return s
    }
}

struct Occurrence: Identifiable, Equatable {
    let event: ClassEvent
    let day: String
    // One-off classes keep the same identity when moved, so they glide to their new place.
    var id: String { event.repeatsWeekly ? "\(event.id.uuidString)|\(day)" : event.id.uuidString }
    var start: Int { event.start }
    var end: Int { event.end }
    var startDate: Date { Day.at(day, minutes: start) }
    var endDate: Date { Day.at(day, minutes: end) }
}

/// One block on the grid: a class, or the part of a late class that runs on past midnight.
struct Placed: Identifiable {
    let occ: Occurrence
    let dayIndex: Int
    let col: Int
    let cols: Int
    let top: Int          // minutes into this column's day
    let bottom: Int
    let continuation: Bool
    let overlaps: Bool
    var id: String { continuation ? occ.id + "|after-midnight" : occ.id }
}

struct OverlapRange {
    let day: Int
    let from: Int
    let to: Int
}

struct WeekLayout {
    var placed: [Placed] = []
    var overlaps: [OverlapRange] = []
}

struct ClassSummary: Identifiable {
    let id: String
    let name: String
    let colorIndex: Int
    let schedule: String
    let links: [ClassLink]
}

struct Draft: Identifiable {
    let id = UUID()
    var editingID: UUID?
    var isSeries = false
    var name = ""
    var topic = ""
    var colorIndex = 0
    var colorTouched = false
    var day = Date()
    var start = 15 * 60
    var end = 16 * 60
    var repeats = false
    var weekdays: Set<Int> = []
    var hasEnd = false
    var until = Date()
    var links: [ClassLink] = [ClassLink()]
    var notes = ""
}

struct Toast: Identifiable, Equatable {
    let id = UUID()
    let text: String
    let undoable: Bool
}

struct ScrollRequest: Equatable {
    let id = UUID()
    let hour: Int
}

struct Upcoming: Identifiable {
    let occ: Occurrence
    var id: String { occ.id + occ.day }
    var start: Date { occ.startDate }
    var end: Date { occ.endDate }
}

/// Something due for a class. Same fields as the web version.
struct Homework: Codable, Hashable, Identifiable {
    var id = UUID()
    var title: String
    var classKey = ""       // the class it's for (its name, lowercased); empty when it isn't for one class
    var due: String         // yyyy-MM-dd
    var done = false

    init(title: String, classKey: String = "", due: String, done: Bool = false) {
        self.title = title; self.classKey = classKey; self.due = due; self.done = done
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = (try? c.decode(UUID.self, forKey: .id)) ?? UUID()
        title = (try? c.decode(String.self, forKey: .title)) ?? ""
        classKey = (try? c.decode(String.self, forKey: .classKey)) ?? ""
        due = (try? c.decode(String.self, forKey: .due)) ?? Day.key(Date())
        done = (try? c.decode(Bool.self, forKey: .done)) ?? false
    }
}

private struct SaveFile: Codable {
    var version = 1
    var events: [ClassEvent]
    var homework: [Homework]? = nil
    /// Only in the copy kept in your account: the settings that follow you between the Mac and the web.
    var settings: SyncedSettings? = nil
}

/// Settings that are the same everywhere you sign in. Reminders, the menu bar icon and the sidebar stay
/// per device (they depend on that device's notifications and screen). Same names as the web version.
struct SyncedSettings: Codable, Equatable {
    var appearance: String?
    var theme: String?
    var accent: String?
    var weekStartsMonday: Bool?
    var hourHeight: Double?
    var exactTimes: Bool?
    var newClassMinutes: Int?
    var dimPast: Bool?
    var resizeChangesTime: Bool?
    var snapMinutes: Int?
    var hidden: [String]?

    @MainActor static func current(_ model: AppModel) -> SyncedSettings {
        let d = UserDefaults.standard
        func flag(_ k: String, _ fallback: Bool) -> Bool { d.object(forKey: k) == nil ? fallback : d.bool(forKey: k) }
        return SyncedSettings(
            appearance: d.string(forKey: "appearance") ?? "light",
            theme: d.string(forKey: "theme") ?? "paper",
            accent: d.string(forKey: "accentHex") ?? "",
            weekStartsMonday: d.bool(forKey: "weekStartsMonday"),
            hourHeight: Double(model.hourHeight),
            exactTimes: model.exactTimes,
            newClassMinutes: d.integer(forKey: "newClassMinutes") > 0 ? d.integer(forKey: "newClassMinutes") : 60,
            dimPast: flag("dimPast", true),
            resizeChangesTime: flag("resizeChangesTime", true),
            snapMinutes: d.integer(forKey: "snapMinutes") > 0 ? d.integer(forKey: "snapMinutes") : 15,
            hidden: model.hidden.sorted())
    }
}

enum Scope { case one, all }

// MARK: - Model

@MainActor
final class AppModel: ObservableObject {
    @Published var events: [ClassEvent] = [] {
        didSet {
            guard loaded else { return }
            save(); scheduleReminders()
            if !applyingRemote { CloudSync.shared.localChanged() }
        }
    }
    @Published var homework: [Homework] = [] {
        didSet {
            guard loaded else { return }
            save()
            if !applyingRemote { CloudSync.shared.localChanged() }
        }
    }
    /// Starting-soon banners you closed, so they stay closed.
    @Published var dismissedBanners: Set<String> = []
    @Published var importPreview: ImportPreview?
    @Published var showingImport = false
    @Published var hidden: Set<String> = [] {
        didSet { UserDefaults.standard.set(Array(hidden), forKey: "hiddenClasses") }
    }
    @Published var weekStart: Date = Day.startOfWeek(Date())
    @Published var focusDate = Date()
    @Published var draft: Draft?
    @Published var popoverID: String?
    /// When a class's details last closed by a click outside them, so that click doesn't also start a new class.
    var popoverClosedAt = Date.distantPast
    /// Which class's details closed last, so a click on that same class leaves them closed.
    var popoverClosedID: String?
    @Published var toast: Toast?
    @Published var scrollRequest = ScrollRequest(hour: 14)
    @Published var hourHeight: CGFloat = defaultHourHeight {
        didSet { UserDefaults.standard.set(Double(hourHeight), forKey: "hourHeight") }
    }
    @Published var exactTimes = false {
        didSet { UserDefaults.standard.set(exactTimes, forKey: "exactTimes") }
    }
    weak var undoManager: UndoManager?

    private var loaded = false
    private(set) var applyingRemote = false
    private var timer: Timer?
    let fileURL: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Calendhr", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("classes.json")
    }()

    init() {
        UserDefaults.standard.register(defaults: ["reminderMinutes": 5, "showMenuBar": true, "appearance": "light"])
        if let data = try? Data(contentsOf: fileURL), let file = try? JSONDecoder().decode(SaveFile.self, from: data) {
            events = file.events
            homework = file.homework ?? []
        }
        hidden = Set(UserDefaults.standard.stringArray(forKey: "hiddenClasses") ?? [])
        let savedHeight = UserDefaults.standard.double(forKey: "hourHeight")
        if savedHeight > 0 { hourHeight = CGFloat(savedHeight) }
        exactTimes = UserDefaults.standard.bool(forKey: "exactTimes")
        loaded = true
        Reminders.shared.setup()
        scheduleReminders()
        scrollRequest = ScrollRequest(hour: firstHourThisWeek())
        // Keep reminders a few weeks ahead while the app runs.
        timer = Timer.scheduledTimer(withTimeInterval: 3600, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.scheduleReminders() }
        }
        CloudSync.shared.start(model: self)
    }

    /// Classes that came from your account (changed in the web version or on another Mac).
    func applyRemote(_ remote: [ClassEvent], homework hw: [Homework]? = nil) {
        let newHomework = hw ?? homework
        guard remote != events || newHomework != homework else { return }
        applyingRemote = true
        withAnimation(.snappy) {
            if remote != events { events = remote }
            if newHomework != homework { homework = newHomework }
        }
        applyingRemote = false
        // Undo would otherwise step back over changes made somewhere else.
        undoManager?.removeAllActions()
    }

    /// Settings that came from your account. Unknown or odd values are skipped.
    func applyRemoteSettings(_ s: SyncedSettings) {
        applyingRemote = true
        defer { applyingRemote = false }
        let d = UserDefaults.standard
        if let v = s.appearance, ["light", "dark", "system"].contains(v) { d.set(v, forKey: "appearance") }
        if let v = s.theme, Theme.themes.contains(where: { $0.id == v }), v != d.string(forKey: "theme") { d.set(v, forKey: "theme") }
        if let v = s.accent, v.isEmpty || (v.count == 7 && v.hasPrefix("#") && UInt32(v.dropFirst(), radix: 16) != nil),
           v != (d.string(forKey: "accentHex") ?? "") { d.set(v.uppercased(), forKey: "accentHex") }
        if let v = s.weekStartsMonday, v != Day.weekStartsMonday { d.set(v, forKey: "weekStartsMonday"); realignWeek() }
        if let v = s.hourHeight, let step = hourHeightSteps.first(where: { abs($0 - CGFloat(v)) < 0.5 }), step != hourHeight {
            withAnimation(.snappy) { hourHeight = step }
        }
        if let v = s.exactTimes, v != exactTimes { withAnimation(.snappy) { exactTimes = v } }
        if let v = s.newClassMinutes, [30, 45, 60, 90, 120].contains(v) { d.set(v, forKey: "newClassMinutes") }
        if let v = s.dimPast { d.set(v, forKey: "dimPast") }
        if let v = s.resizeChangesTime { d.set(v, forKey: "resizeChangesTime") }
        if let v = s.snapMinutes, [5, 10, 15, 30].contains(v) { d.set(v, forKey: "snapMinutes") }
        if let v = s.hidden, Set(v) != hidden { hidden = Set(v) }
    }

    /// When this Mac last saved the classes file.
    var savedAt: Date? {
        (try? FileManager.default.attributesOfItem(atPath: fileURL.path))?[.modificationDate] as? Date
    }

    // MARK: Saving

    private func save() {
        do {
            let data = try JSONEncoder().encode(SaveFile(events: events, homework: homework))
            try data.write(to: fileURL, options: .atomic)
            WidgetCenter.shared.reloadAllTimelines()
        } catch {
            showToast("Couldn't save your classes: \(error.localizedDescription)", undoable: false)
        }
    }

    /// Every change goes through here, so ⌘Z (and the Undo button in the toast) can take it back.
    func change(_ action: String, _ body: (inout [ClassEvent]) -> Void) {
        let before = events
        body(&events)
        registerUndo(before: before, action: action)
    }

    private func registerUndo(before: [ClassEvent], action: String) {
        guard let um = undoManager else { return }
        um.registerUndo(withTarget: self) { model in
            let current = model.events
            withAnimation(.snappy) { model.events = before }
            model.registerUndo(before: current, action: action)
        }
        um.setActionName(action)
    }

    func showToast(_ text: String, undoable: Bool = true) {
        let t = Toast(text: text, undoable: undoable)
        withAnimation(.snappy) { toast = t }
        Task {
            try? await Task.sleep(for: .seconds(5))
            if toast?.id == t.id { withAnimation(.easeOut) { toast = nil } }
        }
    }

    // MARK: Week navigation

    var weekDays: [String] { (0..<7).map { Day.key(Day.cal.date(byAdding: .day, value: $0, to: weekStart)!) } }
    var isCurrentWeek: Bool { weekStart == Day.startOfWeek(Date()) }

    /// The month name(s) and the year, shown separately so the month can lead.
    var weekTitle: (main: String, year: String) {
        let end = Day.cal.date(byAdding: .day, value: 6, to: weekStart)!
        let year = end.formatted(.dateTime.year())
        if Day.cal.isDate(weekStart, equalTo: end, toGranularity: .month) {
            return (weekStart.formatted(.dateTime.month(.wide)), year)
        }
        return ("\(weekStart.formatted(.dateTime.month(.abbreviated))) – \(end.formatted(.dateTime.month(.abbreviated)))", year)
    }

    func goToday() { jump(to: Date()) }
    func shiftWeek(_ n: Int) {
        popoverID = nil
        withAnimation(.snappy) {
            weekStart = Day.cal.date(byAdding: .day, value: 7 * n, to: weekStart)!
            focusDate = Day.cal.date(byAdding: .day, value: 7 * n, to: focusDate)!
        }
    }
    func jump(to d: Date) {
        popoverID = nil
        focusDate = d
        let ws = Day.startOfWeek(d)
        if ws != weekStart { withAnimation(.snappy) { weekStart = ws } }
    }
    func realignWeek() { weekStart = Day.startOfWeek(focusDate) }

    /// Makes hours taller (1) or shorter (-1), one step at a time.
    func zoom(_ direction: Int) {
        guard direction != 0 else { return }
        let i = hourHeightSteps.firstIndex { $0 >= hourHeight - 0.5 } ?? 2
        let next = min(max(i + direction, 0), hourHeightSteps.count - 1)
        withAnimation(.snappy) { hourHeight = hourHeightSteps[next] }
    }
    var canZoomIn: Bool { hourHeight < hourHeightSteps.last! - 0.5 }
    var canZoomOut: Bool { hourHeight > hourHeightSteps.first! + 0.5 }
    func resetZoom() { withAnimation(.snappy) { hourHeight = defaultHourHeight } }

    func firstHourThisWeek() -> Int {
        let starts = weekDays.flatMap { occurrences(on: $0) }.map(\.start)
        guard let first = starts.min() else { return 13 }
        return max(0, min(first / 60 - 1, 16))
    }

    /// Opens a class's details, switching weeks if needed.
    func reveal(_ o: Occurrence) {
        jump(to: Day.date(o.day))
        scrollRequest = ScrollRequest(hour: max(0, o.start / 60 - 1))
        Task {
            try? await Task.sleep(for: .milliseconds(350))
            popoverID = o.id
        }
    }

    /// The class's next meeting from now, or its latest one if it has none ahead.
    func nearestOccurrence(ofClass key: String) -> Occurrence? {
        let list = events.filter { $0.key == key }
        guard !list.isEmpty else { return nil }
        let now = Date(), today = Day.key(now)
        let nowMin = Day.cal.component(.hour, from: now) * 60 + Day.cal.component(.minute, from: now)
        for i in 0..<800 {
            let k = Day.add(today, i)
            let occs = list.filter { $0.occurs(on: k) }.map { Occurrence(event: $0, day: k) }.sorted { $0.start < $1.start }
            if let o = occs.first(where: { i > 0 || $0.end > nowMin }) { return o }
        }
        for i in 1..<800 {
            let k = Day.add(today, -i)
            if let o = list.filter({ $0.occurs(on: k) }).map({ Occurrence(event: $0, day: k) }).max(by: { $0.start < $1.start }) { return o }
        }
        return nil
    }

    /// Shows a class on the calendar at its next meeting and opens its details.
    func jumpTo(classKey key: String) {
        if hidden.contains(key) { hidden.remove(key) }
        guard let o = nearestOccurrence(ofClass: key) else { return }
        reveal(o)
    }

    // MARK: Queries

    func occurrences(on k: String, includeHidden: Bool = false) -> [Occurrence] {
        events.filter { (includeHidden || !hidden.contains($0.key)) && $0.occurs(on: k) }
            .map { Occurrence(event: $0, day: k) }
            .sorted { $0.start < $1.start }
    }

    /// Lays out the week. A class that runs past midnight continues at the top of the next day.
    /// Overlaps are found from the real times; side-by-side columns use the drawn size
    /// (`minMinutes` keeps short classes tall enough to read), so blocks never cover each other.
    func layout(for days: [String], minMinutes: Int, useBoxes: Bool) -> WeekLayout {
        struct Piece { let occ: Occurrence; let top: Int; let bottom: Int; let cont: Bool; var visualBottom: Int }
        var result = WeekLayout()
        for (i, k) in days.enumerated() {
            var pieces = occurrences(on: k).map {
                Piece(occ: $0, top: $0.start, bottom: min($0.end, 1440), cont: false, visualBottom: 0)
            }
            pieces += occurrences(on: Day.add(k, -1)).filter { $0.end > 1440 }.map {
                Piece(occ: $0, top: 0, bottom: $0.end - 1440, cont: true, visualBottom: 0)
            }
            for j in pieces.indices {
                let box = useBoxes && !pieces[j].cont ? min(pieces[j].top + (pieces[j].occ.event.boxMinutes ?? 0), 1440) : 0
                pieces[j].visualBottom = max(pieces[j].bottom, pieces[j].top + minMinutes, box)
            }

            var overlapping = Set<Int>()
            for a in pieces.indices {
                for b in pieces.indices where b > a {
                    let lo = max(pieces[a].top, pieces[b].top), hi = min(pieces[a].bottom, pieces[b].bottom)
                    if lo < hi {
                        overlapping.insert(a); overlapping.insert(b)
                        result.overlaps.append(OverlapRange(day: i, from: lo, to: hi))
                    }
                }
            }

            let order = pieces.indices.sorted {
                (pieces[$0].top, -pieces[$0].visualBottom) < (pieces[$1].top, -pieces[$1].visualBottom)
            }
            var group: [Int] = []
            var groupEnd = -1
            func flush() {
                var colEnds: [Int] = []
                var assigned: [(Int, Int)] = []
                for j in group {
                    if let c = colEnds.firstIndex(where: { $0 <= pieces[j].top }) {
                        colEnds[c] = pieces[j].visualBottom; assigned.append((j, c))
                    } else {
                        colEnds.append(pieces[j].visualBottom); assigned.append((j, colEnds.count - 1))
                    }
                }
                for (j, c) in assigned {
                    let p = pieces[j]
                    result.placed.append(Placed(occ: p.occ, dayIndex: i, col: c, cols: colEnds.count, top: p.top,
                                                bottom: p.bottom, continuation: p.cont, overlaps: overlapping.contains(j)))
                }
                group = []
            }
            for j in order {
                if !group.isEmpty && pieces[j].top >= groupEnd { flush(); groupEnd = -1 }
                group.append(j)
                groupEnd = max(groupEnd, pieces[j].visualBottom)
            }
            if !group.isEmpty { flush() }
        }
        return result
    }

    func upcoming(from now: Date, limit: Int, days: Int = 14, includeHidden: Bool = false) -> [Upcoming] {
        var out: [Upcoming] = []
        let today = Day.key(now)
        for i in -1..<days {  // from yesterday, for a late class still running past midnight
            let k = Day.add(today, i)
            let occs = occurrences(on: k, includeHidden: includeHidden).filter { $0.endDate > now }
            out += occs.map { Upcoming(occ: $0) }
            if out.count >= limit { break }
        }
        return Array(out.prefix(limit))
    }

    var classSummaries: [ClassSummary] {
        var map: [String: [ClassEvent]] = [:]
        for e in events { map[e.key, default: []].append(e) }
        return map.keys.sorted().compactMap { k in
            guard let list = map[k], let first = list.first else { return nil }
            let withLinks = list.first { !$0.links.isEmpty } ?? first
            let days = Set(list.filter(\.repeatsWeekly).flatMap(\.weekdays))
            let names = Day.weekdayOrder.filter { days.contains($0) }.map { Calendar.current.shortWeekdaySymbols[$0 - 1] }
            let schedule = names.isEmpty ? (list.count == 1 ? "Once" : "\(list.count) times") : names.joined(separator: " · ")
            return ClassSummary(id: k, name: first.name, colorIndex: first.colorIndex, schedule: schedule, links: withLinks.links)
        }
    }

    // MARK: Editing

    func newClass(day: String? = nil, start: Int? = nil, end: Int? = nil) {
        popoverID = nil
        var d = Draft()
        let used = Set(events.map { Theme.index($0.colorIndex) })
        d.colorIndex = (0..<Theme.palette.count).first { !used.contains($0) } ?? events.count % Theme.palette.count
        if let day { d.day = Day.date(day) } else {
            let today = Day.key(Date())
            d.day = Day.date(weekDays.contains(today) ? today : weekDays[0])
        }
        d.start = start ?? 15 * 60
        d.end = end ?? (d.start + newClassMinutes)
        d.weekdays = [Day.cal.component(.weekday, from: d.day)]
        draft = d
    }

    func edit(_ o: Occurrence) {
        popoverID = nil
        let e = o.event
        var d = Draft()
        d.editingID = e.id
        d.isSeries = e.repeatsWeekly
        d.name = e.name
        d.topic = e.topic
        d.colorIndex = e.colorIndex
        d.colorTouched = true
        d.day = Day.date(e.date)
        d.start = e.start
        d.end = e.end
        d.repeats = e.repeatsWeekly
        d.weekdays = Set(e.weekdays)
        d.hasEnd = e.until != nil
        d.until = e.until.map(Day.date) ?? Day.cal.date(byAdding: .month, value: 3, to: d.day)!
        d.links = e.links.isEmpty ? [ClassLink()] : e.links
        d.notes = e.notes
        draft = d
    }

    func save(draft d: Draft) {
        let name = d.name.trimmingCharacters(in: .whitespacesAndNewlines)
        let links = d.links.map { l -> ClassLink in
            var l = l
            l.label = l.label.trimmingCharacters(in: .whitespaces)
            l.url = normalizedURL(l.url)
            return l
        }.filter { !$0.url.isEmpty }
        let day = Day.key(d.day)
        var e = events.first { $0.id == d.editingID } ?? ClassEvent(name: name, date: day, start: d.start, end: d.end)
        e.name = name
        e.topic = d.topic.trimmingCharacters(in: .whitespacesAndNewlines)
        e.colorIndex = d.colorIndex
        e.date = day
        e.start = d.start
        e.end = d.end
        e.repeatsWeekly = d.repeats
        e.weekdays = d.repeats ? (d.weekdays.isEmpty ? [Day.weekday(day)] : d.weekdays.sorted()) : []
        e.until = d.repeats && d.hasEnd ? Day.key(d.until) : nil
        e.links = links
        e.notes = d.notes.trimmingCharacters(in: .whitespacesAndNewlines)
        let isNew = d.editingID == nil
        withAnimation(.snappy) {
            change(isNew ? "Add Class" : "Edit Class") { list in
                if let i = list.firstIndex(where: { $0.id == e.id }) { list[i] = e } else { list.append(e) }
            }
        }
        hidden.remove(e.key)
        draft = nil
        if !weekDays.contains(day) && !(e.repeatsWeekly && day < weekDays[0]) { jump(to: d.day) }
        showToast(isNew ? "Added \(name)" : "Saved \(name)")
    }

    func move(_ o: Occurrence, to day: String, start: Int, end: Int, scope: Scope, resized: Bool) {
        let verb = resized ? "Change Time" : "Move Class"
        change(verb) { list in
            guard let i = list.firstIndex(where: { $0.id == o.event.id }) else { return }
            if !list[i].repeatsWeekly {
                list[i].date = day; list[i].start = start; list[i].end = end
            } else if scope == .one {
                list[i].exceptions.append(o.day)
                var copy = list[i]
                copy.id = UUID()
                copy.repeatsWeekly = false
                copy.weekdays = []
                copy.until = nil
                copy.exceptions = []
                copy.date = day; copy.start = start; copy.end = end
                list.append(copy)
            } else {
                let oldWD = Day.weekday(o.day), newWD = Day.weekday(day)
                if oldWD != newWD {
                    var wds = Set(list[i].weekdays)
                    wds.remove(oldWD); wds.insert(newWD)
                    list[i].weekdays = wds.sorted()
                    if day < list[i].date { list[i].date = day }
                }
                list[i].start = start; list[i].end = end
            }
        }
        let what = o.event.repeatsWeekly ? (scope == .one ? " on \(shortDay(day))" : " every week") : ""
        showToast(resized ? "\(o.event.name)\(what) now runs \(rangeString(start, end))"
                          : "Moved \(o.event.name)\(what)")
    }

    /// Draws a class's block taller (or back to its real length) without changing its time. Applies to every week.
    func setBox(_ o: Occurrence, minutes: Int) {
        let real = o.end - o.start
        let box: Int? = minutes > real ? minutes : nil
        guard box != o.event.boxMinutes else { return }
        change("Resize Block") { list in
            if let i = list.firstIndex(where: { $0.id == o.event.id }) { list[i].boxMinutes = box }
        }
        showToast(box == nil ? "\(o.event.name)'s block is back to its real length"
                             : "Made \(o.event.name)'s block taller. Still \(rangeString(o.start, o.end))")
    }

    var hasCustomBoxes: Bool { events.contains { $0.boxMinutes != nil } }
    func resetBoxes() {
        guard hasCustomBoxes else { return }
        withAnimation(.snappy) {
            change("Reset Block Sizes") { list in for i in list.indices { list[i].boxMinutes = nil } }
        }
        showToast("All blocks are back to their real length")
    }

    func delete(_ o: Occurrence, scope: Scope) {
        popoverID = nil
        withAnimation(.snappy) {
            change("Delete Class") { list in
                if o.event.repeatsWeekly && scope == .one {
                    if let i = list.firstIndex(where: { $0.id == o.event.id }) { list[i].exceptions.append(o.day) }
                } else {
                    list.removeAll { $0.id == o.event.id }
                }
            }
        }
        showToast(o.event.repeatsWeekly && scope == .one ? "Skipped \(o.event.name) on \(shortDay(o.day))"
                                                         : "Deleted \(o.event.name)")
    }

    func deleteEvent(id: UUID) {
        guard let e = events.first(where: { $0.id == id }) else { draft = nil; return }
        draft = nil
        withAnimation(.snappy) { change("Delete Class") { $0.removeAll { $0.id == id } } }
        showToast("Deleted \(e.name)")
    }

    func setColor(forClass key: String, to index: Int) {
        change("Change Color") { list in
            for i in list.indices where list[i].key == key { list[i].colorIndex = index }
        }
    }

    func toggleHidden(_ key: String) {
        withAnimation(.snappy) { if hidden.contains(key) { hidden.remove(key) } else { hidden.insert(key) } }
    }

    // MARK: Homework

    func className(_ key: String) -> String? { events.first { $0.key == key }?.name }
    func classColorIndex(_ key: String) -> Int? { events.first { $0.key == key }?.colorIndex }

    /// The first day after `day` that the class meets, if it meets again in the next few months.
    func nextMeetingDay(ofClass key: String, after day: String) -> String? {
        let list = events.filter { $0.key == key }
        guard !list.isEmpty else { return nil }
        for i in 1...120 {
            let k = Day.add(day, i)
            if list.contains(where: { $0.occurs(on: k) }) { return k }
        }
        return nil
    }

    /// What the sidebar lists: everything not done, then what you finished that's due today or later.
    func homeworkList(today: String) -> [Homework] {
        let open = homework.filter { !$0.done }.sorted { ($0.due, $0.title) < ($1.due, $1.title) }
        let done = homework.filter { $0.done && $0.due >= today }.sorted { $0.due < $1.due }
        return open + done
    }

    func changeHomework(_ action: String, _ body: (inout [Homework]) -> Void) {
        let before = homework
        withAnimation(.snappy) { body(&homework) }
        registerHomeworkUndo(before: before, action: action)
    }
    private func registerHomeworkUndo(before: [Homework], action: String) {
        guard let um = undoManager else { return }
        um.registerUndo(withTarget: self) { model in
            let current = model.homework
            withAnimation(.snappy) { model.homework = before }
            model.registerHomeworkUndo(before: current, action: action)
        }
        um.setActionName(action)
    }
    func saveHomework(_ h: Homework) {
        let t = h.title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !t.isEmpty else { return }
        var item = h; item.title = t
        changeHomework("Homework") { list in
            if let i = list.firstIndex(where: { $0.id == item.id }) { list[i] = item } else { list.append(item) }
        }
    }
    func toggleHomework(_ id: UUID) {
        changeHomework("Check Off Homework") { list in
            if let i = list.firstIndex(where: { $0.id == id }) { list[i].done.toggle() }
        }
    }
    func deleteHomework(_ id: UUID) {
        let name = homework.first { $0.id == id }?.title ?? "homework"
        changeHomework("Delete Homework") { $0.removeAll { $0.id == id } }
        showToast("Deleted \(name)")
    }

    // MARK: Backup

    func exportBackup() {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = "Calendhr Backup \(Day.key(Date())).json"
        panel.allowedContentTypes = [.json]
        guard panel.runModal() == .OK, let url = panel.url else { return }
        do {
            let enc = JSONEncoder()
            enc.outputFormatting = [.prettyPrinted, .sortedKeys]
            try enc.encode(SaveFile(events: events, homework: homework)).write(to: url, options: .atomic)
            showToast("Exported \(events.count) classes", undoable: false)
        } catch {
            showToast("Couldn't export: \(error.localizedDescription)", undoable: false)
        }
    }

    func importBackup() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json]
        guard panel.runModal() == .OK, let url = panel.url else { return }
        guard let data = try? Data(contentsOf: url),
              let file = try? JSONDecoder().decode(SaveFile.self, from: data) else {
            showToast("That file isn't a Calendhr backup.", undoable: false)
            return
        }
        withAnimation(.snappy) { change("Import Backup") { $0 = file.events } }
        if let hw = file.homework { homework = hw }
        showToast("Imported \(file.events.count) classes")
    }

    // MARK: Reminders

    func scheduleReminders() {
        let lead = UserDefaults.standard.integer(forKey: "reminderMinutes")
        let items = upcoming(from: Date(), limit: 50, days: 21, includeHidden: true)
            .filter { $0.start > Date() }
            .map { ReminderItem(id: $0.id, name: $0.occ.event.name, topic: $0.occ.event.topic, start: $0.start,
                                time: rangeString($0.occ.start, $0.occ.end), url: $0.occ.event.links.first?.url) }
        Reminders.shared.reschedule(items, lead: lead)
    }
}

func normalizedURL(_ raw: String) -> String {
    let s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !s.isEmpty else { return "" }
    if s.contains("://") || s.hasPrefix("mailto:") || s.hasPrefix("tel:") { return s }
    return "https://" + s
}

// MARK: - Reminders (notifications)

struct ReminderItem: Sendable {
    let id: String
    let name: String
    let topic: String
    let start: Date
    let time: String
    let url: String?
}

final class Reminders: NSObject, UNUserNotificationCenterDelegate, @unchecked Sendable {
    static let shared = Reminders()
    private var asked = false

    func setup() {
        let c = UNUserNotificationCenter.current()
        c.delegate = self
        let join = UNNotificationAction(identifier: "JOIN", title: "Join Class", options: [.foreground])
        c.setNotificationCategories([
            UNNotificationCategory(identifier: "CLASS_LINK", actions: [join], intentIdentifiers: []),
            UNNotificationCategory(identifier: "CLASS", actions: [], intentIdentifiers: []),
        ])
    }

    func reschedule(_ items: [ReminderItem], lead: Int) {
        let c = UNUserNotificationCenter.current()
        c.removeAllPendingNotificationRequests()
        guard lead > 0, !items.isEmpty else { return }
        if !asked {
            asked = true
            c.requestAuthorization(options: [.alert, .sound]) { _, _ in }
        }
        let cal = Calendar.current
        for item in items {
            let fire = item.start.addingTimeInterval(TimeInterval(-lead * 60))
            guard fire > Date() else { continue }
            let content = UNMutableNotificationContent()
            content.title = "\(item.name) starts in \(lead) min"
            var body = item.time
            if !item.topic.isEmpty { body = "\(item.topic) · \(body)" }
            if item.url != nil { body += "\nClick to join." }
            content.body = body
            content.sound = .default
            content.categoryIdentifier = item.url == nil ? "CLASS" : "CLASS_LINK"
            if let u = item.url { content.userInfo = ["url": u] }
            let comps = cal.dateComponents([.year, .month, .day, .hour, .minute], from: fire)
            let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: false)
            c.add(UNNotificationRequest(identifier: item.id, content: content, trigger: trigger))
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler done: @escaping () -> Void) {
        if response.actionIdentifier != UNNotificationDismissActionIdentifier,
           let s = response.notification.request.content.userInfo["url"] as? String, let u = URL(string: s) {
            DispatchQueue.main.async { NSWorkspace.shared.open(u) }
        }
        done()
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .sound])
    }
}

// MARK: - Main window

struct MainView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.undoManager) private var undoManager

    var body: some View {
        NavigationSplitView {
            SidebarView()
                .navigationSplitViewColumnWidth(min: 240, ideal: 268, max: 320)
        } detail: {
            WeekView()
                .navigationTitle("")
                .toolbar {
                    ToolbarItemGroup(placement: .primaryAction) {
                        Button("Today") { model.goToday() }
                            .disabled(model.isCurrentWeek)
                            .help("Go to this week (⌘T)")
                        ControlGroup {
                            Button { model.shiftWeek(-1) } label: { Label("Previous Week", systemImage: "chevron.left") }
                                .help("Previous week (⌘[)")
                            Button { model.shiftWeek(1) } label: { Label("Next Week", systemImage: "chevron.right") }
                                .help("Next week (⌘])")
                        }
                        ControlGroup {
                            Button { model.zoom(-1) } label: { Label("Shorter Hours", systemImage: "rectangle.compress.vertical") }
                                .disabled(!model.canZoomOut)
                                .help("Shorter hours, see more of the day (⌘−)")
                            Button { model.zoom(1) } label: { Label("Taller Hours", systemImage: "rectangle.expand.vertical") }
                                .disabled(!model.canZoomIn)
                                .help("Taller hours, roomier classes (⌘=)")
                        }
                        Toggle(isOn: $model.exactTimes) { Label("Exact Times", systemImage: "ruler") }
                            .toggleStyle(.button)
                            .help("Show each class's exact times with a bracket and mark overlaps (⇧⌘E)")
                        Button { model.newClass() } label: { Label("New Class", systemImage: "plus") }
                            .help("New class (⌘N)")
                    }
                }
                .toolbarBackground(Theme.paper, for: .windowToolbar)
                .overlay(alignment: .bottom) { ToastView() }
        }
        // The editor floats over the calendar; clicking anywhere outside it saves and closes it.
        .overlay {
            if let d = model.draft {
                EditorSheet(draft: d).id(d.id).environmentObject(model)
            }
        }
        .animation(.snappy(duration: 0.22), value: model.draft?.id)
        .overlay {
            if model.showingImport { ImportCard().environmentObject(model).transition(.opacity) }
        }
        .animation(.easeOut(duration: 0.15), value: model.showingImport)
        .tint(Theme.accent)
        .appearance()
        .onAppear { model.undoManager = undoManager }
        .onChange(of: undoManager) { _, um in model.undoManager = um }
    }
}

struct ToastView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.undoManager) private var undoManager

    var body: some View {
        ZStack {
            if let t = model.toast {
                HStack(spacing: 16) {
                    Text(t.text).lineLimit(2)
                    if t.undoable {
                        Button("Undo") {
                            undoManager?.undo()
                            withAnimation { model.toast = nil }
                        }
                        .buttonStyle(HoverButtonStyle(base: Theme.accentOnInk, hover: Theme.paper, padH: 7))
                        .fontWeight(.semibold)
                    }
                }
                .font(Theme.body(13))
                .foregroundStyle(Theme.paper)
                .padding(.horizontal, 16).padding(.vertical, 10)
                .background(RoundedRectangle(cornerRadius: Theme.r(8), style: .continuous).fill(Theme.ink))
                .shadow(color: .black.opacity(0.12), radius: 8, y: 3)
                .id(t.id)
                .transition(.offset(y: 12).combined(with: .opacity))
            }
        }
        .padding(.bottom, 22)
    }
}

// MARK: - Week grid

struct DragState {
    enum Kind { case move, resize }
    let occ: Occurrence
    let kind: Kind
    var translation: CGSize
    var location: CGPoint
}

struct PendingChange: Identifiable {
    let id = UUID()
    let occ: Occurrence
    let day: String
    let start: Int
    let end: Int
    let resized: Bool
}

struct Selection {
    let dayIndex: Int
    var start: Int
    var end: Int
    var dragged: Bool
}

struct WeekView: View {
    @EnvironmentObject var model: AppModel
    @State private var drag: DragState?
    @AppStorage("resizeChangesTime") private var resizeChangesTime = true
    @AppStorage("dimPast") private var dimPast = true
    @State private var pending: PendingChange?
    @State private var selection: Selection?
    /// The grid press started while a class's details were open: it only closes them.
    @State private var closingPress: Bool?
    @State private var deleting: Occurrence?

    private var hourHeight: CGFloat { model.hourHeight }
    /// The shortest a block may be drawn, in minutes, at the current zoom.
    private var minMinutes: Int { Int((minReadableHeight / hourHeight * 60).rounded(.up)) }

    var body: some View {
        let days = model.weekDays
        let lay = model.layout(for: days, minMinutes: minMinutes, useBoxes: true)
        let placed = lay.placed
        VStack(spacing: 0) {
            let t = model.weekTitle
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(t.main).font(Theme.display(27, .semibold))
                    .foregroundStyle(Theme.ink)
                Text(t.year).font(Theme.display(27, .regular))
                    .foregroundStyle(Theme.inkSoft)
                Spacer(minLength: 16)
                if model.exactTimes && !placed.isEmpty {
                    let n = lay.overlaps.count
                    HStack(spacing: 6) {
                        Image(systemName: n == 0 ? "checkmark" : "exclamationmark.triangle")
                        Text(n == 0 ? "Exact times · no overlaps this week"
                                    : "Exact times · \(spelledCount(n).lowercased()) \(n == 1 ? "overlap" : "overlaps") this week")
                    }
                    .font(Theme.body(13, n == 0 ? .regular : .medium))
                    .foregroundStyle(n == 0 ? Theme.inkSoft : Theme.alert)
                    .padding(.trailing, 22)
                    .transition(.opacity)
                } else if placed.isEmpty {
                    // An empty week gets a quiet line up here, never a box over the calendar.
                    HStack(spacing: 7) {
                        Image(systemName: "cup.and.saucer")
                        Text(model.events.isEmpty ? "Your week is wide open. Click any time to add a class."
                                                  : "A quiet week. Click any time to add a class.")
                    }
                    .font(Theme.body(13))
                    .foregroundStyle(Theme.inkSoft)
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .padding(.trailing, 22)
                    .transition(.opacity)
                }
            }
            .padding(.leading, gutterWidth + 10)
            .padding(.bottom, 14)
            .contentTransition(.numericText())
            .animation(.snappy, value: t.main)
            StartingSoonBanner()
            DayHeader(days: days)
            ScrollViewReader { proxy in
                ScrollView(.vertical) {
                    HStack(alignment: .top, spacing: 0) {
                        TimeGutter(days: days, hourHeight: hourHeight)
                        GeometryReader { geo in
                            grid(days: days, lay: lay, colW: geo.size.width / 7)
                        }
                        .frame(height: hourHeight * 24)
                    }
                    .padding(.top, 12)
                    .padding(.bottom, 80)
                }
                // Pinch on the trackpad to make hours taller or shorter.
                .simultaneousGesture(MagnifyGesture().onEnded { v in
                    model.zoom(v.magnification > 1.08 ? 1 : v.magnification < 0.92 ? -1 : 0)
                })
                .onAppear { proxy.scrollTo(model.scrollRequest.hour, anchor: .top) }
                .onChange(of: model.scrollRequest) { _, r in
                    withAnimation(.snappy) { proxy.scrollTo(r.hour, anchor: .top) }
                }
            }
        }
        .background(Theme.paper)
        .onChange(of: model.draft == nil) { _, closed in if closed { withAnimation(.easeOut(duration: 0.15)) { selection = nil } } }
        .confirmationDialog(pending?.resized == true ? "Change the time of this weekly class?" : "Move this weekly class?",
                            isPresented: Binding(get: { pending != nil },
                                                 set: { if !$0 { withAnimation(.snappy) { pending = nil } } }),
                            titleVisibility: .visible, presenting: pending) { pc in
            Button("Only on \(shortDay(pc.occ.day))") { apply(pc, .one) }
            Button("Every week") { apply(pc, .all) }
            Button("Cancel", role: .cancel) {}
        } message: { pc in
            Text("\(pc.occ.event.name) meets every \(joinedList(pc.occ.event.dayNames)).")
        }
        .background {
            Color.clear.confirmationDialog("Delete \(deleting?.event.name ?? "class")?",
                                           isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
                                           titleVisibility: .visible, presenting: deleting) { o in
                Button("Only on \(shortDay(o.day))", role: .destructive) { model.delete(o, scope: .one) }
                Button("Every week", role: .destructive) { model.delete(o, scope: .all) }
                Button("Cancel", role: .cancel) {}
            } message: { _ in Text("You can undo this with ⌘Z.") }
        }
    }

    private func apply(_ pc: PendingChange, _ scope: Scope) {
        withAnimation(.snappy(duration: 0.25)) {
            model.move(pc.occ, to: pc.day, start: pc.start, end: pc.end, scope: scope, resized: pc.resized)
            pending = nil
        }
    }

    // MARK: Grid layers

    private func grid(days: [String], lay: WeekLayout, colW: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            GridBackground(days: days, hourHeight: hourHeight, quarterHours: model.exactTimes)
                .contentShape(Rectangle())
                .gesture(createGesture(days: days, colW: colW))
            if let s = selection { selectionView(s, colW: colW) }
            ForEach(lay.placed) { p in eventView(p, days: days, colW: colW) }
            if model.exactTimes { overlapMarks(lay.overlaps, colW: colW) }
            ghost(days: days, colW: colW)
            // The time line runs behind classes so it never crosses their words; the dot stays on top.
            NowLine(days: days, colW: colW, hourHeight: hourHeight, part: .line).allowsHitTesting(false).zIndex(0.5)
            NowLine(days: days, colW: colW, hourHeight: hourHeight, part: .dot).allowsHitTesting(false).zIndex(95)
        }
        // Lets the landing spot fade and grow in when a drag starts, and fade out on drop.
        .animation(.snappy(duration: 0.22), value: drag?.kind == .move)
        .coordinateSpace(name: "grid")
    }

    /// In Exact Times, a brick-colored bar in the column's right margin spans each overlapping stretch.
    private func overlapMarks(_ ranges: [OverlapRange], colW: CGFloat) -> some View {
        ForEach(Array(ranges.enumerated()), id: \.offset) { _, r in
            let y = CGFloat(r.from) / 60 * hourHeight
            let h = max(CGFloat(r.to - r.from) / 60 * hourHeight, 4)
            Capsule()
                .fill(Theme.alert)
                .frame(width: 4, height: h)
                .position(x: CGFloat(r.day) * colW + colW - 5, y: y + h / 2)
                .allowsHitTesting(false)
                .zIndex(80)
                .accessibilityLabel("Overlap, \(rangeString(r.from, r.to))")
        }
    }

    private func minutes(atY y: CGFloat) -> Int { Int(y / hourHeight * 60) }

    private func createGesture(days: [String], colW: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .named("grid"))
            .onChanged { v in
                if closingPress == nil {
                    closingPress = model.popoverID != nil || Date().timeIntervalSince(model.popoverClosedAt) < 1
                }
                if closingPress == true { model.popoverID = nil; return }
                let idx = min(max(Int(v.startLocation.x / colW), 0), 6)
                let anchor = min(max(minutes(atY: v.startLocation.y) / snapMinutes * snapMinutes, 0), 1440 - snapMinutes)
                let cur = min(max(snap(minutes(atY: v.location.y)), 0), 1440)
                let dragged = selection?.dragged == true || abs(v.translation.height) > 5
                var s = Selection(dayIndex: idx, start: anchor, end: anchor + snapMinutes, dragged: dragged)
                if dragged {
                    if cur > anchor { s.end = max(cur, anchor + snapMinutes) } else { s.start = cur; s.end = anchor + snapMinutes }
                }
                withAnimation(.snappy(duration: 0.12)) { selection = s }
            }
            .onEnded { v in
                let closing = closingPress == true
                closingPress = nil
                guard !closing, var s = selection else { return }
                if !s.dragged {
                    let st = min(max(minutes(atY: v.startLocation.y) / 30 * 30, 0), 1380)
                    s.start = st; s.end = st + newClassMinutes
                    withAnimation(.snappy(duration: 0.15)) { selection = s }
                }
                model.newClass(day: days[s.dayIndex], start: s.start, end: s.end)
            }
    }

    private func selectionView(_ s: Selection, colW: CGFloat) -> some View {
        let y = CGFloat(s.start) / 60 * hourHeight
        let h = max(CGFloat(s.end - s.start) / 60 * hourHeight - 2, 16)
        return RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous)
            .fill(Theme.accent.opacity(0.12))
            .overlay(RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous).strokeBorder(Theme.accent.opacity(0.45), lineWidth: 1))
            .overlay(alignment: .topLeading) {
                Text(rangeString(s.start, s.end))
                    .font(Theme.body(11, .medium))
                    .monospacedDigit()
                    .foregroundStyle(Theme.accent)
                    .padding(.horizontal, 8).padding(.vertical, 4)
            }
            .frame(width: colW - 6, height: h)
            .position(x: CGFloat(s.dayIndex) * colW + colW / 2, y: y + h / 2)
            .allowsHitTesting(false)
    }

    private func eventView(_ p: Placed, days: [String], colW: CGFloat) -> some View {
        let o = p.occ
        let exact = model.exactTimes
        // The after-midnight part of a late class can be clicked, but is moved with the class itself.
        let isDragged = drag?.occ.id == o.id && !p.continuation
        var dayIdx = p.dayIndex, start = p.top, end = p.bottom, col = p.col, cols = p.cols
        var shownEnd = o.end
        var shownStart = p.continuation ? o.start : p.top
        var lifted = false
        var offset = CGSize.zero
        let boxResizing = isDragged && drag?.kind == .resize && !resizeChangesTime
        if let d = drag, isDragged {
            if d.kind == .resize {
                if resizeChangesTime {
                    shownEnd = resizeEnd(o, d.translation); end = min(shownEnd, 1440)
                } else {
                    end = boxResizeEnd(o, d.translation)
                }
            } else {
                lifted = true; offset = d.translation
                // The card being carried reads the time it will land on, same as the tag.
                let t = moveTarget(o, d, days: days, colW: colW)
                shownStart = t.start; shownEnd = t.end
            }
        } else if let pc = pending, pc.occ.id == o.id, !p.continuation, let i = days.firstIndex(of: pc.day) {
            dayIdx = i; start = pc.start; end = min(pc.end, 1440); shownEnd = pc.end; col = 0; cols = 1
        }
        // The class's real time span (what the Exact Times bracket shows), before any taller block.
        let timeEnd = boxResizing ? min(o.end, 1440) : end
        // A block may be drawn taller than its class (see Settings › Moving & resizing).
        if !boxResizing && !p.continuation, let box = o.event.boxMinutes { end = max(end, min(start + box, 1440)) }
        // Exact Times keeps a margin on the right of each day for the overlap marks, and room on the
        // left of each block for its bracket.
        let usable = exact ? colW - 10 : colW
        let w = usable / CGFloat(cols)
        let bracketRoom: CGFloat = exact ? 7 : 0
        let x = CGFloat(dayIdx) * colW + CGFloat(col) * w + bracketRoom
        let y = CGFloat(start) / 60 * hourHeight
        let realH = CGFloat(end - start) / 60 * hourHeight - 2
        let h = max(realH, minReadableHeight - 2)
        let bracketH = max(CGFloat(timeEnd - start) / 60 * hourHeight - 1, 3)
        let cardW = max(w - 6 - bracketRoom, 12)
        let selected = model.popoverID == p.id
        if pending?.occ.id == o.id && !p.continuation { shownStart = start }
        return EventCard(occ: o, start: shownStart, end: shownEnd, height: h,
                         lifted: lifted, selected: selected, past: dimPast && o.endDate < Date() && !isDragged,
                         continuation: p.continuation, overlapMark: exact && p.overlaps,
                         dayKey: days[dayIdx], hourHeight: hourHeight, topMinute: start, bottomMinute: timeEnd)
            .frame(width: cardW, height: h)
            .overlay(alignment: .topLeading) {
                // Exact Times: a bracket in the class's color, from its exact start to its exact end.
                if exact && !lifted {
                    TimeBracket(openTop: p.continuation, openBottom: !p.continuation && o.end > 1440)
                        .stroke(Theme.color(o.event.colorIndex),
                                style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
                        .frame(width: 5, height: bracketH)
                        .offset(x: -bracketRoom, y: 0)
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                }
            }
            .overlay(alignment: .bottom) {
                if !p.continuation && o.end <= 1440 { resizeHandle(o) }
            }
            .contentShape(RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous))
            .onTapGesture {
                // A second click on a class closes its details. The popover closes itself on that
                // click just before the tap arrives, so a tap right after it closed counts as closing.
                let justClosed = model.popoverClosedID == p.id && Date().timeIntervalSince(model.popoverClosedAt) < 0.6
                model.popoverID = selected || justClosed ? nil : p.id
            }
            .accessibilityAction { model.popoverID = p.id }
            .gesture(moveGesture(o, days: days, colW: colW), including: p.continuation ? .subviews : .all)
            .popover(isPresented: popoverBinding(p.id), arrowEdge: .trailing) {
                EventDetail(occ: o, model: model,
                            onEdit: { model.edit(o) },
                            onDelete: {
                                model.popoverID = nil
                                if o.event.repeatsWeekly { deleting = o } else { model.delete(o, scope: .all) }
                            })
                    .appearance()
            }
            .onHover { inside in (inside ? NSCursor.openHand : NSCursor.arrow).set() }
            .position(x: x + cardW / 2 + 2 + offset.width, y: y + h / 2 + offset.height)
            .zIndex(lifted || isDragged ? 100 : (selected ? 50 : 1 + Double(start) / 2000))
            .help("\(o.event.name), \(rangeString(o.start, o.end))")
            .transition(.opacity.combined(with: .scale(scale: 0.97)))
    }

    private func popoverBinding(_ id: String) -> Binding<Bool> {
        Binding(get: { model.popoverID == id && drag == nil && pending == nil },
                set: { if !$0 && model.popoverID == id { model.popoverClosedAt = Date(); model.popoverClosedID = id; model.popoverID = nil } })
    }

    private func resizeEnd(_ o: Occurrence, _ t: CGSize) -> Int {
        min(max(snap(o.end + Int((t.height / hourHeight * 60).rounded())), o.start + snapMinutes), 1440)
    }

    /// Where the bottom of the block lands when resizing changes only the block, not the class time.
    /// It starts from the block as drawn (at least readable height) and can't go shorter than the class.
    private func boxResizeEnd(_ o: Occurrence, _ t: CGSize) -> Int {
        let drawn = max(o.end - o.start, o.event.boxMinutes ?? 0, minMinutes)
        let raw = o.start + drawn + Int((t.height / hourHeight * 60).rounded())
        return min(max(snap(raw), o.end), 1440)
    }

    private func moveTarget(_ o: Occurrence, _ d: DragState, days: [String], colW: CGFloat) -> (day: String, start: Int, end: Int) {
        let idx = min(max(Int(floor(d.location.x / colW)), 0), 6)
        let dur = o.end - o.start
        // A class that already runs past midnight may be dropped late; others stay within the day.
        let latest = o.end > 1440 ? 1440 - snapMinutes : 1440 - dur
        let s = min(max(snap(o.start + Int((d.translation.height / hourHeight * 60).rounded())), 0), latest)
        return (days[idx], s, s + dur)
    }

    private func moveGesture(_ o: Occurrence, days: [String], colW: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 3, coordinateSpace: .named("grid"))
            .onChanged { v in
                if drag == nil { model.popoverID = nil }
                NSCursor.closedHand.set()
                drag = DragState(occ: o, kind: .move, translation: v.translation, location: v.location)
            }
            .onEnded { v in
                let t = moveTarget(o, DragState(occ: o, kind: .move, translation: v.translation, location: v.location),
                                   days: days, colW: colW)
                finish(o, day: t.day, start: t.start, end: t.end, resized: false)
            }
    }

    private func resizeHandle(_ o: Occurrence) -> some View {
        Color.clear
            .frame(height: 9)
            .contentShape(Rectangle())
            .onHover { inside in (inside ? NSCursor.resizeUpDown : NSCursor.openHand).set() }
            .gesture(
                DragGesture(minimumDistance: 1, coordinateSpace: .named("grid"))
                    .onChanged { v in
                        if drag == nil { model.popoverID = nil }
                        NSCursor.resizeUpDown.set()
                        drag = DragState(occ: o, kind: .resize, translation: v.translation, location: v.location)
                    }
                    .onEnded { v in
                        if resizeChangesTime {
                            finish(o, day: o.day, start: o.start, end: resizeEnd(o, v.translation), resized: true)
                        } else {
                            NSCursor.openHand.set()
                            let moved = abs(v.translation.height) >= hourHeight / 8
                            withAnimation(.snappy(duration: 0.25)) {
                                if moved { model.setBox(o, minutes: boxResizeEnd(o, v.translation) - o.start) }
                                drag = nil
                            }
                        }
                    }
            )
    }

    private func finish(_ o: Occurrence, day: String, start: Int, end: Int, resized: Bool) {
        NSCursor.openHand.set()
        if day == o.day && start == o.start && end == o.end {
            withAnimation(.snappy(duration: 0.25)) { drag = nil }
            return
        }
        if o.event.repeatsWeekly {
            // Hold the class where it was dropped until "this one or every week" is answered.
            pending = PendingChange(occ: o, day: day, start: start, end: end, resized: resized)
            withAnimation(.snappy(duration: 0.25)) { drag = nil }
            return
        }
        withAnimation(.snappy(duration: 0.28)) {
            model.move(o, to: day, start: start, end: end, scope: .all, resized: resized)
            drag = nil
        }
    }

    /// Where a class being moved will land. The lifted card turns see-through while dragging, so this outline
    /// and its time tag show through it; the tag sits above everything so the new time is always readable.
    @ViewBuilder
    private func ghost(days: [String], colW: CGFloat) -> some View {
        if let d = drag, d.kind == .move {
            let t = moveTarget(d.occ, d, days: days, colW: colW)
            if let i = days.firstIndex(of: t.day) {
                let ci = d.occ.event.colorIndex
                let y = CGFloat(t.start) / 60 * hourHeight
                let h = max(CGFloat(min(t.end, 1440) - t.start) / 60 * hourHeight - 2, minReadableHeight - 2)
                let shape = RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous)
                let x = CGFloat(i) * colW + colW / 2
                let snap = Animation.snappy(duration: 0.14)

                // The landing spot: a soft fill under the card…
                shape.fill(Theme.fill(ci, strong: true).opacity(0.7))
                    .frame(width: colW - 6, height: h)
                    .position(x: x, y: y + h / 2)
                    .animation(snap, value: t.start).animation(snap, value: i)
                    .transition(.opacity.combined(with: .scale(scale: 0.94)))
                    .allowsHitTesting(false)
                    .zIndex(90)
                // …and its dashed outline drawn over the see-through card.
                shape.strokeBorder(Theme.color(ci), style: StrokeStyle(lineWidth: 1.5, dash: [5, 3]))
                    .frame(width: colW - 6, height: h)
                    .position(x: x, y: y + h / 2)
                    .animation(snap, value: t.start).animation(snap, value: i)
                    .transition(.opacity.combined(with: .scale(scale: 0.94)))
                    .allowsHitTesting(false)
                    .zIndex(105)
                // The new day and time, in a tag just above the landing spot (below it near the top of the day).
                let tagAbove = y > 28
                let lastCol = i == days.count - 1
                ghostTag(day: t.day == d.occ.day ? nil : t.day, start: t.start, end: t.end, ci: ci)
                    .frame(width: colW - 6, height: 22, alignment: lastCol ? .trailing : .leading)
                    .position(x: x, y: tagAbove ? y - 14 : y + h + 14)
                    .animation(snap, value: t.start).animation(snap, value: i)
                    .transition(.opacity.combined(with: .offset(y: tagAbove ? 6 : -6)))
                    .allowsHitTesting(false)
                    .zIndex(110)
            }
        }
    }

    private func ghostTag(day: String?, start: Int, end: Int, ci: Int) -> some View {
        HStack(spacing: 5) {
            Circle().fill(Theme.color(ci)).frame(width: 6, height: 6)
            if let day {
                Text(Day.date(day).formatted(.dateTime.weekday(.abbreviated))).fontWeight(.semibold)
            }
            Text(rangeString(start, end)).monospacedDigit()
            Text(durationString(end - start)).foregroundStyle(Theme.inkSoft)
        }
        .font(Theme.body(11.5, .medium))
        .foregroundStyle(Theme.ink)
        .lineLimit(1)
        .fixedSize()
        .padding(.horizontal, 8).padding(.vertical, 3)
        .background(Theme.paper, in: Capsule())
        .overlay(Capsule().strokeBorder(Theme.color(ci).opacity(0.6), lineWidth: 1))
        .shadow(color: .black.opacity(0.10), radius: 4, y: 2)
        .accessibilityElement(children: .combine)
    }
}

struct DayHeader: View {
    let days: [String]

    var body: some View {
        let today = Day.key(Date())
        HStack(spacing: 0) {
            Color.clear.frame(width: gutterWidth, height: 1)
            ForEach(days, id: \.self) { k in
                let d = Day.date(k)
                let isToday = k == today
                let isPast = k < today
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text(d.formatted(.dateTime.weekday(.abbreviated)))
                        .font(Theme.body(12, .medium))
                        .foregroundStyle(isToday ? Theme.accent : Theme.inkSoft)
                    Text(d.formatted(.dateTime.day()))
                        .font(Theme.body(19, isToday ? .semibold : .regular))
                        .monospacedDigit()
                        .foregroundStyle(isToday ? Theme.accent : (isPast ? Theme.inkSoft : Theme.ink))
                }
                .padding(.leading, 10)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.top, 6).padding(.bottom, 10)
                .overlay(alignment: .bottom) {
                    if isToday {
                        UnevenRoundedRectangle(topLeadingRadius: 2, topTrailingRadius: 2)
                            .fill(Theme.accent)
                            .frame(height: 2.5)
                            .padding(.horizontal, 6)
                    }
                }
                .accessibilityElement(children: .combine)
                .accessibilityLabel(d.formatted(date: .complete, time: .omitted) + (isToday ? ", today" : ""))
            }
        }
        .background(Theme.paper)
        .overlay(alignment: .bottom) { Rectangle().fill(Theme.line).frame(height: 1) }
    }
}

struct TimeGutter: View {
    let days: [String]
    let hourHeight: CGFloat

    var body: some View {
        TimelineView(.everyMinute) { ctx in
            let showsNow = days.contains(Day.key(ctx.date))
            let c = Calendar.current.dateComponents([.hour, .minute], from: ctx.date)
            let nowMin = (c.hour ?? 0) * 60 + (c.minute ?? 0)
            gutter(now: ctx.date, nowMin: showsNow ? nowMin : nil)
        }
        .frame(width: gutterWidth)
    }

    private func gutter(now: Date, nowMin: Int?) -> some View {
        ZStack(alignment: .topTrailing) {
            VStack(spacing: 0) {
                ForEach(0..<24, id: \.self) { h in
                    ZStack(alignment: .topTrailing) {
                        Color.clear
                        // An hour label steps aside when the current time is written right on top of it.
                        if h > 0 && !(nowMin.map { abs($0 - h * 60) < 16 } ?? false) {
                            Text(hourLabel(h))
                                .font(Theme.body(10.5, h == 12 ? .semibold : .regular))
                                .monospacedDigit()
                                .foregroundStyle(Theme.inkSoft)
                                .offset(y: -7)
                                .padding(.trailing, 10)
                        }
                    }
                    .frame(width: gutterWidth, height: hourHeight)
                    .id(h)
                }
            }
            // The current time, written where the hours are, so "now" is easy to find.
            if let m = nowMin {
                Text(now.formatted(date: .omitted, time: .shortened))
                    .font(Theme.body(10.5, .semibold))
                    .monospacedDigit()
                    .foregroundStyle(Theme.accent)
                    .padding(.trailing, 10)
                    .offset(y: CGFloat(m) / 60 * hourHeight - 7)
            }
        }
    }
}

struct GridBackground: View {
    let days: [String]
    let hourHeight: CGFloat
    /// Exact Times draws faint quarter-hour lines, so start and end times can be read off the grid.
    var quarterHours = false

    var body: some View {
        let today = Day.key(Date())
        Canvas { ctx, size in
            let colW = size.width / 7
            if let i = days.firstIndex(of: today) {
                ctx.fill(Path(CGRect(x: CGFloat(i) * colW, y: 0, width: colW, height: size.height)),
                         with: .color(Theme.todayTint))
            }
            if quarterHours {
                for q in 0..<96 where q % 4 != 0 {
                    let y = CGFloat(q) * hourHeight / 4 + 0.5
                    var p = Path(); p.move(to: CGPoint(x: 0, y: y)); p.addLine(to: CGPoint(x: size.width, y: y))
                    ctx.stroke(p, with: .color(Theme.line.opacity(q % 2 == 0 ? 0.55 : 0.3)),
                               style: StrokeStyle(lineWidth: 1, dash: [2, 3]))
                }
            }
            for h in 0...24 {
                let y = CGFloat(h) * hourHeight + 0.5
                var p = Path(); p.move(to: CGPoint(x: 0, y: y)); p.addLine(to: CGPoint(x: size.width, y: y))
                ctx.stroke(p, with: .color(Theme.line), lineWidth: 1)
            }
            for i in 0...7 {
                let x = CGFloat(i) * colW + 0.5
                var p = Path(); p.move(to: CGPoint(x: x, y: 0)); p.addLine(to: CGPoint(x: x, y: size.height))
                ctx.stroke(p, with: .color(Theme.line), lineWidth: 1)
            }
        }
    }
}

struct NowLine: View {
    enum Part { case line, dot }
    let days: [String]
    let colW: CGFloat
    let hourHeight: CGFloat
    var part: Part = .line

    var body: some View {
        TimelineView(.everyMinute) { ctx in
            let k = Day.key(ctx.date)
            ZStack(alignment: .topLeading) {
                Color.clear
                if let i = days.firstIndex(of: k) {
                    let c = Calendar.current.dateComponents([.hour, .minute], from: ctx.date)
                    let y = CGFloat((c.hour ?? 0) * 60 + (c.minute ?? 0)) / 60 * hourHeight
                    if part == .line {
                        Rectangle().fill(Theme.accent)
                            .frame(width: colW, height: 1.5)
                            .offset(x: CGFloat(i) * colW, y: y - 0.75)
                    } else {
                        Circle().fill(Theme.accent)
                            .frame(width: 7, height: 7)
                            .offset(x: CGFloat(i) * colW - 3.5, y: y - 3.5)
                    }
                }
            }
        }
    }
}

/// A "[" shape: a line down the left with short ticks at the top and bottom (left open where a class
/// continues from the day before or into the next day).
struct TimeBracket: Shape {
    var openTop = false
    var openBottom = false
    func path(in r: CGRect) -> Path {
        var p = Path()
        let x = r.minX + 1
        if !openTop { p.move(to: CGPoint(x: r.maxX, y: r.minY + 1)); p.addLine(to: CGPoint(x: x, y: r.minY + 1)) }
        else { p.move(to: CGPoint(x: x, y: r.minY)) }
        p.addLine(to: CGPoint(x: x, y: r.maxY - 1))
        if !openBottom { p.addLine(to: CGPoint(x: r.maxX, y: r.maxY - 1)) }
        return p
    }
}

struct EventCard: View {
    let occ: Occurrence
    let start: Int
    let end: Int
    let height: CGFloat
    let lifted: Bool
    let selected: Bool
    let past: Bool
    /// The after-midnight part of a class that started the evening before.
    var continuation = false
    /// Exact Times: this class overlaps another one.
    var overlapMark = false
    /// The day column this box sits in, and the hour height, to draw the time line inside it.
    var dayKey = ""
    var hourHeight: CGFloat = 0
    /// The minutes the box's top and the class's real end sit at in that column.
    var topMinute = 0
    var bottomMinute = 0
    @State private var hover = false

    var body: some View {
        let e = occ.event
        let ci = e.colorIndex
        let compact = height < 40
        let tiny = height < 16
        let shape = RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous)
        ZStack(alignment: .topLeading) {
            shape.fill(Theme.fill(ci, strong: hover || lifted || selected))
            if !lifted && hourHeight > 0 {
                // Inside a class that's on now, no line crosses the words: the part that's passed gets a soft tint.
                TimelineView(.everyMinute) { ctx in
                    let c = Calendar.current.dateComponents([.hour, .minute], from: ctx.date)
                    let m = (c.hour ?? 0) * 60 + (c.minute ?? 0)
                    if Day.key(ctx.date) == dayKey && m >= topMinute && m < bottomMinute {
                        Rectangle().fill(Theme.accent.opacity(0.16))
                            .frame(maxWidth: .infinity).frame(height: CGFloat(m - topMinute) / 60 * hourHeight)
                    }
                }
                .allowsHitTesting(false)
            }
            Rectangle().fill(Theme.color(ci)).frame(width: 3)
            Group {
                if tiny {
                    EmptyView()
                } else if compact {
                    HStack(spacing: 5) {
                        Text(e.name).fontWeight(.semibold).layoutPriority(1)
                        Text(continuation ? "until \(clockString(end))" : clockString(start))
                            .monospacedDigit().opacity(0.75)
                    }
                    .lineLimit(1)
                } else {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(e.name)
                            .font(Theme.body(12.5, .semibold))
                            .lineLimit(height > 70 ? 2 : 1)
                        HStack(spacing: 4) {
                            Text(continuation ? "until \(clockString(end))" : rangeString(start, end)).monospacedDigit()
                            if e.repeatsWeekly {
                                Image(systemName: "arrow.clockwise").font(Theme.body(8.5, .semibold))
                                    .accessibilityHidden(true)
                            }
                        }
                        .font(Theme.body(11))
                        .opacity(0.78)
                        .lineLimit(1)
                        if !e.topic.isEmpty && height > 62 {
                            Text(e.topic).font(Theme.body(11)).opacity(0.78).lineLimit(2).padding(.top, 1)
                        }
                    }
                }
            }
            .font(Theme.body(12))
            .foregroundStyle(Theme.ink(ci))
            .padding(.leading, 9).padding(.trailing, 6)
            .padding(.vertical, compact ? 3 : 6)
            .padding(.trailing, overlapMark ? 10 : 0)
        }
        .overlay(alignment: .topTrailing) {
            if overlapMark && !tiny {
                Image(systemName: "exclamationmark.triangle.fill")
                    .font(Theme.body(8.5, .bold))
                    .foregroundStyle(Theme.alert)
                    .padding(.top, compact ? 4 : 6).padding(.trailing, 5)
                    .accessibilityHidden(true)
            }
        }
        .clipShape(shape)
        .overlay {
            if selected { shape.strokeBorder(Theme.color(ci), lineWidth: 1.5) }
        }
        .opacity(past && !hover && !selected ? 0.62 : 1)
        .shadow(color: .black.opacity(lifted ? 0.14 : 0), radius: lifted ? 10 : 0, y: lifted ? 5 : 0)
        .opacity(lifted ? 0.5 : 1)
        .scaleEffect(lifted ? 0.97 : 1)
        .animation(.snappy(duration: 0.18), value: lifted)
        .animation(.easeOut(duration: 0.12), value: hover)
        .onHover { hover = $0 }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(e.name), \(rangeString(start, end))\(overlapMark ? ", overlaps another class" : "")")
        .accessibilityAddTraits(.isButton)
    }
}

// MARK: - Class details popover

struct EventDetail: View {
    let occ: Occurrence
    @ObservedObject var model: AppModel
    let onEdit: () -> Void
    let onDelete: () -> Void

    var body: some View {
        let e = occ.event
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 9) {
                Circle().fill(e.color).frame(width: 9, height: 9).alignmentGuide(.firstTextBaseline) { $0[.bottom] - 1 }
                VStack(alignment: .leading, spacing: 3) {
                    Text(e.name)
                        .font(Theme.display(19, .semibold))
                        .foregroundStyle(Theme.ink)
                        .fixedSize(horizontal: false, vertical: true)
                    if !e.topic.isEmpty {
                        Text(e.topic).font(Theme.body(13)).foregroundStyle(Theme.inkSoft)
                    }
                }
                Spacer(minLength: 10)
                HStack(spacing: 2) {
                    Button(action: onEdit) { Image(systemName: "pencil") }
                        .buttonStyle(HoverButtonStyle())
                        .help("Edit class (E)")
                    Button(action: onDelete) { Image(systemName: "trash") }
                        .buttonStyle(HoverButtonStyle(hover: .red))
                        .help("Delete class (Delete)")
                }
                // The E and Delete keys live on hidden buttons: a shortcut on the visible ones stops
                // their hover highlight from showing.
                .background {
                    Group {
                        Button("Edit", action: onEdit).keyboardShortcut("e", modifiers: [])
                        Button("Delete", action: onDelete).keyboardShortcut(.delete, modifiers: [])
                    }
                    .opacity(0).allowsHitTesting(false).accessibilityHidden(true)
                }
            }

            VStack(alignment: .leading, spacing: 4) {
                Text(occ.startDate.formatted(.dateTime.weekday(.wide).month(.wide).day()))
                    .foregroundStyle(Theme.ink)
                Text("\(rangeString(e.start, e.end))  ·  \(durationString(e.end - e.start))")
                    .monospacedDigit()
                    .foregroundStyle(Theme.inkSoft)
                if e.repeatsWeekly {
                    Text(e.repeatText).foregroundStyle(Theme.inkSoft)
                }
            }
            .font(Theme.body(13))
            .padding(.top, 14)
            .padding(.leading, 18)

            if !e.links.isEmpty {
                VStack(spacing: 10) {
                    ForEach(Array(e.links.enumerated()), id: \.element.id) { i, link in
                        LinkRow(link: link, primary: i == 0, color: e.color)
                    }
                }
                .padding(.top, 16)
            }

            if !e.notes.isEmpty {
                Text(linkified(e.notes))
                    .font(Theme.body(13))
                    .lineSpacing(3)
                    .foregroundStyle(Theme.ink)
                    .textSelection(.enabled)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(RoundedRectangle(cornerRadius: Theme.r(8), style: .continuous).fill(Theme.sidebar))
                    .padding(.top, 16)
            }

            ClassHomework(occ: occ, model: model).padding(.top, 16)
        }
        .padding(20)
        .frame(width: 330)
        .tint(Theme.accent)
        .presentationBackground(Theme.paper)
    }
}

struct LinkRow: View {
    let link: ClassLink
    let primary: Bool
    let color: Color
    @State private var copied = false

    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: link.isVideo ? "video" : "link")
                .font(Theme.body(12))
                .foregroundStyle(Theme.inkSoft)
                .frame(width: 18)
            VStack(alignment: .leading, spacing: 1) {
                Text(link.title).font(Theme.body(13, .medium)).foregroundStyle(Theme.ink).lineLimit(1)
                if !link.label.isEmpty {
                    Text(link.host).font(Theme.body(11)).foregroundStyle(Theme.inkSoft)
                        .lineLimit(1).truncationMode(.middle)
                }
            }
            Spacer(minLength: 4)
            Button {
                link.copy()
                withAnimation { copied = true }
                Task { try? await Task.sleep(for: .seconds(1.5)); withAnimation { copied = false } }
            } label: {
                Image(systemName: copied ? "checkmark" : "doc.on.doc").font(Theme.body(12))
            }
            .buttonStyle(HoverButtonStyle())
            .foregroundStyle(Theme.inkSoft)
            .help(copied ? "Copied" : "Copy link")
            Group {
                if primary {
                    Button("Join") { link.open() }.buttonStyle(CozyButtonStyle(kind: .primary, color: color, small: true))
                } else {
                    Button("Open") { link.open() }.buttonStyle(CozyButtonStyle(color: color, small: true))
                }
            }
            .help(link.url)
        }
    }
}

func linkified(_ s: String) -> AttributedString {
    var a = AttributedString(s)
    guard let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) else { return a }
    for m in detector.matches(in: s, range: NSRange(s.startIndex..., in: s)) {
        guard let url = m.url, let r = Range(m.range, in: s),
              let lo = AttributedString.Index(r.lowerBound, within: a),
              let hi = AttributedString.Index(r.upperBound, within: a) else { continue }
        a[lo..<hi].link = url
    }
    return a
}

// MARK: - Editor

struct EditorSheet: View {
    @EnvironmentObject var model: AppModel
    @State private var d: Draft
    @State private var confirmDelete = false
    @FocusState private var nameFocused: Bool
    @State private var menuHover = false

    init(draft: Draft) { _d = State(initialValue: draft) }

    private var endMinutes: Int { d.end }
    private var timeError: Bool { d.end <= d.start || d.end - d.start > 720 }
    private var nameMissing: Bool { d.name.trimmingCharacters(in: .whitespaces).isEmpty }

    private func timeBinding(_ kp: WritableKeyPath<Draft, Int>) -> Binding<Date> {
        Binding(
            get: { Day.cal.date(byAdding: .minute, value: d[keyPath: kp], to: Day.cal.startOfDay(for: d.day))! },
            set: {
                let c = Day.cal.dateComponents([.hour, .minute], from: $0)
                var m = (c.hour ?? 0) * 60 + (c.minute ?? 0)
                // An end time at or before the start means the class runs past midnight.
                if kp == \Draft.end && m <= d.start { m += 1440 }
                d[keyPath: kp] = m
            })
    }

    var body: some View {
        ZStack {
            Color.black.opacity(0.22)
                .ignoresSafeArea()
                .contentShape(Rectangle())
                .onTapGesture { clickedOutside() }
                .transition(.opacity)
            card
                .transition(.scale(scale: 0.97).combined(with: .opacity))
        }
    }

    private func close() { withAnimation(.snappy(duration: 0.22)) { model.draft = nil } }

    /// Clicking outside the editor saves and closes it. A new class with no name is simply dropped; a class
    /// with a mistake in it stays open so the message next to the mistake can be read.
    private func clickedOutside() {
        if !nameMissing && !timeError {
            withAnimation(.snappy(duration: 0.22)) { model.save(draft: d) }
        } else if d.editingID == nil && nameMissing {
            close()
        } else {
            NSSound.beep()
        }
    }

    private var card: some View {
        VStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 4) {
                Text(d.editingID == nil ? "New class" : "Edit class")
                    .font(Theme.display(22, .semibold))
                    .foregroundStyle(Theme.ink)
                Text(d.day.formatted(.dateTime.weekday(.wide).month(.wide).day()) + " · " + rangeString(d.start, endMinutes))
                    .font(Theme.body(13))
                    .monospacedDigit()
                    .foregroundStyle(Theme.inkSoft)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 24).padding(.top, 22).padding(.bottom, 2)

            Form {
                Section {
                    LabeledContent("Class") {
                        HStack(spacing: 6) {
                            TextField("Class", text: $d.name, prompt: Text("Name, e.g. AP Biology"))
                                .labelsHidden()
                                .focused($nameFocused)
                            if !model.classSummaries.isEmpty {
                                Menu {
                                    ForEach(model.classSummaries) { s in
                                        Button(s.name) { useClass(s) }
                                    }
                                } label: {
                                    Image(systemName: "chevron.down")
                                }
                                .menuStyle(.borderlessButton)
                                .menuIndicator(.hidden)
                                .fixedSize()
                                .padding(.horizontal, 4).padding(.vertical, 2)
                                .background(RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous)
                                    .fill(Theme.accent.opacity(menuHover ? 0.13 : 0)))
                                .tint(menuHover ? Theme.accent : Theme.inkSoft)
                                .onHover { menuHover = $0 }
                                .animation(.easeOut(duration: 0.12), value: menuHover)
                                .help("Pick one of your classes (fills in its color and links)")
                                .accessibilityLabel("Pick one of your classes")
                            }
                        }
                    }
                    TextField("Topic", text: $d.topic, prompt: Text("Optional"))
                    LabeledContent("Color") {
                        HStack(spacing: 6) {
                            ForEach(Theme.palette.indices, id: \.self) { i in
                                let on = !Theme.isCustom(d.colorIndex) && Theme.index(d.colorIndex) == i
                                Button {
                                    d.colorIndex = i; d.colorTouched = true
                                } label: {
                                    Circle().fill(Theme.color(i))
                                        .frame(width: 18, height: 18)
                                        .overlay {
                                            if on { Image(systemName: "checkmark").font(Theme.body(9, .bold)).foregroundStyle(Theme.onColor(Theme.color(i))) }
                                        }
                                        .padding(3)
                                        .contentShape(Circle())
                                }
                                .buttonStyle(.plain)
                                .help(Theme.palette[i].name)
                                .accessibilityLabel(Theme.palette[i].name)
                                .accessibilityAddTraits(on ? .isSelected : [])
                            }
                            AnyColorButton(index: $d.colorIndex, size: 18) { d.colorTouched = true }
                        }
                    }
                }

                Section {
                    DatePicker(d.repeats ? "Starts" : "Date", selection: $d.day, displayedComponents: .date)
                    DatePicker("From", selection: timeBinding(\.start), displayedComponents: .hourAndMinute)
                    DatePicker("To", selection: timeBinding(\.end), displayedComponents: .hourAndMinute)
                    if timeError {
                        Text(d.end - d.start > 720 ? "That's over 12 hours. Check the start and end times."
                                                   : "The end time needs to be after the start time.")
                            .font(.callout).foregroundStyle(.red)
                    } else if d.end > 1440 {
                        Text("Ends the next day at \(clockString(d.end)) (\(durationString(d.end - d.start))).")
                            .font(.callout).foregroundStyle(Theme.inkSoft)
                    }
                    Toggle("Repeats every week", isOn: $d.repeats.animation(.snappy))
                    if d.repeats {
                        LabeledContent("On") { WeekdayPicker(selection: $d.weekdays) }
                        Toggle("Stops on a date", isOn: $d.hasEnd.animation(.snappy))
                        if d.hasEnd {
                            DatePicker("Last class", selection: $d.until, in: d.day..., displayedComponents: .date)
                        }
                    }
                }

                Section {
                    ForEach($d.links) { $link in
                        HStack(spacing: 8) {
                            TextField("Label", text: $link.label, prompt: Text("Label"))
                                .labelsHidden()
                                .frame(width: 90)
                            TextField("Link", text: $link.url, prompt: Text("Paste the class link"))
                                .labelsHidden()
                            Button {
                                withAnimation(.snappy) { d.links.removeAll { $0.id == link.id } }
                            } label: {
                                Image(systemName: "xmark").font(Theme.body(10, .semibold))
                            }
                            .buttonStyle(HoverButtonStyle(hover: .red))
                            .foregroundStyle(Theme.inkSoft)
                            .help("Remove this link")
                        }
                    }
                    Button {
                        withAnimation(.snappy) { d.links.append(ClassLink()) }
                    } label: {
                        Text("Add another link")
                    }
                    .buttonStyle(HoverButtonStyle(base: Theme.accent))
                    .padding(.leading, -5)
                } header: {
                    Text("Links")
                } footer: {
                    Text("The first link becomes the Join button.").font(.caption).foregroundStyle(Theme.inkSoft)
                }

                Section("Notes") {
                    TextEditor(text: $d.notes)
                        .font(Theme.body(13))
                        .frame(minHeight: 72)
                        .scrollContentBackground(.hidden)
                }

                if d.isSeries {
                    Text("Changes apply to every week of this class.")
                        .font(.callout).foregroundStyle(Theme.inkSoft)
                }
            }
            .formStyle(.grouped)
            .scrollContentBackground(.hidden)

            HStack {
                if d.editingID != nil {
                    Button("Delete…", role: .destructive) { confirmDelete = true }
                        .buttonStyle(HoverButtonStyle(base: .red, hover: .red, padH: 7))
                }
                Spacer()
                Button("Cancel") { close() }
                    .buttonStyle(CozyButtonStyle())
                    .keyboardShortcut(.cancelAction)
                Button(d.editingID == nil ? "Add Class" : "Save") { model.save(draft: d) }
                    .buttonStyle(CozyButtonStyle(kind: .primary))
                    .disabled(nameMissing || timeError)
                    // Return saves through a hidden button: the default-button shortcut on the visible one
                    // stops its hover from showing.
                    .background {
                        Button("Save") { model.save(draft: d) }
                            .keyboardShortcut(.defaultAction)
                            .disabled(nameMissing || timeError)
                            .opacity(0).allowsHitTesting(false).accessibilityHidden(true)
                    }
            }
            .padding(.horizontal, 22).padding(.vertical, 16)
            .overlay(alignment: .top) { Rectangle().fill(Theme.line).frame(height: 1) }
        }
        .frame(width: 500)
        .frame(maxHeight: 680)
        .background(Theme.paper)
        .clipShape(RoundedRectangle(cornerRadius: Theme.r(12), style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Theme.r(12), style: .continuous).strokeBorder(Theme.line))
        .shadow(color: .black.opacity(0.18), radius: 24, y: 10)
        .padding(.vertical, 16)
        .tint(Theme.accent)
        .onAppear { if d.editingID == nil { nameFocused = true } }
        .onChange(of: d.start) { old, new in
            // Moving the start keeps the class's length.
            let dur = max(d.end - old, snapMinutes)
            d.end = new + dur
        }
        .onChange(of: d.repeats) { _, on in
            if on && d.weekdays.isEmpty { d.weekdays = [Day.cal.component(.weekday, from: d.day)] }
        }
        .onChange(of: d.day) { old, new in
            let oldWD = Day.cal.component(.weekday, from: old)
            if d.weekdays == [oldWD] { d.weekdays = [Day.cal.component(.weekday, from: new)] }
        }
        .onChange(of: d.name) { _, name in
            guard d.editingID == nil else { return }
            let key = name.trimmingCharacters(in: .whitespaces).lowercased()
            if let s = model.classSummaries.first(where: { $0.id == key }) { useClass(s, keepName: true) }
        }
        .confirmationDialog("Delete \(d.name)?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button(d.isSeries ? "Delete Every Week" : "Delete", role: .destructive) {
                if let id = d.editingID { model.deleteEvent(id: id) }
            }
        } message: {
            Text("You can undo this with ⌘Z.")
        }
    }

    /// Fills in color and links from a class you already have.
    private func useClass(_ s: ClassSummary, keepName: Bool = false) {
        if !keepName { d.name = s.name }
        if !d.colorTouched || !keepName { d.colorIndex = s.colorIndex }
        if d.links.allSatisfy({ $0.url.isEmpty }) && !s.links.isEmpty {
            d.links = s.links.map { ClassLink(label: $0.label, url: $0.url) }
        }
    }
}

struct WeekdayPicker: View {
    @Binding var selection: Set<Int>

    var body: some View {
        HStack(spacing: 3) {
            ForEach(Day.weekdayOrder, id: \.self) { wd in
                let on = selection.contains(wd)
                Button {
                    if on { selection.remove(wd) } else { selection.insert(wd) }
                } label: {
                    Text(Calendar.current.shortWeekdaySymbols[wd - 1].prefix(2))
                        .font(Theme.body(11.5, on ? .semibold : .regular))
                        .frame(width: 30, height: 24)
                        .background(RoundedRectangle(cornerRadius: Theme.r(5), style: .continuous)
                            .fill(on ? Theme.accent.opacity(0.16) : Theme.ink.opacity(0.05)))
                        .foregroundStyle(on ? Theme.accent : Theme.inkSoft)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .help(Calendar.current.weekdaySymbols[wd - 1])
                .accessibilityLabel(Calendar.current.weekdaySymbols[wd - 1])
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
    }
}

// MARK: - Sidebar

struct SidebarView: View {
    @EnvironmentObject var model: AppModel

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 30) {
                Greeting()
                UpNext()
                HomeworkList()
                MiniMonth()
                ClassList()
            }
            .padding(.horizontal, 20)
            .padding(.top, 6)
            .padding(.bottom, 24)
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            HStack {
                SettingsLink {
                    Label("Settings", systemImage: "gearshape")
                        .font(Theme.body(12.5))
                }
                .buttonStyle(HoverButtonStyle(padH: 8, padV: 5))
                .help("Settings (⌘,)")
                Spacer()
            }
            .padding(.horizontal, 12).padding(.vertical, 8)
            .background(Theme.sidebar)
            .overlay(alignment: .top) { Rectangle().fill(Theme.line).frame(height: 1) }
        }
        .background(SidebarPaper())
    }
}

/// The sidebar's background. In the Notebook theme it's ruled paper with a red margin line.
struct SidebarPaper: View {
    var body: some View {
        if Theme.look == .notebook {
            Canvas { ctx, size in
                var y: CGFloat = 23.5
                while y < size.height {
                    ctx.fill(Path(CGRect(x: 0, y: y, width: size.width, height: 1)), with: .color(Theme.accent.opacity(0.13)))
                    y += 24
                }
                ctx.fill(Path(CGRect(x: 7, y: 0, width: 1.5, height: size.height)), with: .color(Color(hex: 0xE08A8A).opacity(0.55)))
            }
            .background(Theme.sidebar)
        } else {
            Theme.sidebar
        }
    }
}

/// A little hello, today's date, and what's left of the day — the way a planner opens.
struct Greeting: View {
    @EnvironmentObject var model: AppModel

    var body: some View {
        TimelineView(.everyMinute) { ctx in
            let hour = Calendar.current.component(.hour, from: ctx.date)
            let hello = hour < 5 ? "Up late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
            let today = model.occurrences(on: Day.key(ctx.date))
            let left = today.filter { $0.endDate > ctx.date }.count
            let summary = today.isEmpty ? "No classes today."
                : left == 0 ? "That's everything for today."
                : "\(spelledCount(left)) \(left == 1 ? "class" : "classes") left today."
            VStack(alignment: .leading, spacing: 3) {
                Text(hello).font(Theme.body(13)).foregroundStyle(Theme.inkSoft)
                Text(ctx.date.formatted(.dateTime.weekday(.wide).month(.wide).day()))
                    .font(Theme.display(21, .semibold))
                    .foregroundStyle(Theme.ink)
                Text(summary).font(Theme.body(13)).foregroundStyle(Theme.inkSoft).padding(.top, 2)
            }
        }
    }
}

struct UpNext: View {
    @EnvironmentObject var model: AppModel

    var body: some View {
        TimelineView(.periodic(from: .now, by: 30)) { ctx in
            let items = model.upcoming(from: ctx.date, limit: 5)
            VStack(alignment: .leading, spacing: 12) {
                SectionLabel("Up next")
                if let first = items.first {
                    featured(first, now: ctx.date)
                    if items.count > 1 {
                        VStack(alignment: .leading, spacing: 7) {
                            ForEach(items.dropFirst()) { u in laterRow(u, now: ctx.date) }
                        }
                        .padding(.top, 4)
                    }
                } else {
                    Text(model.events.isEmpty ? "Your next class will show up here, ready to join."
                                              : "Nothing in the next two weeks.")
                        .font(Theme.body(13))
                        .foregroundStyle(Theme.inkSoft)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }

    private func featured(_ u: Upcoming, now: Date) -> some View {
        let e = u.occ.event
        let live = u.start <= now
        return HStack(alignment: .top, spacing: 11) {
            RoundedRectangle(cornerRadius: Theme.r(1.5)).fill(e.color).frame(width: 3)
            VStack(alignment: .leading, spacing: 3) {
                Text(e.name)
                    .font(Theme.body(15, .semibold))
                    .foregroundStyle(Theme.ink)
                    .lineLimit(2)
                Text(live ? "Happening now · until \(clockString(e.end))" : "\(whenText(u, now: now)) · \(rangeString(e.start, e.end))")
                    .font(Theme.body(12))
                    .monospacedDigit()
                    .foregroundStyle(live ? Theme.accent : Theme.inkSoft)
                if !e.topic.isEmpty {
                    Text(e.topic).font(Theme.body(12)).foregroundStyle(Theme.inkSoft).lineLimit(2)
                }
                if let link = e.links.first {
                    Button { link.open() } label: {
                        Label(link.isVideo ? "Join class" : "Open link", systemImage: link.isVideo ? "video" : "arrow.up.right")
                    }
                    .buttonStyle(CozyButtonStyle(kind: .primary, color: e.color))
                    .padding(.top, 8)
                    .help(link.url)
                }
            }
        }
        .fixedSize(horizontal: false, vertical: true)
        .contentShape(Rectangle())
        .onTapGesture { model.reveal(u.occ) }
    }

    private func laterRow(_ u: Upcoming, now: Date) -> some View {
        let cal = Calendar.current
        let day = cal.isDateInToday(u.start) ? "Today"
            : cal.isDateInTomorrow(u.start) ? "Tmrw" : u.start.formatted(.dateTime.weekday(.abbreviated))
        return Button { model.reveal(u.occ) } label: {
            HStack(spacing: 8) {
                Text(day).font(Theme.body(12)).foregroundStyle(Theme.inkSoft).frame(width: 38, alignment: .leading)
                Circle().fill(u.occ.event.color).frame(width: 6, height: 6)
                Text(u.occ.event.name).font(Theme.body(13)).foregroundStyle(Theme.ink).lineLimit(1)
                Spacer(minLength: 6)
                Text(clockString(u.occ.start)).font(Theme.body(12)).monospacedDigit().foregroundStyle(Theme.inkSoft)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// "Starts in 25 min", "Today", "Tomorrow" or "Mon".
func whenText(_ u: Upcoming, now: Date) -> String {
    let mins = Int(u.start.timeIntervalSince(now) / 60)
    if mins < 0 { return "Now" }
    if mins < 60 { return mins <= 1 ? "Starting now" : "In \(mins) min" }
    let cal = Calendar.current
    if cal.isDateInToday(u.start) { return "Today" }
    if cal.isDateInTomorrow(u.start) { return "Tomorrow" }
    return u.start.formatted(.dateTime.weekday(.wide))
}

/// A month you can click through: dots in each class's color, the shown week softly marked.
struct MiniMonth: View {
    @EnvironmentObject var model: AppModel
    @State private var month = MiniMonth.startOfMonth(Date())

    static func startOfMonth(_ d: Date) -> Date {
        Day.cal.date(from: Day.cal.dateComponents([.year, .month], from: d))!
    }

    var body: some View {
        let cal = Day.cal
        let gridStart = Day.startOfWeek(month)
        let days = (0..<42).map { cal.date(byAdding: .day, value: $0, to: gridStart)! }
        let shown = Set(model.weekDays)
        let today = Day.key(Date())
        VStack(spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(month.formatted(.dateTime.month(.wide)))
                    .font(Theme.body(13, .semibold)).foregroundStyle(Theme.ink)
                Text(month.formatted(.dateTime.year()))
                    .font(Theme.body(13)).foregroundStyle(Theme.inkSoft)
                Spacer()
                Button { stepMonth(-1) } label: { Image(systemName: "chevron.left") }
                    .help("Previous month")
                Button { stepMonth(1) } label: { Image(systemName: "chevron.right") }
                    .help("Next month")
            }
            .buttonStyle(HoverButtonStyle(padH: 4))
            .font(Theme.body(11, .semibold))
            .foregroundStyle(Theme.inkSoft)
            .padding(.bottom, 8)
            HStack(spacing: 0) {
                ForEach(Day.weekdayOrder, id: \.self) { wd in
                    Text(cal.veryShortWeekdaySymbols[wd - 1])
                        .font(Theme.body(10, .medium))
                        .foregroundStyle(Theme.inkFaint)
                        .frame(maxWidth: .infinity)
                }
            }
            .padding(.bottom, 2)
            ForEach(0..<6, id: \.self) { r in
                HStack(spacing: 0) {
                    ForEach(0..<7, id: \.self) { c in
                        dayCell(days[r * 7 + c], today: today)
                    }
                }
                .padding(.vertical, 1)
                .background {
                    if shown.contains(Day.key(days[r * 7])) {
                        RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous).fill(Theme.ink.opacity(0.055))
                    }
                }
            }
        }
        .onChange(of: model.focusDate) { _, d in
            withAnimation(.snappy) { month = MiniMonth.startOfMonth(d) }
        }
    }

    private func dayCell(_ d: Date, today: String) -> some View {
        let k = Day.key(d)
        let isToday = k == today
        let inMonth = Day.cal.isDate(d, equalTo: month, toGranularity: .month)
        let first = model.occurrences(on: k).first
        return Button { model.jump(to: d) } label: {
            VStack(spacing: 1) {
                Text(d.formatted(.dateTime.day()))
                    .font(Theme.body(11.5, isToday ? .bold : .regular))
                    .monospacedDigit()
                    .foregroundStyle(isToday ? Theme.accent : inMonth ? Theme.ink : Theme.inkFaint)
                    .frame(width: 24, height: 22)
                    .background(Circle().fill(isToday ? Theme.accent.opacity(0.14) : Color.clear))
                Circle().fill(first.map { Theme.color($0.event.colorIndex) } ?? Color.clear).frame(width: 4, height: 4)
            }
            .frame(maxWidth: .infinity)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(d.formatted(date: .complete, time: .omitted) + (first != nil ? ", has classes" : ""))
    }

    private func stepMonth(_ n: Int) {
        withAnimation(.snappy) { month = Day.cal.date(byAdding: .month, value: n, to: month)! }
    }
}

struct ClassList: View {
    @EnvironmentObject var model: AppModel

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            SectionLabel("Classes").padding(.bottom, 8)
            let list = model.classSummaries
            if list.isEmpty {
                Text("Each class you add gets a row here. You can hide one for a while, or change its color.")
                    .font(Theme.body(13))
                    .foregroundStyle(Theme.inkSoft)
                    .fixedSize(horizontal: false, vertical: true)
            }
            ForEach(list) { s in ClassRow(summary: s) }
        }
    }
}

struct ClassRow: View {
    @EnvironmentObject var model: AppModel
    let summary: ClassSummary
    @State private var hover = false
    @State private var showWheel = false

    var body: some View {
        let s = summary
        let isHidden = model.hidden.contains(s.id)
        HStack(spacing: 9) {
            Circle().fill(Theme.color(s.colorIndex)).frame(width: 8, height: 8)
            Text(s.name).font(Theme.body(13)).foregroundStyle(Theme.ink).lineLimit(1)
            Spacer(minLength: 6)
            if hover || isHidden {
                Button { model.jumpTo(classKey: s.id) } label: {
                    Image(systemName: "arrow.right.circle").font(Theme.body(11))
                }
                .buttonStyle(HoverButtonStyle(padH: 4, padV: 2))
                .foregroundStyle(Theme.inkSoft)
                .help("Jump to \(s.name)’s next class")
                Button { model.toggleHidden(s.id) } label: {
                    Image(systemName: isHidden ? "eye.slash" : "eye").font(Theme.body(11))
                }
                .buttonStyle(HoverButtonStyle(padH: 4, padV: 2))
                .foregroundStyle(Theme.inkSoft)
                .help(isHidden ? "Show \(s.name) on the calendar" : "Hide \(s.name) from the calendar")
            } else {
                Text(s.schedule).font(Theme.body(11.5)).foregroundStyle(Theme.inkSoft).lineLimit(1)
            }
        }
        .frame(height: 22)
        .padding(.horizontal, 8).padding(.vertical, 2)
        .background(RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous).fill(hover ? Theme.ink.opacity(0.05) : .clear))
        .opacity(isHidden ? 0.5 : 1)
        .padding(.horizontal, -8)
        .contentShape(Rectangle())
        .onHover { hover = $0 }
        .contextMenu {
            Menu("Color") {
                ForEach(Theme.palette.indices, id: \.self) { i in
                    Button(Theme.palette[i].name) { model.setColor(forClass: s.id, to: i) }
                }
                Divider()
                Button("Any Color…") { showWheel = true }
            }
            Button("Jump to Next Class") { model.jumpTo(classKey: s.id) }
            Button(isHidden ? "Show on Calendar" : "Hide from Calendar") { model.toggleHidden(s.id) }
        }
        .popover(isPresented: $showWheel, arrowEdge: .trailing) {
            ColorWheel(start: Theme.hex(s.colorIndex)) { model.setColor(forClass: s.id, to: Theme.custom + Int($0)) }
        }
    }
}

// MARK: - Homework

/// "Due today", "Due tomorrow", "Due Fri", "Was due Dec 1". The flag says whether it needs attention now.
func dueText(_ due: String, today: String) -> (text: String, urgent: Bool, late: Bool) {
    if due < today { return ("Was due " + Day.date(due).formatted(.dateTime.month(.abbreviated).day()), true, true) }
    if due == today { return ("Due today", true, false) }
    if due == Day.add(today, 1) { return ("Due tomorrow", false, false) }
    if due <= Day.add(today, 6) { return ("Due " + Day.date(due).formatted(.dateTime.weekday(.wide)), false, false) }
    return ("Due " + Day.date(due).formatted(.dateTime.weekday(.abbreviated).month(.abbreviated).day()), false, false)
}

struct HomeworkList: View {
    @EnvironmentObject var model: AppModel
    @State private var adding: Homework?

    var body: some View {
        TimelineView(.everyMinute) { ctx in
            let today = Day.key(ctx.date)
            let items = model.homeworkList(today: today)
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    SectionLabel("Homework")
                    Spacer()
                    Button { adding = Homework(title: "", due: Day.add(today, 1)) } label: {
                        Image(systemName: "plus").font(Theme.body(11, .semibold))
                    }
                    .buttonStyle(HoverButtonStyle(padH: 4, padV: 2))
                    .foregroundStyle(Theme.inkSoft)
                    .help("Add homework")
                    .popover(item: $adding, arrowEdge: .trailing) { h in
                        HomeworkForm(item: h, isNew: true) { adding = nil }.environmentObject(model).appearance()
                    }
                }
                .padding(.bottom, 4)
                if items.isEmpty {
                    Text("Nothing due. Add homework with +, or from a class's details.")
                        .font(Theme.body(13))
                        .foregroundStyle(Theme.inkSoft)
                        .fixedSize(horizontal: false, vertical: true)
                }
                ForEach(items) { h in HomeworkRow(item: h, today: today) }
            }
        }
    }
}

struct HomeworkRow: View {
    @EnvironmentObject var model: AppModel
    let item: Homework
    let today: String
    var compact = false
    @State private var editing: Homework?
    @State private var hover = false

    var body: some View {
        let color = model.classColorIndex(item.classKey).map(Theme.color) ?? Theme.inkSoft
        let due = dueText(item.due, today: today)
        HStack(alignment: .top, spacing: 9) {
            Button { model.toggleHomework(item.id) } label: {
                Image(systemName: item.done ? "checkmark.circle.fill" : "circle")
                    .font(Theme.body(14))
                    .foregroundStyle(item.done ? color : color.opacity(0.9))
            }
            .buttonStyle(.plain)
            .help(item.done ? "Mark as not done" : "Mark as done")
            .padding(.top, 1)
            VStack(alignment: .leading, spacing: 2) {
                Text(item.title)
                    .font(Theme.body(13))
                    .strikethrough(item.done, color: Theme.inkFaint)
                    .foregroundStyle(item.done ? Theme.inkFaint : Theme.ink)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
                HStack(spacing: 0) {
                    if !compact, let name = model.className(item.classKey) { Text(name + " · ") }
                    Text(due.text).foregroundStyle(!item.done && due.urgent ? Theme.alert : Theme.inkSoft)
                }
                .font(Theme.body(11.5))
                .foregroundStyle(Theme.inkSoft)
                .lineLimit(1)
            }
            Spacer(minLength: 4)
        }
        .padding(.vertical, 4).padding(.horizontal, 8)
        .background(RoundedRectangle(cornerRadius: Theme.r(6), style: .continuous).fill(hover ? Theme.ink.opacity(0.05) : .clear))
        .padding(.horizontal, -8)
        .contentShape(Rectangle())
        .onHover { hover = $0 }
        .onTapGesture { editing = item }
        .popover(item: $editing, arrowEdge: .trailing) { h in
            HomeworkForm(item: h, isNew: false) { editing = nil }.environmentObject(model).appearance()
        }
        .contextMenu {
            Button(item.done ? "Mark as Not Done" : "Mark as Done") { model.toggleHomework(item.id) }
            Button("Edit…") { editing = item }
            Button("Delete") { model.deleteHomework(item.id) }
        }
    }
}

struct HomeworkForm: View {
    @EnvironmentObject var model: AppModel
    @State var item: Homework
    let isNew: Bool
    let close: () -> Void
    @FocusState private var titleFocused: Bool

    var body: some View {
        let due = Binding<Date>(get: { Day.date(item.due) }, set: { item.due = Day.key($0) })
        VStack(alignment: .leading, spacing: 14) {
            Text(isNew ? "New homework" : "Edit homework")
                .font(Theme.display(17, .semibold))
                .foregroundStyle(Theme.ink)
            TextField("What's due?", text: $item.title)
                .textFieldStyle(.roundedBorder)
                .focused($titleFocused)
                .onSubmit(save)
            Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 10) {
                GridRow {
                    Text("Class").foregroundStyle(Theme.inkSoft)
                    Picker("Class", selection: $item.classKey) {
                        Text("No class").tag("")
                        ForEach(model.classSummaries) { Text($0.name).tag($0.id) }
                    }
                    .labelsHidden()
                }
                GridRow {
                    Text("Due").foregroundStyle(Theme.inkSoft)
                    DatePicker("Due", selection: due, displayedComponents: .date).labelsHidden()
                }
            }
            .font(Theme.body(13))
            if isNew, !item.classKey.isEmpty, model.nextMeetingDay(ofClass: item.classKey, after: Day.key(Date())) == item.due {
                Text("Due at the next class.").font(Theme.body(11.5)).foregroundStyle(Theme.inkSoft)
            }
            HStack {
                if !isNew {
                    Button("Delete") { model.deleteHomework(item.id); close() }
                        .buttonStyle(HoverButtonStyle(base: .red, hover: .red, padH: 7))
                }
                Spacer()
                Button("Cancel", action: close).buttonStyle(CozyButtonStyle())
                Button(isNew ? "Add" : "Save", action: save)
                    .buttonStyle(CozyButtonStyle(kind: .primary))
                    .disabled(item.title.trimmingCharacters(in: .whitespaces).isEmpty)
            }
        }
        .padding(18)
        .frame(width: 300)
        .tint(Theme.accent)
        .presentationBackground(Theme.paper)
        .onAppear { titleFocused = true }
        .onChange(of: item.classKey) { _, key in
            // A new item for a class is due at that class's next meeting, unless you've picked a day.
            guard isNew, !key.isEmpty, let d = model.nextMeetingDay(ofClass: key, after: Day.key(Date())) else { return }
            item.due = d
        }
    }

    private func save() {
        guard !item.title.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        model.saveHomework(item)
        close()
    }
}

/// Settings → Help → Report an Issue: a short form that sends a report to the developer.
struct ReportIssueForm: View {
    @EnvironmentObject var model: AppModel
    @ObservedObject private var cloud = CloudSync.shared
    let close: () -> Void
    @State private var kind = "bug"
    @State private var text = ""
    @State private var includeDetails = true
    @State private var reply = false
    @State private var sending = false
    @State private var problem: String?
    @State private var sent = false
    @FocusState private var textFocused: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if sent {
                Label("Thanks! Your report was sent.", systemImage: "checkmark.circle.fill")
                    .font(Theme.display(16, .semibold)).foregroundStyle(Theme.ink)
                Text("The developer reads every report.").font(Theme.body(12.5)).foregroundStyle(Theme.inkSoft)
                HStack { Spacer(); Button("Done", action: close).buttonStyle(CozyButtonStyle(kind: .primary)).keyboardShortcut(.defaultAction) }
            } else {
                Text("Report an Issue").font(Theme.display(17, .semibold)).foregroundStyle(Theme.ink)
                Text("Tell the developer what happened or what you'd like. Every report gets read.")
                    .font(Theme.body(12.5)).foregroundStyle(Theme.inkSoft).fixedSize(horizontal: false, vertical: true)
                Grid(alignment: .leading, horizontalSpacing: 12) {
                    GridRow {
                        Text("Type").foregroundStyle(Theme.inkSoft)
                        Picker("Type", selection: $kind) {
                            Text("Something isn't working").tag("bug")
                            Text("An idea or request").tag("idea")
                            Text("Something else").tag("other")
                        }
                        .labelsHidden()
                    }
                }
                .font(Theme.body(13))
                Text(kind == "bug" ? "What happened?" : kind == "idea" ? "Your idea" : "Your message")
                    .font(Theme.body(13)).foregroundStyle(Theme.inkSoft)
                ZStack(alignment: .topLeading) {
                    TextEditor(text: $text)
                        .font(Theme.body(13))
                        .scrollContentBackground(.hidden)
                        .focused($textFocused)
                        .padding(4)
                    if text.isEmpty {
                        Text(kind == "bug" ? "What did you do, what happened, and what did you expect instead?"
                             : kind == "idea" ? "What would you like Calendhr to do?" : "What would you like to tell the developer?")
                            .font(Theme.body(13)).foregroundStyle(Theme.inkFaint)
                            .padding(.horizontal, 9).padding(.vertical, 4)
                            .allowsHitTesting(false)
                    }
                }
                .frame(height: 120)
                .background(Theme.paper, in: RoundedRectangle(cornerRadius: Theme.r(7), style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Theme.r(7), style: .continuous).strokeBorder(Theme.line))
                Toggle(isOn: $includeDetails) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Include app details").font(Theme.body(13)).foregroundStyle(Theme.ink)
                        Text("Your macOS version, theme and number of classes. No class names or links.")
                            .font(Theme.body(11.5)).foregroundStyle(Theme.inkSoft)
                    }
                }
                .toggleStyle(.checkbox)
                if let email = cloud.email {
                    Toggle(isOn: $reply) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Let the developer reply").font(Theme.body(13)).foregroundStyle(Theme.ink)
                            Text("Sends your email, \(email), with the report.").font(Theme.body(11.5)).foregroundStyle(Theme.inkSoft)
                        }
                    }
                    .toggleStyle(.checkbox)
                }
                if let problem {
                    Text(problem).font(Theme.body(12.5)).foregroundStyle(Color(red: 0.82, green: 0.27, blue: 0.23))
                }
                HStack {
                    Spacer()
                    Button("Cancel", action: close).buttonStyle(CozyButtonStyle()).keyboardShortcut(.cancelAction)
                    Button(sending ? "Sending…" : "Send Report", action: submit)
                        .buttonStyle(CozyButtonStyle(kind: .primary))
                        .disabled(sending || text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
        .padding(18)
        .frame(width: 400)
        .tint(Theme.accent)
        .presentationBackground(Theme.paper)
        .onAppear { textFocused = true }
    }

    /// What goes along with "Include app details": nothing personal.
    private var details: String {
        let d = UserDefaults.standard
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?"
        return "Mac · Calendhr \(version) · \(ProcessInfo.processInfo.operatingSystemVersionString)"
            + " · theme \(d.string(forKey: "theme") ?? "paper"), \(d.string(forKey: "appearance") ?? "light")"
            + " · \(model.events.count) classes · exact times \(model.exactTimes ? "on" : "off")"
    }

    private func submit() {
        let body = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !body.isEmpty, !sending else { return }
        sending = true; problem = nil
        Task {
            do {
                try await cloud.sendReport(kind: kind, text: body, details: includeDetails ? details : "", reply: reply)
                withAnimation(.snappy) { sent = true }
            } catch {
                problem = error.localizedDescription
            }
            sending = false
        }
    }
}

/// In a class's details: what's still due for it, and a quick way to add more.
struct ClassHomework: View {
    let occ: Occurrence
    @ObservedObject var model: AppModel
    @State private var newTitle = ""

    var body: some View {
        let key = occ.event.key
        let today = Day.key(Date())
        let items = model.homework.filter { $0.classKey == key && (!$0.done || $0.due >= today) }
            .sorted { ($0.done ? 1 : 0, $0.due) < ($1.done ? 1 : 0, $1.due) }
        let nextDay = model.nextMeetingDay(ofClass: key, after: occ.day) ?? Day.add(occ.day, 7)
        VStack(alignment: .leading, spacing: 4) {
            SectionLabel("Homework").padding(.bottom, 2)
            ForEach(items) { h in HomeworkRow(item: h, today: today, compact: true).environmentObject(model) }
            HStack(spacing: 8) {
                Image(systemName: "plus").font(Theme.body(11, .semibold)).foregroundStyle(Theme.inkFaint)
                    .frame(width: 14)
                TextField("Add homework due \(dueText(nextDay, today: today).text.replacingOccurrences(of: "Due ", with: ""))",
                          text: $newTitle)
                    .textFieldStyle(.plain)
                    .font(Theme.body(13))
                    .onSubmit {
                        let t = newTitle.trimmingCharacters(in: .whitespaces)
                        guard !t.isEmpty else { return }
                        model.saveHomework(Homework(title: t, classKey: key, due: nextDay))
                        newTitle = ""
                    }
            }
            .padding(.vertical, 4)
        }
    }
}

// MARK: - Starting soon

/// A band over the calendar from ten minutes before a class until ten minutes into it, with Join right there.
struct StartingSoonBanner: View {
    @EnvironmentObject var model: AppModel

    var body: some View {
        TimelineView(.periodic(from: .now, by: 5)) { ctx in
            let now = ctx.date
            let soon = model.upcoming(from: now, limit: 4).first { u in
                let m = u.start.timeIntervalSince(now) / 60
                return m <= 10 && m > -10 && !model.dismissedBanners.contains(u.id)
            }
            ZStack {
                if let u = soon {
                    band(u, now: now)
                        .transition(.move(edge: .top).combined(with: .opacity))
                }
            }
            .animation(.snappy, value: soon?.id)
        }
    }

    private func band(_ u: Upcoming, now: Date) -> some View {
        let e = u.occ.event
        let secs = Int(u.start.timeIntervalSince(now))
        let status = secs > 60 ? "Starts in \(max(1, secs / 60)) min · \(rangeString(e.start, e.end))"
            : secs > -60 ? "Starting now · \(rangeString(e.start, e.end))"
            : "Started \(-secs / 60) min ago · until \(clockString(e.end))"
        return HStack(spacing: 12) {
            Image(systemName: "bell").font(Theme.body(14, .medium)).foregroundStyle(Theme.ink(e.colorIndex))
            VStack(alignment: .leading, spacing: 2) {
                Text(e.name).font(Theme.body(14, .semibold)).foregroundStyle(Theme.ink(e.colorIndex)).lineLimit(1)
                Text(status).font(Theme.body(12)).monospacedDigit().foregroundStyle(Theme.ink(e.colorIndex).opacity(0.8))
            }
            Spacer(minLength: 12)
            Button("Details") { model.reveal(u.occ) }
                .buttonStyle(CozyButtonStyle(color: e.color, small: true))
            if let link = e.links.first {
                Button { link.open() } label: {
                    Label(link.isVideo ? "Join class" : "Open link", systemImage: link.isVideo ? "video" : "arrow.up.right")
                }
                .buttonStyle(CozyButtonStyle(kind: .primary, color: e.color, small: true))
                .help(link.url)
            }
            Button { withAnimation(.snappy) { _ = model.dismissedBanners.insert(u.id) } } label: {
                Image(systemName: "xmark").font(Theme.body(10, .semibold))
            }
            .buttonStyle(HoverButtonStyle(padH: 5, padV: 4))
            .foregroundStyle(Theme.ink(e.colorIndex).opacity(0.7))
            .help("Hide this")
        }
        .padding(.horizontal, 14).padding(.vertical, 10)
        .background(RoundedRectangle(cornerRadius: Theme.r(10), style: .continuous).fill(Theme.fill(e.colorIndex)))
        .overlay(RoundedRectangle(cornerRadius: Theme.r(10), style: .continuous).strokeBorder(e.color.opacity(0.45)))
        .padding(.leading, gutterWidth + 10).padding(.trailing, 22).padding(.bottom, 12)
    }
}

// MARK: - Calendar import

struct ImportCandidate: Identifiable {
    let id = UUID()
    var event: ClassEvent
    var include = true
    var summary: String
}

struct ImportPreview: Identifiable {
    let id = UUID()
    let source: String
    var items: [ImportCandidate]
    let skipped: Int
}

/// Reads .ics calendars (Google, Apple, Outlook): one-off and weekly events from today on become classes.
enum ICS {
    private struct Prop { let name: String; let params: [String: String]; let value: String }

    static func parse(_ text: String, existing: [ClassEvent], today: String = Day.key(Date())) -> (items: [ImportCandidate], skipped: Int) {
        var lines: [String] = []
        for raw in text.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
            .components(separatedBy: "\n") {
            if (raw.hasPrefix(" ") || raw.hasPrefix("\t")), !lines.isEmpty { lines[lines.count - 1] += raw.dropFirst() }
            else { lines.append(raw) }
        }
        var blocks: [[Prop]] = []
        var cur: [Prop]?
        var nested = 0
        for l in lines {
            let up = l.uppercased()
            if up == "BEGIN:VEVENT" { cur = []; nested = 0; continue }
            if up == "END:VEVENT" { if let c = cur { blocks.append(c) }; cur = nil; continue }
            guard cur != nil else { continue }
            if up.hasPrefix("BEGIN:") { nested += 1; continue }
            if up.hasPrefix("END:") { nested -= 1; continue }
            guard nested == 0, let p = prop(l) else { continue }
            cur!.append(p)
        }

        var skipped = 0
        var out: [ImportCandidate] = []
        var colorFor: [String: Int] = Dictionary(existing.map { ($0.key, $0.colorIndex) }, uniquingKeysWith: { a, _ in a })
        var used = Set(existing.map { Theme.index($0.colorIndex) })
        for b in blocks {
            func first(_ n: String) -> Prop? { b.first { $0.name == n } }
            if first("RECURRENCE-ID") != nil { continue }
            if first("STATUS")?.value.uppercased() == "CANCELLED" { continue }
            guard let ds = first("DTSTART"), let (start, srcTZ) = date(ds) else { skipped += 1; continue }
            var end: Date
            if let de = first("DTEND"), let (d, _) = date(de) { end = d }
            else if let du = first("DURATION"), let secs = duration(du.value) { end = start.addingTimeInterval(secs) }
            else { end = start.addingTimeInterval(3600) }
            if end <= start { end = start.addingTimeInterval(3600) }
            let mins = Int(end.timeIntervalSince(start) / 60)
            guard mins <= 1440 else { skipped += 1; continue }

            let dayKey = Day.key(start)
            let startMin = Day.cal.component(.hour, from: start) * 60 + Day.cal.component(.minute, from: start)
            let name = unescape(first("SUMMARY")?.value ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            var e = ClassEvent(name: name.isEmpty ? "Untitled" : name, date: dayKey, start: startMin, end: startMin + mins)

            if let rr = first("RRULE") {
                var r: [String: String] = [:]
                for part in rr.value.split(separator: ";") {
                    let kv = part.split(separator: "=", maxSplits: 1)
                    if kv.count == 2 { r[kv[0].uppercased()] = String(kv[1]) }
                }
                let freq = r["FREQ"]?.uppercased() ?? ""
                guard ["WEEKLY", "DAILY"].contains(freq), (Int(r["INTERVAL"] ?? "1") ?? 1) == 1 else { skipped += 1; continue }
                // BYDAY is in the calendar's own time zone; move it if the start lands on another day here.
                var srcCal = Calendar(identifier: .gregorian); srcCal.timeZone = srcTZ
                let srcWD = srcCal.component(.weekday, from: start)
                let shift = Day.weekday(dayKey) - srcWD
                let codes = ["SU": 1, "MO": 2, "TU": 3, "WE": 4, "TH": 5, "FR": 6, "SA": 7]
                var days: [Int] = (r["BYDAY"] ?? "").split(separator: ",").compactMap { codes[String($0.suffix(2)).uppercased()] }
                if days.isEmpty { days = freq == "DAILY" ? Array(1...7) : [srcWD] }
                e.weekdays = Array(Set(days.map { (($0 - 1 + shift) % 7 + 7) % 7 + 1 })).sorted()
                e.repeatsWeekly = true
                if let u = r["UNTIL"], let (d, _) = date(Prop(name: "UNTIL", params: [:], value: u)) {
                    e.until = Day.key(d)
                } else if let n = Int(r["COUNT"] ?? "") {
                    let weeks = (n + e.weekdays.count - 1) / max(e.weekdays.count, 1)
                    e.until = Day.add(dayKey, weeks * 7 - 1)
                }
                for ex in b where ex.name == "EXDATE" {
                    for v in ex.value.split(separator: ",") {
                        if let (d, _) = date(Prop(name: "EXDATE", params: ex.params, value: String(v))) { e.exceptions.append(Day.key(d)) }
                    }
                }
                if let u = e.until, u < today { continue }
            } else if dayKey < today {
                continue
            }

            if existing.contains(where: { $0.key == e.key && $0.date == e.date && $0.start == e.start }) { continue }

            // Links: the event's URL, its location, and any meeting links in its description.
            var urls: [String] = []
            let desc = unescape(first("DESCRIPTION")?.value ?? "")
            for t in [first("URL")?.value ?? "", unescape(first("LOCATION")?.value ?? ""), desc] {
                urls += linksIn(t)
            }
            var seen = Set<String>()
            let links = urls.filter { seen.insert($0).inserted }.map { ClassLink(url: $0) }
            e.links = links.filter(\.isVideo) + links.filter { !$0.isVideo }
            e.links = Array(e.links.prefix(4))
            e.notes = String(desc.trimmingCharacters(in: .whitespacesAndNewlines).prefix(1500))

            if let c = colorFor[e.key] { e.colorIndex = c } else {
                let c = (0..<Theme.palette.count).first { !used.contains($0) } ?? colorFor.count % Theme.palette.count
                used.insert(c); colorFor[e.key] = c; e.colorIndex = c
            }
            let when = e.repeatsWeekly ? e.repeatText : shortDay(e.date)
            out.append(ImportCandidate(event: e, summary: "\(when) · \(clockString(e.start))"))
        }
        out.sort { ($0.event.name.lowercased(), $0.event.date) < ($1.event.name.lowercased(), $1.event.date) }
        return (out, skipped)
    }

    private static func prop(_ line: String) -> Prop? {
        var inQuote = false
        var colon: String.Index?
        for i in line.indices {
            if line[i] == "\"" { inQuote.toggle() }
            if line[i] == ":" && !inQuote { colon = i; break }
        }
        guard let c = colon else { return nil }
        let head = line[..<c].split(separator: ";")
        guard let n = head.first else { return nil }
        var params: [String: String] = [:]
        for p in head.dropFirst() {
            let kv = p.split(separator: "=", maxSplits: 1)
            if kv.count == 2 { params[kv[0].uppercased()] = kv[1].trimmingCharacters(in: CharacterSet(charactersIn: "\"")) }
        }
        return Prop(name: n.uppercased(), params: params, value: String(line[line.index(after: c)...]))
    }

    /// A date-time with its time zone. All-day dates return nil (they aren't classes).
    private static func date(_ p: Prop) -> (Date, TimeZone)? {
        var v = p.value.trimmingCharacters(in: .whitespaces)
        if p.params["VALUE"]?.uppercased() == "DATE" || v.count == 8 {
            // An UNTIL or EXDATE given as a plain date still counts as that day.
            guard p.name == "UNTIL" || p.name == "EXDATE", v.count == 8 else { return nil }
            v += "T120000"
        }
        let utc = v.hasSuffix("Z")
        if utc { v.removeLast() }
        let tz = utc ? TimeZone(identifier: "UTC")! : (p.params["TZID"].flatMap { TimeZone(identifier: $0) } ?? .current)
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian)
        f.timeZone = tz
        f.dateFormat = "yyyyMMdd'T'HHmmss"
        guard let d = f.date(from: String(v.prefix(15))) else { return nil }
        return (d, tz)
    }

    private static func duration(_ s: String) -> TimeInterval? {
        var total: Double = 0, num = "", sawT = false
        for ch in s.uppercased() {
            if ch.isNumber { num.append(ch); continue }
            let n = Double(num) ?? 0; num = ""
            switch ch {
            case "W": total += n * 604800
            case "D": total += n * 86400
            case "T": sawT = true
            case "H": total += n * 3600
            case "M": total += sawT ? n * 60 : n * 2592000
            case "S": total += n
            default: break
            }
        }
        return total > 0 ? total : nil
    }

    private static func unescape(_ s: String) -> String {
        s.replacingOccurrences(of: "\\n", with: "\n").replacingOccurrences(of: "\\N", with: "\n")
            .replacingOccurrences(of: "\\,", with: ",").replacingOccurrences(of: "\\;", with: ";")
            .replacingOccurrences(of: "\\\\", with: "\\")
    }

    private static let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
    private static func linksIn(_ t: String) -> [String] {
        guard !t.isEmpty, let d = detector else { return [] }
        return d.matches(in: t, range: NSRange(t.startIndex..., in: t)).compactMap { $0.url?.absoluteString }
            .filter { $0.hasPrefix("http") }
    }
}

extension AppModel {
    func importCalendarFile() {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [UTType(filenameExtension: "ics") ?? .data, .calendarEvent]
        panel.message = "Choose a calendar file (.ics) to bring classes in from."
        guard panel.runModal() == .OK, let url = panel.url else { return }
        guard let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1) else {
            showToast("Couldn't read that file.", undoable: false); return
        }
        prepareImport(text, source: url.lastPathComponent)
    }

    /// Fetches a calendar from its link (Google's "secret address in iCal format", a webcal:// link, …).
    func importCalendarLink(_ raw: String) async -> String? {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.lowercased().hasPrefix("webcal://") { s = "https://" + s.dropFirst(9) }
        if !s.contains("://") { s = "https://" + s }
        guard let url = URL(string: s), url.scheme?.hasPrefix("http") == true else { return "That doesn't look like a link." }
        do {
            let (data, resp) = try await URLSession.shared.data(from: url)
            guard (resp as? HTTPURLResponse).map({ (200..<300).contains($0.statusCode) }) ?? true else {
                return "That link didn't work (\((resp as? HTTPURLResponse)?.statusCode ?? 0))."
            }
            guard let text = String(data: data, encoding: .utf8), text.contains("BEGIN:VCALENDAR") else {
                return "That link isn't a calendar. Use the iCal (.ics) address."
            }
            prepareImport(text, source: url.host ?? "that calendar")
            return nil
        } catch {
            return "Couldn't reach that link."
        }
    }

    func prepareImport(_ text: String, source: String) {
        let r = ICS.parse(text, existing: events)
        guard !r.items.isEmpty else {
            showToast("No new classes from today on in \(source).", undoable: false)
            return
        }
        importPreview = ImportPreview(source: source, items: r.items, skipped: r.skipped)
    }

    func finishImport() {
        guard let p = importPreview else { return }
        let new = p.items.filter(\.include).map(\.event)
        importPreview = nil
        showingImport = false
        guard !new.isEmpty else { return }
        withAnimation(.snappy) { change("Import Calendar") { $0 += new } }
        showToast("Added \(new.count) \(new.count == 1 ? "class" : "classes") from \(p.source)")
        if let firstDay = new.map(\.date).min() { jump(to: Day.date(max(firstDay, Day.key(Date())))) }
    }
}

struct ImportCard: View {
    @EnvironmentObject var model: AppModel
    @State private var link = ""
    @State private var loading = false
    @State private var problem: String?

    var body: some View {
        ZStack {
            Color.black.opacity(0.22).ignoresSafeArea().contentShape(Rectangle()).onTapGesture { close() }
            VStack(alignment: .leading, spacing: 14) {
                if model.importPreview != nil { preview } else { start }
            }
            .padding(22)
            .frame(width: 460)
            .background(Theme.paper)
            .clipShape(RoundedRectangle(cornerRadius: Theme.r(12), style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Theme.r(12), style: .continuous).strokeBorder(Theme.line))
            .shadow(color: .black.opacity(0.2), radius: 24, y: 10)
            .tint(Theme.accent)
        }
    }

    private func close() { model.importPreview = nil; model.showingImport = false }

    @ViewBuilder private var start: some View {
        Text("Import a calendar").font(Theme.display(20, .semibold)).foregroundStyle(Theme.ink)
        Text("Bring classes in from Google Calendar, Apple Calendar, Outlook or any .ics file. You’ll pick which ones to add.")
            .font(Theme.body(13)).foregroundStyle(Theme.inkSoft).fixedSize(horizontal: false, vertical: true)
        Button("Choose a .ics File…") { model.importCalendarFile() }.buttonStyle(CozyButtonStyle())
        Rectangle().fill(Theme.line).frame(height: 1).padding(.vertical, 2)
        Text("Or paste a calendar link").font(Theme.body(12, .semibold)).foregroundStyle(Theme.inkSoft)
        HStack {
            TextField("https://… or webcal://…", text: $link).textFieldStyle(.roundedBorder).onSubmit(fetch)
            Button(loading ? "Getting…" : "Get Classes", action: fetch)
                .buttonStyle(CozyButtonStyle(kind: .primary))
                .disabled(link.trimmingCharacters(in: .whitespaces).isEmpty || loading)
        }
        Text("In Google Calendar: Settings → your calendar → “Secret address in iCal format”.")
            .font(Theme.body(11.5)).foregroundStyle(Theme.inkSoft).fixedSize(horizontal: false, vertical: true)
        if let problem { Text(problem).font(Theme.body(12)).foregroundStyle(Theme.alert) }
        HStack { Spacer(); Button("Cancel", action: close).buttonStyle(CozyButtonStyle()).keyboardShortcut(.cancelAction) }
    }

    private func fetch() {
        guard !loading, !link.trimmingCharacters(in: .whitespaces).isEmpty else { return }
        loading = true; problem = nil
        Task {
            problem = await model.importCalendarLink(link)
            loading = false
        }
    }

    @ViewBuilder private var preview: some View {
        let p = model.importPreview!
        let count = p.items.filter(\.include).count
        Text("Pick classes to add").font(Theme.display(20, .semibold)).foregroundStyle(Theme.ink)
        HStack {
            Text("\(p.items.count) found in \(p.source)" + (p.skipped > 0 ? " · \(p.skipped) all-day or unusual events left out" : ""))
                .font(Theme.body(12.5)).foregroundStyle(Theme.inkSoft).lineLimit(2)
            Spacer()
            Button(count == p.items.count ? "Select None" : "Select All") {
                let all = count != p.items.count
                for i in model.importPreview!.items.indices { model.importPreview!.items[i].include = all }
            }
            .buttonStyle(HoverButtonStyle(base: Theme.accent, padH: 6))
            .font(Theme.body(12))
        }
        ScrollView {
            VStack(spacing: 2) {
                ForEach(p.items) { c in
                    Button {
                        if let i = model.importPreview?.items.firstIndex(where: { $0.id == c.id }) {
                            model.importPreview!.items[i].include.toggle()
                        }
                    } label: {
                        HStack(spacing: 10) {
                            Image(systemName: c.include ? "checkmark.square.fill" : "square")
                                .font(Theme.body(14)).foregroundStyle(c.include ? Theme.accent : Theme.inkFaint)
                            Circle().fill(Theme.color(c.event.colorIndex)).frame(width: 8, height: 8)
                            VStack(alignment: .leading, spacing: 1) {
                                Text(c.event.name).font(Theme.body(13)).foregroundStyle(Theme.ink).lineLimit(1)
                                Text(c.summary).font(Theme.body(11.5)).foregroundStyle(Theme.inkSoft).lineLimit(1)
                            }
                            Spacer()
                            if !c.event.links.isEmpty {
                                Image(systemName: c.event.links[0].isVideo ? "video" : "link")
                                    .font(Theme.body(11)).foregroundStyle(Theme.inkSoft)
                            }
                        }
                        .padding(.vertical, 5).padding(.horizontal, 8)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .frame(maxHeight: 330)
        .background(RoundedRectangle(cornerRadius: Theme.r(8), style: .continuous).fill(Theme.sidebar))
        HStack {
            Button("Back") { model.importPreview = nil }.buttonStyle(HoverButtonStyle(padH: 7))
            Spacer()
            Button("Cancel", action: close).buttonStyle(CozyButtonStyle()).keyboardShortcut(.cancelAction)
            Button(count == 0 ? "Add Classes" : "Add \(count) \(count == 1 ? "Class" : "Classes")") { model.finishImport() }
                .buttonStyle(CozyButtonStyle(kind: .primary))
                .disabled(count == 0)
        }
    }
}

// MARK: - Menu bar

struct MenuBarView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        TimelineView(.periodic(from: .now, by: 30)) { ctx in
            let items = model.upcoming(from: ctx.date, limit: 4)
            VStack(alignment: .leading, spacing: 12) {
                SectionLabel("Up next")
                if items.isEmpty {
                    Text("No classes in the next two weeks.").font(Theme.body(13)).foregroundStyle(Theme.inkSoft)
                }
                ForEach(items) { u in
                    HStack(spacing: 10) {
                        RoundedRectangle(cornerRadius: Theme.r(1.5)).fill(u.occ.event.color).frame(width: 3, height: 30)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(u.occ.event.name).font(Theme.body(13, .semibold)).foregroundStyle(Theme.ink).lineLimit(1)
                            Text("\(whenText(u, now: ctx.date)) · \(clockString(u.occ.start))")
                                .font(Theme.body(11.5)).monospacedDigit().foregroundStyle(Theme.inkSoft)
                        }
                        Spacer(minLength: 8)
                        if let link = u.occ.event.links.first {
                            Button("Join") { link.open() }
                                .buttonStyle(CozyButtonStyle(kind: .primary, color: u.occ.event.color, small: true))
                        }
                    }
                }
                Rectangle().fill(Theme.line).frame(height: 1)
                HStack {
                    Button("Open Calendhr") {
                        openWindow(id: "main")
                        NSApp.activate(ignoringOtherApps: true)
                    }
                    Spacer()
                    Button("Quit") { NSApp.terminate(nil) }
                }
                .buttonStyle(HoverButtonStyle(base: Theme.ink, padH: 6))
                .font(Theme.body(12.5))
                .foregroundStyle(Theme.inkSoft)
            }
            .padding(16)
            .frame(width: 290)
            .background(Theme.paper)
        }
    }
}

// MARK: - Sign-in and sync
// Your account keeps one copy of your classes in the cloud (Firebase). The web version reads and writes
// the same copy, so the Mac app and the website always show the same classes.

/// The Firebase project's web settings, the same values as docs/config.js. Empty means no accounts.
enum CloudConfig {
    static let apiKey = "AIzaSyARV-g1ObhiaRciJMFDTksX6UIoaTM5-I4"
    static let projectId = "homeroom-b87a1"
    static var isSet: Bool { !apiKey.isEmpty && !projectId.isEmpty }
    /// The owner's account: this id, or the email whose SHA-256 is ownerEmailHash (a hash, as the repo is
    /// public). The owner, Devs and Mods see the Dashboard button; the Firestore rules guard what's on it.
    static let ownerUid = "e6QlAV9ZzkfybgP3yD24tQRZPrs2"
    static let ownerEmailHash = "bf52d388b9e7429d9ea919030284678aed2e06fe9ed943b9916184f4c1a40327"
    static let dashboardURL = URL(string: "https://melalalavenderlala.github.io/calendhr/dashboard.html")!
}

private struct StoredAccount: Codable {
    var uid: String
    var email: String
    var refreshToken: String
}

struct CloudError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

@MainActor
final class CloudSync: ObservableObject {
    static let shared = CloudSync()

    @Published private(set) var email: String?
    @Published private(set) var problem: String?
    @Published private(set) var syncing = false
    @Published private(set) var lastSync: Date?
    /// "owner", "dev", "mod" or "": Devs and Mods are picked by the owner on the Dashboard (roles/{email}).
    @Published private(set) var role = ""

    private weak var model: AppModel?
    private var account: StoredAccount?
    private var idToken: String?
    private var tokenExpiry = Date.distantPast
    /// The cloud copy this Mac last sent or took in; anything else in the cloud is news.
    private var lastSynced: String?
    private var pushTask: Task<Void, Never>?
    private var pollTimer: Timer?
    private var activeObserver: NSObjectProtocol?

    /// The sign-in is kept in a file only you can read (it gives access to your classes and nothing else).
    private let accountURL: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("Calendhr/account.json")

    var signedIn: Bool { account != nil }
    var isOwner: Bool { role == "owner" }

    /// Looks up this account's role. Owner by id or email; otherwise roles/{email}, if the owner added it.
    private func loadRole() async {
        guard let account else { role = ""; return }
        let em = account.email.lowercased()
        let hash = SHA256.hash(data: Data(em.utf8)).map { String(format: "%02x", $0) }.joined()
        if account.uid == CloudConfig.ownerUid || (!em.isEmpty && hash == CloudConfig.ownerEmailHash) { role = "owner"; return }
        guard !em.isEmpty, let path = em.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed.subtracting(CharacterSet(charactersIn: "/"))),
              let doc = try? await firestore("GET", path: "roles/\(path)", body: nil),
              let r = ((doc["fields"] as? [String: Any])?["role"] as? [String: Any])?["stringValue"] as? String,
              r == "dev" || r == "mod" else { role = ""; return }
        role = r
    }

    func start(model: AppModel) {
        self.model = model
        guard CloudConfig.isSet,
              let data = try? Data(contentsOf: accountURL),
              let a = try? JSONDecoder().decode(StoredAccount.self, from: data) else { return }
        account = a
        email = a.email
        watch()
        Task { await pull(launching: true); await loadRole() }
    }

    /// The synced settings as last sent or taken in, to tell when one changes on this Mac.
    private var lastSettings: SyncedSettings?
    private var settingsObserver: NSObjectProtocol?

    private func watchSettings() {
        guard settingsObserver == nil, let model else { return }
        lastSettings = SyncedSettings.current(model)
        settingsObserver = NotificationCenter.default.addObserver(forName: UserDefaults.didChangeNotification,
                                                                  object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.settingsMaybeChanged() }
        }
    }

    private func settingsMaybeChanged() {
        guard let model else { return }
        let now = SyncedSettings.current(model)
        guard now != lastSettings else { return }
        lastSettings = now
        if !model.applyingRemote { localChanged() }
    }

    private func applySettings(_ s: SyncedSettings?) {
        guard let s, let model else { return }
        model.applyRemoteSettings(s)
        lastSettings = SyncedSettings.current(model)
    }

    // MARK: Account

    func signIn(email: String, password: String) async throws {
        let r = try await post("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword",
                               ["email": email, "password": password, "returnSecureToken": true])
        try await finishSignIn(r)
    }

    func signUp(email: String, password: String) async throws {
        let r = try await post("https://identitytoolkit.googleapis.com/v1/accounts:signUp",
                               ["email": email, "password": password, "returnSecureToken": true])
        try await finishSignIn(r)
    }

    func resetPassword(email: String) async throws {
        guard !email.isEmpty else { throw CloudError(message: "Type your email above first.") }
        _ = try await post("https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode",
                           ["requestType": "PASSWORD_RESET", "email": email])
    }

    func signOut() {
        pushTask?.cancel()
        pollTimer?.invalidate(); pollTimer = nil
        if let o = activeObserver { NotificationCenter.default.removeObserver(o); activeObserver = nil }
        if let o = settingsObserver { NotificationCenter.default.removeObserver(o); settingsObserver = nil }
        try? FileManager.default.removeItem(at: accountURL)
        account = nil; idToken = nil; lastSynced = nil
        email = nil; problem = nil; lastSync = nil; role = ""
    }

    private func finishSignIn(_ r: [String: Any]) async throws {
        guard let uid = r["localId"] as? String, let token = r["idToken"] as? String,
              let refresh = r["refreshToken"] as? String else { throw CloudError(message: "Sign-in didn't work. Try again.") }
        let a = StoredAccount(uid: uid, email: (r["email"] as? String) ?? "", refreshToken: refresh)
        account = a
        idToken = token
        tokenExpiry = Date().addingTimeInterval(Double(r["expiresIn"] as? String ?? "3600") ?? 3600)
        store(a)
        email = a.email
        problem = nil
        Task { await loadRole() }
        // Keep the classes from both sides: what's in your account plus anything only on this Mac.
        syncing = true
        defer { syncing = false }
        let remote = try await fetch()
        guard let model else { return }
        var merged = remote?.events ?? []
        let ids = Set(merged.map(\.id))
        merged += model.events.filter { !ids.contains($0.id) }
        var mergedHW = remote?.homework ?? []
        let hwIDs = Set(mergedHW.map(\.id))
        mergedHW += model.homework.filter { !hwIDs.contains($0.id) }
        lastSynced = remote?.raw
        model.applyRemote(merged, homework: mergedHW)
        applySettings(remote?.settings)
        await push()
        lastSync = Date()
        watch()
        Task { await recordActivity() }
    }

    private func store(_ a: StoredAccount) {
        guard let data = try? JSONEncoder().encode(a) else { return }
        try? data.write(to: accountURL, options: .atomic)
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: accountURL.path)
    }

    // MARK: Keeping in step

    private func watch() {
        watchSettings()
        pollTimer?.invalidate()
        pollTimer = Timer.scheduledTimer(withTimeInterval: 30, repeats: true) { [weak self] _ in
            Task { @MainActor in await self?.pull() }
        }
        if activeObserver == nil {
            activeObserver = NotificationCenter.default.addObserver(forName: NSApplication.didBecomeActiveNotification,
                                                                    object: nil, queue: .main) { [weak self] _ in
                Task { @MainActor in await self?.pull() }
            }
        }
    }

    /// A change made on this Mac: send it shortly (quick edits in a row go together).
    func localChanged() {
        guard signedIn else { return }
        pushTask?.cancel()
        pushTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(1))
            guard !Task.isCancelled else { return }
            await self?.push()
            self?.pushTask = nil
        }
    }

    func syncNow() { Task { await pull() } }

    private func push() async {
        guard let model, let account,
              let data = try? JSONEncoder().encode(SaveFile(events: model.events, homework: model.homework, settings: SyncedSettings.current(model))),
              let raw = String(data: data, encoding: .utf8), raw != lastSynced else { return }
        syncing = true
        defer { syncing = false }
        do {
            let body: [String: Any] = ["fields": [
                "data": ["stringValue": raw],
                "updated": ["integerValue": String(Int64(Date().timeIntervalSince1970 * 1000))],
            ]]
            _ = try await firestore("PATCH", path: "users/\(account.uid)", body: body)
            lastSynced = raw
            lastSync = Date()
            problem = nil
        } catch {
            problem = error.localizedDescription
        }
    }

    private func pull(launching: Bool = false) async {
        guard signedIn, pushTask == nil, !syncing, let model else { return }
        syncing = true
        defer { syncing = false }
        do {
            guard let remote = try await fetch() else {
                syncing = false
                await push()  // nothing in the account yet: this Mac's classes go up
                return
            }
            problem = nil
            lastSync = Date()
            Task { await recordActivity() }
            guard remote.raw != lastSynced else { return }
            let sameSettings = remote.settings == nil || remote.settings == SyncedSettings.current(model)
            if remote.events == model.events && (remote.homework ?? model.homework) == model.homework && sameSettings {
                lastSynced = remote.raw; return
            }
            // Just opened, and this Mac saved more recently than the account changed: this Mac's copy wins.
            if launching, let saved = model.savedAt, saved > remote.updated {
                syncing = false
                await push()
                return
            }
            lastSynced = remote.raw
            model.applyRemote(remote.events, homework: remote.homework)
            applySettings(remote.settings)
        } catch {
            problem = error.localizedDescription
        }
    }

    // MARK: Activity

    private var activityDay: String?

    /// Once a day, notes that this account used Calendhr on the Mac, for the owner's dashboard.
    /// It holds dates, a class count and the theme only: no names, emails or class details.
    private func recordActivity() async {
        guard let model, let account else { return }
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = TimeZone(identifier: "UTC"); f.dateFormat = "yyyy-MM-dd"
        let today = f.string(from: Date())
        guard activityDay != today else { return }
        activityDay = today
        do {
            let old = (try await firestore("GET", path: "activity/\(account.uid)", body: nil))?["fields"] as? [String: Any] ?? [:]
            func int(_ k: String) -> Int64? { Int64((old[k] as? [String: Any])?["integerValue"] as? String ?? "") }
            let oldDays = ((old["days"] as? [String: Any])?["arrayValue"] as? [String: Any])?["values"] as? [[String: Any]] ?? []
            var days = Set(oldDays.compactMap { $0["stringValue"] as? String })
            days.insert(today)
            let now = Int64(Date().timeIntervalSince1970 * 1000)
            func iv(_ v: Int64) -> [String: Any] { ["integerValue": String(v)] }
            let theme = String((UserDefaults.standard.string(forKey: "theme") ?? "paper").prefix(20))
            let body: [String: Any] = ["fields": [
                "first": iv(int("first") ?? now), "last": iv(now), "lastMac": iv(now), "lastWeb": iv(int("lastWeb") ?? 0),
                "days": ["arrayValue": ["values": days.sorted().suffix(60).map { ["stringValue": $0] }]],
                "classes": iv(Int64(model.events.count)), "theme": ["stringValue": theme],
            ]]
            _ = try await firestore("PATCH", path: "activity/\(account.uid)", body: body)
        } catch {}
    }

    // MARK: Report an Issue

    /// Sends a report to reports/, read on the Dashboard by the owner and the Devs and Mods. It works signed
    /// in or not; the email goes along only when `reply` is on. With offensive words it's sent flagged:
    /// then only the owner's account can read it.
    func sendReport(kind: String, text: String, details: String, reply: Bool) async throws {
        guard !CloudConfig.apiKey.isEmpty else { throw CloudError(message: "Reports can't be sent from this copy of Calendhr.") }
        let url = URL(string: "https://firestore.googleapis.com/v1/projects/\(CloudConfig.projectId)/databases/(default)/documents/reports")!
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        var uid = "", email = ""
        if let account, let token = try? await freshToken() {
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            uid = account.uid
            if reply { email = account.email }
        }
        func str(_ v: String) -> [String: Any] { ["stringValue": v] }
        let text = String(text.prefix(4000)), details = String(details.prefix(600))
        let body: [String: Any] = ["fields": [
            "kind": str(kind), "text": str(text), "details": str(details),
            "flagged": ["booleanValue": OffensiveWords.found(in: text + " " + details)],
            "platform": str("mac"), "created": ["integerValue": String(Int64(Date().timeIntervalSince1970 * 1000))],
            "done": ["booleanValue": false], "uid": str(uid), "email": str(email),
        ]]
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (_, resp) = try await send(req)
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        if code == 403 { throw CloudError(message: "Reports can't be sent right now. Please try again later.") }
        guard (200..<300).contains(code) else { throw CloudError(message: "Couldn't send the report (\(code)). Please try again.") }
    }

    // MARK: Network

    private struct Remote { let raw: String; let events: [ClassEvent]; let homework: [Homework]?; let settings: SyncedSettings?; let updated: Date }

    private func fetch() async throws -> Remote? {
        guard let account else { return nil }
        guard let doc = try await firestore("GET", path: "users/\(account.uid)", body: nil),
              let fields = doc["fields"] as? [String: Any],
              let raw = (fields["data"] as? [String: Any])?["stringValue"] as? String else { return nil }
        guard let file = try? JSONDecoder().decode(SaveFile.self, from: Data(raw.utf8)) else {
            throw CloudError(message: "Couldn't read the classes in your account.")
        }
        let u = fields["updated"] as? [String: Any]
        let ms = Double(u?["integerValue"] as? String ?? "") ?? (u?["doubleValue"] as? Double) ?? 0
        return Remote(raw: raw, events: file.events, homework: file.homework, settings: file.settings, updated: Date(timeIntervalSince1970: ms / 1000))
    }

    private func firestore(_ method: String, path: String, body: [String: Any]?) async throws -> [String: Any]? {
        let token = try await freshToken()
        let url = URL(string: "https://firestore.googleapis.com/v1/projects/\(CloudConfig.projectId)/databases/(default)/documents/\(path)")!
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        if let body {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, resp) = try await send(req)
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        if method == "GET" && code == 404 { return nil }
        if code == 401 || code == 403 {
            idToken = nil
            throw CloudError(message: "Your account isn't allowed to read these classes.")
        }
        guard (200..<300).contains(code) else { throw CloudError(message: "The sync server had a problem (\(code)).") }
        return try JSONSerialization.jsonObject(with: data) as? [String: Any]
    }

    private func freshToken() async throws -> String {
        if let idToken, Date() < tokenExpiry.addingTimeInterval(-60) { return idToken }
        guard let account else { throw CloudError(message: "Not signed in.") }
        var req = URLRequest(url: URL(string: "https://securetoken.googleapis.com/v1/token?key=\(CloudConfig.apiKey)")!)
        req.httpMethod = "POST"
        req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        let refresh = account.refreshToken.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
        req.httpBody = Data("grant_type=refresh_token&refresh_token=\(refresh)".utf8)
        let (data, resp) = try await send(req)
        let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        guard (resp as? HTTPURLResponse)?.statusCode == 200, let token = json["id_token"] as? String else {
            let reason = ((json["error"] as? [String: Any])?["message"] as? String) ?? ""
            if ["TOKEN_EXPIRED", "USER_DISABLED", "USER_NOT_FOUND", "INVALID_REFRESH_TOKEN"].contains(reason) {
                signOut()
                throw CloudError(message: "Please sign in again.")
            }
            throw CloudError(message: "Couldn't reach your account.")
        }
        idToken = token
        tokenExpiry = Date().addingTimeInterval(Double(json["expires_in"] as? String ?? "3600") ?? 3600)
        if let newRefresh = json["refresh_token"] as? String, newRefresh != account.refreshToken {
            self.account?.refreshToken = newRefresh
            if let a = self.account { store(a) }
        }
        return token
    }

    private func post(_ endpoint: String, _ body: [String: Any]) async throws -> [String: Any] {
        guard CloudConfig.isSet else { throw CloudError(message: "Sign-in isn't set up yet.") }
        var req = URLRequest(url: URL(string: "\(endpoint)?key=\(CloudConfig.apiKey)")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: body)
        let (data, resp) = try await send(req)
        let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
        if (resp as? HTTPURLResponse)?.statusCode == 200 { return json }
        let reason = ((json["error"] as? [String: Any])?["message"] as? String) ?? ""
        throw CloudError(message: Self.friendly(reason))
    }

    private func send(_ req: URLRequest) async throws -> (Data, URLResponse) {
        do { return try await URLSession.shared.data(for: req) }
        catch { throw CloudError(message: "Couldn't reach the internet.") }
    }

    private static func friendly(_ reason: String) -> String {
        let code = reason.components(separatedBy: " ").first ?? reason
        switch code {
        case "EMAIL_EXISTS": return "There's already an account with that email. Try Sign In."
        case "INVALID_LOGIN_CREDENTIALS", "INVALID_PASSWORD", "EMAIL_NOT_FOUND": return "The email or password is wrong."
        case "INVALID_EMAIL", "MISSING_EMAIL": return "That email address doesn't look right."
        case "MISSING_PASSWORD": return "Enter your password."
        case "WEAK_PASSWORD": return "Use a password with 6 or more characters."
        case "TOO_MANY_ATTEMPTS_TRY_LATER": return "Too many tries. Wait a minute and try again."
        case "USER_DISABLED": return "This account has been turned off."
        case "OPERATION_NOT_ALLOWED": return "Email sign-in isn't turned on for this project yet."
        default: return reason.isEmpty ? "Something went wrong. Try again." : reason
        }
    }
}

// MARK: - Settings
// One page you can scroll straight through; the tabs on the left jump to the top of a section.

enum SettingsSection: String, CaseIterable, Identifiable {
    case account, general, calendar, resizing, reminders, backup, help
    var id: String { rawValue }
    var title: String {
        switch self {
        case .account: "Account"
        case .general: "General"
        case .calendar: "Calendar"
        case .resizing: "Moving & resizing"
        case .reminders: "Reminders"
        case .backup: "Your classes"
        case .help: "Help"
        }
    }
    var icon: String {
        switch self {
        case .account: "person.crop.circle"
        case .general: "gearshape"
        case .calendar: "calendar"
        case .resizing: "arrow.up.and.down.square"
        case .reminders: "bell"
        case .backup: "tray.full"
        case .help: "questionmark.circle"
        }
    }
}

struct SettingsView: View {
    @EnvironmentObject var model: AppModel
    @AppStorage("appearance") private var appearance = "light"
    @AppStorage("weekStartsMonday") private var weekStartsMonday = false
    @AppStorage("reminderMinutes") private var reminderMinutes = 5
    @AppStorage("showMenuBar") private var showMenuBar = true
    @AppStorage("resizeChangesTime") private var resizeChangesTime = true
    @AppStorage("snapMinutes") private var snap = 15
    @AppStorage("newClassMinutes") private var newLength = 60
    @AppStorage("dimPast") private var dimPast = true

    @ObservedObject private var cloud = CloudSync.shared
    @State private var email = ""
    @State private var password = ""
    @State private var confirmPassword = ""
    @State private var creatingAccount = false
    @State private var showPassword = false
    @State private var accountMessage: String?
    @State private var accountBusy = false

    @State private var selected: SettingsSection = .account
    @State private var scrolledTo: SettingsSection?
    @State private var jumping = false
    @State private var hoverTab: SettingsSection?
    @State private var reporting = false

    var body: some View {
        HStack(spacing: 0) {
            tabs
            Rectangle().fill(Theme.line).frame(width: 1)
            ScrollView {
                VStack(alignment: .leading, spacing: 30) {
                    ForEach(SettingsSection.allCases) { sec in
                        section(sec).id(sec)
                    }
                }
                .scrollTargetLayout()
                .padding(.horizontal, 28)
                .padding(.top, 22)
                // Room at the end so the last section can scroll up to the top too.
                .padding(.bottom, 260)
            }
            .scrollPosition(id: $scrolledTo, anchor: .top)
            .background(Theme.paper)
        }
        .frame(width: 700, height: 520)
        .background(Theme.paper)
        .tint(Theme.accent)
        .onChange(of: scrolledTo) { _, new in
            if !jumping, let new { selected = new }
        }
        .onChange(of: weekStartsMonday) { _, _ in model.realignWeek() }
        .onChange(of: reminderMinutes) { _, _ in model.scheduleReminders() }
        .sheet(isPresented: $reporting) {
            ReportIssueForm(close: { reporting = false }).environmentObject(model).appearance()
        }
    }

    private var tabs: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("Settings")
                .font(Theme.display(20, .semibold))
                .foregroundStyle(Theme.ink)
                .padding(.horizontal, 10).padding(.bottom, 12)
            ForEach(SettingsSection.allCases) { sec in
                let on = selected == sec
                Button { jump(to: sec) } label: {
                    HStack(spacing: 9) {
                        Image(systemName: sec.icon)
                            .font(Theme.body(12.5))
                            .frame(width: 18)
                            .foregroundStyle(on ? Theme.accent : Theme.inkSoft)
                        Text(sec.title)
                            .font(Theme.body(13, on ? .semibold : .regular))
                            .foregroundStyle(Theme.ink)
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, 10).padding(.vertical, 7)
                    .background(on ? Theme.accent.opacity(0.12) : hoverTab == sec ? Theme.ink.opacity(0.06) : .clear,
                                in: RoundedRectangle(cornerRadius: Theme.r(7), style: .continuous))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .onHover { inside in
                    if inside { hoverTab = sec } else if hoverTab == sec { hoverTab = nil }
                }
                .accessibilityAddTraits(on ? .isSelected : [])
            }
            Spacer()
        }
        .padding(.horizontal, 12)
        .padding(.top, 22)
        .frame(width: 196)
        .background(Theme.sidebar)
    }

    private func jump(to sec: SettingsSection) {
        jumping = true
        selected = sec
        withAnimation(.snappy(duration: 0.35)) { scrolledTo = sec }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { jumping = false }
    }

    @ViewBuilder
    private func section(_ sec: SettingsSection) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(sec.title)
                .font(Theme.display(17, .semibold))
                .foregroundStyle(Theme.ink)
            VStack(spacing: 0) { rows(sec) }
                .background(Theme.sidebar.opacity(0.55), in: RoundedRectangle(cornerRadius: Theme.r(10), style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Theme.r(10), style: .continuous).strokeBorder(Theme.line))
        }
    }

    @ViewBuilder
    private func rows(_ sec: SettingsSection) -> some View {
        switch sec {
        case .account:
            accountRows
        case .general:
            SettingRow("Appearance") {
                Picker("", selection: $appearance) {
                    Text("Light").tag("light")
                    Text("Dark").tag("dark")
                    Text("Match my Mac").tag("system")
                }
            }
            RowDivider()
            // The theme tiles get a full-width row of their own, under the title.
            VStack(alignment: .leading, spacing: 10) {
                VStack(alignment: .leading, spacing: 3) {
                    Text("Theme").font(Theme.body(13)).foregroundStyle(Theme.ink)
                    Text("Fonts, colors and shapes. Class colors stay the same.").font(Theme.body(11.5)).foregroundStyle(Theme.inkSoft)
                }
                ThemePicker().frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, 14).padding(.vertical, 10)
            RowDivider()
            SettingRow("Theme color", note: "Tints the whole theme: page, sidebar, text and buttons.") {
                AccentPicker()
            }
            RowDivider()
            SettingRow("Week starts on") {
                Picker("", selection: $weekStartsMonday) {
                    Text("Sunday").tag(false)
                    Text("Monday").tag(true)
                }
            }
            RowDivider()
            SettingRow("Menu bar", note: "Your next class and its Join button, one click away.") {
                Toggle("", isOn: $showMenuBar).toggleStyle(.switch)
            }
        case .calendar:
            SettingRow("Hour height", note: "Also on the toolbar, or ⌘= and ⌘−.") {
                Picker("", selection: Binding(get: { model.hourHeight }, set: { v in withAnimation(.snappy) { model.hourHeight = v } })) {
                    ForEach(Array(zip(hourHeightSteps, ["Snug", "Compact", "Normal", "Roomy", "Spacious", "Tall", "Tallest"])), id: \.0) { h, name in
                        Text(name).tag(h)
                    }
                }
            }
            RowDivider()
            SettingRow("Exact Times", note: "A bracket beside each class shows its exact times; overlaps are marked (⇧⌘E).") {
                Toggle("", isOn: $model.exactTimes).toggleStyle(.switch)
            }
            RowDivider()
            SettingRow("New classes last", note: "When you click an empty time or press ⌘N.") {
                Picker("", selection: $newLength) {
                    Text("30 minutes").tag(30)
                    Text("45 minutes").tag(45)
                    Text("1 hour").tag(60)
                    Text("1 hr 30 min").tag(90)
                    Text("2 hours").tag(120)
                }
            }
            RowDivider()
            SettingRow("Fade classes that are over") {
                Toggle("", isOn: $dimPast).toggleStyle(.switch)
            }
        case .resizing:
            SettingRow("Resizing changes the class time",
                       note: resizeChangesTime
                       ? "Dragging a class's bottom edge changes when it ends."
                       : "Dragging a class's bottom edge only makes its block taller, so it's easier to read. The time you set in the editor stays the same.") {
                Toggle("", isOn: $resizeChangesTime.animation(.snappy)).toggleStyle(.switch)
            }
            RowDivider()
            SettingRow("Snap to", note: "Moving and resizing step by this much.") {
                Picker("", selection: $snap) {
                    Text("5 minutes").tag(5)
                    Text("10 minutes").tag(10)
                    Text("15 minutes").tag(15)
                    Text("30 minutes").tag(30)
                }
            }
            RowDivider()
            SettingRow("Taller blocks", note: model.hasCustomBoxes
                       ? "Some blocks were made taller than their class."
                       : "No blocks have been made taller.") {
                Button("Reset All") { model.resetBoxes() }
                    .buttonStyle(CozyButtonStyle(small: true))
                    .disabled(!model.hasCustomBoxes)
            }
        case .reminders:
            SettingRow("Remind me", note: "Clicking a reminder opens the class's first link.") {
                Picker("", selection: $reminderMinutes) {
                    Text("Off").tag(0)
                    Text("1 minute before").tag(1)
                    Text("5 minutes before").tag(5)
                    Text("10 minutes before").tag(10)
                    Text("15 minutes before").tag(15)
                }
            }
        case .backup:
            SettingRow("Saved in") {
                Text((model.fileURL.path as NSString).abbreviatingWithTildeInPath)
                    .font(Theme.body(12))
                    .foregroundStyle(Theme.inkSoft)
                    .textSelection(.enabled)
                    .lineLimit(1).truncationMode(.middle)
            }
            RowDivider()
            SettingRow("Backup", note: "A copy of all your classes, links and notes.") {
                HStack(spacing: 8) {
                    Button("Export…") { model.exportBackup() }
                    Button("Import…") { model.importBackup() }
                }
                .buttonStyle(CozyButtonStyle(small: true))
            }
            RowDivider()
            SettingRow("Data folder") {
                Button("Show in Finder") { NSWorkspace.shared.activateFileViewerSelecting([model.fileURL]) }
                    .buttonStyle(CozyButtonStyle(small: true))
            }
        case .help:
            SettingRow("Report an Issue", note: "Something not working right, or an idea to make Calendhr better? It goes straight to the developer.") {
                Button("Report an Issue…") { reporting = true }
                    .buttonStyle(CozyButtonStyle(small: true))
            }
        }
    }
}

extension SettingsView {
    @ViewBuilder
    var accountRows: some View {
        if !CloudConfig.isSet {
            SettingRow("Sign-in isn't set up yet",
                       note: "Your classes are saved on this Mac. Use Export and Import below to move them to the web version.") { EmptyView() }
        } else if let signedInAs = cloud.email {
            SettingRow("Signed in as \(signedInAs)", note: syncNote) {
                HStack(spacing: 8) {
                    Button("Sync Now") { cloud.syncNow() }.disabled(cloud.syncing)
                    Button("Sign Out") { cloud.signOut() }
                }
                .buttonStyle(CozyButtonStyle(small: true))
            }
            if !cloud.role.isEmpty {
                SettingRow(cloud.isOwner ? "Role: Owner and Dev" : cloud.role == "dev" ? "Role: Dev" : "Role: Mod",
                           note: cloud.isOwner ? "You see everything on the Dashboard, flagged reports too, and choose who's a Dev or Mod there."
                               : cloud.role == "dev" ? "The Dashboard shows how many people use Calendhr, and the reports. Opens in your browser; sign in there too."
                               : "You can read the reports on the Dashboard and mark them done. Opens in your browser; sign in there too.") {
                    Button("Open Dashboard") { NSWorkspace.shared.open(CloudConfig.dashboardURL) }
                        .buttonStyle(CozyButtonStyle(small: true))
                }
            }
        } else {
            VStack(alignment: .leading, spacing: 10) {
                Text(creatingAccount ? "Make an account to keep the same classes here and in the web version."
                                     : "Sign in to keep the same classes here and in the web version.")
                    .font(Theme.body(12)).foregroundStyle(Theme.inkSoft)
                TextField("Email", text: $email)
                    .textContentType(.username)
                    .textFieldStyle(.roundedBorder)
                passwordField(creatingAccount ? "Password (6 or more characters)" : "Password", text: $password)
                    .onSubmit { if !creatingAccount { signIn() } }
                if creatingAccount {
                    passwordField("Type the password again", text: $confirmPassword)
                        .onSubmit { createAccount() }
                }
                if let accountMessage {
                    Text(accountMessage).font(Theme.body(12))
                        .foregroundStyle(accountMessage.hasPrefix("✓") ? Theme.inkSoft : Color(red: 0.8, green: 0.27, blue: 0.23))
                        .fixedSize(horizontal: false, vertical: true)
                }
                HStack(spacing: 8) {
                    if creatingAccount {
                        Button("Create Account") { createAccount() }
                            .buttonStyle(CozyButtonStyle(kind: .primary, small: true))
                    } else {
                        Button("Sign In") { signIn() }
                            .buttonStyle(CozyButtonStyle(kind: .primary, small: true))
                        Button("Forgot password?") {
                            account {
                                try await cloud.resetPassword(email: trimmedEmail)
                                accountMessage = "✓ Password reset email sent."
                            }
                        }
                        .buttonStyle(HoverButtonStyle())
                        .font(Theme.body(12))
                    }
                    Spacer()
                    Button(creatingAccount ? "Have an account? Sign in" : "New here? Create an account") {
                        creatingAccount.toggle()
                        confirmPassword = ""
                        accountMessage = nil
                    }
                    .buttonStyle(HoverButtonStyle())
                    .font(Theme.body(12))
                }
                .disabled(accountBusy)
            }
            .padding(14)
        }
    }

    private var trimmedEmail: String { email.trimmingCharacters(in: .whitespaces) }

    /// A password box with an eye button that shows what's typed.
    private func passwordField(_ placeholder: String, text: Binding<String>) -> some View {
        HStack(spacing: 4) {
            Group {
                if showPassword { TextField(placeholder, text: text) } else { SecureField(placeholder, text: text) }
            }
            .textContentType(.password)
            .textFieldStyle(.roundedBorder)
            Button { showPassword.toggle() } label: {
                Image(systemName: showPassword ? "eye.slash" : "eye").frame(width: 18)
            }
            .buttonStyle(HoverButtonStyle())
            .help(showPassword ? "Hide password" : "Show password")
            .accessibilityLabel(showPassword ? "Hide password" : "Show password")
        }
    }

    private func signIn() {
        account { try await cloud.signIn(email: trimmedEmail, password: password) }
    }

    private func createAccount() {
        guard password == confirmPassword else {
            accountMessage = "The two passwords don't match."
            return
        }
        account {
            try await cloud.signUp(email: trimmedEmail, password: password)
            confirmPassword = ""
        }
    }

    private var syncNote: String {
        if let p = cloud.problem { return p }
        if cloud.syncing { return "Syncing…" }
        if let t = cloud.lastSync { return "Synced \(t.formatted(date: .omitted, time: .shortened)). Your classes match the web version." }
        return "Your classes sync with the web version."
    }

    private func account(_ work: @escaping () async throws -> Void) {
        accountMessage = nil
        accountBusy = true
        Task {
            do { try await work(); password = "" }
            catch { accountMessage = error.localizedDescription }
            accountBusy = false
        }
    }
}

/// One line of a settings card: a label (with an optional note under it) and its control on the right.
/// A tile per theme: a tiny page in its colors with "Aa" in its heading font, so you can see the look.
struct ThemePicker: View {
    @AppStorage("theme") private var theme = "paper"
    @Environment(\.colorScheme) private var scheme

    private func sample(_ t: ThemeSpec) -> Font {
        if let f = t.display, NSFontManager.shared.availableMembers(ofFontFamily: f) != nil {
            return .custom(f, size: 17).weight(t.look == .studio ? .heavy : .semibold)
        }
        return .system(size: 17, weight: .semibold, design: .rounded)
    }

    var body: some View {
        HStack(spacing: 12) {
            ForEach(Theme.themes, id: \.id) { t in
                let c = scheme == .dark ? t.dark : t.light
                let on = t.id == theme
                let corner: CGFloat = 3 + 6 * min(t.corners, 1.4)
                Button { theme = t.id } label: {
                    VStack(spacing: 4) {
                        ZStack(alignment: .bottomTrailing) {
                            RoundedRectangle(cornerRadius: corner, style: .continuous).fill(Color(hex: c[0]))
                            Text("Aa").font(sample(t)).foregroundStyle(Color(hex: c[4]))
                                .frame(maxWidth: .infinity, maxHeight: .infinity)
                            Circle().fill(Color(hex: c[7])).frame(width: 7, height: 7).padding(5)
                        }
                        .frame(width: 50, height: 38)
                        .overlay(RoundedRectangle(cornerRadius: corner, style: .continuous)
                            .strokeBorder(t.look == .typewriter ? Color(hex: c[4]) : Color(hex: c[3]), lineWidth: t.look == .typewriter ? 1.3 : 1))
                        .padding(3)
                        .overlay(RoundedRectangle(cornerRadius: corner + 3, style: .continuous)
                            .strokeBorder(on ? Theme.accent : .clear, lineWidth: 2))
                        Text(t.name).font(.system(size: 11, weight: on ? .semibold : .regular))
                            .foregroundStyle(on ? Theme.ink : Theme.inkSoft)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .help(t.name)
                .accessibilityLabel("\(t.name) theme")
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
    }
}

// MARK: - Color wheel

/// The rainbow circle that opens the color wheel. Holding a picked color, it shows it inside a rainbow ring.
struct WheelSwatch: View {
    var color: Color? = nil
    var size: CGFloat = 18
    static let rainbow = AngularGradient(colors: [0, 1, 2, 3, 4, 5, 6].map { Color(hue: Double($0) / 6, saturation: 0.6, brightness: 1) },
                                         center: .center)
    var body: some View {
        ZStack {
            Circle().fill(WheelSwatch.rainbow)
            if let color { Circle().fill(color).padding(size * 0.2) }
        }
        .frame(width: size, height: size)
    }
}

/// The rainbow swatch at the end of a class's colors: opens the wheel and stores the color in the class.
struct AnyColorButton: View {
    @Binding var index: Int
    var size: CGFloat = 18
    var touched: () -> Void = {}
    @State private var show = false
    var body: some View {
        let on = Theme.isCustom(index)
        Button { show = true } label: {
            WheelSwatch(color: on ? Theme.color(index) : nil, size: size)
                .overlay { if on { Image(systemName: "checkmark").font(.system(size: 8, weight: .bold)).foregroundStyle(Theme.onColor(Theme.color(index))) } }
                .padding(3).contentShape(Circle())
        }
        .buttonStyle(.plain)
        .help("Any color…")
        .accessibilityLabel("Pick any color")
        .popover(isPresented: $show, arrowEdge: .bottom) {
            ColorWheel(start: Theme.hex(index)) { index = Theme.custom + Int($0); touched() }
        }
    }
}

/// Settings: your own accent color, or the theme's.
struct AccentPicker: View {
    @AppStorage("accentHex") private var accentHex = ""
    @State private var show = false
    var body: some View {
        HStack(spacing: 8) {
            if Theme.customAccent != nil {
                Button("Use the theme’s") { accentHex = "" }.buttonStyle(HoverButtonStyle(padH: 7, padV: 4))
            }
            Button { show = true } label: {
                WheelSwatch(color: Theme.accent, size: 26).contentShape(Circle())
            }
            .buttonStyle(.plain)
            .help("Pick a theme color")
            .accessibilityLabel("Pick a theme color")
            .popover(isPresented: $show, arrowEdge: .bottom) {
                ColorWheel(start: Theme.customAccent ?? Theme.current.light[7], live: false) { accentHex = String(format: "#%06X", $0) }
            }
        }
    }
}

/// A color wheel: around it for the hue, in and out for how strong, the slider for how light, or type a hex.
/// `onPick` runs when you let go (and when the wheel closes), so one drag is one change and one undo.
struct ColorWheel: View {
    let start: UInt32
    /// Off for the accent: a new accent redraws every window (which would close the wheel), so it's applied on close.
    var live = true
    let onPick: (UInt32) -> Void
    @State private var h: Double = 0
    @State private var s: Double = 0
    @State private var v: Double = 1
    @State private var hexText = ""
    @State private var last: UInt32 = 0
    @State private var ready = false
    @Environment(\.dismiss) private var dismiss

    private var rgb: UInt32 {
        let c = NSColor(hue: h / 360, saturation: s, brightness: v, alpha: 1).usingColorSpace(.sRGB) ?? .black
        func b(_ x: CGFloat) -> UInt32 { UInt32((max(0, min(1, x)) * 255).rounded()) }
        return b(c.redComponent) << 16 | b(c.greenComponent) << 8 | b(c.blueComponent)
    }
    private func load(_ x: UInt32) {
        let c = (NSColor(hex: x).usingColorSpace(.sRGB) ?? .gray)
        var hh: CGFloat = 0, ss: CGFloat = 0, vv: CGFloat = 0, a: CGFloat = 0
        c.getHue(&hh, saturation: &ss, brightness: &vv, alpha: &a)
        h = hh * 360; s = ss; v = max(0.25, vv)
    }
    private func commit() {
        hexText = String(format: "#%06X", rgb)
        if live, rgb != last { last = rgb; onPick(rgb) }
    }

    var body: some View {
        VStack(spacing: 12) {
            GeometryReader { geo in
                let R = geo.size.width / 2
                let rad = (h - 90) * .pi / 180
                ZStack {
                    Circle().fill(AngularGradient(colors: [0, 1, 2, 3, 4, 5, 6].map { Color(hue: Double($0) / 6, saturation: 1, brightness: 1) },
                                                  center: .center, startAngle: .degrees(-90), endAngle: .degrees(270)))
                    Circle().fill(RadialGradient(colors: [.white, .white.opacity(0)], center: .center, startRadius: 0, endRadius: R))
                    Circle().fill(Color.black.opacity(1 - v))
                    Circle().fill(Color(hex: rgb)).frame(width: 16, height: 16)
                        .overlay(Circle().strokeBorder(.white, lineWidth: 2.5))
                        .shadow(color: .black.opacity(0.4), radius: 2, y: 1)
                        .position(x: R + cos(rad) * s * R, y: R + sin(rad) * s * R)
                }
                .contentShape(Circle())
                .gesture(DragGesture(minimumDistance: 0)
                    .onChanged { g in
                        let dx = g.location.x - R, dy = g.location.y - R
                        h = (atan2(dx, -dy) * 180 / .pi + 360).truncatingRemainder(dividingBy: 360)
                        s = min(1, hypot(dx, dy) / R)
                        hexText = String(format: "#%06X", rgb)
                    }
                    .onEnded { _ in commit() })
            }
            .frame(width: 190, height: 190)
            Slider(value: $v, in: 0.25...1) { editing in if !editing { commit() } }
                .tint(Color(hue: h / 360, saturation: s, brightness: 1))
                .onChange(of: v) { _, _ in hexText = String(format: "#%06X", rgb) }
                .accessibilityLabel("Lightness")
            HStack(spacing: 8) {
                Circle().fill(Color(hex: rgb)).frame(width: 22, height: 22)
                    .overlay(Circle().strokeBorder(.black.opacity(0.1)))
                TextField("Hex", text: $hexText)
                    .textFieldStyle(.roundedBorder).font(.system(size: 12, design: .monospaced))
                    .onSubmit {
                        var t = hexText.trimmingCharacters(in: .whitespaces).uppercased()
                        if t.hasPrefix("#") { t.removeFirst() }
                        if t.count == 6, let x = UInt32(t, radix: 16) { load(x); commit() }
                    }
                Button("Done") { commit(); dismiss() }
                    .buttonStyle(CozyButtonStyle(kind: .primary, small: true))
            }
        }
        .padding(14)
        .frame(width: 222)
        .presentationBackground(Theme.paper)
        .onAppear { load(start); last = rgb; hexText = String(format: "#%06X", rgb) }
        .onDisappear { if rgb != last { last = rgb; onPick(rgb) } }
    }
}

struct SettingRow<Control: View>: View {
    let title: String
    let note: String?
    let control: Control
    init(_ title: String, note: String? = nil, @ViewBuilder control: () -> Control) {
        self.title = title; self.note = note; self.control = control()
    }
    var body: some View {
        HStack(alignment: .center, spacing: 16) {
            VStack(alignment: .leading, spacing: 3) {
                Text(title).font(Theme.body(13)).foregroundStyle(Theme.ink)
                if let note {
                    Text(note).font(Theme.body(11.5)).foregroundStyle(Theme.inkSoft)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 8)
            control.labelsHidden().fixedSize()
        }
        .padding(.horizontal, 14).padding(.vertical, 10)
    }
}

struct RowDivider: View {
    var body: some View { Rectangle().fill(Theme.line).frame(height: 1).padding(.leading, 14) }
}

/// The offensive-word check for Report an Issue, the same as the website's (docs/wordfilter.js).
/// A report that trips it is sent flagged: only the owner's account can read it.
enum OffensiveWords {
    /// Found anywhere, even inside a longer word.
    static let parts = ["fuck", "fuk", "fck", "fvck", "phuck", "shit", "cunt", "nigg", "nigga", "bitch", "whore",
        "slut", "fagg", "retard", "porn", "dildo", "motherf", "asshole", "arsehole", "jackass", "dumbass",
        "kike", "tranny", "kill yourself", "kill urself", "killyourself", "go die", "hope you die", "bullshit",
        "pedophile", "paedophile", "cocksuck", "blowjob", "handjob", "jerkoff", "jizz", "wanker", "twat", "nazi", "hitler"]
    /// Found only as whole words, so "class", "Dickens" or "grape" are fine.
    static let words = ["ass", "arse", "cock", "dick", "dicks", "fag", "fags", "kys", "cum", "tits", "titties",
        "wank", "spic", "chink", "dyke", "rape", "raped", "raping", "rapist", "pedo", "pedos", "pussy", "bastard", "boobs", "penis", "stfu",
        "gtfo", "wtf", "milf", "hoe", "hoes", "thot", "screw you", "piss off", "damn you", "idiot", "moron", "loser"]
    static let leet: [Character: Character] = ["0": "o", "1": "i", "!": "i", "|": "i", "3": "e", "4": "a", "@": "a",
                                               "5": "s", "$": "s", "7": "t", "+": "t", "8": "b", "9": "g"]

    /// Starred-out swears: f*ck, f**k, sh*t, b*tch, c*nt.
    static let starred = try! NSRegularExpression(pattern: #"\b(f[*#%]+c?k|f[*#%]+ck|fu[*#%]+k|sh[*#%]+t|s[*#%]+it|b[*#%]+tch|bi[*#%]+ch|c[*#%]+nt)"#, options: .caseInsensitive)

    static func found(in text: String) -> Bool {
        if starred.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)) != nil { return true }
        let t = plain(text)
        let parts1 = parts.filter { squeeze($0) == $0 }, words1 = words.filter { squeeze($0) == $0 }
        return hits(t, parts, words) || hits(squeeze(t), parts1, words1)
    }
    private static func hits(_ t: String, _ ps: [String], _ ws: [String]) -> Bool {
        let padded = " \(t) "
        return ps.contains { t.contains($0) } || ws.contains { padded.contains(" \($0) ") }
    }
    /// Letters only, one space between words, 3+ of a letter cut to two, and "f u c k" joined up.
    private static func plain(_ s: String) -> String {
        let folded = s.lowercased().folding(options: .diacriticInsensitive, locale: nil)
        var out = "", lastSpace = true
        for c in folded {
            let ch = leet[c] ?? c
            if ch >= "a" && ch <= "z" { out.append(ch); lastSpace = false }
            else if !lastSpace { out.append(" "); lastSpace = true }
        }
        out = out.trimmingCharacters(in: .whitespaces)
        var cut = "", run = 0, prev: Character = " "
        for c in out { run = c == prev ? run + 1 : 1; prev = c; if run <= 2 || c == " " { cut.append(c) } }
        // Join runs of three or more single letters.
        let tokens = cut.split(separator: " ").map(String.init)
        var result: [String] = [], i = 0
        while i < tokens.count {
            var j = i
            while j < tokens.count && tokens[j].count == 1 { j += 1 }
            if j - i >= 3 { result.append(tokens[i..<j].joined()); i = j } else { result.append(tokens[i]); i += 1 }
        }
        return result.joined(separator: " ")
    }
    private static func squeeze(_ s: String) -> String {
        var out = "", prev: Character? = nil
        for c in s where c != prev || !c.isLetter { out.append(c); prev = c }
        return out
    }
}
