// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { Button, Dialog, Tooltip, useKumoToastManager } from "@cloudflare/kumo";
import {
	Archive,
	Reply,
	MailOpen,
	Mail,
	File,
	Send,
	Pencil,
	Star,
	Trash2,
	Inbox,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { PaperPlane, SenderAvatar } from "~/components/MailVisuals";
import MailPagination from "~/components/MailPagination";
import { Folders, getFolderDisplayName, FOLDER_DISPLAY_NAMES } from "shared/folders";
import type { Locale } from "shared/i18n/types";
import { formatParticipantLabel } from "shared/participants";
import { formatListDate } from "shared/dates";
import MailboxView from "~/components/MailboxSplitView";
import { useQueryClient } from "@tanstack/react-query";
import { useIntentPrefetch } from "~/hooks/useIntentPrefetch";
import { useMailReader } from "~/hooks/useMailReader";
import { getSnippetText } from "~/lib/utils";
import { emailDetailOptions, MAIL_PAGE_SIZE as PAGE_SIZE, useDeleteEmail, useMoveEmail, useEmails, useMarkThreadRead, useUpdateEmail } from "~/queries/emails";
import { useFolders } from "~/queries/folders";
import { useUIStore } from "~/hooks/useUIStore";
import type { Email } from "~/types";

const REFRESH_INTERVAL_MS = 30_000;

const FOLDER_EMPTY_STATES: Record<
	string,
	{
		icon: React.ReactNode;
		titleKey: string;
		descriptionKey: string;
		showCompose?: boolean;
	}
> = {
	[Folders.INBOX]: {
		icon: <Inbox size={48} className="text-kumo-subtle" />,
		titleKey: "emptyInboxTitle",
		descriptionKey: "emptyInboxDescription",
		showCompose: true,
	},
	[Folders.SENT]: {
		icon: <Send size={48} className="text-kumo-subtle" />,
		titleKey: "emptySentTitle",
		descriptionKey: "emptySentDescription",
		showCompose: true,
	},
	[Folders.DRAFT]: {
		icon: <File size={48} className="text-kumo-subtle" />,
		titleKey: "emptyDraftTitle",
		descriptionKey: "emptyDraftDescription",
		showCompose: true,
	},
	[Folders.ARCHIVE]: {
		icon: <Archive size={48} className="text-kumo-subtle" />,
		titleKey: "emptyArchiveTitle",
		descriptionKey: "emptyArchiveDescription",
	},
	[Folders.TRASH]: {
		icon: <Trash2 size={48} className="text-kumo-subtle" />,
		titleKey: "emptyTrashTitle",
		descriptionKey: "emptyTrashDescription",
	},
};

function EmailListSkeleton() {
	return (
		<div className="animate-pulse space-y-1 p-2">
			{Array.from({ length: 8 }).map((_, i) => (
				<div key={i} className="flex items-center gap-3 px-3 py-3">
					<div className="w-4 h-4 rounded bg-kumo-fill" />
					<div className="w-5 h-5 rounded bg-kumo-fill" />
					<div className="flex-1 space-y-2">
						<div className="flex items-center gap-2">
							<div className="h-3 w-24 rounded bg-kumo-fill" />
							<div className="h-3 w-4 rounded bg-kumo-fill" />
							<div className="h-3 flex-1 rounded bg-kumo-fill" />
							<div className="h-3 w-12 rounded bg-kumo-fill" />
						</div>
						<div className="h-2.5 w-3/4 rounded bg-kumo-fill" />
					</div>
				</div>
			))}
		</div>
	);
}

function FolderEmptyState({ folder, onCompose }: { folder?: string; onCompose: () => void }) {
	const { t } = useTranslation("mail");
	const config = (folder && FOLDER_EMPTY_STATES[folder]) || {
		icon: <Mail size={48} className="text-kumo-subtle" />,
		titleKey: "emptyGenericTitle",
		descriptionKey: "emptyGenericDescription",
	};

	return (
		<div className="flex flex-col items-center justify-center py-24 px-6 text-center">
			<div className="mb-4">{config.icon}</div>
			<h3 className="text-base font-semibold text-kumo-default mb-1.5">{t(config.titleKey)}</h3>
			<p className="text-sm text-kumo-subtle max-w-xs mb-5">{t(config.descriptionKey)}</p>
			{"showCompose" in config && config.showCompose && (
				<Button
					variant="primary"
					className="mail-primary"
					size="sm"
					icon={<Pencil size={16} />}
					onClick={onCompose}
				>
					{t("compose")}
				</Button>
			)}
		</div>
	);
}

export default function EmailListRoute() {
	const { t, i18n } = useTranslation("mail");
	const locale = i18n.language as Locale;
	const { mailboxId, folder } = useParams<{
		mailboxId: string;
		folder: string;
	}>();
	const { closePanel, startCompose } = useUIStore();
	const [page, setPage] = useState(1);
	const client = useQueryClient();
	const intent = useIntentPrefetch((id: string) =>
		client.prefetchQuery({ ...emailDetailOptions(mailboxId!, id), retry: false }),
	);
	const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
	const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

	const updateEmail = useUpdateEmail();
	const markThreadRead = useMarkThreadRead();
	const deleteEmail = useDeleteEmail();
	const moveEmail = useMoveEmail();
	const toastManager = useKumoToastManager();
	const permanent = folder === Folders.TRASH || folder === Folders.DRAFT;
	const deleteLabel = folder === Folders.DRAFT ? t("discardDraft") : permanent ? t("deleteForever") : t("moveToTrash");

	const params = useMemo(
		() => ({
			folder: folder || "",
			page: String(page),
			limit: String(PAGE_SIZE),
		}),
		[folder, page],
	);

	const { data: emailData, isFetching: isRefreshing, isLoading } = useEmails(mailboxId, params, {
		refetchInterval: REFRESH_INTERVAL_MS,
	});

	const emails = emailData?.emails ?? [];
	const totalCount = emailData?.totalCount ?? 0;

	const { data: folders = [] } = useFolders(mailboxId, REFRESH_INTERVAL_MS);

	const folderName = useMemo(() => {
		if (folder && Object.hasOwn(FOLDER_DISPLAY_NAMES, folder))
			return getFolderDisplayName(folder, locale);
		const found = folders.find((f) => f.id === folder);
		if (found) return found.name;
		return folder
			? getFolderDisplayName(folder, locale)
			: getFolderDisplayName(Folders.INBOX, locale);
	}, [folders, folder, locale]);

	// Track folder identity to detect folder changes vs page changes
	const prevFolderRef = useRef(`${mailboxId}/${folder}`);

	useEffect(() => {
		const folderChanged = prevFolderRef.current !== `${mailboxId}/${folder}`;
		prevFolderRef.current = `${mailboxId}/${folder}`;

		if (folderChanged) {
			setPage(1);
		}
	}, [mailboxId, folder]);

	const toggleStar = (e: React.MouseEvent, email: Email) => {
		e.preventDefault();
		e.stopPropagation();
		if (mailboxId)
			updateEmail.mutate({
				mailboxId,
				id: email.id,
				data: { starred: !email.starred },
			});
	};

	const handleDelete = (e: React.MouseEvent, emailId: string) => {
		e.preventDefault();
		e.stopPropagation();
		setPendingDeleteId(emailId);
		setDeleteConfirmOpen(true);
	};

	const confirmDelete = () => {
		if (mailboxId && pendingDeleteId) {
			const callbacks = {
				onSuccess: () => {
					if (useUIStore.getState().selectedEmailId === pendingDeleteId) closePanel();
				},
				onError: () => { toastManager.add({ title: t("editor:actionFailed"), variant: "error" }); },
			};
			const target = { mailboxId, id: pendingDeleteId };
			if (permanent) deleteEmail.mutate(target, callbacks);
			else moveEmail.mutate({ ...target, folderId: Folders.TRASH }, callbacks);
		}
		setDeleteConfirmOpen(false);
		setPendingDeleteId(null);
	};

	// Thread-aware helpers
	const hasUnread = (email: Email): boolean => {
		if (email.thread_unread_count !== undefined) {
			return email.thread_unread_count > 0;
		}
		return !email.read;
	};

	const markRead = (email: Email) => {
		if (mailboxId && hasUnread(email)) {
			if (email.thread_id && email.thread_count && email.thread_count > 1) {
				markThreadRead.mutate({
					mailboxId,
					threadId: email.thread_id,
				});
			} else {
				updateEmail.mutate({
					mailboxId,
					id: email.id,
					data: { read: true },
				});
			}
		}
	};

	const { selectedEmailId, isComposing, openEmail, navigation } = useMailReader({
		items: emails, page, setPage, total: totalCount, perPage: PAGE_SIZE, markRead, loading: isLoading,
	});

	// Prefer the From display name (e.g. "GitHub") over the address local-part
	// (e.g. "noreply"), matching the behaviour of mainstream mail clients.
	const formatParticipants = (email: Email): string =>
		formatParticipantLabel(email.participants_meta, {
			name: email.sender_name,
			address: email.sender,
		});

	return (
		<MailboxView selectedEmailId={selectedEmailId} isComposing={isComposing} navigation={navigation}>
			{/* Folder header */}
			<div className="mail-heading">
				<h1 className="truncate">{folderName}</h1>
				{folder === Folders.INBOX && <PaperPlane />}
				{totalCount > 0 && (
					<span className="mail-total shrink-0">{t("conversations", { count: totalCount })}</span>
				)}
			</div>

			{/* Email rows */}
			<div className="mail-scroll flex-1 overflow-y-auto">
				{isRefreshing && emails.length === 0 ? (
					<EmailListSkeleton />
				) : emails.length > 0 ? (
					<div>
						{emails.map((email) => {
							const isSelected = selectedEmailId === email.id;
							const snippet = getSnippetText(email.snippet);
							const unread = hasUnread(email);
							const participants = formatParticipants(email);
							return (
								<div
									key={email.id}
									role="button"
									tabIndex={0}
									{...(mailboxId && !selectedEmailId && !isComposing ? intent(email.id) : {})}
									onClick={() => openEmail(email)}
									onKeyDown={(e) => {
										if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
											e.preventDefault();
											openEmail(email);
										}
									}}
									className="mail-row" data-email-id={email.id}
									data-selected={isSelected || undefined}
									data-unread={unread || undefined}
								>
									<SenderAvatar label={participants} unread={unread} />
									{/* Content */}
									<div className="min-w-0 flex-1">
										<div className="flex items-center gap-2">
											<span className="mail-sender truncate">{participants}</span>
											{(email.thread_count ?? 1) > 1 && (
												<span className="mail-thread-count">{email.thread_count}</span>
											)}
											{email.has_draft && (
												<span className="shrink-0 text-xs text-kumo-destructive font-medium">
													{t("draft")}
												</span>
											)}
											{email.needs_reply && !email.has_draft && (
												<Tooltip content={t("needsReply")} asChild>
													<span className="shrink-0 text-kumo-warning">
														<Reply size={14} />
													</span>
												</Tooltip>
											)}
											{folder === Folders.SENT && email.send_status === "sending" && (
												<span className="shrink-0 text-xs text-blue-500 font-medium animate-pulse">
													{t("sending")}
												</span>
											)}
											{folder === Folders.SENT && email.send_status === "sent" && (
												<span className="shrink-0 text-xs text-green-600 font-medium">
													{t("sent")}
												</span>
											)}
											{folder === Folders.SENT && email.send_status === "failed" && (
												<Tooltip content={t("deliveryFailed")} asChild>
													<span className="shrink-0 text-xs text-kumo-destructive font-medium">
														{t("failed")}
													</span>
												</Tooltip>
											)}
										</div>
										<div className="mail-preview truncate">
											<span>{email.subject || t("dashboard:noSubject")}</span>
											{snippet && (
												<span className="mail-snippet">
													{" — "}
													{snippet}
												</span>
											)}
										</div>
									</div>
									<div className="mail-end">
										<time dateTime={email.date}>{formatListDate(email.date, locale)}</time>
										{/* Star */}
										<button
											type="button"
											className="mail-star"
											aria-label={email.starred ? t("editor:unstar") : t("editor:star")}
											aria-pressed={!!email.starred}
											onClick={(e) => {
												e.stopPropagation();
												toggleStar(e, email);
											}}
										>
											<Star
												size={17}
												fill={email.starred ? "currentColor" : "none"}
												className={
													email.starred
														? "text-kumo-starred"
														: "text-kumo-subtle hover:text-kumo-starred"
												}
											/>
										</button>

										<div className="mail-actions">
											<Tooltip content={email.read ? t("markUnread") : t("markRead")} asChild>
												<Button
													variant="ghost"
													shape="square"
													size="sm"
													icon={email.read ? <Mail size={16} /> : <MailOpen size={16} />}
													onClick={(e) => {
														e.stopPropagation();
														if (mailboxId)
															updateEmail.mutate({
																mailboxId,
																id: email.id,
																data: { read: !email.read },
															});
													}}
													aria-label={email.read ? t("markUnread") : t("markRead")}
												/>
											</Tooltip>
											<Tooltip content={deleteLabel} asChild>
												<Button
													variant="ghost"
													shape="square"
													size="sm"
													icon={<Trash2 size={16} />}
													onClick={(e) => handleDelete(e, email.id)}
													aria-label={deleteLabel}
												/>
											</Tooltip>
										</div>
									</div>
								</div>
							);
						})}
					</div>
				) : (
					<FolderEmptyState folder={folder} onCompose={() => startCompose()} />
				)}
			</div>

			{/* Delete confirmation dialog */}
			<Dialog.Root
				open={deleteConfirmOpen}
				onOpenChange={(isOpen) => {
					if (!isOpen) {
						setDeleteConfirmOpen(false);
						setPendingDeleteId(null);
					}
				}}
			>
				<Dialog size="sm" className="p-6">
					<Dialog.Title className="text-base font-semibold mb-1">
						{deleteLabel}
					</Dialog.Title>
					<p className="text-sm text-kumo-subtle mb-5">{permanent ? t("deleteEmailDescription") : t("trashConfirm")}</p>
					<div className="flex justify-end gap-2">
						<Dialog.Close
							render={(props) => (
								<Button {...props} variant="secondary" size="sm">
									{t("common:cancel")}
								</Button>
							)}
						/>
						<Button variant="destructive" size="sm" onClick={confirmDelete}>
							{deleteLabel}
						</Button>
					</div>
				</Dialog>
			</Dialog.Root>

			<MailPagination page={page} setPage={setPage} perPage={PAGE_SIZE} totalCount={totalCount} />
		</MailboxView>
	);
}
