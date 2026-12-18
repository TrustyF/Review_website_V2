import crypto from "crypto";

// Stateless, so no table: the token carries its expiry and a fingerprint of the
// current hash, which makes it single-use (it dies once the password changes).
const TOKEN_TTL_MS = 60 * 60 * 1000;

function secret(): string {
	const value = process.env.AUTH_SECRET;
	if (!value)
		throw new Error("AUTH_SECRET is required to sign password reset tokens");
	return value;
}

function sign(payload: string): string {
	return crypto
		.createHmac("sha256", secret())
		.update(`password-reset:${payload}`)
		.digest("base64url");
}

function fingerprint(passwordHash: string): string {
	return crypto
		.createHash("sha256")
		.update(passwordHash)
		.digest("base64url")
		.slice(0, 16);
}

export function buildPasswordResetToken(
	userId: string,
	passwordHash: string,
): string {
	const payload = `${userId}.${Date.now() + TOKEN_TTL_MS}.${fingerprint(passwordHash)}`;
	const encoded = Buffer.from(payload, "utf-8").toString("base64url");
	return `${encoded}.${sign(payload)}`;
}

// Returns the user id if the signature and expiry hold; the caller still checks the fingerprint.
export function readPasswordResetToken(
	token: string,
): { userId: string; fingerprint: string } | null {
	const [encoded, signature] = token.split(".");
	if (!encoded || !signature) return null;

	const payload = Buffer.from(encoded, "base64url").toString("utf-8");
	const actual = Buffer.from(signature);
	const expected = Buffer.from(sign(payload));
	if (actual.length !== expected.length) return null;
	if (!crypto.timingSafeEqual(actual, expected)) return null;

	const [userId, expiresAt, print] = payload.split(".");
	if (!userId || !expiresAt || !print) return null;
	if (Number(expiresAt) < Date.now()) return null;
	return { userId, fingerprint: print };
}

export function matchesPasswordFingerprint(
	print: string,
	passwordHash: string,
): boolean {
	return fingerprint(passwordHash) === print;
}
