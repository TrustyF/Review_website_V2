import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth/return-to";
import { getAccountPageData } from "@/components/account/account-page/account-data";
import { AccountPage as AccountPageView } from "@/components/account/account-page/account-page";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.pageTitles.account };
}

export default async function AccountPage() {
	const session = await auth();
	if (!session?.user?.id) redirect(loginHref("/account"));
	// image/username come from the DB, not the session: avatar/settings saves don't refresh the JWT.
	const data = await getAccountPageData(
		session.user.id,
		session.user,
		await getLocale(),
	);
	if (!data) redirect(loginHref("/account"));
	return <AccountPageView data={data} />;
}
