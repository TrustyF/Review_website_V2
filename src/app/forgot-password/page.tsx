import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { ForgotPasswordPage } from "@/components/auth/forgot-password-page/forgot-password-page";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.auth.forgotPasswordTitle, robots: { index: false } };
}

export default function ForgotPassword() {
	return <ForgotPasswordPage />;
}
