"use client";
import { useState, useTransition } from "react";
import { CalendarRange, Gem, Library, Tags } from "lucide-react";
import { HomeMediaRow } from "@/components/home/home-media-row";
import type { SectionIcon } from "@/components/home/home-section-header";
import { SpinButton } from "@/components/home/spin-button/spin-button";
import { useDictionary, useLocale } from "@/lib/i18n/i18n-context";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { Locale } from "@/lib/i18n/get-locale";
import { fetchLensRow } from "./lens-actions";
import { type Lens, type LensRowData, lensKey } from "./lens-types";

type Heading = {
	icon: SectionIcon;
	title: string;
	subtitle: string;
};

function headingOf(lens: Lens, dict: Dictionary, locale: Locale): Heading {
	const t = dict.home.lens;
	switch (lens.kind) {
		case "genre":
			return {
				icon: Tags,
				title: t.genre(lens.name),
				subtitle: t.goodSubtitle,
			};
		case "collection":
			return {
				icon: Library,
				title: locale === "fr" ? (lens.nameFr ?? lens.name) : lens.name,
				subtitle: t.collectionSubtitle,
			};
		case "decade":
			return {
				icon: CalendarRange,
				title: t.decade(lens.decade),
				subtitle: t.goodSubtitle,
			};
		case "gems":
			return { icon: Gem, title: t.gems, subtitle: t.gemsSubtitle };
	}
}

export function LensRow({ initial }: { initial: LensRowData }) {
	const dict = useDictionary();
	const locale = useLocale();
	const [data, setData] = useState(initial);
	const [isPending, startTransition] = useTransition();

	function spin() {
		startTransition(async () => {
			const next = await fetchLensRow(lensKey(data.lens));
			if (next) setData(next);
		});
	}

	const heading = headingOf(data.lens, dict, locale);
	return (
		<HomeMediaRow
			icon={heading.icon}
			title={heading.title}
			subtitle={heading.subtitle}
			items={data.items}
			action={<SpinButton onSpin={spin} pending={isPending} />}
			pending={isPending}
		/>
	);
}
