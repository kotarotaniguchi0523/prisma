# Linux で画面を撮る

Mac がなくても、iPad と同じ大きさの画面を撮れます。見た目の確認だけに使います。iPad 版の代わりにはなりません。

## 用意する

[AGENTS.md](../AGENTS.md) の「用意する」のほかに、次の物が要ります。Ubuntu 24.04 での名前です。

```sh
sudo apt install build-essential pkg-config libgtk-4-dev xvfb xdotool x11-utils imagemagick dbus-x11 fonts-noto-cjk
```

次に、アプリを組み立てる部品を、入れてある `exact` のとなりに置きます。Exact の版を変えたら、やり直します。

```sh
tools/linux-sdk.sh ../exact   # ../exact は、固定した版の Exact の場所
```

## 撮る

```sh
tools/preview.sh build
tools/preview.sh shot /work/1 out.png
tools/preview.sh shot /work/1/settings settings.png
tools/preview.sh shot /work/1 tapped.png "mousemove 604 451 click 1"
```

- `DARK=1 tools/preview.sh shot …` は、暗い画面で撮ります。
- `SIZE=820x1180 tools/preview.sh shot …` は、縦向きで撮ります。
- `SIZE=507x768` で、画面を分けた時の上の台の折り返しを確かめられます。
- `key ctrl+equal` で図が広がります。
- 置き方だけを繰り返し確かめる時は、`CARGO_PROFILE_DEV_OPT_LEVEL=0 tools/preview.sh build` で組み立てを早められます。動きの速さを比べる時は、指定を外して作り直します。
- `DOING='Doing.Enclosed(Block(row=2, column=2, rows=4, columns=8))' tools/preview.sh build` のように書くと、開いた時からその状態にします。
- `DATA=/tmp/a` を撮る時に付けると、作品と書き出した紙が `/tmp/a` に残ります。

Linux 版ができないことは、`tools/preview.sh` がアプリの写しを書き換えて避けます。避けた所は、そのファイルのコメントにあります。押せないボタンは、Linux では iPad より薄く見えます。浮かべた台の影と、ボタンに長く触れた時の名前は、Linux では出ません。2本指で広げる動きは、Linux では試せません。図を拡大して動かすと、台の地の色が紙の下に隠れて、台が透けて見えることがあります。
