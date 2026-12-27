# 設計のモデル

「つくりめ」の仕様の元です。[Souther](https://github.com/souther-lang/souther) で書いてあり、実例もコンパイルのたびに確かめられます。アプリには入れません。

| 場所 | 書いてあること |
| --- | --- |
| [domain/](domain/README.md) | 棒針の編み図 |
| [domain/crochet/](domain/crochet/README.md) | かぎ針の編み図 |
| [domain/tatting/](domain/tatting/README.md) | タティングレースの図案 |
| [app-state/](app-state/README.md) | 画面、ペンと指、道具、保存、書き出し |

## コンパイルする

Java 25 と、Souther 0.5.1 の `souther.jar` が要ります。手に入れ方は、Souther のリポジトリの README を見てください。文字の設定が UTF-8 でないと、日本語のファイルを読めません。

どのフォルダーでも、出力先はまだない場所にします。

```sh
export LC_ALL=C.UTF-8
souther() { java -Xss16m -jar /どこか/souther.jar "$@"; }
(cd domain && souther compile --lang ja *.sou -d /tmp/model-knitting)
(cd domain/crochet && souther compile --lang ja *.sou -d /tmp/model-crochet)
(cd domain/tatting && souther compile --lang ja *.sou -d /tmp/model-tatting)
```

`app-state` は、ほかのモデルの型を借りるので、[そのフォルダーの説明](app-state/README.md)のとおりに一緒に渡します。

終了コードが0なら通っています。使っていない import の警告は残ってかまいません。

モデルの初めの日付は2026年12月24日です。ほかの人の図案を元にした実例は、公開する前に、自分で考えた図案に替えました。
