import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { ResetPasswordPage } from "@/components/auth/reset-password-page/reset-password-page";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.auth.resetPasswordTitle, robots: { index: false } };
}

type Props = {
	searchParams: Promise<{ token?: string }>;
};

export default async function ResetPassword({ searchParams }: Props) {
	const { token } = await searchParams;
	return <ResetPasswordPage token={token ?? ""} />;
}
