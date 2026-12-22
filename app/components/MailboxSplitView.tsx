// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Distributed here as part of a work licensed under the AGPL-3.0-only (see LICENSE).

import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { ReaderNavigation } from "~/hooks/useMailReader";
import ComposePanel from "~/components/ComposePanel";
import EmailPanel from "~/components/EmailPanel";

interface MailboxViewProps {
	selectedEmailId: string | null;
	isComposing: boolean;
	navigation: ReaderNavigation;
	children: ReactNode;
}

export default function MailboxView({
	selectedEmailId,
	isComposing,
	navigation,
	children,
}: MailboxViewProps) {
	const isPanelOpen = selectedEmailId !== null || isComposing;

	const list = useRef<HTMLDivElement>(null);
	const lastRead = useRef<string | null>(null);
	useLayoutEffect(() => {
		if (selectedEmailId) lastRead.current = selectedEmailId;
		if (isPanelOpen || !lastRead.current) return;
		const row = list.current?.querySelector<HTMLElement>(
			`[data-email-id="${CSS.escape(lastRead.current)}"]`,
		);
		row?.focus({ preventScroll: true });
		row?.scrollIntoView({ block: "nearest", inline: "nearest" });
		lastRead.current = null;
	}, [selectedEmailId, isPanelOpen]);

	return (
		<div className="mail-view h-full">
			{/* Preserve the list DOM, pagination and scroll offset during reading. */}
			<div ref={list} className="mail-list flex flex-col h-full" hidden={isPanelOpen}>
				{children}
			</div>
			{isPanelOpen && (
				<div className="mail-reader flex h-full flex-col min-w-0 overflow-hidden">
					{isComposing && !selectedEmailId ? (
						<ComposePanel onSent={navigation.back} />
					) : isComposing && selectedEmailId ? (
						<div className="flex flex-col h-full overflow-y-auto">
							<ComposePanel onSent={navigation.back} />
							<div className="border-t border-kumo-line">
								<EmailPanel
									key={selectedEmailId}
									emailId={selectedEmailId}
									navigation={navigation}
								/>
							</div>
						</div>
					) : selectedEmailId ? (
						<EmailPanel key={selectedEmailId} emailId={selectedEmailId} navigation={navigation} />
					) : null}
				</div>
			)}
		</div>
	);
}
