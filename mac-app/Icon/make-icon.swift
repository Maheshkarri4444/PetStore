// Cuts a square portrait into the shape of a Mac icon:  swift make-icon.swift portrait.png petStore.png
import AppKit
let a = CommandLine.arguments, n = 1024, box = CGRect(x: 100, y: 100, width: 824, height: 824)
let pic = NSImage(contentsOfFile: a[1])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let c = CGContext(data: nil, width: n, height: n, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
c.interpolationQuality = .high
let shape = NSBezierPath(); do { // a squircle: the corners flow into the sides
    let h = Double(box.width)/2, e = 5.0
    for i in 0...720 { let t = Double(i)/720*2 * .pi, x = pow(abs(cos(t)), 2/e)*h*(cos(t) < 0 ? -1 : 1), y = pow(abs(sin(t)), 2/e)*h*(sin(t) < 0 ? -1 : 1), p = NSPoint(x: box.midX + x, y: box.midY + y); i == 0 ? shape.move(to: p) : shape.line(to: p) }
    shape.close()
}
c.saveGState(); c.setShadow(offset: CGSize(width: 0, height: -10), blur: 22, color: CGColor(gray: 0, alpha: 0.3)); c.addPath(shape.cgPath); c.setFillColor(CGColor(red: 0.6, green: 0.78, blue: 0.88, alpha: 1)); c.fillPath(); c.restoreGState()
c.saveGState(); c.addPath(shape.cgPath); c.clip(); c.draw(pic, in: box); c.restoreGState()
try! NSBitmapImageRep(cgImage: c.makeImage()!).representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2]))
