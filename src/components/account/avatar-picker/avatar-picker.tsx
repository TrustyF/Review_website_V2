"use client";
import { useRef, useState } from "react";
import { Pencil, UserRound, X } from "lucide-react";
import { Clickable } from "@/components/ui/clickable";
import { useOutsideClick } from "@/lib/use-outside-click";
import { AvatarGroup } from "@/lib/avatars";
import { updateAvatar } from "@/components/account/account-actions";
import { useAvatar } from "@/components/account/avatar-context";
import { useDictionary } from "@/lib/i18n/i18n-context";
import { showError } from "@/components/ui/notice/notice-store";
import styles from "./avatar-picker.module.sass";

type Props = {
	initialSrc: string | null;
	groups: AvatarGroup[];
	// Shows the edit badge and outline permanently instead of on hover only.
	alwaysShowEdit?: boolean;
};

export function AvatarPicker({
	initialSrc,
	groups,
	alwaysShowEdit = false,
}: Props) {
	const dict = useDictionary();
	const { setAvatarSrc } = useAvatar();
	const [currentSrc, setCurrentSrc] = useState(initialSrc);
	// Falls back to the placeholder if a saved src 404s (e.g. stale/deleted file);
	// reset on currentSrc change so a new pick isn't stuck on a prior failure.
	const [imageFailed, setImageFailed] = useState(false);
	const [savingSrc, setSavingSrc] = useState<string | null>(null);
	const [isOpen, setIsOpen] = useState(false);
	const panelRef = useRef<HTMLDivElement>(null);

	useOutsideClick(panelRef, () => setIsOpen(false), {
		enabled: isOpen,
		escapeToo: true,
	});

	async function handlePick(src: string) {
		if (src === currentSrc || savingSrc) return;
		setSavingSrc(src);
		try {
			await updateAvatar(src);
			setCurrentSrc(src);
			setImageFailed(false);
			setIsOpen(false);
			// Pushes into the navbar's shared copy directly instead of a refetch.
			setAvatarSrc(src);
		} catch {
			showError(dict.errors.avatarFailed);
		} finally {
			setSavingSrc(null);
		}
	}

	return (
		<div className={styles.wrapper}>
			{/* Same no-photo stand-in PersonPhoto uses for cast/crew. */}
			<Clickable
				className={`${styles.current} ${alwaysShowEdit ? styles.current_highlighted : ""}`}
				aria-label={dict.account.changeProfilePicture}
				onClick={() => setIsOpen(true)}>
				{currentSrc && !imageFailed ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={currentSrc}
						alt=""
						className={styles.current_image}
						onError={() => setImageFailed(true)}
					/>
				) : (
					<div className={styles.current_placeholder}>
						<UserRound size={36} />
					</div>
				)}
				<div
					className={`${styles.edit_badge} ${alwaysShowEdit ? styles.edit_badge_visible : ""}`}>
					<Pencil size={12} />
				</div>
			</Clickable>

			{isOpen && (
				<div className={styles.modal_backdrop}>
					<div className={styles.modal_panel} ref={panelRef}>
						<div className={styles.modal_header}>
							<span>{dict.account.chooseProfilePicture}</span>
							<Clickable
								className={styles.close_button}
								aria-label={dict.common.close}
								onClick={() => setIsOpen(false)}>
								<X size={16} />
							</Clickable>
						</div>
						<div className={styles.groups}>
							{groups.map((group) => (
								<div key={group.name} className={styles.group}>
									<span className={styles.group_label}>
										{group.name.replace(/-/g, " ").toUpperCase()}
									</span>
									<div className={styles.options}>
										{group.options.map((option) => (
											<Clickable
												key={option.id}
												className={`${styles.option} ${option.src === currentSrc ? styles.option_selected : ""}`}
												disabled={savingSrc !== null}
												aria-label={dict.account.useThisProfilePicture}
												aria-pressed={option.src === currentSrc}
												onClick={() => handlePick(option.src)}>
												{/* eslint-disable-next-line @next/next/no-img-element */}
												<img
													src={option.src}
													alt=""
													className={styles.option_image}
												/>
											</Clickable>
										))}
									</div>
								</div>
							))}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
