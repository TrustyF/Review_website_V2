import type { Metadata } from "next";
import { Suspense } from "react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { SignupPage } from "@/components/auth/signup-page/signup-page";

export async function generateMetadata(): Promise<Metadata> {
	const dict = await getDictionary();
	return { title: dict.auth.createAccountTitle };
}

export default function Signup() {
	// useSearchParams (return address) needs a Suspense boundary, same as /login.
	return (
		<Suspense>
			<SignupPage />
		</Suspense>
	);
}
