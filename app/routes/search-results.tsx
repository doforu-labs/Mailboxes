// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { Button, Loader, Tooltip } from "@cloudflare/kumo";
import { ArrowLeft, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { SenderAvatar } from "~/components/MailVisuals";
import MailPagination from "~/components/MailPagination";
import MailboxView from "~/components/MailboxSplitView";
import { useMailReader } from "~/hooks/useMailReader";
import { formatSenderLabel } from "shared/participants";
import { getFolderDisplayName } from "shared/folders";
import type { Locale } from "shared/i18n/types";
import { formatListDate, getSnippetText } from "~/lib/utils";
import { useUpdateEmail } from "~/queries/emails";
import { useSearchEmails, SEARCH_PAGE_SIZE } from "~/queries/search";
import type { Email } from "~/types";

function highlightTerms(text: string, query: string): React.ReactNode {
	if (!query || !text) return text;
	const freeText = query.replace(/\b(?:from|to|subject|in|is|has|before|after):"[^"]*"/gi, "").replace(/\b(?:from|to|subject|in|is|has|before|after):\S+/gi, "").trim();
	if (!freeText) return text;
	try {
		const escaped = freeText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		const regex = new RegExp(`(${escaped})`, "gi");
		const parts = text.split(regex);
		if (parts.length === 1) return text;
		// Use case-insensitive string comparison instead of regex.test() with g flag,
		// which has stateful lastIndex causing alternating true/false results.
		const lowerEscaped = escaped.toLowerCase();
		return parts.map((part, i) => part.toLowerCase() === lowerEscaped ? <mark key={i} className="bg-kumo-warning-muted text-kumo-default rounded-sm px-0.5">{part}</mark> : part);
	} catch { return text; }
}

export default function SearchResultsRoute() {
	const { t, i18n } = useTranslation("mail");
	const locale = i18n.language as Locale;
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	const updateEmail = useUpdateEmail();
	const urlQuery = searchParams.get("q") || "";
	const [page, setPage] = useState(1);
	const searchKey = useMemo(
		() => `${mailboxId ?? ""}::${urlQuery}`,
		[mailboxId, urlQuery],
	);
	const prevSearchKeyRef = useRef(searchKey);
	const searchChanged = prevSearchKeyRef.current !== searchKey;
	const currentPage = searchChanged ? 1 : page;

	useEffect(() => {
		if (!searchChanged) {
			return;
		}

		prevSearchKeyRef.current = searchKey;
		setPage(1);
	}, [searchChanged, searchKey]);

	const { data: searchData, isLoading } = useSearchEmails(
		mailboxId,
		urlQuery,
		currentPage,
	);
	const results = searchData?.results ?? [];
	const totalCount = searchData?.totalCount ?? 0;


	const { selectedEmailId, isComposing, openEmail, navigation } = useMailReader({
		items: results, page: currentPage, setPage, total: totalCount, perPage: SEARCH_PAGE_SIZE,
		loading: isLoading,
		markRead: (email) => {
			if (!email.read && mailboxId) updateEmail.mutate({ mailboxId, id: email.id, data: { read: true } });
		},
	});
	const folderDisplayName = (name: string | null | undefined): string => { if (!name) return ""; return getFolderDisplayName(name, locale); };

	return (
		<MailboxView
			navigation={navigation}
			selectedEmailId={selectedEmailId}
			isComposing={isComposing}
		>
			<>
				<div className="mail-heading">
					<Tooltip content={t("backToInbox")} side="bottom" asChild><Button variant="ghost" shape="square" size="sm" icon={<ArrowLeft size={18} />} onClick={() => navigate(`/mailbox/${mailboxId}/emails/inbox`)} aria-label={t("backToInbox")} /></Tooltip>
					<div className="min-w-0 flex-1"><h1 className="text-lg font-semibold text-kumo-default truncate">{t("searchResults")}</h1>{!isLoading && <span className="block truncate text-sm text-kumo-subtle">{urlQuery ? t("resultsFor", { count: totalCount, query: urlQuery }) : t("resultsForNoQuery", { count: totalCount })}</span>}</div>
				</div>
				<div className="mail-scroll flex-1 overflow-y-auto">
					{isLoading ? <div className="flex justify-center py-16"><Loader size="lg" /></div> : results.length === 0 ? (
						<div className="flex flex-col items-center justify-center py-24 px-6 text-center">
							<div className="mb-4"><Search size={48} className="text-kumo-subtle" /></div>
							<h3 className="text-base font-semibold text-kumo-default mb-1.5">{t("noResultsTitle")}</h3>
							<p className="text-sm text-kumo-subtle max-w-xs">{urlQuery ? t("nothingMatched", { query: urlQuery }) : t("enterSearchTerm")}</p>
							{urlQuery && <p className="text-xs text-kumo-subtle mt-3 max-w-sm">{t("searchTipPrefix")}<code className="bg-kumo-tint px-1 rounded">from:name</code>, <code className="bg-kumo-tint px-1 rounded">is:unread</code>, <code className="bg-kumo-tint px-1 rounded">has:attachment</code>, <code className="bg-kumo-tint px-1 rounded">before:2025-01-01</code></p>}
						</div>
					) : (
						<div>{results.map((email) => {
							const isSelected = selectedEmailId === email.id;
							const snippet = getSnippetText(email.snippet, 120);
							const folderName = (email as Email & { folder_name?: string }).folder_name;
							return (
								<div key={email.id} role="button" tabIndex={0} onClick={() => openEmail(email)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openEmail(email); } }} className="mail-row" data-email-id={email.id} data-selected={isSelected||undefined} data-unread={!email.read||undefined}>
									<SenderAvatar label={formatSenderLabel(email.sender_name, email.sender)} unread={!email.read} />
									<div className="min-w-0 flex-1">
										<div className="flex items-center gap-2">
											<span className="mail-sender truncate">
												{highlightTerms(formatSenderLabel(email.sender_name, email.sender), urlQuery)}
											</span>
											<span className="text-sm text-kumo-subtle shrink-0 ml-auto">
												{formatListDate(email.date, locale)}
											</span>
										</div>
										<div className="mail-preview flex items-center gap-2">
											{folderName && <span className="search-folder truncate">{folderDisplayName(folderName)}</span>}
											<span className="truncate">{highlightTerms(email.subject, urlQuery)}</span>
										</div>
										{snippet && <div className="truncate text-xs text-kumo-subtle mt-0.5">{highlightTerms(snippet, urlQuery)}</div>}
									</div>
								</div>
							);
						})}</div>
					)}
				</div>
				<MailPagination page={currentPage} setPage={setPage} perPage={SEARCH_PAGE_SIZE} totalCount={totalCount}/>
			</>
		</MailboxView>
	);
}
