// Draws Homeroom's app icon (1024×1024 PNG). Usage: make-icon <output.png>
// A cream planner page: a brick binding strip, faint hour lines, and a few classes in the app's muted colors.
import AppKit

let canvas: CGFloat = 1024
let image = NSImage(size: NSSize(width: canvas, height: canvas))
image.lockFocus()

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> NSColor {
    NSColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255, alpha: a)
}
func mix(_ hex: UInt32, _ f: CGFloat) -> NSColor { rgb(hex).blended(withFraction: f, of: rgb(0xFBF8F3)) ?? rgb(hex) }

// macOS icon grid: a rounded square inset from the canvas edge, with a soft drop shadow.
let tile = NSRect(x: 100, y: 100, width: 824, height: 824)
let shape = NSBezierPath(roundedRect: tile, xRadius: 185, yRadius: 185)
NSGraphicsContext.current?.saveGraphicsState()
let shadow = NSShadow()
shadow.shadowColor = rgb(0x3A2A1E, 0.28)
shadow.shadowBlurRadius = 28
shadow.shadowOffset = NSSize(width: 0, height: -10)
shadow.set()
rgb(0xF7F1E7).setFill()
shape.fill()
NSGraphicsContext.current?.restoreGraphicsState()

NSGraphicsContext.current?.saveGraphicsState()
shape.addClip()
// Paper, very slightly warmer toward the bottom.
NSGradient(colors: [rgb(0xFBF8F2), rgb(0xF1E8DA)])!.draw(in: tile, angle: -90)

// Binding strip
let band = NSRect(x: tile.minX, y: tile.maxY - 190, width: tile.width, height: 190)
rgb(0xBF6449).setFill()
NSBezierPath(rect: band).fill()
rgb(0xA9533B).setFill()
NSBezierPath(rect: NSRect(x: band.minX, y: band.minY, width: band.width, height: 10)).fill()

// Rings
for x in [330.0, 512.0, 694.0] {
    rgb(0x7A3F2C).setFill()
    NSBezierPath(ovalIn: NSRect(x: x - 20, y: band.minY + 72, width: 40, height: 40)).fill()
    rgb(0xF7F1E7).setFill()
    NSBezierPath(roundedRect: NSRect(x: x - 11, y: band.minY + 92, width: 22, height: 92), xRadius: 11, yRadius: 11).fill()
}

// Faint hour lines and day columns
let body = NSRect(x: tile.minX + 70, y: tile.minY + 70, width: tile.width - 140, height: band.minY - tile.minY - 110)
rgb(0xE4DACB).setFill()
for i in 0...5 {
    let y = body.minY + CGFloat(i) * body.height / 5
    NSBezierPath(rect: NSRect(x: body.minX, y: y, width: body.width, height: 4)).fill()
}
let colW = body.width / 4
for i in 1..<4 {
    NSBezierPath(rect: NSRect(x: body.minX + CGFloat(i) * colW - 2, y: body.minY, width: 4, height: body.height)).fill()
}

// Classes: pastel fill, a thin edge in the class color (like the blocks in the app)
let row = body.height / 5
let classes: [(col: Int, top: CGFloat, rows: CGFloat, hex: UInt32)] = [
    (0, 1.0, 1.6, 0x7C9E78),  // Sage
    (1, 0.4, 1.3, 0xC9805F),  // Clay
    (1, 2.4, 1.4, 0x6B90B1),  // Lake
    (2, 1.6, 2.0, 0xCB9D45),  // Honey
    (3, 0.7, 1.4, 0x9A7BA4),  // Plum
    (0, 3.3, 1.2, 0xC98894),  // Rose
]
for c in classes {
    let x = body.minX + CGFloat(c.col) * colW + 14
    let h = c.rows * row - 12
    let y = body.maxY - c.top * row - h
    let r = NSRect(x: x, y: y, width: colW - 28, height: h)
    let block = NSBezierPath(roundedRect: r, xRadius: 18, yRadius: 18)
    mix(c.hex, 0.55).setFill()
    block.fill()
    NSGraphicsContext.current?.saveGraphicsState()
    block.addClip()
    rgb(c.hex).setFill()
    NSBezierPath(rect: NSRect(x: r.minX, y: r.minY, width: 14, height: r.height)).fill()
    NSGraphicsContext.current?.restoreGraphicsState()
}
NSGraphicsContext.current?.restoreGraphicsState()

// A hairline edge so the page reads on light Docks.
rgb(0x3A2A1E, 0.10).setStroke()
shape.lineWidth = 3
shape.stroke()

image.unlockFocus()

guard let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
      let png = rep.representation(using: .png, properties: [:]) else { exit(1) }
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
