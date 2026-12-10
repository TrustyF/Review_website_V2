import {
	Brain,
	Coffee,
	Eye,
	Feather,
	FlaskConical,
	Ghost,
	Laugh,
	Moon,
	Mountain,
	Popcorn,
	Smile,
	Zap,
} from "lucide-react";
import type { SectionIcon } from "@/components/home/home-section-header";
import type { EffortKey, MoodKey, TimeKey } from "./explore-moods";

export const MOOD_ICONS: Record<MoodKey, SectionIcon> = {
	funny: Laugh,
	feelgood: Smile,
	thrilling: Zap,
	scary: Ghost,
	mindbending: Brain,
	epic: Mountain,
};

export const TIME_ICONS: Record<TimeKey, SectionIcon> = {
	short: Coffee,
	regular: Popcorn,
	long: Moon,
};

export const EFFORT_ICONS: Record<EffortKey, SectionIcon> = {
	easy: Feather,
	medium: Eye,
	hard: FlaskConical,
};
