// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import LanguageSwitcher from "./LanguageSwitcher";
import { MailboxIcon } from "./MailVisuals";
import { Button, Dialog, Input, Tooltip } from "@cloudflare/kumo";
import { Archive, FilePen, Folder, Send, Pencil, Plus, Trash2, Inbox } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, useMatch, useNavigate, useParams } from "react-router";
import { Folders, getFolderDisplayName, SYSTEM_FOLDER_IDS } from "shared/folders";
import type { Locale } from "shared/i18n/types";
import { useCreateFolder, useFolders } from "~/queries/folders";
import { useMailbox } from "~/queries/mailboxes";
import { useUIStore } from "~/hooks/useUIStore";

const FOLDER_ICONS: Record<string, React.ReactNode> = {
	[Folders.INBOX]: <Inbox size={18} />,
	[Folders.SENT]: <Send size={18} />,
	[Folders.DRAFT]: <FilePen size={18} />,
	[Folders.ARCHIVE]: <Archive size={18} />,
	[Folders.TRASH]: <Trash2 size={18} />,
};

// Labels are resolved at render time via `getFolderDisplayName(folderId, locale)`
// — a module-level constant cannot call hooks or read the active language.
const SYSTEM_FOLDER_LINKS = [
	{ id: Folders.INBOX },
	{ id: Folders.SENT },
	{ id: Folders.DRAFT },
	{ id: Folders.ARCHIVE },
	{ id: Folders.TRASH },
];

interface FolderLinkProps {
	to: string;
	icon: React.ReactNode;
	label: string;
	unreadCount?: number;
	onClick?: () => void;
}

function FolderLink({
	to,
	icon,
	label,
	unreadCount,
	onClick,
	isHighlighted,
}: FolderLinkProps & { isHighlighted?: boolean }) {
	const match = useMatch(to);
	const baseActive = !!match;
	return (
		<NavLink
			to={to}
			onClick={onClick}
			className={() => {
				const active = isHighlighted !== undefined ? isHighlighted : baseActive;
				return `mail-folder flex items-center gap-3 py-2 px-3 text-sm transition-colors ${
					active
						? "mail-folder-active font-semibold text-kumo-default"
						: "text-kumo-strong hover:bg-kumo-tint"
				}`;
			}}
		>
			<span className="shrink-0">{icon}</span>
			<span className="truncate flex-1">{label}</span>
			{unreadCount != null && unreadCount > 0 && (
				<span className="desk-count">
					<b data-overflow={unreadCount > 99 || undefined} title={String(unreadCount)}>
						{unreadCount > 99 ? "99+" : unreadCount}
					</b>
				</span>
			)}
		</NavLink>
	);
}

export default function Sidebar() {
	const { t, i18n } = useTranslation("layout");
	const locale = (i18n.resolvedLanguage ?? i18n.language ?? "en").split("-")[0] as Locale;
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const navigate = useNavigate();
	const { data: folders = [] } = useFolders(mailboxId);
	const createFolderMutation = useCreateFolder();
	const { startCompose, closeSidebar, isComposing } = useUIStore();
	const { data: currentMailbox } = useMailbox(mailboxId);
	const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
	const [newFolderName, setNewFolderName] = useState("");

	const customFolders = useMemo(
		() => folders.filter((f) => !(SYSTEM_FOLDER_IDS as readonly string[]).includes(f.id)),
		[folders],
	);

	const getUnreadCount = (folderId: string) => {
		const found = folders.find((f) => f.id === folderId);
		return found?.unreadCount || 0;
	};

	const handleCreateFolder = (e: React.FormEvent) => {
		e.preventDefault();
		if (newFolderName.trim() && mailboxId) {
			createFolderMutation.mutate({ mailboxId, name: newFolderName.trim() });
			setNewFolderName("");
			setIsCreateFolderOpen(false);
		}
	};

	const displayName = useMemo(() => {
		if (!currentMailbox) {
			return mailboxId?.split("@")[0] || t("sidebar.mailboxFallback");
		}
		// Prefer settings.fromName > name > local part of email
		if (currentMailbox.settings?.fromName) {
			return currentMailbox.settings.fromName;
		}
		if (currentMailbox.name && currentMailbox.name !== currentMailbox.email) {
			return currentMailbox.name;
		}
		return currentMailbox.email.split("@")[0] || currentMailbox.name;
	}, [currentMailbox, mailboxId, t]);

	const handleNavClick = () => {
		// Close mobile sidebar on navigation
		closeSidebar();
	};

	return (
		<aside className="mail-sidebar h-full flex flex-col">
			{/* Back + identity */}
			<div className="mail-identity">
				<button
					type="button"
					onClick={() => {
						navigate("/");
						closeSidebar();
					}}
					className="mail-brand"
				>
					<img
						src="/logo.png"
						alt="Mailboxes"
						width={20}
						height={20}
						className="brand-logo-light h-8 w-8 rounded-lg shrink-0"
					/>
					<img
						src="/logo-dark.png"
						alt=""
						aria-hidden="true"
						width={20}
						height={20}
						className="brand-logo-dark h-8 w-8 rounded-lg shrink-0"
					/>
					<span>{t("sidebar.mailboxes")}</span>
				</button>
				<div className="mail-account" title={currentMailbox?.email || mailboxId}>
					<MailboxIcon email={currentMailbox?.email || mailboxId || ""} />
					<div className="min-w-0">
						<div className="text-sm font-semibold truncate">{displayName}</div>
						<div className="text-xs text-kumo-subtle truncate mt-0.5">
							{currentMailbox?.email || mailboxId}
						</div>
					</div>
				</div>
			</div>

			{/* Compose */}
			<div className="mail-compose-wrap">
				<Button
					variant="secondary"
					icon={<Pencil size={16} />}
					onClick={() => startCompose()}
					className="mail-primary w-full"
				>
					{t("sidebar.new")}
				</Button>
			</div>

			{/* Navigation */}
			<nav className="flex-1 overflow-y-auto space-y-0.5">
				{SYSTEM_FOLDER_LINKS.map((folder) => (
					<FolderLink
						key={folder.id}
						to={`/mailbox/${mailboxId}/emails/${folder.id}`}
						icon={FOLDER_ICONS[folder.id]}
						label={getFolderDisplayName(folder.id, locale)}
						unreadCount={getUnreadCount(folder.id)}
						onClick={handleNavClick}
						isHighlighted={isComposing ? false : undefined}
					/>
				))}

				{/* Custom folders */}
				{customFolders.length > 0 && (
					<div className="pt-5">
						<div className="flex items-center justify-between px-3 mb-1.5">
							<span className="text-xs uppercase tracking-wider font-semibold text-kumo-subtle">
								{t("sidebar.folders")}
							</span>
							<Tooltip content={t("sidebar.newFolder")} asChild>
								<Button
									variant="ghost"
									shape="square"
									size="sm"
									icon={<Plus size={16} />}
									onClick={() => setIsCreateFolderOpen(true)}
									aria-label={t("sidebar.createNewFolder")}
								/>
							</Tooltip>
						</div>
						{customFolders.map((folder) => (
							<FolderLink
								key={folder.id}
								to={`/mailbox/${mailboxId}/emails/${folder.id}`}
								icon={<Folder size={18} />}
								label={
									folder.id === Folders.SPAM ? getFolderDisplayName(folder.id, locale) : folder.name
								}
								unreadCount={folder.unreadCount}
								onClick={handleNavClick}
								isHighlighted={isComposing ? false : undefined}
							/>
						))}
					</div>
				)}

				{/* Add folder button when no custom folders */}
				{customFolders.length === 0 && (
					<div className="pt-5">
						<div className="flex items-center justify-between px-3 mb-1.5">
							<span className="text-xs uppercase tracking-wider font-semibold text-kumo-subtle">
								{t("sidebar.folders")}
							</span>
							<Tooltip content={t("sidebar.newFolder")} asChild>
								<Button
									variant="ghost"
									shape="square"
									size="sm"
									icon={<Plus size={16} />}
									onClick={() => setIsCreateFolderOpen(true)}
									aria-label={t("sidebar.createNewFolder")}
								/>
							</Tooltip>
						</div>
					</div>
				)}
			</nav>

			<div className="mail-language flex px-3 pt-4">
				<LanguageSwitcher />
			</div>

			{/* Create folder dialog */}
			<Dialog.Root open={isCreateFolderOpen} onOpenChange={setIsCreateFolderOpen}>
				<Dialog size="sm" className="p-6">
					<Dialog.Title className="text-base font-semibold mb-4">
						{t("sidebar.createFolder")}
					</Dialog.Title>
					<form onSubmit={handleCreateFolder} className="space-y-4">
						<Input
							label={t("sidebar.folderName")}
							placeholder={t("sidebar.folderNamePlaceholder")}
							value={newFolderName}
							onChange={(e) => setNewFolderName(e.target.value)}
							required
						/>
						<div className="flex justify-end gap-2">
							<Dialog.Close
								render={(props) => (
									<Button {...props} variant="secondary" size="sm">
										{t("common:cancel")}
									</Button>
								)}
							/>
							<Button type="submit" variant="primary" size="sm" disabled={!newFolderName.trim()}>
								{t("common:create")}
							</Button>
						</div>
					</form>
				</Dialog>
			</Dialog.Root>
		</aside>
	);
}
