# システム構成

稼働環境、設定、デプロイ、運用をまとめます。アプリの内部設計は [architecture.md](architecture.md) を参照してください。

状態: 設計段階（2026-12-19 時点）。Cloudflare 上のリソースはまだ作成していません。

## 構成図

```mermaid
flowchart TB
  U[利用者のブラウザ<br>スマホ / PC]
  subgraph CF[Cloudflare]
    A[Access<br>ログインと許可]
    subgraph WK[Worker: gacha-log]
      S[静的ファイル<br>CSS / JS]
      K[SvelteKit]
    end
    D[(D1: gacha-log)]
  end
  P[開発 PC] -->|cf deploy| WK
  P -->|マイグレーション| D
  P -->|git push| G[GitHub<br>oYuYo/gacha-log]
  U -->|HTTPS| A --> WK
  K --> D
```

| 要素 | 役割 |
|---|---|
| Cloudflare Access | ログイン画面の表示と、許可した人だけを通す制御 |
| Cloudflare Workers | SvelteKit アプリの実行と静的ファイルの配信。URL は `*.workers.dev` |
| Cloudflare D1 | 記録の保存 |
| GitHub | ソースコードの管理 |

## 環境

| | ローカル | 本番 |
|---|---|---|
| アプリ | `npm run dev` | Cloudflare Workers |
| データベース | `.cloudflare/state` に作られるローカル D1 | Cloudflare D1 |
| ログイン | なし。環境変数で指定した利用者として扱う | Cloudflare Access |
| Cloudflare アカウント | 不要 | 必要 |

利用者が少ないため、ステージング環境は設けません。ローカルの操作が本番のデータに影響しないよう、リモートの D1 には接続しない設定にします。

## 設定値

| 名前 | 内容 | ローカル | 本番 |
|---|---|---|---|
| `DB` | D1 への接続 | `cloudflare.config.ts` | `cloudflare.config.ts` |
| `ACCESS_TEAM_DOMAIN` | Access のチームドメイン | 不要 | Worker の環境変数 |
| `ACCESS_AUD` | Access アプリの識別子（AUD タグ） | 不要 | Worker の環境変数 |
| `DEV_USER_EMAIL` | 開発時に使う利用者 | `.env` | **設定しない** |

`.env` は Git に含めません。パスワードや API キーをアプリに持たせる必要はありません。

## Access の設定

| 項目 | 値 |
|---|---|
| 保護の範囲 | Worker 全体（All traffic）。プレビュー URL も含む |
| 許可の条件 | メールアドレスを 1 件ずつ指定 |
| ログイン方法（1 人） | Cloudflare アカウント。公開後に Passkey を追加 |
| ログイン方法（2〜5 人） | メールの確認コードまたは Google。公開後に Passkey を追加 |
| ログインの有効期間 | 初期値は 24 時間。最長 1 か月 |

- 締め出しを防ぐため、ログイン方法は常に 2 つ以上残します。
- 他の利用者を Cloudflare アカウントのメンバーに招待しないでください。管理画面にも入れるようになります。

## 初回の公開手順

Access より先にアプリを公開しても、JWT を検証できないリクエストには 403 を返すため、記録は見えません。

1. Cloudflare の管理画面で Zero Trust の無料プランを有効にする（支払い方法の登録が必要。請求は発生しない）
2. 本番の D1 を作成し、ID を `cloudflare.config.ts` に設定する
3. 本番の D1 にマイグレーションを適用する
4. デプロイし、**403 が返ることを確認する**
5. Worker の Access タブで All traffic を保護し、許可するメールアドレスを設定する
6. チームドメインと AUD タグを Worker に設定し、もう一度デプロイする
7. ログインして記録を 1 件登録し、許可していないメールアドレスでは入れないことを確認する

## 2 回目以降の更新手順

```sh
npm test
npm run check
npx cf d1 migrations apply <DATABASE_ID>   # テーブルを変更したときだけ
npx cf deploy
```

`cf d1 migrations apply` は、**`--local` を付けないと本番に適用されます**。先に `--local` を付けて手元で確認してください。

最初は手動でデプロイします。GitHub への push で自動デプロイする Workers Builds は、必要になったら導入します。

## 利用者のメールアドレスが変わったとき

1. Access の許可リストを、古いメールアドレスから新しいものに差し替える
2. **新しいメールアドレスでログインする前に**、本番の D1 で `users.email` を新しいメールアドレスに書き換える
3. ログインして、以前の記録が表示されることを確認する

先にログインすると、記録が空の利用者が新しく登録されます。その場合は、空の利用者を `users` から削除してから手順 2 を行います。

## バックアップと復旧

- **D1 の Time Travel**: 無料プランでは過去 7 日以内の任意の時点（分単位）に戻せます。常に有効で、設定は不要です。
- **誤ったデプロイ**: 一つ前のコミットを再デプロイします。
- **7 日より前には戻せません。** 長期の保管が必要なら、定期的な書き出しを別途用意します。

## 費用と無料枠

0 円での運用を前提にします。

| サービス | 無料枠 | この用途での見込み |
|---|---|---|
| Workers | 1 日 10 万リクエスト、CPU 時間は 1 回 10 ミリ秒 | 十分。CPU 時間は公開後に実測する |
| D1 | 読み取り 1 日 500 万行、書き込み 1 日 10 万行、1 データベース 500MB、1 リクエスト 50 クエリ | 十分 |
| Access | 50 ユーザー | 十分 |
| 独自ドメイン | 無料枠なし | 使わない |

無料枠は 2026-12-19 時点の公式情報です。

## 参考

- [SvelteKit: Cloudflare アダプター](https://svelte.dev/docs/kit/adapter-cloudflare)
- [Workers: Cloudflare Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)
- [Access: JWT の検証](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
- [D1: マイグレーション](https://developers.cloudflare.com/d1/reference/migrations/)
- [D1: Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
- [D1: 制限](https://developers.cloudflare.com/d1/platform/limits/)
- [Workers: 料金](https://developers.cloudflare.com/workers/platform/pricing/)
