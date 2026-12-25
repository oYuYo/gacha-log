// main が更新されたときに、Workers Builds が実行する。テストとビルドは先に済んでいる
import { execFileSync } from 'node:child_process';
import config from '../cloudflare.config.ts';

const { id } = config({ mode: 'production' }).worker.env.DB;

// 新しいコードが、本番にまだない表や列を使うのを防ぐ
const unapplied = JSON.parse(
	execFileSync('cf', ['d1', 'migrations', 'list', id], { encoding: 'utf8' })
);
if (unapplied.length > 0) {
	console.error(
		'本番の D1 に未適用のマイグレーションがあるため、デプロイを中止しました:',
		unapplied.map(({ Name }) => Name).join(', ')
	);
	process.exit(1);
}

// 管理画面でシークレットを変えたあとは、--force がないとデプロイが中止される。シークレットは消えない
execFileSync('cf', ['deploy', '--prebuilt', '--force'], { stdio: 'inherit' });
