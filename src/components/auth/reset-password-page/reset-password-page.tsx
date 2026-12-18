"use client";
import { FormEvent, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/components/ui/link";
import { resetPassword } from "@/components/auth/password-actions";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "@/components/auth/auth-form.module.sass";

export function ResetPasswordPage({ token }: { token: string }) {
	const dict = useDictionary();
	const [password, setPassword] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [done, setDone] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: FormEvent) {
		e.preventDefault();
		setIsSubmitting(true);
		setError(null);
		try {
			const result = await resetPassword(token, password);
			if (result) setError(dict.auth.resetErrors[result.error]);
			else setDone(true);
		} catch (err) {
			console.error(err);
			setError(dict.auth.resetFailed);
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<div className={styles.wrapper}>
			<h1>{dict.auth.resetPasswordTitle}</h1>
			{done ? (
				<>
					<p className={styles.intro} role="status">
						{dict.auth.resetDone}
					</p>
					<div className={styles.footer}>
						<Link href="/login" className={styles.footer_link}>
							{dict.auth.signIn}
							<ArrowRight size={14} />
						</Link>
					</div>
				</>
			) : (
				<form className={styles.form} onSubmit={handleSubmit}>
					<label className={styles.field}>
						{dict.auth.newPassword}
						<input
							className={styles.input}
							type="password"
							name="new-password"
							autoComplete="new-password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							required
							minLength={8}
							autoFocus
							aria-describedby="reset-password-hint"
						/>
						<span id="reset-password-hint" className={styles.hint}>
							{dict.auth.passwordHint}
						</span>
					</label>
					{error && (
						<div className={styles.error} role="alert">
							{error}
						</div>
					)}
					<button
						type="submit"
						className={styles.submit_button}
						disabled={isSubmitting}>
						{isSubmitting ? dict.common.saving : dict.auth.setNewPassword}
					</button>
				</form>
			)}
		</div>
	);
}
