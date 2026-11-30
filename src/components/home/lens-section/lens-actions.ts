"use server";
import { loadRandomLensRow } from "./lens-query";
import type { LensRowData } from "./lens-types";

const MAX_KEY_LENGTH = 200;

export async function fetchLensRow(
	currentKey: string,
): Promise<LensRowData | null> {
	const key =
		typeof currentKey === "string" ? currentKey.slice(0, MAX_KEY_LENGTH) : null;
	return loadRandomLensRow(key);
}
