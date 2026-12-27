# Linux で画面を撮る

Mac がなくても、iPad と同じ大きさの画面を撮れます。見た目の確認だけに使います。iPad 版の代わりにはなりません。

## 用意する

[AGENTS.md](../AGENTS.md) の「用意する」のほかに、次の物が要ります。Ubuntu 24.04 での名前です。

```sh
sudo apt install build-essential pkg-config libgtk-4-dev xvfb xdotool x11-utils imagemagick dbus-x11 fonts-noto-cjk
```

いまの版の Linux 版 Exact は、状態で変わる線を描けません。`tools/linux-preview.patch` を当てた `exact` を、別に作ります。

```sh
tools/linux-host.sh ../exact   # 何分もかかる。../exact は、固定した版の Exact の場所
export EXACT_LINUX=$(cd ../exact && pwd)/target/host-dev/exact
```

`tools/linux-host.sh` は、`../exact` のソースを書き換えます。iPad 版を作る時は、`git -C ../exact checkout .` で戻します。

パッチは Exact のコードを直すもので、Exact は MIT ライセンスです。文面は `tools/linux-preview.LICENSE` にあります。

## 撮る

```sh
tools/preview.sh build
tools/preview.sh shot /work/1 out.png
tools/preview.sh shot /work/1/settings settings.png
tools/preview.sh shot /work/1 tapped.png "mousemove 604 451 click 1"
```

- `DARK=1 tools/preview.sh build` は、暗い画面で作ります。
- `SIZE=820x1180` を作る時と撮る時の両方に付けると、縦向きになります。
- `DATA=/tmp/a` を撮る時に付けると、作品と書き出した紙が `/tmp/a` に残ります。

Linux 版ができないことは、`tools/preview.sh` がアプリの写しを書き換えて避けます。避けた所は、そのファイルのコメントにあります。
