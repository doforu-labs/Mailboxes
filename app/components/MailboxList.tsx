// Copyright (c) 2026 Doforu
// Licensed under the GNU Affero General Public License v3.0 (AGPL-3.0-only).
import { DropdownMenu, useKumoToastManager } from "@cloudflare/kumo";
import { ArrowDown, ArrowUp, Copy, Ellipsis, MailOpen, Settings, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useIntentPrefetch } from "~/hooks/useIntentPrefetch";
import { emailListOptions, MAIL_PAGE_SIZE, useMarkInboxRead } from "~/queries/emails";
import { Folders } from "shared/folders";
import { formatListDate } from "shared/dates";
import { formatSenderFull } from "shared/participants";
import type { Locale } from "shared/i18n/types";
import { MailboxIcon } from "./MailVisuals";
import type { Mailbox } from "~/types";

export type SortKey = "time" | "unread";
export type SortOrder = { key: SortKey; descending: boolean };

interface ListProps {
	items: Mailbox[];
	sort: SortOrder;
	changeSort: (key: SortKey) => void;
	readOnly: boolean;
	onDelete?: (box: Mailbox) => void;
}

export default function MailboxList({ items, sort, changeSort, readOnly, onDelete }: ListProps) {
	const { t, i18n } = useTranslation("dashboard");
	const toast = useKumoToastManager();
	const client = useQueryClient();
	const markRead = useMarkInboxRead();
	const [menu, setMenu] = useState<{
		id: string;
		anchor?: { getBoundingClientRect: () => DOMRect };
	} | null>(null);

	async function markInboxRead(box: Mailbox) {
		try {
			const { updated } = await markRead.mutateAsync(box.id);
			toast.add({ title: t("inboxMarkedRead", { count: updated, email: box.email }) });
		} catch {
			toast.add({ title: t("markReadFailed", { email: box.email }), variant: "error" });
		}
	}

	const warmInbox = (id: string) => client.prefetchQuery({
		...emailListOptions(id, { folder: Folders.INBOX, page: "1", limit: String(MAIL_PAGE_SIZE) }),
		retry: false,
	});
	const intent = useIntentPrefetch(warmInbox);
	const Arrow = sort.descending ? ArrowDown : ArrowUp;
	function sortButton(key: SortKey) {
		return (
			<button type="button" onClick={() => changeSort(key)} aria-pressed={sort.key === key}>
				{t(key)}
				{sort.key === key && <Arrow size={14} />}
			</button>
		);
	}
	async function copy(email: string) {
		try {
			await navigator.clipboard.writeText(email);
			toast.add({ title: t("copied") });
		} catch {
			toast.add({ title: t("copyFailed"), variant: "error" });
		}
	}
	return (
		<>
			<div className="desk-mobile-sort">
				<button type="button" onClick={() => changeSort(sort.key === "time" ? "unread" : "time")}>
					{sort.key === "time"
						? t(sort.descending ? "newest" : "oldest")
						: t(sort.descending ? "mostUnread" : "leastUnread")}{" "}
					<Arrow size={14} />
				</button>
			</div>
			<div className="desk-columns desk-head">
				<span>{t("box")}</span>
				<span>{t("latest")}</span>
				{sortButton("unread")}
				{sortButton("time")}
			</div>
			<ul>
				{items.map((box, index) => {
					const path = `/mailbox/${box.id}`;
					const name = box.name?.trim();
					const showAddress = name && name.toLowerCase() !== box.email.toLowerCase();
					const sender = formatSenderFull(box.latest_sender_name, box.latest_sender);
					const count = box.unread_count ?? 0;
					const open = menu?.id === box.id;
					const anchor = open ? menu.anchor : undefined;
					return (
						<li
							key={box.id}
							className="desk-row"
							onContextMenu={(event) => {
								if (event.shiftKey || event.defaultPrevented) return;
								event.preventDefault();
								const { clientX, clientY } = event;
								setMenu({
									id: box.id,
									anchor: clientX || clientY
										? { getBoundingClientRect: () => new DOMRect(clientX, clientY, 0, 0) }
										: undefined,
								});
							}}
						>
							<Link
								to={path + "/emails/inbox"}
								className="desk-columns desk-entry"
								prefetch={index === 0 ? "render" : "intent"}
								{...intent(box.id)}
								onClick={(event) => {
									// Start fetching in parallel with loading the route, even on touch.
									if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
										void warmInbox(box.id);
									}
								}}
							>
								<span className="desk-who">
									<MailboxIcon email={box.email} />
									<span className="min-w-0" title={box.email}>
										<span className="desk-label font-semibold">{name || box.email}</span>
										{showAddress && <span className="desk-label desk-secondary">{box.email}</span>}
									</span>
								</span>
								<span className="desk-last min-w-0">
									<span
										title={box.latest_subject ?? undefined}
										className={`desk-label ${box.latest_read === false ? "font-semibold" : "text-kumo-subtle"}`}
									>
										{box.latest_subject || (box.latest_date ? t("noSubject") : t("emptyInbox"))}
									</span>
									{sender && (
										<span
											className="desk-label desk-secondary"
											title={box.latest_sender ?? undefined}
										>
											{sender}
										</span>
									)}
								</span>
								<span className="desk-count" aria-label={t("unreadCount", { count })}>
									{count > 0 ? (
										<b data-overflow={count > 99 || undefined} title={t("unreadCount", { count })}>
											{count > 99 ? "99+" : count}
										</b>
									) : (
										"—"
									)}
								</span>
								<span
									className="desk-time"
									title={
										box.latest_date
											? new Date(box.latest_date).toLocaleString(i18n.language)
											: undefined
									}
								>
									{box.latest_date ? formatListDate(box.latest_date, i18n.language as Locale) : "—"}
								</span>
							</Link>
							<DropdownMenu
								open={open}
								onOpenChange={(next) => {
									if (next) setMenu({ id: box.id });
									else setMenu((current) => current?.id === box.id ? null : current);
								}}
							>
								<DropdownMenu.Trigger
									render={<button type="button" />}
									className="desk-more"
									aria-label={t("more", { email: box.email })}
								>
									<Ellipsis size={18} aria-hidden="true" />
								</DropdownMenu.Trigger>
								<DropdownMenu.Content
									className="desk-actions"
									anchor={anchor}
									align={anchor ? "start" : "end"}
									collisionPadding={10}
								>
									{!readOnly && (
										<DropdownMenu.Item
											className="desk-action-read"
											icon={<MailOpen aria-hidden="true" />}
											disabled={!count || (markRead.isPending && markRead.variables === box.id)}
											onClick={() => markInboxRead(box)}
										>
											{t("markInboxRead")}
										</DropdownMenu.Item>
									)}
									<DropdownMenu.Item
										className="desk-action-copy"
										icon={<Copy aria-hidden="true" />}
										onClick={() => copy(box.email)}
									>
										{t("copyAddress")}
									</DropdownMenu.Item>
									<DropdownMenu.LinkItem
										className="desk-action-settings"
										icon={<Settings aria-hidden="true" />}
										href={path + "/settings"}
									>
										{t("boxSettings")}
									</DropdownMenu.LinkItem>
									{onDelete && (
										<>
											<DropdownMenu.Separator />
											<DropdownMenu.Item
												className="desk-action-delete"
												icon={<Trash2 aria-hidden="true" />}
												variant="danger"
												onClick={() => onDelete(box)}
											>
												{t("deleteDialogTitle")}
											</DropdownMenu.Item>
										</>
									)}
								</DropdownMenu.Content>
							</DropdownMenu>
						</li>
					);
				})}
			</ul>
		</>
	);
}
