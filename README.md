# 蔵書地図

持っている本(紙の本棚とKindle)を知識領域の地図に置き、どこが厚く、どこが空白かを見るための静的サイト。

## ローカルで見る

```sh
python3 build.py                      # library.json と graph/ から site/data.json を作る
cd site && python3 -m http.server 8000
```

http://localhost:8000 を開く。`site/` はそのまま静的ホスティング(Cloudflare Pages など)に置ける。

## 構成

- `photos/` — 元の本棚写真とKindleのスクリーンショット(公開リポジトリには含めていない)
- `data/` — 写真の区画ごとに起こした書誌(1冊ずつ調査した結果)
- `merge.py` — `data/*.json` を統合して `library.json` と `REVIEW.md` を作る
- `library.json` — 統合カタログ
- `REVIEW.md` — 書名や版の特定に人の確認が要る本の一覧
- `graph/taxonomy.json` — 知識領域の地図(15分野・110領域)
- `graph/map*.json` — 各本の領域への割り当て(重みと深さ)
- `graph/concepts.json` — 知識タグを正規化した概念と、元タグからの対応
- `graph/recommendations.json` — 次に読む本の候補
- `build.py` — 厚みの集計と概念グラフを作り `site/data.json` に書き出す
- `site/` — サイト本体(`index.html` `style.css` `app.js` `data.json`、D3は `vendor/` に同梱)

## 本の修正のしかた

`data/` の該当区画のJSONを直し、`python3 merge.py && python3 build.py` を実行する。
ただし本を足したり消したりすると `library.json` の通し番号(`b001` 形式)がずれ、`graph/map*.json` の割り当てと合わなくなる。その場合は割り当ても作り直す。
