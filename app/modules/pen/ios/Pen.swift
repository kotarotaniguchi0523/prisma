import ExactAppModules
import PencilKit
import UIKit
import UIKit.UIGestureRecognizerSubclass

// Exact のモジュールは、決められたクラスを継ぐ形でしか書けない。クラスには UIKit とのつなぎだけを置き、
// 計算は、このファイルの下にある関数に分ける。

final class PenModule: ExactModule {
  override class var views: [String: ExactNativeFactory] {
    [PenCanvas.tag: PenCanvas.factory { _, events in PenCanvas(events: events) }]
  }
}

// MARK: - Contract とのつなぎ

private final class PenCanvas: LocalPen_PenCanvas {
  private let surface = PenSurface()
  private var shownSketch: ShownSketch?
  // 送ったけれど、まだ Contract から戻ってきていない下書き。古い順
  private var sentSketches: [ShownSketch] = []

  override var view: UIView { surface }

  override init(events: ExactNativeEvents) {
    super.init(events: events)
    surface.report = { [weak self] signal in self?.send(signal) }
  }

  override func update(_ props: Props) {
    let next = ShownSketch(text: props.sketch, corner: corner(of: props))
    surface.corner = next.corner
    surface.cell = CGSize(width: props.cellWidth, height: props.cellHeight)
    surface.isSketching = props.sketching
    surface.isErasing = props.erasing
    // 自分が送った下書きが戻ってきただけなら、描き直さない。速く描くと、次の線を引いた後に、前の線までの下書きが戻る
    if let returned = sentSketches.firstIndex(of: next) {
      sentSketches.removeFirst(returned + 1)
      return
    }
    guard next != shownSketch else { return }
    shownSketch = next
    sentSketches = []
    surface.show(drawing(from: next.text, corner: next.corner))
  }

  override func destroy() {
    surface.report = nil
  }

  private func send(_ signal: PenSignal) {
    do {
      switch signal {
      case .tracing(let points): try emitTracing(pointsText(points))
      case .traced(let points): try emitTraced(pointsText(points))
      case .cancelled: try emitCancelled()
      case .hovered(let point): try emitHovered(point.map { pointsText([$0]) } ?? "")
      case .zoomed(let scale, let middle): try emitZoomed(Pinch(scale: scale, x: middle.x, y: middle.y))
      case .summoned(let point): try emitSummoned(pointsText([point]))
      case .undoing: try emitUndoing()
      case .redoing: try emitRedoing()
      case .sketched(let drawing):
        let sent = ShownSketch(text: sketchText(drawing, corner: surface.corner), corner: surface.corner)
        // 同じ下書きなら何も戻ってこないので、待たない
        guard sent != shownSketch else { return }
        shownSketch = sent
        sentSketches.append(sent)
        try emitSketched(sent.text)
      }
    } catch {
      NSLog("ペンの合図を送れませんでした: \(error)")
    }
  }
}

private struct ShownSketch: Equatable {
  let text: String
  let corner: CGAffineTransform
}

private enum PenSignal {
  case tracing([CGPoint])
  case traced([CGPoint])
  case cancelled
  case hovered(CGPoint?)
  case zoomed(Double, CGPoint)
  case summoned(CGPoint)
  case undoing
  case redoing
  case sketched(PKDrawing)
}

// MARK: - 触れ方

// ペンは線を引き、指は図を動かす。1本指で動かすのは、外側にある Exact の scroll に任せる
private final class PenSurface: UIView, PKCanvasViewDelegate, UIPencilInteractionDelegate {
  var report: ((PenSignal) -> Void)?
  // なぞっている途中に段が増減したり、拡大したりしたら、もう通った点も、同じマスの上に残す
  var corner = CGAffineTransform.identity {
    didSet {
      guard corner != oldValue else { return }
      let change = oldValue.inverted().concatenating(corner)
      stroke.shift(by: change)
      penPoint = penPoint?.applying(change)
    }
  }
  var cell = CGSize.zero
  // 描いている途中に道具を入れ替えると、線が切れるかもしれない。変わった時だけ入れ替える
  var isSketching = false { didSet { if isSketching != oldValue { applyMode() } } }
  var isErasing = false { didSet { if isErasing != oldValue { applyMode() } } }

  private let sketch = PKCanvasView()
  private let stroke = StrokeRecognizer()
  private var isShowing = false
  private weak var outside: UIScrollView?
  private var scrolling: [NSKeyValueObservation] = []
  private var hoveredCell: Cell?
  // ペン先が最後にいた所。軽くたたいた時に、ペン先の場所が届かないペンもある
  private var penPoint: CGPoint?
  // つまんだ指の真ん中。画面の上の場所。先に1本を離すと、recognizer は残った指の場所を答える
  private var pinchMiddle = CGPoint.zero

  init() {
    super.init(frame: .zero)
    backgroundColor = .clear
    isMultipleTouchEnabled = true

    sketch.backgroundColor = .clear
    sketch.isOpaque = false
    sketch.isScrollEnabled = false
    sketch.contentInsetAdjustmentBehavior = .never
    sketch.drawingPolicy = penOnlyPolicy
    sketch.delegate = self
    addSubview(sketch)

    stroke.allowedTouchTypes = penTouchTypes
    stroke.report = { [weak self] signal in
      if case .traced(let points) = signal { self?.penPoint = points.last }
      self?.report?(signal)
    }
    stroke.cellAt = { [weak self] point in self?.cellAt(point) }
    addGestureRecognizer(stroke)

    let hover = UIHoverGestureRecognizer(target: self, action: #selector(hovered))
    hover.allowedTouchTypes = [UITouch.TouchType.pencil.rawValue as NSNumber]
    addGestureRecognizer(hover)

    let pencil = UIPencilInteraction()
    pencil.delegate = self
    addInteraction(pencil)

    let pinch = UIPinchGestureRecognizer(target: self, action: #selector(pinched))
    pinch.allowedTouchTypes = fingerTouchTypes
    addGestureRecognizer(pinch)

    let twoFingers = fingerTap(count: 2, action: #selector(undoTapped))
    let threeFingers = fingerTap(count: 3, action: #selector(redoTapped))
    twoFingers.require(toFail: threeFingers)
    [twoFingers, threeFingers].forEach(addGestureRecognizer)
    applyMode()
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { nil }

  override func layoutSubviews() {
    super.layoutSubviews()
    placeSketch()
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    outside = enclosingScrollView(of: self)
    // 外側の scroll がペンの線を取らないようにする
    outside?.panGestureRecognizer.allowedTouchTypes = fingerTouchTypes
    scrolling = outside.map { scroll in
      [
        scroll.observe(\.contentOffset) { [weak self] _, _ in
          MainActor.assumeIsolated { self?.placeSketch() }
        },
        // 画面の大きさが変わった時は、編み図の置き直しが済んでから合わせる
        scroll.observe(\.bounds, options: [.old, .new]) { [weak self] _, change in
          guard change.oldValue?.size != change.newValue?.size else { return }
          Task { @MainActor in self?.placeSketch() }
        },
      ]
    } ?? []
    placeSketch()
  }

  private var visible: CGRect { outside.map { visiblePart(of: self, in: $0) } ?? bounds }

  // 広げた編み図は、画面の何倍もの大きさになる。下書きの紙は、見えている所にだけ置く
  private func placeSketch() {
    guard !sketch.isHidden else { return }
    let visible = self.visible
    guard sketch.frame != visible || sketch.contentSize != bounds.size else { return }
    sketch.contentSize = bounds.size
    sketch.frame = visible
    sketch.contentOffset = visible.origin
  }

  func show(_ drawing: PKDrawing) {
    isShowing = true
    sketch.drawing = drawing
    isShowing = false
    hideBlankSketch()
  }

  func canvasViewDrawingDidChange(_ canvasView: PKCanvasView) {
    guard isSketching, !isShowing else { return }
    report?(.sketched(canvasView.drawing))
  }

  private func applyMode() {
    stroke.isEnabled = !isSketching
    sketch.isUserInteractionEnabled = isSketching
    // 描いていない時は薄くして、編み図の記号を読みやすくする
    sketch.alpha = isSketching ? 1 : 0.5
    hideBlankSketch()
    // 黒で描いておけば、暗い画面では PencilKit が明るい色に変えて見せる
    sketch.tool = isErasing ? PKEraserTool(.vector) : PKInkingTool(.pencil, color: .black, width: 3)
  }

  private func hideBlankSketch() {
    sketch.isHidden = !isSketching && sketch.drawing.strokes.isEmpty
    placeSketch()
  }

  private func fingerTap(count: Int, action: Selector) -> UITapGestureRecognizer {
    let tap = UITapGestureRecognizer(target: self, action: action)
    tap.numberOfTouchesRequired = count
    tap.allowedTouchTypes = fingerTouchTypes
    return tap
  }

  @objc private func undoTapped() { report?(.undoing) }
  @objc private func redoTapped() { report?(.redoing) }

  @objc private func hovered(_ recognizer: UIHoverGestureRecognizer) {
    // 触れた直後に「離れた」と届くと、なぞっている線が消える
    guard !stroke.isTracing else {
      hoveredCell = nil
      return
    }
    let isNear = recognizer.state == .began || recognizer.state == .changed
    let point = isNear ? recognizer.location(in: self) : nil
    penPoint = point ?? penPoint
    let next = point.flatMap(cellAt)
    // 同じマスの上にいる間は、何も変わらない
    guard next != hoveredCell else { return }
    hoveredCell = next
    report?(.hovered(point))
  }

  // MARK: ペンの軸を2回たたいた時と、握った時

  // iOS 17.5 より前は、2回たたいたことだけが届く
  func pencilInteractionDidTap(_ interaction: UIPencilInteraction) {
    summon(at: nil, preferred: UIPencilInteraction.preferredTapAction)
  }

  @available(iOS 17.5, *)
  func pencilInteraction(_ interaction: UIPencilInteraction, didReceiveTap tap: UIPencilInteraction.Tap) {
    summon(at: tap.hoverPose?.location, preferred: UIPencilInteraction.preferredTapAction)
  }

  @available(iOS 17.5, *)
  func pencilInteraction(_ interaction: UIPencilInteraction, didReceiveSqueeze squeeze: UIPencilInteraction.Squeeze) {
    guard squeeze.phase == .ended else { return }
    summon(at: squeeze.hoverPose?.location, preferred: UIPencilInteraction.preferredSqueezeAction)
  }

  // 設定で「オフ」にした人には、何もしない。場所が分からなければ、見えている所の真ん中に出す
  private func summon(at point: CGPoint?, preferred: UIPencilPreferredAction) {
    guard preferred != .ignore else { return }
    let visible = self.visible
    let known = [point, penPoint].compactMap { $0 }.first(where: visible.contains)
    let center = CGPoint(x: visible.midX, y: visible.midY)
    report?(.summoned(inside(known ?? center, visible, margin: ringReach)))
  }

  private func cellAt(_ point: CGPoint) -> Cell? { cellUnder(point, corner: corner, cell: cell) }

  // 倍率を伝えるたびに図を描き直すので、1割変わるごとと、指を離した時だけ伝える
  @objc private func pinched(_ recognizer: UIPinchGestureRecognizer) {
    let isOver = recognizer.state == .ended
    guard isOver || recognizer.state == .changed else { return }
    if recognizer.numberOfTouches > 1 { pinchMiddle = recognizer.location(in: nil) }
    guard abs(recognizer.scale - 1) > (isOver ? 0 : 0.1) else { return }
    report?(.zoomed(recognizer.scale, convert(pinchMiddle, from: nil)))
    recognizer.scale = 1
  }
}

// ペン1本の線を、画面が間引いた点も含めて集める。残すのは、新しいマスに入った点だけ
private final class StrokeRecognizer: UIGestureRecognizer {
  var report: ((PenSignal) -> Void)?
  var cellAt: ((CGPoint) -> Cell?)?
  private(set) var isTracing = false
  private var points: [CGPoint] = []

  func shift(by change: CGAffineTransform) {
    points = points.map { $0.applying(change) }
  }

  override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
    guard numberOfTouches == 1, let touch = touches.first else {
      state = .failed
      return
    }
    points = [touch.location(in: view)]
    isTracing = true
    state = .began
    report?(.tracing(points))
  }

  override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent) {
    guard let touch = touches.first else { return }
    let moved = (event.coalescedTouches(for: touch) ?? [touch]).map { $0.location(in: view) }
    let longer = moved.reduce(points) { line, point in
      line.last.flatMap { cellAt?($0) } == cellAt?(point) ? line : line + [point]
    }
    state = .changed
    guard longer.count > points.count else { return }
    points = longer
    report?(.tracing(points))
  }

  override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent) {
    isTracing = false
    state = .ended
    report?(.traced(points))
  }

  override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent) {
    state = .cancelled
  }

  override func reset() {
    super.reset()
    points = []
    // 途中で道具を替えて止められた時も、ここには必ず来る
    guard isTracing else { return }
    isTracing = false
    report?(.cancelled)
  }
}

// MARK: - 計算

private let fingerTouchTypes = [UITouch.TouchType.direct.rawValue as NSNumber]

// シミュレータにはペンがないので、そこでだけ指でも描けるようにする
#if targetEnvironment(simulator)
  private let penTouchTypes = [UITouch.TouchType.pencil, .direct].map { $0.rawValue as NSNumber }
  private let penOnlyPolicy = PKCanvasViewDrawingPolicy.anyInput
#else
  private let penTouchTypes = [UITouch.TouchType.pencil.rawValue as NSNumber]
  private let penOnlyPolicy = PKCanvasViewDrawingPolicy.pencilOnly
#endif

private struct Cell: Equatable {
  let row: Int
  let column: Int
}

// 編み地の右下の角から数えたマス。同じマスかどうかを比べるためだけに使う
private func cellUnder(_ point: CGPoint, corner: CGAffineTransform, cell: CGSize) -> Cell? {
  guard cell.width > 0, cell.height > 0 else { return nil }
  return Cell(
    row: Int(((corner.ty - point.y) / cell.height).rounded(.down)),
    column: Int(((corner.tx - point.x) / cell.width).rounded(.down)))
}

// ペン先のまわりに出す道具の輪の、真ん中から端まで。palette.contract の aroundPen のいちばん遠い所
private let ringReach: CGFloat = 102

// 端から margin より内側に寄せた点。寄せる幅がなければ真ん中
private func inside(_ point: CGPoint, _ rect: CGRect, margin: CGFloat) -> CGPoint {
  let room = rect.insetBy(dx: min(margin, rect.width / 2), dy: min(margin, rect.height / 2))
  return CGPoint(x: min(max(point.x, room.minX), room.maxX), y: min(max(point.y, room.minY), room.maxY))
}

private func pointsText(_ points: [CGPoint]) -> String {
  points.map { "\(rounded($0.x)),\(rounded($0.y))" }.joined(separator: " ")
}

private func rounded(_ value: CGFloat) -> Double {
  (Double(value) * 10).rounded() / 10
}

// 下書きは、編み地の右下を原点にして、1マスを44×33とした大きさで残す。
// 上に段が増えたり、拡大したり、マスの縦横の比を変えたりしても、描いた段の上から動かない
private func corner(of props: PenCanvas.Props) -> CGAffineTransform {
  CGAffineTransform(translationX: props.originX, y: props.originY)
    .scaledBy(x: props.cellWidth / 44, y: props.cellHeight / 33)
}

private func drawing(from text: String, corner: CGAffineTransform) -> PKDrawing {
  guard let data = Data(base64Encoded: text), let saved = try? PKDrawing(data: data) else {
    return PKDrawing()
  }
  return saved.transformed(using: corner)
}

private func sketchText(_ drawing: PKDrawing, corner: CGAffineTransform) -> String {
  guard !drawing.strokes.isEmpty else { return "" }
  return drawing.transformed(using: corner.inverted()).dataRepresentation().base64EncodedString()
}

@MainActor private func visiblePart(of view: UIView, in outside: UIScrollView) -> CGRect {
  let visible = view.convert(outside.bounds, from: outside).intersection(view.bounds)
  return visible.isNull ? .zero : visible
}

@MainActor private func enclosingScrollView(of view: UIView) -> UIScrollView? {
  sequence(first: view, next: \.superview).lazy.compactMap { $0 as? UIScrollView }.first
}
