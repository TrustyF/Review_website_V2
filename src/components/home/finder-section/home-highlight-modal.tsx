"use client";
import { type ReactNode, useEffect, useState } from "react";
import Image from "next/image";
import { Heart } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useHomeHighlightStore } from "./home-highlight-store";
import {
	getHomeHighlightOptions,
	type HomeHighlightOption,
	setHomeHighlightList,
} from "./home-highlight-actions";
import styles from "./home-highlight-modal.module.sass";

function OptionRow({
	poster,
	title,
	detail,
	isCurrent,
	pending,
	onUse,
}: {
	poster: ReactNode;
	title: string;
	detail?: string | undefined;
	isCurrent: boolean;
	pending: boolean;
	onUse: () => void;
}) {
	return (
		<li className={styles.row} data-current={isCurrent}>
			{poster}
			<span className={styles.row_title}>
				{title}
				{detail && <span className={styles.row_detail}>{detail}</span>}
			</span>
			<Clickable
				className={styles.row_action}
				disabled={isCurrent || pending}
				onClick={onUse}>
				{isCurrent ? "Current" : "Use"}
			</Clickable>
		</li>
	);
}

// Admin tool for what fills the home page's "Let's get you started" slot. Mounted once in layout.tsx, like FeaturedManagerModal.
export function HomeHighlightModal() {
	const isOpen = useHomeHighlightStore((s) => s.isOpen);
	const close = useHomeHighlightStore((s) => s.close);

	const [lists, setLists] = useState<HomeHighlightOption[]>([]);
	const [current, setCurrent] = useState<number | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [pending, setPending] = useState(false);

	function refetch() {
		setIsLoading(true);
		getHomeHighlightOptions()
			.then((options) => {
				setLists(options.lists);
				setCurrent(options.current);
			})
			.finally(() => setIsLoading(false));
	}

	// Fresh on every open; setState deferred out of the effect body, same as FeaturedManagerModal.
	useEffect(() => {
		if (!isOpen) return;
		const timeout = setTimeout(refetch, 0);
		return () => clearTimeout(timeout);
	}, [isOpen]);

	// <body> uses min-height not height, so <html> is the actual scrolling element and both need locking.
	useEffect(() => {
		if (!isOpen) return;
		const html = document.documentElement;
		const previousHtmlOverflow = html.style.overflow;
		const previousBodyOverflow = document.body.style.overflow;
		html.style.overflow = "hidden";
		document.body.style.overflow = "hidden";
		return () => {
			html.style.overflow = previousHtmlOverflow;
			document.body.style.overflow = previousBodyOverflow;
		};
	}, [isOpen]);

	if (!isOpen) return null;

	// Optimistic; re-syncs from the server once the call settles.
	function use(listId: number | null) {
		setPending(true);
		setCurrent(listId);
		setHomeHighlightList(listId)
			.catch(() => {})
			.finally(() => {
				setPending(false);
				refetch();
			});
	}

	return (
		<div className={styles.wrapper}>
			<div className={styles.wrapper_body}>
				<h2>Home highlight</h2>
				<p className={styles.status}>
					Fills the &ldquo;Let&apos;s get you started&rdquo; slot on the home
					page.
				</p>

				<ul className={styles.list}>
					<OptionRow
						poster={
							<div className={styles.row_icon}>
								<Heart size={18} />
							</div>
						}
						title="Let's get you started"
						detail="Default"
						isCurrent={current === null}
						pending={pending}
						onUse={() => use(null)}
					/>
				</ul>

				<span className={styles.divider} />

				<div className={styles.section}>
					<h3 className={styles.section_title}>Highlight a list</h3>
					{isLoading && lists.length === 0 ? (
						<div className={styles.status}>Loading…</div>
					) : lists.length === 0 ? (
						<div className={styles.status}>No public lists yet.</div>
					) : (
						<ul className={styles.list}>
							{lists.map((list) => (
								<OptionRow
									key={list.id}
									poster={
										list.posterSrc ? (
											<Image
												src={list.posterSrc}
												alt=""
												width={40}
												height={60}
												className={styles.row_poster}
											/>
										) : (
											<div className={styles.row_icon} />
										)
									}
									title={list.title}
									detail={`${list.itemCount} ${list.itemCount === 1 ? "title" : "titles"}`}
									isCurrent={current === list.id}
									pending={pending}
									onUse={() => use(list.id)}
								/>
							))}
						</ul>
					)}
				</div>

				<Clickable className={styles.close} onClick={close}>
					Close
				</Clickable>
			</div>
		</div>
	);
}
