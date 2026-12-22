// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useUIStore } from "~/hooks/useUIStore";
import type { Email } from "~/types";

export interface ReaderNavigation {
	back: () => void;
	preview?: Email;
	position: number;
	total: number;
	previous?: () => void;
	next?: () => void;
}

interface ReaderOptions {
	items: Email[];
	page: number;
	perPage: number;
	total: number;
	setPage: (page: number) => void;
	markRead: (email: Email) => void;
	loading: boolean;
}

interface ReaderEntry {
	id: string;
	page: number;
}

// A single history entry covers the whole reading session. Changing messages
// replaces that entry, so browser Back and the toolbar arrow return to the list.
export function useMailReader({
	items,
	page,
	perPage,
	total,
	setPage,
	markRead,
	loading,
}: ReaderOptions) {
	const location = useLocation();
	const navigate = useNavigate();
	const { selectedEmailId, isComposing, selectEmail, closePanel } = useUIStore();
	const entry = location.state?.mailReader as ReaderEntry | undefined;
	const [pending, setPending] = useState<{ page: number; direction: number } | null>(null);
	const lastLocation = useRef<string | null>(null);
	// Marking a hit as read can remove it from an is:unread search immediately.
	const openedPage = useRef<{ items: Email[]; total: number } | null>(null);

	useLayoutEffect(() => {
		if (lastLocation.current === location.key) return;
		lastLocation.current = location.key;
		setPending(null);
		if (entry) {
			setPage(entry.page);
			selectEmail(entry.id);
		} else {
			openedPage.current = null;
			closePanel();
		}
	}, [location.key, entry, selectEmail, closePanel, setPage]);

	const liveIndex = items.findIndex((item) => item.id === selectedEmailId);
	const fallback = entry && entry.page === page && liveIndex < 0 ? openedPage.current : null;
	const messages = fallback?.items ?? items;
	const count = fallback?.total ?? total;
	const openEmail = (email: Email) => {
		openedPage.current = { items: messages, total: count };
		void navigate(
			{ pathname: location.pathname, search: location.search },
			{
				state: { mailReader: { id: email.id, page } },
				replace: !!entry,
				preventScrollReset: true,
			},
		);
		markRead(email);
	};

	const back = () => {
		if (entry) void navigate(-1);
		else closePanel();
	};

	const index = messages.findIndex((item) => item.id === selectedEmailId);
	const position = index < 0 ? 0 : (page - 1) * perPage + index + 1;
	const step = (direction: -1 | 1) => {
		const adjacent = messages[index + direction];
		if (adjacent) return openEmail(adjacent);
		const target = page + direction;
		setPending({ page: target, direction });
		setPage(target);
	};

	// Crossing a page boundary reuses the folder/search query and its ordering.
	useEffect(() => {
		if (!pending || page !== pending.page || loading) return;
		setPending(null);
		const target = pending.direction > 0 ? items[0] : items.at(-1);
		if (target && entry && !isComposing) openEmail(target);
		else if (entry) setPage(entry.page);
	}, [pending, page, loading, items, entry, isComposing, openEmail, setPage]);

	const navigation: ReaderNavigation = {
		back,
		preview: messages[index],
		position,
		total: count,
		previous: !pending && position > 1 ? () => step(-1) : undefined,
		next: !pending && position > 0 && position < count ? () => step(1) : undefined,
	};

	return { openEmail, navigation, selectedEmailId, isComposing };
}
