import ExactAppModules
import UIKit

import struct ExactModules.CallContext

// Exact のモジュールは、決められたクラスを継ぐ形でしか書けない。描く計算は、下にある関数に分ける。
final class PaperModule: ExactModule {
  func sharePaper(context: CallContext, args: LocalPaper_SharePaperArgs) async throws -> Bool {
    let (name, pages, form) = (args.name, pagesIn(args.pages), args.form)
    let files = try await Task.detached {
      switch form {
      case "png": try saved(pages, name: name, as: form, picture)
      case "svg": try saved(pages, name: name, as: form) { Data(svg($0).utf8) }
      default: [try savedPdf(pages, name: name)]
      }
    }.value
    return try await share(files)
  }
}

// MARK: - 共有の画面

@MainActor private func share(_ files: [URL]) async throws -> Bool {
  // 前の画面が閉じている途中だと、出せずに終わる。動き終わるまで、長くても2秒だけ待つ
  for _ in 0..<40 where topScreen()?.transitionCoordinator != nil {
    try await Task.sleep(nanoseconds: 50_000_000)
  }
  guard let screen = topScreen() else { throw CocoaError(.featureUnsupported) }
  let sheet = UIActivityViewController(activityItems: files, applicationActivities: nil)
  // iPad では、どこから出すかを決めないと落ちる。画面の真ん中から、矢印なしで出す
  sheet.popoverPresentationController?.sourceView = screen.view
  sheet.popoverPresentationController?.sourceRect = CGRect(
    x: screen.view.bounds.midX, y: screen.view.bounds.midY, width: 0, height: 0)
  sheet.popoverPresentationController?.permittedArrowDirections = []
  return try await withCheckedThrowingContinuation { finished in
    var isWaiting = true
    let finish = { (result: Result<Bool, Error>) in
      guard isWaiting else { return }
      isWaiting = false
      finished.resume(with: result)
    }
    sheet.completionWithItemsHandler = { [weak sheet] activity, isDone, _, error in
      // 送り先を1つやめただけで、共有の画面がまだ開いているなら、閉じた時にもう一度呼ばれる
      let isOpen = sheet?.presentingViewController != nil && sheet?.isBeingDismissed == false
      if activity != nil, !isDone, error == nil, isOpen { return }
      finish(error.map { .failure($0) } ?? .success(isDone))
    }
    screen.present(sheet, animated: true)
    if sheet.presentingViewController == nil { finish(.failure(CocoaError(.featureUnsupported))) }
  }
}

@MainActor private func topScreen() -> UIViewController? {
  let window = UIApplication.shared.connectedScenes
    .compactMap { $0 as? UIWindowScene }
    .flatMap(\.windows)
    .first(where: \.isKeyWindow)
  guard let root = window?.rootViewController else { return nil }
  // 閉じかけの画面の上には出せない
  return sequence(first: root) { $0.presentedViewController.flatMap { $0.isBeingDismissed ? nil : $0 } }
    .reduce(root) { $1 }
}

// MARK: - ファイルにする

// 1枚の大きさと、そこに描く指図
private struct Page: Sendable {
  let size: CGSize
  let lines: [String]
}

private func pagesIn(_ text: String) -> [Page] {
  text.components(separatedBy: "page\t").dropFirst().map { page in
    let lines = page.split(separator: "\n").map(String.init)
    let size = (lines.first ?? "").split(separator: "\t").map(number)
    return Page(size: CGSize(width: size.first ?? 595, height: size.last ?? 842), lines: Array(lines.dropFirst()))
  }
}

private func savedPdf(_ pages: [Page], name: String) throws -> URL {
  let file = fileNamed(name).appendingPathExtension("pdf")
  try UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 595, height: 842)).writePDF(to: file) { pdf in
    for page in pages {
      pdf.beginPage(withBounds: CGRect(origin: .zero, size: page.size), pageInfo: [:])
      draw(page, in: pdf.cgContext)
    }
  }
  return file
}

// 紙1枚ごとに、1つのファイルにする
private func saved(_ pages: [Page], name: String, as form: String, _ data: (Page) -> Data) throws -> [URL] {
  try pages.enumerated().map { i, page in
    let file = fileNamed(pages.count == 1 ? name : "\(name.prefix(50)) \(i + 1)").appendingPathExtension(form)
    try data(page).write(to: file, options: .atomic)
    return file
  }
}

private func picture(_ page: Page) -> Data {
  // A4 を印刷しても粗く見えない、1インチ216点
  let format = UIGraphicsImageRendererFormat()
  (format.scale, format.opaque) = (3, true)
  return UIGraphicsImageRenderer(size: page.size, format: format).pngData { image in
    UIColor.white.setFill()
    image.fill(CGRect(origin: .zero, size: page.size))
    draw(page, in: image.cgContext)
  }
}

// 線の書き方は SVG と同じなので、指図の文字をそのまま入れる
private func svg(_ page: Page) -> String {
  let (wide, tall) = (page.size.width, page.size.height)
  let drawn = page.lines.enumerated().reduce(into: (body: "", origin: "0 0")) { drawn, line in
    let parts = line.element.split(separator: "\t", omittingEmptySubsequences: false).map(String.init)
    let place = "transform=\"translate(\(drawn.origin))\""
    switch (parts.first, parts.count) {
    case ("at", 3):
      drawn.origin = "\(parts[1]) \(parts[2])"
    case ("clip", 5):
      drawn.body += """
        </g><clipPath id="c\(line.offset)">
        <rect x="\(parts[1])" y="\(parts[2])" width="\(parts[3])" height="\(parts[4])"/></clipPath>
        <g clip-path="url(#c\(line.offset))">

        """
    case ("fill", 3):
      drawn.body += "<path \(place) fill=\"\(parts[1])\" d=\"\(parts[2])\"/>\n"
    case ("line", 4):
      drawn.body += """
        <path \(place) fill="none" stroke="\(parts[1])" stroke-width="\(parts[2])" \
        stroke-linecap="round" stroke-linejoin="round" d="\(parts[3])"/>

        """
    case ("text", 6):
      let words = parts[5].replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
      drawn.body += """
        <text \(place) font-family="sans-serif" fill="#1b2024" text-anchor="\(parts[1])" \
        font-size="\(parts[2])" x="\(parts[3])" y="\(parts[4])">\(words)</text>

        """
    default:
      break
    }
  }
  return """
    <svg xmlns="http://www.w3.org/2000/svg" width="\(wide)" height="\(tall)" viewBox="0 0 \(wide) \(tall)">
    <rect width="100%" height="100%" fill="white"/>
    <g>\(drawn.body)</g>
    </svg>
    """
}

private func fileNamed(_ name: String) -> URL {
  // 長すぎる名前では、ファイルを作れない
  let plainName = name.components(separatedBy: CharacterSet(charactersIn: "/:\\")).joined(separator: " ")
  let safeName = String(plainName.prefix(60))
  return FileManager.default.temporaryDirectory.appendingPathComponent(safeName.isEmpty ? "編み図" : safeName)
}

// MARK: - 描く

// 次の線と文字の原点と、線を描いてよい範囲
private struct Place {
  var origin = CGPoint.zero
  var clip: CGRect?
}

// 1行に1つの指図を、上から順に描く。書き方は chart/print.contract の初めにある
private func draw(_ page: Page, in context: CGContext) {
  _ = page.lines.reduce(into: Place()) { place, line in
    let parts = line.split(separator: "\t", omittingEmptySubsequences: false).map(String.init)
    let numbers = parts.dropFirst().map(number)
    switch (parts.first, parts.count) {
    case ("at", 3):
      place.origin = CGPoint(x: numbers[0], y: numbers[1])
    case ("clip", 5):
      place.clip = CGRect(x: numbers[0], y: numbers[1], width: numbers[2], height: numbers[3])
    case ("fill", 3):
      let shape = path(parts[2], from: place.origin)
      clipped(context, to: place.clip) {
        color(parts[1]).setFill()
        shape.fill()
      }
    case ("line", 4):
      let shape = path(parts[3], from: place.origin)
      (shape.lineWidth, shape.lineCapStyle, shape.lineJoinStyle) = (numbers[1], .round, .round)
      clipped(context, to: place.clip) {
        color(parts[1]).setStroke()
        shape.stroke()
      }
    case ("text", 6):
      write(
        parts[5], anchor: parts[1], size: numbers[1],
        at: CGPoint(x: place.origin.x + numbers[2], y: place.origin.y + numbers[3]))
    default:
      break
    }
  }
}

// いちど切り抜いた範囲は、広げられない。描くたびに切り抜いて、すぐ元に戻す
private func clipped(_ context: CGContext, to clip: CGRect?, _ body: () -> Void) {
  context.saveGState()
  if let clip { context.clip(to: clip) }
  body()
  context.restoreGState()
}

private func write(_ text: String, anchor: String, size: CGFloat, at point: CGPoint) {
  let font = UIFont.systemFont(ofSize: size)
  let words = NSAttributedString(string: text, attributes: [.font: font, .foregroundColor: color("#1b2024")])
  let shift = anchor == "middle" ? words.size().width / 2 : anchor == "end" ? words.size().width : 0
  words.draw(at: CGPoint(x: point.x - shift, y: point.y - font.ascender))
}

private func number(_ text: some StringProtocol) -> CGFloat { CGFloat(Double(text) ?? 0) }

// 「#1b2024」の形
private func color(_ hex: String) -> UIColor {
  let value = Int(hex.dropFirst(), radix: 16) ?? 0
  return UIColor(
    red: CGFloat(value >> 16 & 255) / 255, green: CGFloat(value >> 8 & 255) / 255,
    blue: CGFloat(value & 255) / 255, alpha: 1)
}

// chart/draw.contract が使う書き方だけを読む。大文字の M L H V と、小文字の h v l c q a z
private func path(_ d: String, from origin: CGPoint) -> UIBezierPath {
  let path = UIBezierPath()
  for step in d.matches(of: /([A-Za-z])([^A-Za-z]*)/) {
    extend(path, command: String(step.output.1), numbers: step.output.2.split(separator: " ").map(number))
  }
  path.apply(CGAffineTransform(translationX: origin.x, y: origin.y))
  return path
}

private func extend(_ path: UIBezierPath, command: String, numbers: [CGFloat]) {
  let now = path.isEmpty ? .zero : path.currentPoint
  func ahead(_ i: Int) -> CGPoint { CGPoint(x: now.x + numbers[i], y: now.y + numbers[i + 1]) }
  switch (command, numbers.count) {
  case ("M", 2): path.move(to: CGPoint(x: numbers[0], y: numbers[1]))
  case ("L", 2): path.addLine(to: CGPoint(x: numbers[0], y: numbers[1]))
  case ("H", 1): path.addLine(to: CGPoint(x: numbers[0], y: now.y))
  case ("V", 1): path.addLine(to: CGPoint(x: now.x, y: numbers[0]))
  case ("h", 1): path.addLine(to: CGPoint(x: now.x + numbers[0], y: now.y))
  case ("v", 1): path.addLine(to: CGPoint(x: now.x, y: now.y + numbers[0]))
  case ("l", 2): path.addLine(to: ahead(0))
  case ("c", 6): path.addCurve(to: ahead(4), controlPoint1: ahead(0), controlPoint2: ahead(2))
  case ("q", 4): path.addQuadCurve(to: ahead(2), controlPoint: ahead(0))
  // 丸は、半円を2つつなげて描いてある
  case ("a", 7):
    let start: CGFloat = numbers[5] > 0 ? .pi : 0
    path.addArc(
      withCenter: CGPoint(x: now.x + numbers[5] / 2, y: now.y), radius: numbers[0],
      startAngle: start, endAngle: start - .pi, clockwise: false)
  case ("z", 0): path.close()
  default: break
  }
}
