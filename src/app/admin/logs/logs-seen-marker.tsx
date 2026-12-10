"use client";
import { useEffect } from "react";
import { markCronLogsSeen } from "./logs-actions";

// Opening the logs page counts as having seen every failure listed on it.
export function LogsSeenMarker() {
	useEffect(() => {
		void markCronLogsSeen().catch(() => {});
	}, []);
	return null;
}
