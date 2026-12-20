import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest();
const b64 = (data: Buffer) => data.toString('base64url');

const USER_PRESENT = 0x01;
const USER_VERIFIED = 0x04;
const HAS_CREDENTIAL = 0x40;

/** テスト用の Passkey。端末の代わりに鍵を作り、署名する */
export class TestPasskey {
	readonly id = randomBytes(32);
	private readonly keys = generateKeyPairSync('ec', { namedCurve: 'P-256' });
	private counter = 0;

	constructor(private readonly origin: string) {}

	private authenticatorData(flags: number, credential = Buffer.alloc(0)) {
		const counter = Buffer.alloc(4);
		counter.writeUInt32BE(++this.counter);
		const rpIdHash = sha256(Buffer.from(new URL(this.origin).hostname));
		return Buffer.concat([rpIdHash, Buffer.from([flags]), counter, credential]);
	}

	private clientData(type: string, challenge: string) {
		return Buffer.from(
			JSON.stringify({ type, challenge, origin: this.origin, crossOrigin: false })
		);
	}

	private response(response: Record<string, unknown>) {
		const id = b64(this.id);
		return { id, rawId: id, type: 'public-key', clientExtensionResults: {}, response };
	}

	register(challenge: string) {
		const jwk = this.keys.publicKey.export({ format: 'jwk' });
		const publicKey = Buffer.concat([
			Buffer.from('a5010203262001215820', 'hex'),
			Buffer.from(jwk.x!, 'base64url'),
			Buffer.from('225820', 'hex'),
			Buffer.from(jwk.y!, 'base64url')
		]);
		const data = this.authenticatorData(
			USER_PRESENT | USER_VERIFIED | HAS_CREDENTIAL,
			Buffer.concat([Buffer.alloc(16), Buffer.from([0, 32]), this.id, publicKey])
		);
		// { fmt: "none", attStmt: {}, authData: data } を CBOR にしたもの
		const attestation = Buffer.concat([
			Buffer.from('a363666d74646e6f6e656761747453746d74a068617574684461746158', 'hex'),
			Buffer.from([data.length]),
			data
		]);
		return this.response({
			clientDataJSON: b64(this.clientData('webauthn.create', challenge)),
			attestationObject: b64(attestation),
			transports: ['internal']
		});
	}

	authenticate(challenge: string, { userVerified = true } = {}) {
		const data = this.authenticatorData(USER_PRESENT | (userVerified ? USER_VERIFIED : 0));
		const clientData = this.clientData('webauthn.get', challenge);
		const signature = sign(
			'sha256',
			Buffer.concat([data, sha256(clientData)]),
			this.keys.privateKey
		);
		return this.response({
			clientDataJSON: b64(clientData),
			authenticatorData: b64(data),
			signature: b64(signature)
		});
	}
}
