// The yyyy-mm-dd an <input type="date"> reads and writes; "" when unset.
export function toDateInput(date: Date | null | undefined): string {
	return date ? new Date(date).toISOString().slice(0, 10) : "";
}
