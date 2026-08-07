# ERP Convenience Store Game

コンビニの鮭おにぎり販売を題材に、店舗・本部・工場・経理の情報分断と、ERPによる情報統合の価値を体験する個人向け学習ゲームです。

## 公開版

関係者レビュー用の公開版は、GitHub Pagesで利用できます。

<https://kamat-kiu.github.io/2608-erp-game-demo/>

## Codespacesで起動

1. GitHubのリポジトリ画面で **Code → Codespaces → Create codespace on main** を選択
2. Codespaceのターミナルで次を実行

```bash
npm install
npm run dev
```

3. `http://localhost:5173` の転送ポートを開く

`.devcontainer/devcontainer.json` により依存関係はCodespace作成時にも自動インストールされます。

## ローカル起動

Node.js 20以上が必要です。

```bash
npm install
npm run dev
```

## 検証

```bash
npm test
npm run build
```

## MVPの範囲

- 学習段階に応じたモード選択画面
- 1人が店舗、本部、工場、経理を順番に体験するガイド付きプレイ
- 学生がSCMを担当し、店舗・工場・経理をルールベースAIが担当するSCMチャレンジ
- ラウンド3以降にERPを1,000円で導入し、統合情報を意思決定に使うSCM＋ERPモード
- ガイド付きプレイは4ラウンド、SCMチャレンジとSCM＋ERPは6ラウンド
- 工場の1ラウンド当たりの生産上限は、ガイド付きプレイが10個、SCM系の2モードが15個
- 役割ごとの情報表示制限
- 売上、生産原価、在庫、欠品、廃棄、利益の自動計算
- 最終結果とERP導入前後の振り返り
- 途中状態のブラウザー保存
- PC／スマートフォン対応

現在利用できるのは「ガイド付きプレイ」「SCMチャレンジ」「SCM＋ERP」です。今後、4人グループワークを追加します。

ゲーム計算は `src/game.ts` に集約しており、将来のグループワークモードでも再利用できます。

今後のゲームバランスと機能開発の検討事項は [`BACKLOG.md`](./BACKLOG.md) にまとめています。
