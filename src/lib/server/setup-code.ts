/** 登録コードの確認。SETUP_CODE と SETUP_EMAIL が両方あるときだけ登録を受け付ける。 */

export interface SetupConfig {
	code: string;
	email: string;
}

/** 確認済みの登録コードを、Passkey の登録が終わるまで持っておく Cookie */
export const SETUP_COOKIE = 'gacha_log_setup';

/** 短いコードは推測されるため、設定されていないものとして扱う */
const MIN_LENGTH = 16;

export const isSetupOpen = (config: SetupConfig) =>
	config.code.length >= MIN_LENGTH && config.email.includes('@');

const digest = async (text: string) =>
	new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

export async function isValidSetupCode(
	config: SetupConfig,
	input: string | null | undefined
): Promise<boolean> {
	if (!isSetupOpen(config) || !input) return false;
	// 一致した文字数が応答時間に表れないよう、ハッシュ値を最後まで比べる
	const [a, b] = await Promise.all([digest(config.code), digest(input)]);
	return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}
