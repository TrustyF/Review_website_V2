import type { MediaCardRecord } from "@/components/media/types";

// Shared by the server query and the client row; no server imports here.
export type Lens =
	| { kind: "genre"; name: string }
	| { kind: "collection"; id: number; name: string; nameFr: string | null }
	| { kind: "decade"; decade: number }
	| { kind: "gems" };

export type LensRowData = {
	lens: Lens;
	items: MediaCardRecord[];
};

export function lensKey(lens: Lens): string {
	switch (lens.kind) {
		case "genre":
			return `genre:${lens.name}`;
		case "collection":
			return `collection:${lens.id}`;
		case "decade":
			return `decade:${lens.decade}`;
		default:
			return lens.kind;
	}
}
