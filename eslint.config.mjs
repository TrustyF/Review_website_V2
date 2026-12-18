import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import checkFile from "eslint-plugin-check-file";
import { rules as commentLengthRules } from "./eslint-rules/comment-length.mjs";

const eslintConfig = defineConfig([
	...nextVitals,
	...nextTs,
	{
		plugins: {
			"check-file": checkFile,
			"comment-length": { rules: commentLengthRules },
		},
		rules: {
			// Both are "warn" for now; bump to "error" once the codebase is clean.
			"comment-length/flag-long": "warn",
			"comment-length/no-very-long": "warn",
			"check-file/filename-naming-convention": [
				"error",
				{
					"**/*.{jsx,tsx}": "KEBAB_CASE",
					"**/*.{js,ts}": "KEBAB_CASE",
				},
				{ ignoreMiddleExtensions: true },
			],
			"check-file/folder-naming-convention": [
				"error",
				{
					"src/**/": "NEXT_JS_APP_ROUTER_CASE",
				},
			],
			// next/link's default prefetch can silently cost dozens of SSR
			// invocations on a grid of links (see components/ui/link.tsx).
			"no-restricted-imports": [
				"error",
				{
					paths: [
						{
							name: "next/link",
							message:
								'Import Link from "@/components/ui/link" instead of "next/link" — see that file\'s comment for why.',
						},
					],
				},
			],
			// Shared controls exist for these; see the site-ui-style skill.
			"no-restricted-syntax": [
				"error",
				{
					selector:
						"JSXOpeningElement[name.name='button']:not(:has(JSXAttribute[name.name='type'][value.value='submit']))",
					message:
						'Use Clickable from "@/components/ui/clickable" (only form type="submit" buttons stay native, styled with the cta-button mixin).',
				},
				{
					selector: "JSXOpeningElement[name.name='select']",
					message: 'Use Select from "@/components/ui/select/select".',
				},
				{
					selector:
						"JSXOpeningElement[name.name='input']:has(JSXAttribute[name.name='type'][value.value=/^(checkbox|radio)$/])",
					message:
						'Use Checkbox from "@/components/ui/checkbox/checkbox" (variant="radio" for radios).',
				},
				{
					selector: "CallExpression[callee.name=/^(alert|confirm)$/]",
					message:
						"Use confirmDialog() from components/ui/confirm-dialog/confirm-store, or showError() from the notice store.",
				},
				{
					selector:
						"CallExpression[callee.object.name='window'][callee.property.name=/^(alert|confirm)$/]",
					message:
						"Use confirmDialog() from components/ui/confirm-dialog/confirm-store, or showError() from the notice store.",
				},
				{
					selector:
						"AssignmentExpression[left.property.name='overflow'][left.object.property.name='style'][left.object.object.property.name=/^(body|documentElement)$/]",
					message: 'Use useScrollLock() from "@/lib/use-scroll-lock".',
				},
				{
					selector:
						"LogicalExpression[operator='&&'][left.name=/[aA]dmin/][right.operator='!'][right.argument.name=/[mM]obile/]",
					message: 'Use useIsDesktopAdmin() from "@/lib/use-is-desktop-admin".',
				},
				{
					selector:
						"LogicalExpression[operator='||'][left.operator='!'][left.argument.name=/[aA]dmin/][right.name=/[mM]obile/]",
					message: 'Use useIsDesktopAdmin() from "@/lib/use-is-desktop-admin".',
				},
			],
		},
	},
	{
		files: ["src/components/ui/link.tsx"],
		rules: {
			"no-restricted-imports": "off",
		},
	},
	// Dev playgrounds aren't site UI; the two hooks own what the rules forbid elsewhere.
	{
		files: [
			"src/app/dev/**",
			"src/lib/use-scroll-lock.ts",
			"src/lib/use-is-desktop-admin.ts",
		],
		rules: {
			"no-restricted-syntax": "off",
		},
	},
	// eslint-config-next's default ignores, made recursive so nested copies
	// (e.g. .claude/worktrees/*) are excluded too — flat config ignores .gitignore.
	globalIgnores([
		"**/.next/**",
		"**/out/**",
		"**/build/**",
		"**/next-env.d.ts",
		".claude/**",
	]),
]);

export default eslintConfig;
