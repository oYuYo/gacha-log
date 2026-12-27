# システム構成

稼働環境、設定、デプロイ、運用をまとめます。アプリの内部設計は [architecture.md](architecture.md) を参照してください。

状態: 公開済み（2026-12-25 時点）

## 構成図

```mermaid
flowchart TB
  U[利用者のブラウザ<br>スマホ / PC]
  subgraph CF[Cloudflare]
    B[Workers Builds<br>テスト / ビルド]
    subgraph WK[Worker: gacha-log]
      S[静的ファイル<br>CSS / JS]
      K[SvelteKit + Better Auth]
    end
    D[(D1: gacha-log-d1)]
  end
  P[開発 PC] -->|git push| G[GitHub<br>oYuYo/gacha-log]
  G -->|main の更新| B
  B -->|デプロイ| WK
  P -->|マイグレーション| D
  D -->|バックアップ| P
  U -->|HTTPS| WK
  K --> D
```

| 要素 | 役割 |
|---|---|
| Cloudflare Workers | SvelteKit アプリの実行（ログインを含む）と静的ファイルの配信。URL は `*.workers.dev` |
| Cloudflare D1 | 記録とログイン情報の保存 |
| GitHub | ソースコードの管理 |
| Workers Builds | `main` が更新されるたびに、テスト、ビルド、デプロイを行う |

## 環境

| | ローカル | 本番 |
|---|---|---|
| アプリ | `pnpm dev` | Cloudflare Workers |
| データベース | `.cloudflare/state` に作られるローカル D1 | Cloudflare D1 |
| ログイン | Passkey（`localhost` 用に登録） | Passkey（本番の URL 用に登録） |
| Cloudflare アカウント | 不要 | 必要 |

利用者が少ないため、ステージング環境は設けません。ローカルの操作が本番のデータに影響しないよう、リモートの D1 には接続しない設定にします。

D1 の ID は `cloudflare.config.ts` で使い分けます。`pnpm dev` ではローカル専用の仮の ID、本番用のビルドとデプロイでは本番の ID を使います。ID は秘密の値ではないため、Git に含めます。

## 設定値

| 名前 | 内容 | ローカル | 本番 |
|---|---|---|---|
| `DB` | D1 への接続 | `cloudflare.config.ts` | `cloudflare.config.ts` |
| `BETTER_AUTH_URL` | サイトの URL。Passkey もこの URL に結び付く | `.env` | Worker のシークレット |
| `BETTER_AUTH_SECRET` | Cookie の署名などに使う秘密の値 | `.env` | Worker のシークレット |
| `SETUP_CODE` | 登録コード | `.env` | Worker のシークレット。**登録するときだけ設定** |
| `SETUP_EMAIL` | 登録する利用者のメールアドレス | `.env` | Worker のシークレット。**登録するときだけ設定** |

- `.env` と `.secrets.json`（本番用の値を書くファイル）は Git に含めません。
- `SETUP_CODE` と `SETUP_EMAIL` は `cloudflare.config.ts` に宣言しません。宣言すると必須になり、登録後に削除できなくなります。そのため、`pnpm preview` では `/setup` を使えません（`pnpm dev` では使えます）。
- `BETTER_AUTH_SECRET` と `SETUP_CODE` は `openssl rand -base64 32` で作り、ローカルと本番で別の値にします。

## Passkey の運用

- **2 つ以上登録します。** スマホと PC など、別々の場所に保存してください。1 つを失っても、もう 1 つでログインできます。
- **サイトの URL を変えると使えなくなります。** Passkey は登録時の URL（ホスト名）に結び付くため、独自ドメインへ移すときは全員の再登録が必要です。同じ理由で、プレビュー URL ではログインできません。

登録、端末の追加、復旧の手順は [README](../README.md#passkey-の登録と復旧) を参照してください。

## 初回の公開手順

`SETUP_CODE` を設定するまでは誰も登録できないため、先にアプリを公開しても記録は見えません。

1. 本番の D1 を作成し、名前と ID を `cloudflare.config.ts` の `PRODUCTION_DB` に設定する
2. 本番の D1 にマイグレーションを適用する
3. `BETTER_AUTH_URL` と `BETTER_AUTH_SECRET` を `.secrets.json` に書き、`pnpm exec cf deploy --secrets-file .secrets.json` でデプロイする
4. **`/` を開くと `/login` に移動し、`/setup` で登録できないことを確認する**
5. 管理画面の Settings → Variables and Secrets で `SETUP_CODE` と `SETUP_EMAIL` をシークレットとして追加し、`/setup` で最初の Passkey を登録する
6. `SETUP_CODE` と `SETUP_EMAIL` を削除し、`/setup` で登録できなくなったことを確認する
7. `/settings/passkeys` で 2 つ目の Passkey を登録する
8. 一度ログアウトしてログインし直し、記録を 1 件登録する
9. Cloudflare の管理画面で、ログイン時の CPU 時間を確認する

## 2 回目以降の更新手順

`main` に変更が入ると、Workers Builds が型の検査、テスト、ビルドを行い、**すべて通れば自動で本番にデプロイします**。途中で失敗したときは、サイトは前の版のまま動きます。

結果は、GitHub のコミットに付く印か、Cloudflare の管理画面にある Worker の Deployments → View build history で確認できます。

### マイグレーションを追加したとき

本番の D1 は自動では変更しません。**`main` に入れる前に**、PC から適用します。

```sh
pnpm exec cf d1 migrations list <DATABASE_ID>    # 本番に未適用のものを表示する
pnpm exec cf d1 migrations apply <DATABASE_ID>   # 適用する
```

`cf d1 migrations` は、**`--local` を付けないと本番が対象になります**。先に `--local` を付けて手元で確認してください。

適用を忘れて `main` に入れると、デプロイは中止されます。適用してから、管理画面の Retry build でやり直してください。必要なテーブルと列がそろっているかを本番のアプリは確認しないため（理由は [主な設計判断](architecture.md#主な設計判断) を参照）、デプロイの前に確かめています。

### 自動デプロイの設定

次の設定は、Cloudflare の管理画面（Worker の Settings → Builds）に保存されています。

| 項目 | 値 |
|---|---|
| リポジトリとブランチ | `oYuYo/gacha-log` の `main` |
| Build command | `pnpm ci:build` |
| Deploy command | `pnpm ci:deploy` |
| ほかのブランチのビルド | 無効。プレビュー URL ではログインできないため |
| API トークン | 自動で作られるものをそのまま使う。最初から付いている D1 の編集権限は、未適用のマイグレーションを調べるために使うので外さない |

- 管理画面で変えた Worker の設定は、次のデプロイで上書きされます。残したい変更は `cloudflare.config.ts` に書いてください。シークレットは上書きされません。
- Workers Builds が使えないときは、PC で `pnpm ci:build && pnpm ci:deploy` を実行します。

## 利用者のメールアドレスが変わったとき

本番の D1 で `users.email` を書き換えます。ログインには使わないため、Passkey と記録はそのまま使えます。

## バックアップと復旧

- **D1 の Time Travel**: 無料プランでは過去 7 日以内の任意の時点（分単位）に戻せます。常に有効で、設定は不要です。
- **誤ったデプロイ**: 変更を取り消すコミットを `main` に入れると、自動でデプロイされます。急ぐときは、先に管理画面の Deployments で前の版に戻します。
- **7 日より前のデータ**: 次の管理用ツールで保存したファイルから復元します。

### 管理用ツールでのバックアップ

Go で作る管理用ツールの `backup` コマンドで、D1 の内容を PC に `.sql` ファイルとして保存します。サイトの公開後に作ります。

1. Cloudflare の API に書き出しを依頼する
2. 完了するまで状況を問い合わせる
3. 発行された URL からファイルをダウンロードする

- **API トークン**: D1 の編集権限が必要です（書き出しだけでも、読み取り権限では実行できません）。PC の環境変数で渡し、Git には含めません。
- **保存先**: リポジトリの外にします。ファイルにはメールアドレスやログイン情報が含まれるため、他の人に渡さないでください。
- **実行のタイミング**: 書き出し中はサイトから D1 を使えないため、使っていない時間に実行します。

## 費用と無料枠

0 円での運用を前提にします。支払い方法の登録が必要なサービスは使いません。

| サービス | 無料枠 | この用途での見込み |
|---|---|---|
| Workers | 1 日 10 万リクエスト、CPU 時間は 1 回 10 ミリ秒 | リクエスト数は十分。CPU 時間は超えることがあるが、止められたことはないため、このまま使う。詳しくは [未確定事項](architecture.md#未確定事項) を参照 |
| D1 | 読み取り 1 日 500 万行、書き込み 1 日 10 万行、1 データベース 500MB、1 リクエスト 50 クエリ | 十分 |
| Workers Builds | ビルド 1 か月 3,000 分 | 十分。1 回は数分 |
| 独自ドメイン | 無料枠なし | 使わない |

無料枠は、Workers Builds が 2026-12-25、ほかは 2026-12-19 時点の公式情報です。

## 参考

- [SvelteKit: Cloudflare アダプター](https://svelte.dev/docs/kit/adapter-cloudflare)
- [Better Auth: Passkey](https://www.better-auth.com/docs/plugins/passkey)
- [Better Auth: SvelteKit](https://www.better-auth.com/docs/integrations/svelte-kit)
- [D1: マイグレーション](https://developers.cloudflare.com/d1/reference/migrations/)
- [D1: Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
- [D1: インポートとエクスポート](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
- [D1: 制限](https://developers.cloudflare.com/d1/platform/limits/)
- [Workers: 料金](https://developers.cloudflare.com/workers/platform/pricing/)
- [Workers: 制限](https://developers.cloudflare.com/workers/platform/limits/)
- [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
