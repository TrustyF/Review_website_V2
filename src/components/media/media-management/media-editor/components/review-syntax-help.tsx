import styles from "./review-body-modal.module.sass";

// Formatting tab: cheat sheet for the markup REVIEW_MARKUP_REGEX understands.
export function ReviewSyntaxHelp() {
	return (
		<div className={styles.syntax_help}>
			<dl>
				<dt>
					<code>||text||</code>
				</dt>
				<dd>Spoiler, hidden until clicked.</dd>
				<dt>
					<code>[text](url)</code>
				</dt>
				<dd>Link.</dd>
				<dt>
					<code>![alt](url)</code>
				</dt>
				<dd>Image; alt is its description.</dd>
				<dt>
					<code>![alt](url =SIZE)</code>
				</dt>
				<dd>
					Sized image. SIZE is <code>300</code> (width), <code>x200</code>{" "}
					(height), <code>300x200</code>, or <code>50%</code>. Pixels unless it
					ends in %. One space before the =, none inside SIZE.
				</dd>
				<dt>
					<code>{'![alt](url "caption")'}</code>
				</dt>
				<dd>
					Image with a caption shown under it. Combines with a size:{" "}
					<code>{'![alt](url =300 "caption")'}</code>. The caption can&apos;t
					contain a double quote.
				</dd>
				<dt>Image rows</dt>
				<dd>
					Images on the same line, or on lines right after each other, sit side
					by side. Leave a blank line between them to stack them instead.
				</dd>
				<dt>
					<code>-# text</code>
				</dt>
				<dd>
					Centered caption without an image. Goes at the start of a line and
					runs to the next blank line; links and spoilers work inside.
				</dd>
				<dt>
					<code>[spacer]</code> / <code>[spacer =40]</code>
				</dt>
				<dd>Blank vertical space, optionally N px tall.</dd>
			</dl>
		</div>
	);
}
