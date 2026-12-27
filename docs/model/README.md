# 設計のモデル

「つくりめ」の仕様の元です。[Souther](https://github.com/souther-lang/souther) で書いてあり、実例もコンパイルのたびに確かめられます。アプリには入れません。

| 場所 | 書いてあること |
| --- | --- |
| [domain/](domain/README.md) | 棒針の編み図 |
| [domain/crochet/](domain/crochet/README.md) | かぎ針の編み図 |
| [domain/tatting/](domain/tatting/README.md) | タティングレースの図案 |
| [app-state/](app-state/README.md) | 画面、ペンと指、道具、保存、書き出し |

## コンパイルする

Java 25 と、Souther 0.5.1 の `souther.jar` が要ります。[0.5.1 の releases](https://github.com/souther-lang/souther/releases/tag/v0.5.1) にあります。

`souther.jar` の場所を渡して、全部を実例ごとコンパイルします。数分かかります。

```sh
SOUTHER=/どこか/souther.jar tools/model.sh
```

4つとも `通った` と出れば大丈夫です。どれかのモデルを直したら、[図](app-state/README.md)も作り直します。
