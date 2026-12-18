"use client";
import { FormEvent, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/components/ui/link";
import { requestPasswordReset } from "@/components/auth/password-actions";
import { useDictionary } from "@/lib/i18n/i18n-context";
import styles from "@/components/auth/auth-form.module.sass";

export function ForgotPasswordPage() {
	const dict = useDictionary();
	const [email, setEmail] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [sent, setSent] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: FormEvent) {
		e.preventDefault();
		setIsSubmitting(true);
		setError(null);
		try {
			await requestPasswordReset(email);
			setSent(true);
		} catch (err) {
			console.error(err);
			setError(dict.auth.resetRequestFailed);
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<div className={styles.wrapper}>
			<h1>{dict.auth.forgotPasswordTitle}</h1>
			{sent ? (
				<p className={styles.intro} role="status">
					{dict.auth.resetEmailSent}
				</p>
			) : (
				<form className={styles.form} onSubmit={handleSubmit}>
					<p className={styles.intro}>{dict.auth.forgotPasswordBody}</p>
					<label className={styles.field}>
						{dict.auth.email}
						<input
							className={styles.input}
							type="email"
							name="email"
							autoComplete="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							required
							autoFocus
						/>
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
						{isSubmitting
							? dict.auth.sendingResetLink
							: dict.auth.sendResetLink}
					</button>
				</form>
			)}
			<div className={styles.footer}>
				<Link href="/login" className={styles.footer_link}>
					{dict.auth.backToSignIn}
					<ArrowRight size={14} />
				</Link>
			</div>
		</div>
	);
}
