"use client";
import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Link } from "@/components/ui/link";
import { Clickable } from "@/components/ui/clickable";
import { GoogleIcon } from "@/components/icons/google-icon";
import { signUp } from "@/components/auth/auth-actions";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { loginHref, safeReturnPath } from "@/lib/auth/return-to";
import styles from "@/components/auth/auth-form.module.sass";

export function SignupPage() {
	const dict = useDictionary();
	// Where they were headed before signing up; onboarding sends them there at the end.
	const returnTo = safeReturnPath(useSearchParams().get("callbackUrl"));
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: FormEvent) {
		e.preventDefault();
		setIsSubmitting(true);
		setError(null);
		try {
			const result = await signUp({ name, email, password });
			if (result) {
				setError(dict.auth.signupErrors[result.error]);
				setIsSubmitting(false);
				return;
			}
			const onboarding = returnTo
				? `/onboarding?next=${encodeURIComponent(returnTo)}`
				: "/onboarding";
			// Signs in immediately (see auth-actions.ts's note) so they don't bounce to /login.
			const signInResult = await signIn("credentials", {
				email,
				password,
				redirect: false,
			});
			// Account exists but sign-in failed: send them to log in rather than retrying signup.
			if (signInResult?.error) {
				window.location.href = loginHref(onboarding);
				return;
			}
			// Hard navigation, not router.push/refresh — see login-page.tsx's comment.
			window.location.href = onboarding;
		} catch (err) {
			console.error(err);
			setError(dict.auth.signupFailed);
			setIsSubmitting(false);
		}
	}

	return (
		<div className={styles.wrapper}>
			<h1>{dict.auth.createAccountTitle}</h1>
			{/* New Google accounts land on /onboarding via auth.ts's pages.newUser. */}
			<Clickable
				className={styles.google_button}
				onClick={() => signIn("google", { callbackUrl: returnTo ?? "/" })}>
				<GoogleIcon />
				{dict.auth.signUpWithGoogle}
			</Clickable>
			<div className={styles.divider}>{dict.auth.orDivider}</div>
			<form className={styles.form} onSubmit={handleSubmit}>
				<label className={styles.field}>
					{dict.auth.name}
					<input
						className={styles.input}
						type="text"
						name="name"
						autoComplete="name"
						value={name}
						onChange={(e) => setName(e.target.value)}
						autoFocus
					/>
				</label>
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
					/>
				</label>
				<label className={styles.field}>
					{dict.auth.password}
					<input
						className={styles.input}
						type="password"
						name="new-password"
						autoComplete="new-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						required
						minLength={8}
						aria-describedby="signup-password-hint"
					/>
					<span id="signup-password-hint" className={styles.hint}>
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
					{isSubmitting
						? dict.auth.creatingAccount
						: dict.auth.createAccountButton}
				</button>
			</form>
			<div className={styles.footer}>
				{dict.auth.haveAccountPrompt}
				<Link href={loginHref(returnTo)} className={styles.footer_link}>
					{dict.auth.signIn}
					<ArrowRight size={14} />
				</Link>
			</div>
		</div>
	);
}
