# ERP Convenience Store Game

コンビニの鮭おにぎり販売を題材に、店舗・本部・工場・経理の情報分断と、ERPによる情報統合の価値を体験する個人向け学習ゲームです。

## 公開版

2026年度後期「ベンチャー企業論／スタートアップ企業論（New Venture Creation）」第14・15回の講義で使う版です。学生はスマートフォンから次のURLにアクセスして参加します。

<https://kamat-kiu.github.io/2612-erp-game-vsc/>

- 第14回：ガイド付きプレイ → SCMチャレンジ
- 第15回：SCM＋ERP

このリポジトリは [`2608-erp-game-demo`](https://github.com/kamat-kiu/2608-erp-game-demo)（関係者レビュー用デモ）を複製し、講義用に修正したものです。`main` ブランチへのpushで、GitHub Actionsにより自動でデプロイされます。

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
- SCM＋ERPはSCMチャレンジとは別の需要シナリオ（話題後も定着）とニュースを使用（SCMチャレンジの終了画面で需要が開示されるため）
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
