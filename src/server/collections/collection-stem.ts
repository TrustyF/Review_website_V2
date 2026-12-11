// Trailing sequel/entry markers: "2", "III", "Vol. 2", "Part 1", "Season 3", plus a few word-sequels.
const SEQUEL_SUFFIX =
	/\s+(?:(?:part|vol|volume|chapter|season|episode)\s+)?(?:[0-9]+|i{1,3}|iv|v|vi{0,3}|ix|x|future|origins?|returns?|reloaded|revolutions|resurrections)$/i;

// Lowercased franchise key for a title: "The Hunger Games: Mockingjay" and "Hunger Games 2" both give "hunger games".
export function titleStem(title: string): string {
	let t = title.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
	t = t.split(/\s*[:(–—]\s*|\s+-\s+/)[0] ?? "";
	t = t.replace(/^(?:the|a|an)\s+/, "");
	t = t.replace(/\./g, "").replace(SEQUEL_SUFFIX, "");
	return t
		.replace(/[^a-z0-9 ]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

// Display name for a new collection: the title before any subtitle or sequel number, original casing kept.
export function titleBase(title: string): string {
	const base = (title.split(/\s*[:(–—]\s*|\s+-\s+/)[0] ?? title).trim();
	return base.replace(/\.$/, "").replace(SEQUEL_SUFFIX, "").trim() || base;
}
