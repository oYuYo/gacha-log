declare global {
	namespace App {
		interface Locals {
			/** ログイン中の利用者。/login と /setup 以外では必ず入っている */
			user: { id: string; email: string } | null;
		}
	}
}

export {};
