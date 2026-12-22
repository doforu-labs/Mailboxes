// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { DeleteEmailDialog } from "~/components/DeleteEmailDialog";
import { useKumoToastManager } from "@cloudflare/kumo";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { Folders } from "shared/folders";
import EmailPanelDialogs from "~/components/email-panel/EmailPanelDialogs";
import EmailPanelHeader from "~/components/email-panel/EmailPanelHeader";
import EmailPanelToolbar from "~/components/email-panel/EmailPanelToolbar";
import SingleMessageView, { MessageMetadata } from "~/components/email-panel/SingleMessageView";
import ThreadMessage from "~/components/email-panel/ThreadMessage";
import { replyRecipients } from "~/lib/reply-recipients";
import { splitEmailList, toEmailListValue } from "~/lib/utils";
import { buildEmailClipboardText, copyTextToClipboard } from "~/lib/copy-email";
import api from "~/services/api";
import { useDeleteEmail, useEmail, useMoveEmail, useReplyToEmail, useSendEmail, useThreadReplies, useUpdateEmail } from "~/queries/emails";
import { useFolders } from "~/queries/folders";
import { useMailbox } from "~/queries/mailboxes";
import type { ReaderNavigation } from "~/hooks/useMailReader";
import { ArrowLeft } from "lucide-react";
import { useUIStore } from "~/hooks/useUIStore";
import { isLocale } from "shared/i18n/config";
import type { Email, Folder, Mailbox } from "~/types";

function EmailPanelSkeleton({ preview }: { preview?: Email }) {
	return (
		<div className="px-4 py-4 md:px-6" aria-busy="true">
			{preview ? <MessageMetadata email={preview} /> : <div className="h-12 mb-4 rounded bg-kumo-fill" />}
			<div className="mail-body animate-pulse space-y-2 pt-4">
				<div className="h-2.5 w-full rounded bg-kumo-fill" />
				<div className="h-2.5 w-5/6 rounded bg-kumo-fill" />
				<div className="h-2.5 w-4/6 rounded bg-kumo-fill" />
			</div>
		</div>
	);
}

export default function EmailPanel({ emailId, navigation }: { emailId: string; navigation: ReaderNavigation }) {
	const { t, i18n } = useTranslation("mailPanel");
	// Copy payloads carry formatted dates, so they follow the active UI language
	// like the rest of the panel.
	const locale = isLocale(i18n.language) ? i18n.language : "en";
	const { mailboxId, folder } = useParams<{ mailboxId: string; folder: string }>();
	const { data: email, isError } = useEmail(mailboxId, emailId);
	const { data: threadRepliesRaw } = useThreadReplies(mailboxId, email?.thread_id) as {
		data?: Email[];
	};
	const updateEmail = useUpdateEmail();
	const deleteEmailMut = useDeleteEmail();
	const moveEmailMut = useMoveEmail();
	const sendEmailMut = useSendEmail();
	const replyMut = useReplyToEmail();
	const { data: folders = [] } = useFolders(mailboxId) as { data?: Folder[] };
	const { data: currentMailbox } = useMailbox(mailboxId) as {
		data?: Mailbox;
	};
	const { startCompose, isComposing } = useUIStore();
	const toastManager = useKumoToastManager();
	const [isSending, setIsSending] = useState(false);
	const [pendingDelete, setPendingDelete] = useState<Email | null>(null);
	const [sourceViewEmail, setSourceViewEmail] = useState<Email | null>(null);
	const [expandedMessages, setExpandedMessages] = useState<Set<string>>(new Set());
	const [previewImage, setPreviewImage] = useState<{ url: string; filename: string } | null>(null);
	const activeFolder = email?.folder_id ?? folder;
	const isDraftFolder = activeFolder === Folders.DRAFT;

	const threadReplies = useMemo(() => {
		if (!threadRepliesRaw || !email) return [];
		return threadRepliesRaw.filter((e) => e.id !== email.id);
	}, [threadRepliesRaw, email]);

	const allMessages = useMemo(() => {
		if (!email) return [];
		return [email, ...threadReplies].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
	}, [email, threadReplies]);

	// The toolbar operates on the selected message, including when search
	// opens an older message and the rest of its thread arrives later.
	useEffect(() => {
		setExpandedMessages(new Set([emailId]));
		setPendingDelete(null);
	}, [emailId]);

	const toggleExpand = (msgId: string) => { setExpandedMessages((prev) => { const next = new Set(prev); if (next.has(msgId)) next.delete(msgId); else next.add(msgId); return next; }); };

	const draftMessageIds = useMemo(() => {
		const ids = new Set<string>();
		for (const msg of allMessages) { if (msg.folder_id === Folders.DRAFT) ids.add(msg.id); else if (isDraftFolder && msg.id === emailId) ids.add(msg.id); }
		return ids;
	}, [allMessages, isDraftFolder, emailId]);

	const moveToFolders = folders.filter((f) =>
		f.id !== activeFolder && f.id !== Folders.DRAFT && f.id !== Folders.SENT && f.id !== Folders.TRASH
	);

	const preview = navigation.preview?.id === emailId ? navigation.preview : undefined;
	if (!email) return (
		<div className="flex flex-col h-full overflow-y-auto">
			{!isComposing && <div className="mail-toolbar flex items-center">
				<button type="button" className="mail-back justify-center" onClick={navigation.back} aria-label={t("editor:backToList")}><ArrowLeft size={19} /></button>
			</div>}
			{preview && !isError && <EmailPanelHeader
				subject={preview.subject || t("dashboard:noSubject")}
				messageCount={preview.thread_count ?? 1}
				showThreadCount={(preview.thread_count ?? 1) > 1}
			/>}
			{isError ? <p role="alert" className="p-6 text-kumo-subtle">{t("editor:loadFailed")}</p> : <EmailPanelSkeleton preview={preview} />}
		</div>
	);

	const toggleStar = () => { if (mailboxId) updateEmail.mutate({ mailboxId, id: email.id, data: { starred: !email.starred } }); };
	const onSuccess = () => {
		if (useUIStore.getState().selectedEmailId === emailId) navigation.back();
	};
	const onError = () => toastManager.add({ title: t("editor:actionFailed"), variant: "error" });
	const handleMove = (folderId: string) => {
		if (mailboxId) moveEmailMut.mutate({ mailboxId, id: emailId, folderId }, { onSuccess, onError });
	};
	const handleDelete = () => {
		if (!mailboxId) return;
		if (!isDraftFolder && activeFolder !== Folders.TRASH) return handleMove(Folders.TRASH);
		setPendingDelete(email);
	};
	const discardDraft = pendingDelete?.folder_id === Folders.DRAFT ||
		(isDraftFolder && pendingDelete?.id === emailId);

	// 正文渲染在沙箱 iframe（无 allow-same-origin）里，选区和 Ctrl+A 都是 per-document 的，
	// 所以键盘永远只能拿到「iframe 里的正文」或「父页面的 UI」其中一个。这里把整封邮件
	// （主题 + 发件人 + 收件人 + 时间 + 纯文本正文，会话则包含全部邮件）拼出来直接写剪贴板。
	const handleCopyAll = async () => {
		const text = buildEmailClipboardText(
			allMessages,
			{
				subject: t("copy.subject"),
				from: t("copy.from"),
				to: t("copy.to"),
				cc: t("copy.cc"),
				date: t("copy.date"),
			},
			locale,
		);
		const ok = await copyTextToClipboard(text);
		toastManager.add(
			ok
				? { title: t("desc.copyAllSuccess") }
				: { title: t("desc.copyAllFailed"), variant: "error" },
		);
	};

	const handleEditDraft = (draftMsg?: Email) => {
		const target = draftMsg || email;
		if (target.in_reply_to) { startCompose({ mode: "reply", originalEmail: allMessages.find((msg) => msg.id === target.in_reply_to), draftEmail: target }); }
		else { startCompose({ mode: "new", originalEmail: undefined, draftEmail: target }); }
	};

	const confirmDelete = () => {
		if (!mailboxId || !pendingDelete) return;
		const target = pendingDelete;
		setPendingDelete(null);
		if (!discardDraft) {
			deleteEmailMut.mutate({ mailboxId, id: target.id }, { onSuccess, onError });
			return;
		}
		deleteEmailMut.mutate({ mailboxId, id: target.id }, {
			onSuccess: () => {
				toastManager.add({ title: t("desc.draftDiscarded") });
				if (target.id === emailId) onSuccess();
			},
			onError,
		});
	};

	const handleSendDraft = async (draftMsg?: Email) => {
		let target = draftMsg || email;
		if (!mailboxId || !currentMailbox) return;
		setIsSending(true);
		try {
			if (!target.recipient || !target.subject) { try { const fresh = await api.getEmail(mailboxId, target.id) as Email; if (fresh) target = fresh; } catch {} }
			if (!target.recipient) { toastManager.add({ title: t("desc.sendErrorNoRecipient"), variant: "error" }); return; }
			const toRecipients = splitEmailList(target.recipient);
			if (toRecipients.length === 0) { toastManager.add({ title: t("desc.sendErrorInvalidRecipient"), variant: "error" }); return; }
			const fromName = currentMailbox.settings?.fromName || currentMailbox.name;
			const from = fromName && fromName !== currentMailbox.email ? { email: currentMailbox.email, name: fromName } : currentMailbox.email;
			const originalEmail = target.in_reply_to ? allMessages.find((msg) => msg.id === target.in_reply_to) : undefined;
			const emailData = {
				to: toEmailListValue(toRecipients),
				cc: toEmailListValue(splitEmailList(target.cc)),
				bcc: toEmailListValue(splitEmailList(target.bcc)),
				from,
				subject: target.subject || "(no subject)",
				html: target.body || "",
				text: target.body ? target.body.replace(/<[^>]*>/g, "").trim() : "",
			};
			if (originalEmail) await replyMut.mutateAsync({ mailboxId, emailId: originalEmail.id, email: emailData }); else await sendEmailMut.mutateAsync({ mailboxId, email: emailData });
			await deleteEmailMut.mutateAsync({ mailboxId, id: target.id });
			toastManager.add({ title: t("desc.emailSent") });
			if (isDraftFolder) navigation.back();
		} catch (err) {
			const message = (err instanceof Error ? err.message : null) || t("desc.sendFailed");
			toastManager.add({ title: message, variant: "error" });
		} finally { setIsSending(false); }
	};

	const hasThread = allMessages.length > 1;
	const recipients = replyRecipients(email, currentMailbox?.email ?? mailboxId, true);
	const canReplyAll = recipients.to.length + recipients.cc.length > 1;

	return (
		<div className="flex flex-col h-full">
			{!isComposing && <EmailPanelToolbar
				key={email.id}
				email={email}
				hasThread={hasThread}
				canReplyAll={canReplyAll}
				inTrash={activeFolder === Folders.TRASH}
				isDraftFolder={isDraftFolder}
				isSending={isSending}
				moveToFolders={moveToFolders}
				navigation={navigation}
				onSendDraft={() => handleSendDraft()}
				onEditDraft={() => handleEditDraft()}
				onReply={() =>
					startCompose({ mode: "reply", originalEmail: email })
				}
				onReplyAll={() =>
					startCompose({
						mode: "reply-all",
						originalEmail: email,
					})
				}
				onForward={() => startCompose({ mode: "forward", originalEmail: email })}
				onToggleStar={toggleStar}
				onToggleRead={() => {
					if (mailboxId) {
						updateEmail.mutate({
							mailboxId,
							id: email.id,
							data: { read: !email.read },
						});
					}
				}}
				onMove={handleMove}
				onViewSource={() => setSourceViewEmail(email)}
				onCopyAll={handleCopyAll}
				onDelete={handleDelete}
			/>}

			<EmailPanelHeader
				subject={email.subject || t("dashboard:noSubject")}
				messageCount={allMessages.length}
				showThreadCount={hasThread}
			/>

			{email.send_status && (
				<div className={`px-4 py-1.5 text-xs font-medium border-b border-kumo-line md:px-6 ${email.send_status === "sending" ? "bg-blue-50 text-blue-700" : email.send_status === "failed" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>
					{email.send_status === "sending" && t("desc.sendStatusSending")}
					{email.send_status === "sent" && t("desc.sendStatusSent")}
					{email.send_status === "failed" && t("desc.sendStatusFailed")}
				</div>
			)}

			<div className="flex-1 overflow-y-auto">
				{hasThread ? (
					allMessages.map((msg, idx) => {
						const isDraft = draftMessageIds.has(msg.id);
						const showDraftActions = isDraft && msg.id !== email.id && !isComposing;
						return (
							<ThreadMessage
								key={msg.id}
								email={msg}
								mailboxId={mailboxId}
								mailboxEmail={currentMailbox?.email}
								isLast={idx === allMessages.length - 1}
								isDraft={isDraft}
								isSending={isDraft ? isSending : false}
								isExpanded={expandedMessages.has(msg.id)}
								onToggleExpand={() => toggleExpand(msg.id)}
								onSendDraft={showDraftActions ? () => handleSendDraft(msg) : undefined}
								onEditDraft={showDraftActions ? () => handleEditDraft(msg) : undefined}
								onDeleteDraft={showDraftActions ? () => setPendingDelete(msg) : undefined}
								onViewSource={() => setSourceViewEmail(msg)}
								onPreviewImage={(url, filename) =>
									setPreviewImage({ url, filename })
								}
							/>
						);
					})
				) : (
					<SingleMessageView
						email={email}
						mailboxId={mailboxId}
						onPreviewImage={(url, filename) =>
							setPreviewImage({ url, filename })
						}
					/>
				)}
			</div>

			<DeleteEmailDialog
				open={pendingDelete !== null}
				mode={discardDraft ? "draft" : "permanent"}
				subject={pendingDelete?.subject}
				onClose={() => setPendingDelete(null)}
				onConfirm={confirmDelete}
			/>
			<EmailPanelDialogs
				sourceViewEmail={sourceViewEmail}
				previewImage={previewImage}
				onCloseSource={() => setSourceViewEmail(null)}
				onClosePreview={() => setPreviewImage(null)}
			/>
		</div>
	);
}
