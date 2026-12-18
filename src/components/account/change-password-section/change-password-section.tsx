"use client";
import { FormEvent, useState } from "react";
import { KeyRound } from "lucide-react";
import { changePassword } from "@/components/auth/password-actions";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { showError } from "@/components/ui/notice/notice-store";
import styles from "@/components/account/account-settings-form/account-settings-form.module.sass";

// Password accounts only; Google-only accounts have nothing to change.
export function ChangePasswordSection() {
	const dict = useDictionary();
	const [current, setCurrent] = useState("");
	const [next, setNext] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: FormEvent) {
		e.preventDefault();
		setIsSubmitting(true);
		setError(null);
		try {
			const result = await changePassword(current, next);
			if (result) {
				setError(dict.account.changePasswordErrors[result.error]);
				return;
			}
			setCurrent("");
			setNext("");
			setSaved(true);
		} catch {
			showError(dict.errors.saveFailed);
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<form className={styles.section} onSubmit={handleSubmit}>
			<h2 className={styles.section_title}>
				<KeyRound size={18} className={styles.section_icon} />
				{dict.account.passwordSection}
			</h2>
			<label className={styles.field}>
				{dict.account.currentPassword}
				<input
					className={styles.input}
					type="password"
					autoComplete="current-password"
					value={current}
					onChange={(e) => {
						setCurrent(e.target.value);
						setSaved(false);
					}}
					required
				/>
			</label>
			<label className={styles.field}>
				{dict.auth.newPassword}
				<input
					className={styles.input}
					type="password"
					autoComplete="new-password"
					value={next}
					onChange={(e) => {
						setNext(e.target.value);
						setSaved(false);
					}}
					required
					minLength={8}
					aria-describedby="change-password-hint"
				/>
				<span id="change-password-hint" className={styles.option_description}>
					{dict.auth.passwordHint}
				</span>
			</label>
			{error && (
				<div className={styles.error} role="alert">
					{error}
				</div>
			)}
			<div className={styles.save_row}>
				<button
					type="submit"
					className={styles.submit_button}
					disabled={isSubmitting}>
					{isSubmitting ? dict.common.saving : dict.account.changePassword}
				</button>
				{saved && (
					<span className={styles.saved} role="status">
						{dict.account.passwordChanged}
					</span>
				)}
			</div>
		</form>
	);
}
