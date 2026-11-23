# 🐹 チロルのモーニング帖

一宮まわりのモーニング（ついてくるもの・ドリンク代・時間・特長）を記録する、自分用のサイトです。
モデルはチロル。**Web サイト**と **LINE 公式アカウント**の両方から、検索・追加ができます。

```
 ブラウザ ──▶ Cloudflare Pages（public/）  https://chiroru-morning.pages.dev
                 ├─ /api/*  ──▶ functions/api/[[path]].js ──┐
 LINE    ──▶     └─ /line   ──▶ functions/line.js         ──┴─▶ D1 データベース（shops）
```

## できること

| | サイト | LINE |
|---|---|---|
| さがす | キーワード・エリア・値段・特長タグ・並び替え | キーワードを送るだけ（`茶碗蒸し` `500円以下 安い順`） |
| チロル評価 | 🌻1〜5で記録、「おすすめ順」で並ぶ | `おすすめ` |
| 近く | 「📍近く」ボタン | 位置情報を送る（10km以内） |
| 追加 | フォーム（合言葉を入れると即公開） | `追加` → テンプレートを埋めて返信 |

### LINE のコマンド

| 送る内容 | 動作 |
|---|---|
| キーワード / `検索 ○○` | 検索結果をカードで最大10件 |
| `おすすめ` / `新着` | チロル評価順 / 新しい順 |
| 位置情報 | 近い順 |
| `追加` | 登録テンプレートを返信。埋めて返すと登録 |
| `ヘルプ` / `myid` | 使い方 / 自分の LINE ユーザーID |
| `承認待ち` / `承認 <ID>` / `非公開 <ID>`（管理者） | 公開状態を変更 |

テンプレートの項目：店名・エリア・値段（必須）、時間・内容・特長・住所・定休日・駐車場・喫煙・タグ・URL・評価

## ローカルで試す

```bash
npm install
npm test          # 自動テスト
npm run dev       # http://localhost:5050（サンプル入り・合言葉は chiroru）
```

## 公開手順（Cloudflare Pages）

```bash
npm install
npx wrangler login                          # ブラウザで Cloudflare にログイン
npx wrangler d1 create chiroru-morning      # 表示された database_id を wrangler.toml に貼る
npm run db:init                             # テーブル作成
npm run db:seed                             # （任意）サンプル5店を入れる
npx wrangler pages project create chiroru-morning --production-branch main
npm run deploy                              # → https://chiroru-morning.pages.dev
npx wrangler pages secret put ADMIN_KEY     # サイトの合言葉
```

`chiroru-morning` が使われていたら、`wrangler.toml` の `name` を変えてください（URL も変わります）。

## LINE 公式アカウントとつなぐ

1. [LINE Developers](https://developers.line.biz/) → プロバイダー作成 → **Messaging API チャネル**作成
2. チャネルシークレット・チャネルアクセストークン（長期）を登録
   ```bash
   npx wrangler pages secret put LINE_CHANNEL_SECRET
   npx wrangler pages secret put LINE_CHANNEL_ACCESS_TOKEN
   ```
3. Webhook URL に `https://chiroru-morning.pages.dev/line` を設定 →「検証」で成功すれば OK
4. LINE Official Account Manager で「応答メッセージ」オフ、「Webhook」オン
5. LINE で `myid` と送り、表示された ID を `wrangler.toml` の `ADMIN_LINE_USER_IDS` に入れて `npm run deploy`
   → 自分の LINE からの追加は即公開、承認コマンドも使えるように
6. `public/config.js` の `lineAddUrl` に友だち追加 URL（`https://lin.ee/...`）を入れるとサイトにボタンが出ます

## 設定

| 名前 | 場所 | 説明 |
|---|---|---|
| `ADMIN_KEY` | シークレット | サイトから即公開で追加するための合言葉 |
| `LINE_CHANNEL_SECRET` / `LINE_CHANNEL_ACCESS_TOKEN` | シークレット | LINE 連携 |
| `ADMIN_LINE_USER_IDS` | wrangler.toml | 管理者の LINE ユーザーID（カンマ区切り） |
| `AUTO_PUBLISH` | wrangler.toml | `"true"` で誰の投稿も即公開 |

## ファイル構成

```
morning-guide/
├─ public/              サイト（index.html, app.js, style.css, img/ チロルの写真）
├─ functions/           Cloudflare Pages Functions（/api/*, /line）
├─ src/
│  ├─ shops.js          入力の正規化・検索
│  ├─ api.js            サイト用 API
│  ├─ line.js           LINE Webhook（署名検証・コマンド・カード表示）
│  └─ store/            D1 / メモリ保存
├─ schema.sql           D1 のテーブル
├─ seed/                表示確認用のサンプル（架空のお店）
├─ test/                自動テスト
└─ wrangler.toml
```
