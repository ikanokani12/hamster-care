# 一宮モーニング帖

愛知県一宮市周辺のモーニング（内容・ドリンク代・時間・特長）をまとめるサイトです。
**Web サイト**と **LINE 公式アカウント**の両方から、検索・追加ができます。

```
 ブラウザ ──▶ Firebase Hosting (public/)
                 ├─ /api/**  ──▶ Cloud Functions `api`  ──┐
 LINE    ──▶     └─ /line    ──▶ Cloud Functions `line` ──┴─▶ Firestore `shops`
```

## できること

| | Web サイト | LINE |
|---|---|---|
| 検索 | キーワード・エリア・値段上限・特長タグ・並び替え | キーワードを送るだけ（`茶碗蒸し` `500円以下 安い順` など） |
| 近くを探す | 「📍近い順」ボタン | 位置情報を送る（10km以内を近い順） |
| 追加 | 投稿フォーム（承認待ちになる） | `追加` と送る → テンプレートを埋めて送り返す |
| 詳細 | 詳細ダイアログ・地図リンク・共有 | カードの「詳しく見る」でサイトの詳細へ |

### LINE のコマンド

| 送る内容 | 動作 |
|---|---|
| 任意のキーワード / `検索 ○○` | 検索結果をカルーセルで最大10件表示 |
| `新着` | 新しく追加された順 |
| 位置情報 | 近い順 |
| `追加` | 登録テンプレートを返信 |
| `追加` ＋ 2行目以降に `店名：…` など | 登録（一般ユーザーは承認待ち、管理者は即公開） |
| `ヘルプ` | 使い方 |
| `myid` | 自分の LINE ユーザーID を表示（管理者設定用） |
| `承認待ち`（管理者） | 承認待ち一覧 |
| `承認 <ID>` / `非公開 <ID>` / `却下 <ID>`（管理者） | 公開状態を変更 |

追加テンプレートで使える項目名：店名・エリア・値段・時間・内容・特長・住所・定休日・駐車場・喫煙・タグ・URL
（`特徴` `価格` `ドリンク代` などの言い換えや、全角コロン `：` も可）

## ローカルで試す（Firebase 不要）

```bash
cd functions
npm test          # 自動テスト（依存パッケージなしで動きます）
npm run dev       # http://localhost:5050 （サンプルデータ入り・メモリ保存）
```

## 本番公開の手順

### 1. Firebase プロジェクト
1. [Firebase コンソール](https://console.firebase.google.com/)で新しいプロジェクトを作成（ハムケアとは別がおすすめ）。Blaze プランが必要です（Cloud Functions のため。少量なら無料枠内）。
2. Firestore を作成（ロケーション：`asia-northeast1`）。
3. `.firebaserc` の `your-firebase-project-id` を実際のプロジェクトIDに書き換え。

### 2. LINE 公式アカウント
1. [LINE Developers](https://developers.line.biz/) でプロバイダー → **Messaging API チャネル**を作成。
2. 「チャネルシークレット」と「チャネルアクセストークン（長期）」を控える。
3. LINE Official Account Manager で「応答メッセージ」をオフ、「Webhook」をオンにする。

### 3. 設定とデプロイ
```bash
npm i -g firebase-tools && firebase login
cd functions && npm install && cp .env.example .env   # SITE_URL などを編集
firebase functions:secrets:set LINE_CHANNEL_SECRET
firebase functions:secrets:set LINE_CHANNEL_ACCESS_TOKEN
cd .. && firebase deploy
```

### 4. Webhook URL を登録
LINE Developers の Webhook URL に `https://<プロジェクトID>.web.app/line` を設定し、「検証」→ 成功すれば OK。

### 5. 仕上げ
- LINE で `myid` と送り、表示された ID を `functions/.env` の `ADMIN_LINE_USER_IDS` に入れて再デプロイ → 自分の投稿は即公開、承認コマンドが使えるようになります。
- `public/config.js` の `lineAddUrl` に友だち追加URL（`https://lin.ee/...`）を入れるとサイトにボタンが出ます。
- サンプルデータを入れる場合：`cd functions && GOOGLE_CLOUD_PROJECT=<ID> npm run seed`（`gcloud auth application-default login` が必要）。
  サンプルは表示確認用の架空店舗です。本番では実際のお店を登録してください。

## 設定値（functions/.env）

| 名前 | 説明 |
|---|---|
| `SITE_URL` | サイトのURL。LINE のカードからのリンクに使用 |
| `ADMIN_LINE_USER_IDS` | 管理者の LINE ユーザーID（カンマ区切り） |
| `AUTO_PUBLISH` | `true` で全投稿を承認なしで公開 |

シークレット：`LINE_CHANNEL_SECRET` / `LINE_CHANNEL_ACCESS_TOKEN`

## データ項目（Firestore `shops`）

`name` 店名 / `area` エリア / `drinkPrice` ドリンク代（円） / `morningHours` 時間 / `contents` 内容 / `comment` 特長 /
`tags` タグ配列 / `address` 住所 / `closedDays` 定休日 / `parking` 駐車場 / `smoking` たばこ / `url` /
`lat` `lng` 座標（近い順検索用・任意） / `status` `published|pending|hidden|rejected` / `source` `web|line|seed`

Firestore コンソールから直接編集・`status` 変更もできます。座標は Google マップで地点を右クリックするとコピーできます。

## ファイル構成

```
morning-guide/
├─ public/            サイト（index.html, app.js, style.css, config.js）
├─ functions/
│  ├─ index.js        Cloud Functions の入口（api / line）
│  ├─ src/shops.js    入力の正規化・検索ロジック
│  ├─ src/api.js      Web 用 API
│  ├─ src/line.js     LINE Webhook（署名検証・コマンド・Flex メッセージ）
│  ├─ src/store/      Firestore / メモリのデータ保存
│  ├─ dev-server.js   ローカル確認用サーバー
│  └─ test/           自動テスト
├─ seed/sample-shops.json  表示確認用サンプル
└─ firebase.json / firestore.rules
```
