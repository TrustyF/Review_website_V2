import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

export function hashPassword(password: string): Promise<string> {
	return bcrypt.hash(password, SALT_ROUNDS);
}

export function comparePassword(
	password: string,
	hash: string,
): Promise<boolean> {
	return bcrypt.compare(password, hash);
}

export type PasswordProblem = "passwordTooShort" | "passwordTooLong";

const MIN_PASSWORD_LENGTH = 8;
// bcrypt ignores everything past 72 bytes.
const MAX_PASSWORD_BYTES = 72;

export function passwordProblem(password: string): PasswordProblem | null {
	if (password.length < MIN_PASSWORD_LENGTH) return "passwordTooShort";
	if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES)
		return "passwordTooLong";
	return null;
}
