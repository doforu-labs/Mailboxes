// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import { useEffect, useRef, type FocusEvent, type PointerEvent } from "react";

// One pending target and at most one speculative request per list. A click
// can still start the real query immediately; React Query shares its promise.
export function useIntentPrefetch<T>(load: (item: T) => Promise<void>) {
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const busy = useRef(false);
	function cancel() {
		clearTimeout(timer.current);
	}
	useEffect(() => cancel, []);

	return (item: T) => {
		function schedule(target: HTMLElement) {
			cancel();
			const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
			if (!navigator.onLine || connection?.saveData) return;
			timer.current = setTimeout(() => {
				if (busy.current || document.hidden || !target.isConnected || !target.getClientRects().length) return;
				busy.current = true;
				void load(item).finally(() => { busy.current = false; });
			}, 180);
		}
		return {
			onPointerEnter: (e: PointerEvent<HTMLElement>) => {
				if (e.pointerType === "mouse") schedule(e.currentTarget);
			},
			onPointerLeave: cancel,
			onFocus: (e: FocusEvent<HTMLElement>) => {
				if (e.target === e.currentTarget && e.target.matches(":focus-visible")) schedule(e.currentTarget);
			},
			onBlur: cancel,
			onPointerDown: cancel,
		};
	};
}
