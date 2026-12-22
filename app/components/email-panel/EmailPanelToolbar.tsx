// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { Dialog } from "~/components/AppDialog";
import { Button, DropdownMenu } from "@cloudflare/kumo";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ArrowLeft,
	Copy,
	Ellipsis,
	FileText,
	Folder as FolderIcon,
	Forward,
	Mail,
	MailOpen,
	Pencil,
	Reply,
	ReplyAll,
	Send,
	Star,
	Trash2,
	ChevronLeft,
	ChevronRight,
} from "lucide-react";
import { FOLDER_DISPLAY_NAMES, getFolderDisplayName } from "shared/folders";
import { isLocale } from "shared/i18n/config";
import type { ReaderNavigation } from "~/hooks/useMailReader";
import type { Folder, Email } from "~/types";

interface EmailPanelToolbarProps {
	email: Email;
	hasThread: boolean;
	canReplyAll: boolean;
	inTrash: boolean;
	isDraftFolder: boolean;
	isSending: boolean;
	moveToFolders: Folder[];
	navigation: ReaderNavigation;
	onSendDraft: () => void;
	onEditDraft: () => void;
	onReply: () => void;
	onReplyAll: () => void;
	onForward: () => void;
	onToggleStar: () => void;
	onToggleRead: () => void;
	onMove: (folderId: string) => void;
	onViewSource: () => void;
	onCopyAll: () => void;
	onDelete: () => void;
}

export default function EmailPanelToolbar({
	email,
	hasThread,
	canReplyAll,
	inTrash,
	isDraftFolder,
	isSending,
	moveToFolders,
	navigation,
	onSendDraft,
	onEditDraft,
	onReply,
	onReplyAll,
	onForward,
	onToggleStar,
	onToggleRead,
	onMove,
	onViewSource,
	onCopyAll,
	onDelete,
}: EmailPanelToolbarProps) {
	const { t, i18n } = useTranslation("editor");
	const locale = isLocale(i18n.language) ? i18n.language : "en";
	const [moving, setMoving] = useState(false);
	const starLabel = email.starred ? t("unstar") : t("star");
	return (
		<div className="mail-toolbar flex items-center shrink-0">
			<button
				type="button"
				onClick={navigation.back}
				aria-label={t("backToList")}
				title={t("backToList")}
				className="mail-back"
			>
				<ArrowLeft size={19} />
			</button>
			{isDraftFolder ? (
				<>
					<button
						type="button"
						className="mail-primary mail-label"
						onClick={onEditDraft}
						disabled={isSending}
					>
						<Pencil size={16} />
						{t("edit")}
					</button>
					<button
						type="button"
						className="mail-label"
						onClick={onSendDraft}
						disabled={isSending || !email.recipient?.trim()}
					>
						<Send size={16} />
						{isSending ? t("common:sending") : t("common:send")}
					</button>
				</>
			) : (
				<>
					<button type="button" className="mail-primary mail-label" onClick={onReply}>
						<Reply size={17} />
						{t("reply")}
					</button>
					<button
						type="button"
						className="mail-forward mail-label"
						aria-label={t("forward")}
						onClick={onForward}
					>
						<Forward size={17} />
						<span>{t("forward")}</span>
					</button>
				</>
			)}
			{!isDraftFolder && (
				<button
					type="button"
					onClick={onToggleStar}
					aria-label={starLabel}
					title={starLabel}
					aria-pressed={!!email.starred}
				>
					<Star
						size={18}
						fill={email.starred ? "currentColor" : "none"}
						className={email.starred ? "text-kumo-starred" : ""}
					/>
				</button>
			)}
			<DropdownMenu>
				<DropdownMenu.Trigger
					render={<button type="button" />}
					aria-label={t("moreActions")}
					title={t("moreActions")}
					disabled={isSending}
				>
					<Ellipsis size={20} aria-hidden="true" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" className="desk-actions" collisionPadding={10}>
					{!isDraftFolder && (
						<>
							{canReplyAll && (
								<DropdownMenu.Item className="desk-action-reply" icon={<ReplyAll size={16} />} onClick={onReplyAll}>
									{t("replyAll")}
								</DropdownMenu.Item>
							)}
							<DropdownMenu.Item
								className="desk-action-read"
								icon={email.read ? <Mail size={16} /> : <MailOpen size={16} />}
								onClick={onToggleRead}
							>
								{email.read ? t("markAsUnread") : t("markAsRead")}
							</DropdownMenu.Item>
							{moveToFolders.length > 0 && (
								<DropdownMenu.Item className="desk-action-move" icon={<FolderIcon size={16} />} onClick={() => setMoving(true)}>
									{t("moveToFolder")}
								</DropdownMenu.Item>
							)}
							<DropdownMenu.Separator />
						</>
					)}
					<DropdownMenu.Item className="desk-action-copy" icon={<Copy size={16} />} onClick={onCopyAll}>
						{hasThread ? t("copyThread") : t("copyAll")}
					</DropdownMenu.Item>
					{!hasThread && !isDraftFolder && (
						<DropdownMenu.Item className="desk-action-source" icon={<FileText size={16} />} onClick={onViewSource}>
							{t("viewSource")}
						</DropdownMenu.Item>
					)}
					<DropdownMenu.Separator />
					<DropdownMenu.Item className="desk-action-delete" variant="danger" icon={<Trash2 size={16} />} onClick={onDelete}>
						{isDraftFolder
							? t("mail:discardDraft")
							: inTrash
								? t("mail:deleteForever")
								: t("mail:moveToTrash")}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu>
			{navigation.total > 1 && (
				<div className="mail-stepper ml-auto flex items-center">
					<span aria-live="polite">
						{navigation.position > 0 && `${navigation.position} / ${navigation.total}`}
					</span>
					<button
						type="button"
						title={t("previous")}
						aria-label={t("previous")}
						disabled={!navigation.previous || isSending}
						onClick={navigation.previous}
					>
						<ChevronLeft size={18} />
					</button>
					<button
						type="button"
						title={t("next")}
						aria-label={t("next")}
						disabled={!navigation.next || isSending}
						onClick={navigation.next}
					>
						<ChevronRight size={18} />
					</button>
				</div>
			)}
			<Dialog.Root open={moving} onOpenChange={setMoving}>
				<Dialog className="ui-scroll">
					<Dialog.Title icon={FolderIcon}>{t("moveToFolder")}</Dialog.Title>
					<div className="ui-body ui-pick">
						{moveToFolders.map((f) => (
							<Button
								key={f.id}
								variant="ghost"
								icon={<FolderIcon size={16} />}
								onClick={() => {
									setMoving(false);
									onMove(f.id);
								}}
							>
								<span className="truncate">
									{Object.hasOwn(FOLDER_DISPLAY_NAMES, f.id)
										? getFolderDisplayName(f.id, locale)
										: f.name}
								</span>
							</Button>
						))}
					</div>
					<div className="ui-actions">
						<Dialog.Close>
							{t("common:cancel")}
						</Dialog.Close>
					</div>
				</Dialog>
			</Dialog.Root>
		</div>
	);
}
