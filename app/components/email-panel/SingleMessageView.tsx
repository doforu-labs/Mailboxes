// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { SenderAvatar } from "../MailVisuals";
import EmailAttachmentList from "~/components/EmailAttachmentList";
import EmailIframe from "~/components/EmailIframe";
import MessageAddressLines from "~/components/email-panel/MessageAddressLines";
import { useTranslation } from "react-i18next";
import { formatSenderFull } from "shared/participants";
import { isLocale } from "shared/i18n/config";
import { formatDetailDate, rewriteInlineImages } from "~/lib/utils";
import type { Email } from "~/types";

interface SingleMessageViewProps {
	email: Email;
	mailboxId?: string;
	onPreviewImage: (url: string, filename: string) => void;
}

export function MessageMetadata({ email }: { email: Email }) {
	const { i18n } = useTranslation("mailPanel");
	// Follow the active UI language so the detail header matches the list.
	const locale = isLocale(i18n.language) ? i18n.language : "en";
	return (
		<div className="mb-4">
			<div className="mail-message-meta flex items-center justify-between gap-3">
				<div className="flex items-center gap-2.5 min-w-0">
					<SenderAvatar label={formatSenderFull(email.sender_name, email.sender)} />
					<div className="min-w-0">
						<div className="text-sm font-medium text-kumo-default truncate">
							{formatSenderFull(email.sender_name, email.sender)}
						</div>
						<MessageAddressLines
							senderName={email.sender_name}
							sender={email.sender}
							recipient={email.recipient}
						/>
					</div>
				</div>
				<span className="text-xs text-kumo-subtle shrink-0">
					{formatDetailDate(email.date, locale)}
				</span>
			</div>
		</div>
	);
}

export default function SingleMessageView({
	email,
	mailboxId,
	onPreviewImage,
}: SingleMessageViewProps) {
	return (
		<div className="px-4 py-4 md:px-6">
			<MessageMetadata email={email} />

			<div className="mail-body">
				{email.body && (
					<EmailIframe
						autoSize
						body={rewriteInlineImages(
							email.body || "",
							mailboxId || "",
							email.id,
							email.attachments,
						)}
					/>
				)}

				<EmailAttachmentList
					mailboxId={mailboxId}
					emailId={email.id}
					attachments={email.attachments}
					onPreviewImage={onPreviewImage}
					className="mt-6 pt-4 border-t border-kumo-line"
					showHeading
				/>
			</div>
		</div>
	);
}
