// Reports near-copies among components and Sass modules (report only, exits 0).
// npm run check:dupes [-- <files...>]: with files, only pairs that touch them.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "src");
// Deliberate look-alikes: dev playgrounds, SVG icon files, email templates.
const SKIP_DIRS = [
	"app/dev",
	"components/icons",
	"components/media/icons",
	"emails",
];
// Pairs reviewed and kept apart on purpose (desktop/mobile layouts, coupled contexts).
const ACCEPTED = [
	["featured-review-card-mobile", "featured-review"],
	["nav-bar-links", "nav-bar-mobile"],
	["media-detail-header-mobile", "media-detail"],
	["media-detail-header-mobile", "page"],
	["media-card-shell-mobile", "media-card-shell"],
	["watched-context", "watchlist-context"],
	["error", "global-error"],
	// Same 4-line narrow page wrapper; too small to share.
	["notifications", "recommendation-request"],
];
const KINDS = [
	{ ext: ".module.sass", size: 3 },
	{ ext: ".tsx", size: 4 },
];
// A block shared by more files than this is boilerplate, not a copy.
const MAX_SHARERS = 8;
const MIN_SCORE = 6;

const TRIVIAL = new Set([
	"}",
	")",
	"};",
	");",
	"</div>",
	"<>",
	"</>",
	"{",
	"(",
	")}",
	"/>",
	">",
]);

function walk(dir, out = []) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		const rel = path.relative(SRC, full).replaceAll("\\", "/");
		if (entry.isDirectory()) {
			if (!SKIP_DIRS.some((skip) => rel === skip || rel.startsWith(`${skip}/`)))
				walk(full, out);
		} else out.push(full);
	}
	return out;
}

function normalizedLines(file) {
	const lines = [];
	for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
		let line = raw.trim();
		if (!line || /^(\/\/|\/\*|\*|import |@use)/.test(line)) continue;
		line = line.replace(/styles\.\w+/g, "styles.X").replace(/\s+/g, " ");
		if (!TRIVIAL.has(line)) lines.push(line);
	}
	return lines;
}

function stem(file) {
	return path.basename(file).replace(/\.module\.sass$|\.tsx$/, "");
}

function isAccepted(a, b) {
	const [sa, sb] = [stem(a), stem(b)];
	return ACCEPTED.some(
		([x, y]) => (sa === x && sb === y) || (sa === y && sb === x),
	);
}

const focus = process.argv.slice(2).map((f) => path.resolve(ROOT, f));
const allFiles = walk(SRC);
const rows = [];

for (const { ext, size } of KINDS) {
	const shingles = new Map();
	for (const file of allFiles.filter((f) => f.endsWith(ext))) {
		const lines = normalizedLines(file);
		const set = new Set();
		for (let i = 0; i + size <= lines.length; i++)
			set.add(lines.slice(i, i + size).join("\n"));
		if (set.size >= 3) shingles.set(file, set);
	}
	const index = new Map();
	for (const [file, set] of shingles)
		for (const s of set) {
			if (!index.has(s)) index.set(s, []);
			index.get(s).push(file);
		}
	const shared = new Map();
	for (const files of index.values()) {
		if (files.length > MAX_SHARERS) continue;
		for (let i = 0; i < files.length; i++)
			for (let j = i + 1; j < files.length; j++) {
				const key = `${files[i]}\0${files[j]}`;
				shared.set(key, (shared.get(key) ?? 0) + 1);
			}
	}
	for (const [key, count] of shared) {
		const [a, b] = key.split("\0");
		if (isAccepted(a, b)) continue;
		if (focus.length && !focus.includes(a) && !focus.includes(b)) continue;
		const ratio = count / Math.min(shingles.get(a).size, shingles.get(b).size);
		const score = count * ratio;
		if (score >= MIN_SCORE) rows.push({ a, b, count, ratio, score });
	}
}

rows.sort((x, y) => y.score - x.score);
const rel = (f) => path.relative(ROOT, f).replaceAll("\\", "/");
if (rows.length === 0) {
	console.log("No near-copies found.");
} else {
	console.log(
		"Near-copies (shared blocks, overlap of the smaller file). Reuse or extract instead of copying:\n",
	);
	for (const { a, b, count, ratio } of rows)
		console.log(
			`${String(count).padStart(3)} blocks ${Math.round(ratio * 100)
				.toString()
				.padStart(3)}%  ${rel(a)}\n                ${rel(b)}`,
		);
}
