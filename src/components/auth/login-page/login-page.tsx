"use client";
import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Link } from "@/components/ui/link";
import { Clickable } from "@/components/ui/clickable";
import { GoogleIcon } from "@/components/icons/google-icon";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { safeReturnPath, signupHref } from "@/lib/auth/return-to";
import styles from "@/components/auth/auth-form.module.sass";

export function LoginPage() {
	const dict = useDictionary();
	const searchParams = useSearchParams();
	const callbackUrl = safeReturnPath(searchParams.get("callbackUrl")) ?? "/";

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: FormEvent) {
		e.preventDefault();
		setIsSubmitting(true);
		setError(null);

		try {
			const result = await signIn("credentials", {
				email,
				password,
				redirect: false,
			});
			if (result?.error) {
				setError(
					result.code === "google_only"
						? dict.auth.useGoogleInstead
						: dict.auth.invalidCredentials,
				);
				setIsSubmitting(false);
				return;
			}
		} catch (err) {
			console.error(err);
			setError(dict.auth.signInFailed);
			setIsSubmitting(false);
			return;
		}

		// Hard navigation ensures Router Cache busts before new state;
		// router.push can race with useSession() re-render.
		window.location.href = callbackUrl;
	}

	return (
		<div className={styles.wrapper}>
			<h1>{dict.auth.signIn}</h1>
			<Clickable
				className={styles.google_button}
				onClick={() => signIn("google", { callbackUrl })}>
				<GoogleIcon />
				{dict.auth.signInWithGoogle}
			</Clickable>
			<div className={styles.divider}>{dict.auth.orDivider}</div>
			<form className={styles.form} onSubmit={handleSubmit}>
				<label className={styles.field}>
					{dict.auth.email}
					<input
						className={styles.input}
						type="email"
						name="email"
						autoComplete="username"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						required
						autoFocus
					/>
				</label>
				<div className={styles.field}>
					<div className={styles.label_row}>
						<label htmlFor="login-password">{dict.auth.password}</label>
						<Link href="/forgot-password" className={styles.small_link}>
							{dict.auth.forgotPassword}
						</Link>
					</div>
					<input
						id="login-password"
						className={styles.input}
						type="password"
						name="password"
						autoComplete="current-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						required
					/>
				</div>
				{error && (
					<div className={styles.error} role="alert">
						{error}
					</div>
				)}
				<button
					type="submit"
					className={styles.submit_button}
					disabled={isSubmitting}>
					{isSubmitting ? dict.auth.signingIn : dict.auth.signIn}
				</button>
			</form>
			<div className={styles.footer}>
				{dict.auth.noAccountPrompt}
				<Link href={signupHref(callbackUrl)} className={styles.footer_link}>
					{dict.auth.createAccountLink}
					<ArrowRight size={14} />
				</Link>
			</div>
		</div>
	);
}
