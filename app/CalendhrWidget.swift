// Calendhr's desktop and Notification Center widget: your next class, with Join, and what homework is due.
// Built by build.sh into Calendhr.app/Contents/PlugIns. It only reads the classes file the app saves.

import SwiftUI
import WidgetKit

// MARK: - Reading the app's file

private struct WLink: Decodable { var url = "" }
private struct WEvent: Decodable {
    var name = ""
    var colorIndex = 0
    var date = ""
    var start = 0
    var end = 0
    var repeatsWeekly = false
    var weekdays: [Int] = []
    var until: String?
    var exceptions: [String] = []
    var links: [WLink] = []

    var key: String { name.trimmingCharacters(in: .whitespaces).lowercased() }
    func occurs(on k: String) -> Bool {
        guard repeatsWeekly else { return date == k }
        return k >= date && (until.map { k <= $0 } ?? true) && weekdays.contains(WDay.weekday(k)) && !exceptions.contains(k)
    }
}
private struct WHomework: Decodable { var title = ""; var classKey = ""; var due = ""; var done = false }
private struct WFile: Decodable { var events: [WEvent] = []; var homework: [WHomework]? }

private enum WDay {
    static let cal = Calendar.current
    static let fmt: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()
    static func key(_ d: Date) -> String { fmt.string(from: d) }
    static func date(_ k: String) -> Date { fmt.date(from: k).map { cal.startOfDay(for: $0) } ?? cal.startOfDay(for: Date()) }
    static func weekday(_ k: String) -> Int { cal.component(.weekday, from: date(k)) }
    static func add(_ k: String, _ n: Int) -> String { key(cal.date(byAdding: .day, value: n, to: date(k))!) }
    static func at(_ k: String, _ m: Int) -> Date {
        cal.date(byAdding: .minute, value: m, to: date(k))!
    }
}

private func loadFile() -> WFile {
    // The widget runs in a sandbox, so it asks for the real home folder rather than its container's.
    let home = getpwuid(getuid()).flatMap { String(validatingUTF8: $0.pointee.pw_dir) } ?? NSHomeDirectory()
    let url = URL(fileURLWithPath: home).appendingPathComponent("Library/Application Support/Calendhr/classes.json")
    guard let data = try? Data(contentsOf: url), let f = try? JSONDecoder().decode(WFile.self, from: data) else { return WFile() }
    return f
}

// MARK: - Timeline

struct NextClass: Hashable {
    let name: String
    let colorIndex: Int
    let start: Date
    let end: Date
    let link: URL?
    var isVideo: Bool {
        guard let s = link?.absoluteString.lowercased() else { return false }
        return ["zoom", "meet.google", "teams", "webex", "whereby"].contains { s.contains($0) }
    }
}
struct DueItem: Hashable { let title: String; let colorIndex: Int?; let due: String }

struct CalendhrEntry: TimelineEntry {
    let date: Date
    let classes: [NextClass]
    let homework: [DueItem]
    let hasAnyClasses: Bool
}

private func entry(at now: Date, file: WFile) -> CalendhrEntry {
    var out: [NextClass] = []
    let today = WDay.key(now)
    for i in -1..<14 {
        let k = WDay.add(today, i)
        let occs = file.events.filter { $0.occurs(on: k) }.sorted { $0.start < $1.start }
        for e in occs {
            let s = WDay.at(k, e.start), en = WDay.at(k, e.end)
            guard en > now else { continue }
            out.append(NextClass(name: e.name, colorIndex: e.colorIndex, start: s, end: en,
                                 link: e.links.first.flatMap { URL(string: $0.url) }))
        }
        if out.count >= 4 { break }
    }
    let colors = Dictionary(file.events.map { ($0.key, $0.colorIndex) }, uniquingKeysWith: { a, _ in a })
    let hw = (file.homework ?? []).filter { !$0.done && !$0.title.isEmpty }
        .sorted { ($0.due, $0.title) < ($1.due, $1.title) }
        .map { DueItem(title: $0.title, colorIndex: colors[$0.classKey], due: $0.due) }
    return CalendhrEntry(date: now, classes: Array(out.prefix(4)), homework: hw, hasAnyClasses: !file.events.isEmpty)
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> CalendhrEntry {
        let now = Date()
        return CalendhrEntry(date: now, classes: [NextClass(name: "Biology", colorIndex: 2, start: now.addingTimeInterval(1500),
                                                            end: now.addingTimeInterval(5100), link: nil)],
                             homework: [DueItem(title: "Lab report", colorIndex: 2, due: WDay.key(now))], hasAnyClasses: true)
    }
    func getSnapshot(in context: Context, completion: @escaping (CalendhrEntry) -> Void) {
        let e = entry(at: Date(), file: loadFile())
        completion(e.hasAnyClasses ? e : placeholder(in: context))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<CalendhrEntry>) -> Void) {
        let file = loadFile()
        let now = Date()
        // A new entry whenever a class starts or ends, and at midnight; the countdown text updates by itself.
        var times: Set<Date> = [now]
        let first = entry(at: now, file: file)
        for c in first.classes { times.insert(c.start); times.insert(c.end.addingTimeInterval(1)) }
        // Each minute of the hour before the next class, so "In 12 min" stays right.
        if let next = first.classes.first(where: { $0.start > now }) {
            var t = WDay.cal.date(bySetting: .second, value: 0, of: now.addingTimeInterval(60)) ?? now
            while t < next.start && times.count < 120 {
                if next.start.timeIntervalSince(t) <= 3600 { times.insert(t) }
                t = t.addingTimeInterval(60)
            }
        }
        times.insert(WDay.cal.startOfDay(for: now.addingTimeInterval(86400)))
        let entries = times.filter { $0 >= now && $0 < now.addingTimeInterval(86400 * 2) }.sorted()
            .map { entry(at: $0, file: file) }
        completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(3600 * 3))))
    }
}

// MARK: - Look

private extension Color {
    init(light: UInt32, dark: UInt32) {
        func ns(_ h: UInt32) -> NSColor {
            NSColor(srgbRed: CGFloat((h >> 16) & 0xFF) / 255, green: CGFloat((h >> 8) & 0xFF) / 255,
                    blue: CGFloat(h & 0xFF) / 255, alpha: 1)
        }
        self.init(nsColor: NSColor(name: nil) { a in
            a.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? ns(dark) : ns(light)
        })
    }
    init(hex h: UInt32) { self.init(light: h, dark: h) }
}

private enum WTheme {
    // Paper's colors, the app's first look.
    static let paper = Color(light: 0xF8FAFB, dark: 0x14181B)
    static let ink = Color(light: 0x1C2428, dark: 0xE5EAEC)
    static let inkSoft = Color(light: 0x64707A, dark: 0x8E99A1)
    static let accent = Color(light: 0x23866A, dark: 0x4FC09A)
    static let alert = Color(light: 0xC2452D, dark: 0xF07A62)   // homework that's due or late
    static let line = Color(light: 0xDFE5E9, dark: 0x242B30)
    static let palette: [UInt32] = [0xC9805F, 0xCB9D45, 0x7C9E78, 0x939B5A, 0x6B90B1, 0x9A7BA4, 0xC98894, 0x8D8984]
    static func color(_ i: Int?) -> Color {
        guard let i else { return inkSoft }
        if i >= 0x1000000 && i < 0x2000000 { return Color(hex: UInt32(i - 0x1000000)) }  // a color-wheel color
        return Color(hex: palette[((i % palette.count) + palette.count) % palette.count])
    }
}

private func timeText(_ d: Date) -> String { d.formatted(date: .omitted, time: .shortened) }

private func dayText(_ d: Date, now: Date) -> String {
    let cal = WDay.cal
    if cal.isDate(d, inSameDayAs: now) { return "Today" }
    if cal.isDateInTomorrow(d) { return "Tomorrow" }
    return d.formatted(.dateTime.weekday(.wide))
}

private func dueLabel(_ due: String, now: Date) -> String {
    let today = WDay.key(now)
    if due < today { return "Late" }
    if due == today { return "Today" }
    if due == WDay.add(today, 1) { return "Tmrw" }
    return WDay.date(due).formatted(.dateTime.weekday(.abbreviated))
}

struct NextClassBlock: View {
    let c: NextClass
    let now: Date
    var big = false

    var body: some View {
        let live = c.start <= now
        HStack(alignment: .top, spacing: 9) {
            RoundedRectangle(cornerRadius: 1.5).fill(WTheme.color(c.colorIndex)).frame(width: 3)
            VStack(alignment: .leading, spacing: 3) {
                Text(c.name)
                    .font(.system(size: big ? 17 : 15, weight: .semibold, design: .rounded))
                    .foregroundStyle(WTheme.ink)
                    .lineLimit(2)
                Group {
                    if live {
                        Text("Now · until \(timeText(c.end))")
                    } else if c.start.timeIntervalSince(now) < 3600 {
                        Text("In \(max(1, Int((c.start.timeIntervalSince(now) / 60).rounded(.up)))) min")
                    } else {
                        Text("\(dayText(c.start, now: now)) · \(timeText(c.start))")
                    }
                }
                .font(.system(size: 12))
                .monospacedDigit()
                .foregroundStyle(live || c.start.timeIntervalSince(now) < 3600 ? WTheme.accent : WTheme.inkSoft)
                .lineLimit(1)
            }
        }
        .fixedSize(horizontal: false, vertical: true)
    }
}

/// Dark or white text, whichever reads better on a filled color (WCAG contrast).
private func onColor(_ c: Color) -> Color {
    guard let n = NSColor(c).usingColorSpace(.sRGB) else { return .white }
    func lin(_ v: CGFloat) -> CGFloat { v <= 0.03928 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
    let l = 0.2126 * lin(n.redComponent) + 0.7152 * lin(n.greenComponent) + 0.0722 * lin(n.blueComponent)
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0625 ? .white : Color(red: 0.114, green: 0.102, blue: 0.09)
}

struct JoinButton: View {
    let c: NextClass
    var body: some View {
        if let link = c.link {
            Link(destination: link) {
                Label(c.isVideo ? "Join" : "Open", systemImage: c.isVideo ? "video" : "arrow.up.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(onColor(WTheme.color(c.colorIndex)))
                    .padding(.horizontal, 10).padding(.vertical, 4)
                    .background(Capsule().fill(WTheme.color(c.colorIndex)))
            }
        }
    }
}

struct CalendhrWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: CalendhrEntry

    var body: some View {
        Group {
            switch family {
            case .systemMedium: medium
            case .systemLarge: large
            default: small
            }
        }
        .containerBackground(for: .widget) { WTheme.paper }
    }

    private var header: some View {
        Text("UP NEXT").font(.system(size: 10, weight: .semibold)).kerning(0.6).foregroundStyle(WTheme.inkSoft)
    }

    private var empty: some View {
        Text(entry.hasAnyClasses ? "No classes in the next two weeks." : "Add a class in Calendhr and it shows up here.")
            .font(.system(size: 12.5)).foregroundStyle(WTheme.inkSoft)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var small: some View {
        VStack(alignment: .leading, spacing: 8) {
            header
            if let c = entry.classes.first {
                NextClassBlock(c: c, now: entry.date)
                Spacer(minLength: 0)
                if c.link != nil { JoinButton(c: c) } else { homeworkCount }
            } else {
                empty
                Spacer(minLength: 0)
                homeworkCount
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    @ViewBuilder private var homeworkCount: some View {
        let n = entry.homework.filter { $0.due <= WDay.add(WDay.key(entry.date), 1) }.count
        if n > 0 {
            Label("\(n) homework due soon", systemImage: "checklist")
                .font(.system(size: 11.5)).foregroundStyle(WTheme.accent)
        }
    }

    private var medium: some View {
        HStack(alignment: .top, spacing: 16) {
            VStack(alignment: .leading, spacing: 8) {
                header
                if let c = entry.classes.first {
                    NextClassBlock(c: c, now: entry.date, big: true)
                    Spacer(minLength: 0)
                    JoinButton(c: c)
                } else { empty; Spacer(minLength: 0) }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            Rectangle().fill(WTheme.line).frame(width: 1)
            side.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        }
    }

    @ViewBuilder private var side: some View {
        if !entry.homework.isEmpty {
            homeworkList(limit: 4)
        } else {
            VStack(alignment: .leading, spacing: 7) {
                Text("LATER").font(.system(size: 10, weight: .semibold)).kerning(0.6).foregroundStyle(WTheme.inkSoft)
                ForEach(entry.classes.dropFirst().prefix(3), id: \.self) { c in laterRow(c) }
                if entry.classes.count < 2 {
                    Text("Nothing else coming up.").font(.system(size: 12)).foregroundStyle(WTheme.inkSoft)
                }
            }
        }
    }

    private func homeworkList(limit: Int) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Text("HOMEWORK").font(.system(size: 10, weight: .semibold)).kerning(0.6).foregroundStyle(WTheme.inkSoft)
            ForEach(entry.homework.prefix(limit), id: \.self) { h in
                HStack(spacing: 7) {
                    Image(systemName: "circle").font(.system(size: 10)).foregroundStyle(WTheme.color(h.colorIndex))
                    Text(h.title).font(.system(size: 12.5)).foregroundStyle(WTheme.ink).lineLimit(1)
                    Spacer(minLength: 4)
                    let label = dueLabel(h.due, now: entry.date)
                    Text(label).font(.system(size: 11))
                        .foregroundStyle(label == "Late" || label == "Today" ? WTheme.alert : WTheme.inkSoft)
                }
            }
            if entry.homework.count > limit {
                Text("+ \(entry.homework.count - limit) more").font(.system(size: 11)).foregroundStyle(WTheme.inkSoft)
            }
        }
    }

    private func laterRow(_ c: NextClass) -> some View {
        HStack(spacing: 7) {
            Circle().fill(WTheme.color(c.colorIndex)).frame(width: 6, height: 6)
            Text(c.name).font(.system(size: 12.5)).foregroundStyle(WTheme.ink).lineLimit(1)
            Spacer(minLength: 4)
            Text(WDay.cal.isDate(c.start, inSameDayAs: entry.date) ? timeText(c.start)
                 : c.start.formatted(.dateTime.weekday(.abbreviated)))
                .font(.system(size: 11)).monospacedDigit().foregroundStyle(WTheme.inkSoft)
        }
    }

    private var large: some View {
        VStack(alignment: .leading, spacing: 12) {
            header
            if let c = entry.classes.first {
                HStack(alignment: .top) {
                    NextClassBlock(c: c, now: entry.date, big: true)
                    Spacer()
                    JoinButton(c: c)
                }
            } else { empty }
            if entry.classes.count > 1 {
                VStack(alignment: .leading, spacing: 7) {
                    Text("LATER").font(.system(size: 10, weight: .semibold)).kerning(0.6).foregroundStyle(WTheme.inkSoft)
                    ForEach(entry.classes.dropFirst(), id: \.self) { c in laterRow(c) }
                }
            }
            Rectangle().fill(WTheme.line).frame(height: 1)
            if entry.homework.isEmpty {
                Text("No homework due.").font(.system(size: 12.5)).foregroundStyle(WTheme.inkSoft)
            } else {
                homeworkList(limit: 6)
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct CalendhrWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "CalendhrNext", provider: Provider()) { e in
            CalendhrWidgetView(entry: e)
        }
        .configurationDisplayName("Up Next")
        .description("Your next class with a Join button, and the homework that's due.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

@main
struct CalendhrWidgets: WidgetBundle {
    var body: some Widget { CalendhrWidget() }
}
