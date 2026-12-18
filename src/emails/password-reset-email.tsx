import {
	Body,
	Button,
	Container,
	Head,
	Html,
	Preview,
	Section,
	Tailwind,
	Text,
} from "@react-email/components";
import { EmailLogo } from "./components/email-logo";
import { EMAIL_TAILWIND_CONFIG } from "./theme";
import { EmailFonts } from "./theme-fonts";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { getDictionaryForLocale } from "@/lib/i18n/get-dictionary";

type Props = {
	dict: Dictionary;
	resetUrl: string;
};

// Only used by `npm run email_dev`.
PasswordResetEmail.PreviewProps = {
	dict: getDictionaryForLocale("en"),
	resetUrl: "https://example.com/reset-password?token=example",
} satisfies Props;

export default function PasswordResetEmail({ dict, resetUrl }: Props) {
	const t = dict.passwordResetEmail;
	return (
		<Tailwind config={EMAIL_TAILWIND_CONFIG}>
			<Html>
				<Head>
					<EmailFonts />
				</Head>
				<Preview>{t.intro}</Preview>
				<Body className="m-0 bg-bg-2 font-sans">
					<Container className="mx-auto w-full max-w-[600px] py-6">
						<Section className="bg-bg p-6">
							<EmailLogo />
							<Text className="m-0 mt-6 mb-6 text-[15px] text-fg">
								{t.intro}
							</Text>
							<Button
								href={resetUrl}
								className="inline-block rounded-lg bg-brand px-6 py-3 text-[14px] font-semibold text-brand-ink">
								{t.button}
							</Button>
							<Text className="m-0 mt-6 text-[13px] text-fg-3">{t.ignore}</Text>
						</Section>
					</Container>
				</Body>
			</Html>
		</Tailwind>
	);
}
