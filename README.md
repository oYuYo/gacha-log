# ガチャ記録

ガチャゲームで引いた結果を開催ごとに記録し、SSR の排出が公表確率に対して上振れか下振れかを確認するサイトです。

設計は [docs/architecture.md](docs/architecture.md)、公開と運用は [docs/system-configuration.md](docs/system-configuration.md)、使用技術は [docs/tech-stack.md](docs/tech-stack.md) を参照してください。

## ローカルで動かす

Node.js 24 と pnpm 11 が必要です。Cloudflare のアカウントはいりません。

1. 依存パッケージを入れる: `pnpm install`
2. `.env.example` を `.env` にコピーし、値を入れる
3. ローカルの D1 にテーブルを作る: `pnpm db:local`
4. 起動する: `pnpm dev`
5. http://localhost:5173/setup を開き、`.env` の `SETUP_CODE` を入力して Passkey を登録する（詳しくは[初めて登録する](#初めて登録する自分新しい利用者)）

2 回目からは `pnpm dev` だけで動きます。ローカルのデータは `.cloudflare/state` に保存されます。

## Passkey の登録と復旧

ログインには Passkey だけを使います。登録の受け付けは、次の 2 つの値を**両方設定している間だけ**有効です。

| 名前 | 値 |
|---|---|
| `SETUP_EMAIL` | 登録する人のメールアドレス。この人のアカウントに Passkey が追加される |
| `SETUP_CODE` | 登録コード。毎回 `openssl rand -base64 32` で新しく作る（16 文字未満は無効） |

設定する場所は、本番では Cloudflare の管理画面にある Worker の Settings → Variables and Secrets（種類は Secret）、ローカルでは `.env` です。

Passkey はサイトの URL に結び付くため、ローカルと本番では別々に登録します。

### 初めて登録する（自分、新しい利用者）

1. `SETUP_EMAIL` に**登録する人の**メールアドレス、`SETUP_CODE` に新しい登録コードを設定する
2. 登録する人が自分の端末で `/setup` を開き、登録コードを入力する。ほかの人を招待するときは、`/setup` の URL と登録コードを本人にだけ伝える（メールは自動では送られない）
3. 10 分以内に Passkey の名前（例: スマホ）を入力して「Passkeyを登録」を押し、指紋、顔、PIN のいずれかで本人確認をする
4. 「Passkeyの管理」画面が開いたら登録完了。`SETUP_CODE` と `SETUP_EMAIL` を削除する

> [!WARNING]
> ほかの人を招待するときに `SETUP_EMAIL` を自分のアドレスのままにすると、相手が自分のアカウントに登録され、記録を見たり編集したりできるようになります。登録コードは削除するまで何度でも使えるため、登録が終わったらすぐに削除してください。

### 端末を追加する

登録コードは不要です。iCloud キーチェーンや Google パスワードマネージャーなどで Passkey が同期されている端末では、追加の作業もなくそのままログインできます。

同期されない端末は、次の手順で追加します（例: スマホで登録済みで、PC を追加する）。

1. スマホと PC の Bluetooth をオンにする
2. PC で `/login` を開いて「Passkeyでログイン」を押し、スマホの Passkey を使う方法を選ぶ
3. PC に表示された QR コードをスマホで読み取り、本人確認をする
4. PC で `/settings/passkeys` を開き、名前（例: PC）を入力して「Passkeyを追加」を押す

Passkey の追加と削除は、ログインから 1 日以内だけできます。時間がたっている場合は、ログアウトしてログインし直してください。

1 台をなくしてもログインできるよう、別々の場所に 2 つ以上登録しておいてください。

### 端末をなくしたときに復旧する

**ほかの Passkey でログインできる場合**は、登録コードは不要です。ログインし直して手順 4 へ進みます。

**すべての Passkey を失った場合**は、手順 1 から行います。記録はそのまま残ります。

1. `SETUP_EMAIL` に**登録済みの**メールアドレス、`SETUP_CODE` に新しい登録コードを設定する。違うアドレスを指定すると、記録のない新しいアカウントが作られる
2. 新しい端末で `/setup` を開き、登録コードを入力して Passkey を登録する
3. `SETUP_CODE` と `SETUP_EMAIL` を削除する
4. `/settings/passkeys` で、なくした端末の Passkey を削除する。この端末以外は自動でログアウトされる
5. 一覧に見覚えのない Passkey があれば、それも削除する

なくした端末の Passkey を削除しない場合（ほかの端末と同期されていて、使い続けるときなど）は、`/settings/passkeys` の「ほかの端末をログアウト」を押してください。

## コマンド

| コマンド | 内容 |
|---|---|
| `pnpm dev` | 開発サーバーを起動 |
| `pnpm test` | 自動テスト |
| `pnpm check` | 型の検査 |
| `pnpm format` | コードの整形 |
| `pnpm db:local` | ローカルの D1 に未適用のマイグレーションを適用 |
| `pnpm build` | 本番用のビルド |
