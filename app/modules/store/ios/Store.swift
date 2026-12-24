import ExactAppModules
import Foundation
import UIKit

import struct ExactModules.CallContext

// Exact のモジュールは、決められたクラスを継ぐ形でしか書けない。ファイルの読み書きは、下にある関数に分ける。
final class StoreModule: ExactModule {
  func loadFiles(context: CallContext, args: LocalStore_LoadFilesArgs) async throws -> String {
    await MainActor.run { _ = leaving }
    return try await Task.detached { try joinedFiles(in: worksFolder()) }.value
  }

  func saveFile(context: CallContext, args: LocalStore_SaveFileArgs) async throws -> Bool {
    let (name, text) = (args.name, args.text)
    return try await Task.detached {
      try Data(text.utf8).write(to: fileURL(name, in: worksFolder()), options: .atomic)
      return true
    }.value
  }

  func removeFile(context: CallContext, args: LocalStore_RemoveFileArgs) async throws -> Bool {
    let name = args.name
    return try await Task.detached {
      let file = try fileURL(name, in: worksFolder())
      guard FileManager.default.fileExists(atPath: file.path) else { return false }
      try FileManager.default.removeItem(at: file)
      return true
    }.value
  }
}

// 直してすぐアプリを離れても、書き終えられるように、しばらく動き続ける。最初に使った時から見張る
@MainActor private let leaving = NotificationCenter.default.addObserver(
  forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main
) { _ in
  MainActor.assumeIsolated { stayAwake() }
}

@MainActor private func stayAwake() {
  let app = UIApplication.shared
  let work = app.beginBackgroundTask(withName: "作品の保存")
  Task { @MainActor in
    try? await Task.sleep(nanoseconds: 5_000_000_000)
    app.endBackgroundTask(work)
  }
}

// アプリを消すまで残る場所。iPad のバックアップにも入る
private func worksFolder() throws -> URL {
  let folder = try FileManager.default.url(
    for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true
  ).appendingPathComponent("works", isDirectory: true)
  try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
  return folder
}

private func fileURL(_ name: String, in folder: URL) throws -> URL {
  guard name.range(of: #"\A[a-z0-9-]{1,60}\z"#, options: .regularExpression) != nil else {
    throw CocoaError(.fileWriteInvalidFileName)
  }
  return folder.appendingPathComponent(name).appendingPathExtension("txt")
}

// 1つでも読めなければ失敗にする。読めなかった作品を、無いものとして上書きしないため
private func joinedFiles(in folder: URL) throws -> String {
  try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
    .filter { $0.pathExtension == "txt" }
    .sorted { $0.lastPathComponent < $1.lastPathComponent }
    .map { "=== \($0.deletingPathExtension().lastPathComponent)\n" + (try String(contentsOf: $0, encoding: .utf8)) }
    .joined(separator: "\n")
}
