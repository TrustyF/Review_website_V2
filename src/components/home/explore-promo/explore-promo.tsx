import { ArrowRight, Compass } from "lucide-react";
import { Link } from "@/components/ui/link";
import { HomeSectionHeader } from "@/components/home/home-section-header";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import homeStyles from "@/components/home/home-section.module.sass";
import styles from "./explore-promo.module.sass";

// Home page pointer to /explore, laid out like any other home section.
export async function ExplorePromo() {
	const dict = await getDictionary();
	const t = dict.home.explorePromo;
	return (
		<section className={homeStyles.wrapper}>
			<HomeSectionHeader icon={Compass} title={t.title} subtitle={t.pitch} />
			<div className={homeStyles.body}>
				<Link href="/explore" className={styles.button} prefetch>
					{t.cta}
					<ArrowRight size={18} />
				</Link>
			</div>
		</section>
	);
}
