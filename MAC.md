# Mac で iPad 版をビルドして確かめる

上から順に進めます。先に [AGENTS.md](AGENTS.md) を読んでください。

**この手順は、まだ Mac で試していません。** Exact の説明を読んで書いたものです。違う所があったら、直してここも書き換えてください。

| 進む所 | 要る物 |
| --- | --- |
| 1 から 5 まで | Apple シリコンの Mac、Xcode、iPad のシミュレータ |
| 6 | 上に加えて、Apple の開発者用の証明書、登録した iPad、Apple Pencil |

1 から 5 までに、署名は要りません。

## 1. そろえる

- [AGENTS.md](AGENTS.md) の「用意する」を済ませる。`prisma` と `exact` のフォルダーを並べ、固定した版の `exact` を入れる
- Xcode。iPadOS のシミュレータも入れる。`xcrun simctl list devices available` に iPad が出るか見る
- Rust の iOS 用の部品。Exact のフォルダーの中で入れる

```sh
cd exact
rustup target add aarch64-apple-ios-sim
exact setup --check    # ios ready と出る
```

- 点検の道具。画面に線を引く [AXe](https://github.com/cameroncooke/AXe) も使う

```sh
brew install swiftlint cameroncooke/axe/axe
```

`swift format` は、Xcode 16 からの Xcode に入っています。

`tools/linux-preview.patch` は Linux で画面を撮るための物です。Mac では当てません。

## 2. Linux と同じ確認をする

`prisma/app` で、AGENTS.md の「確かめる」の表の上4つを実行します。本数まで同じか見ます。

ここで落ちたら、先に Exact の版を疑います。

## 3. ビルドする

`prisma/app` で実行します。

```sh
exact build ios --sdk simulator --json
```

Swift の3つのファイルは、まだ一度もコンパイルしていません。エラーがなくなるまで直します。つまずきそうな所は [docs/handover.md](docs/handover.md) にあります。

通ったら、iPad のシミュレータで開きます。このアプリは iPad 専用なので、iPad を名前で選びます。何も選ばないと、iPhone が使われることがあります。

```sh
exact dev ios --sim "iPad Pro 13-inch (M4)"   # simctl の一覧にある名前にする
```

手で選ぶ時は `exact dev ios --pick`、画面を開かずに作るだけなら `--once` を付けます。

## 4. Swift を点検する

コンパイルが通ってから、`prisma/app` で実行します。

```sh
swiftlint lint modules
swift format lint --recursive modules
```

`.swift-format` は、行の長さを SwiftLint と同じ120文字に合わせてあります。指摘は、規則をゆるめずに、コードを直して無くします。

## 5. シミュレータで動かして確かめる

ボタンは `exact press ios <testId>`、線や座標での操作は `axe` で行います。`axe` の座標は画面の点で、画像の画素ではありません。

```sh
exact open ios / --live
axe list-simulators
axe screenshot --udid <UDID> --output list.png
axe draw 600,400 800,400 --udid <UDID>   # 線を1本引く
```

1. **画面：** 一覧、編集、設定、書き出しを、明るい画面、暗い画面、縦向きで撮り、`docs/screenshots/` と比べる
2. **ペンの線：** シミュレータでは、指の線もペンとして扱う。記号を選んでなぞり、通ったマスに記号が入るか。「下書き」で PencilKit の線が残るか
3. **2本指と3本指のタップ：** 取り消しと、やり直し
4. **保存：** 1目直してすぐホームに戻り、アプリを終わらせてから開き直しても、直した所が残っているか
5. **キーボード：** Command と +、-、0 で大きさが変わるか。Command+Z で取り消せるか
6. **書き出し：** 「PDFにする」「画像にする」「SVGにする」で共有の画面が出るか。紙の中身が `docs/screenshots/PDFの1枚.png` と同じか
7. **速さ：** 100目100段の図で、1目描くのと左右反転が止まらずに終わるか

## 6. 本物の iPad で確かめる

ここからは、自分の Apple の開発者用の証明書と、iPad を登録したプロファイルが要ります。`exact` は、どちらも作りません。証明書を選ぶのと、iPad を登録するのは、持ち主が行います。

```sh
(cd ../../exact && rustup target add aarch64-apple-ios)
exact build ios --sdk device --sign-identity <証明書の指紋> --provisioning-profile <プロファイルの場所>
```

アプリの ID は `app/app.json` の `app.id` です。プロファイルの ID と合わない時は、`--bundle-id` で渡します。

できたアプリは、Xcode の Devices and Simulators の画面から iPad に入れます。Exact の説明では、この入れ方はまだ実機で確かめられていません。

- 指では描けず、ペンだけで描けるか
- 書き味と遅れ
- 手のひらを置いた時の誤動作
- ペンを近づけた時に、置かれる記号の見本が出るか
- ペンの軸を2回たたいた時と握った時に、ペン先のまわりに記号が出て、押せるか。画面の端でもはみ出さないか
- 「端」で数字を足した後、減らす段からペンで上下になぞると、その段がずれるか
- 2本指で拡大した時、図が指の下からずれないか

## 7. 終わったら

確かめた結果を [docs/handover.md](docs/handover.md) の表に書き足し、違っていた手順をここで直します。
