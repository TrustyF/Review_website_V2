import NextAuth, { CredentialsSignin } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { PrismaClient } from "@prisma/client";
import { db } from "@/server/db/client";
import { comparePassword } from "@/lib/password";
import { sendNewAccountAlert } from "@/server/email/send-new-account-alert";

// Lets the login page say "use Google" instead of "invalid credentials". Signup's
// "email taken" already reveals that an account exists, so this leaks nothing new.
class GoogleOnlySignin extends CredentialsSignin {
	override code = "google_only";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
	// Cast: db's global Review omit changes its type, but the adapter never touches Review.
	adapter: PrismaAdapter(db as unknown as PrismaClient),
	// Credentials requires JWT session strategy (all-or-nothing).
	session: { strategy: "jwt" },
	// newUser only fires for new Google sign-ins; Credentials/returning users skip redirect.
	pages: { signIn: "/login", newUser: "/onboarding" },
	providers: [
		// Email verified by Google; allows linking without OAuthAccountNotLinked error
		Google({ allowDangerousEmailAccountLinking: true }),
		Credentials({
			credentials: {
				email: {},
				password: {},
			},
			authorize: async (credentials) => {
				const email =
					typeof credentials?.email === "string"
						? credentials.email.trim()
						: undefined;
				const password =
					typeof credentials?.password === "string"
						? credentials.password
						: undefined;
				if (!email || !password) return null;

				// Case-insensitive: signUp lowercases, but older/OAuth rows may not be.
				const user = await db.user.findFirst({
					where: { email: { equals: email, mode: "insensitive" } },
				});
				if (!user) return null;
				// No passwordHash means this account only has a Google login.
				if (!user.passwordHash) {
					const google = await db.account.findFirst({
						where: { userId: user.id, provider: "google" },
						select: { id: true },
					});
					if (google) throw new GoogleOnlySignin();
					return null;
				}

				const valid = await comparePassword(password, user.passwordHash);
				if (!valid) return null;

				return {
					id: user.id,
					name: user.name,
					email: user.email,
					image: user.image,
					role: user.role,
					preferredLanguage: user.preferredLanguage,
					newsletterOptIn: user.newsletterOptIn,
					showSpoilers: user.showSpoilers,
				};
			},
		}),
	],
	events: {
		// Google proved ownership of the email; drop any password set by an unverified signup (pre-hijack defense).
		async linkAccount({ user, account }) {
			if (account.provider !== "google" || !user.id) return;
			await db.user.updateMany({
				where: { id: user.id, passwordHash: { not: null } },
				data: { passwordHash: null },
			});
		},
		// Only fires for adapter-created users (OAuth) — signUp() handles the
		// credentials path itself since it bypasses the adapter.
		async createUser({ user }) {
			try {
				await sendNewAccountAlert(user);
			} catch (err) {
				console.error("Failed to send new account alert email", err);
			}
		},
	},
	callbacks: {
		// `user` set only on sign-in request; role/settings changes take effect on next sign-in. Everything reads from JWT, not per-request DB (avatar exception: RootLayout reads DB, revalidatePath refreshes).
		jwt({ token, user }) {
			if (user) {
				token.id = user.id as string;
				token.role = user.role;
				token.preferredLanguage = user.preferredLanguage;
				token.newsletterOptIn = user.newsletterOptIn;
				token.showSpoilers = user.showSpoilers;
			}
			return token;
		},
		session({ session, token }) {
			session.user.id = token.id;
			session.user.role = token.role;
			session.user.preferredLanguage = token.preferredLanguage;
			session.user.newsletterOptIn = token.newsletterOptIn;
			session.user.showSpoilers = token.showSpoilers;
			return session;
		},
	},
});
