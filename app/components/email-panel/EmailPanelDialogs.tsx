// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Distributed here as part of a work licensed under the AGPL-3.0-only (see LICENSE).

import { Dialog } from "~/components/AppDialog";
import { Download, FileText, Image } from "lucide-react";
import { useTranslation } from "react-i18next";
import { downloadFile } from "~/lib/utils";
import type { Email } from "~/types";

interface PreviewImage {
	url: string;
	filename: string;
}

interface EmailPanelDialogsProps {
	sourceViewEmail: Email | null;
	previewImage: PreviewImage | null;
	onCloseSource: () => void;
	onClosePreview: () => void;
}

function getSourceHeaders(msg: Email): { key: string; value: string }[] {
	if (msg.raw_headers) {
		try {
			const parsed = JSON.parse(msg.raw_headers);
			if (Array.isArray(parsed)) {
				return parsed.map((header) => ({
					key: header.key || header.name || "",
					value: String(header.value || ""),
				}));
			}
			if (typeof parsed === "object" && parsed !== null) {
				return Object.entries(parsed).map(([key, value]) => ({
					key,
					value: String(value),
				}));
			}
		} catch {
			// Fall through to field-based headers.
		}
	}

	const headers: { key: string; value: string }[] = [];
	if (msg.sender) headers.push({ key: "From", value: msg.sender });
	if (msg.recipient) headers.push({ key: "To", value: msg.recipient });
	if (msg.cc) headers.push({ key: "Cc", value: msg.cc });
	if (msg.bcc) headers.push({ key: "Bcc", value: msg.bcc });
	if (msg.subject) headers.push({ key: "Subject", value: msg.subject });
	if (msg.date) headers.push({ key: "Date", value: msg.date });
	if (msg.message_id) headers.push({ key: "Message-ID", value: msg.message_id });
	if (msg.in_reply_to) headers.push({ key: "In-Reply-To", value: msg.in_reply_to });
	if (msg.email_references) {
		headers.push({ key: "References", value: msg.email_references });
	}
	if (msg.thread_id) headers.push({ key: "X-Thread-ID", value: msg.thread_id });
	return headers;
}

export default function EmailPanelDialogs({
	sourceViewEmail,
	previewImage,
	onCloseSource,
	onClosePreview,
}: EmailPanelDialogsProps) {
	const { t } = useTranslation("mailPanel");
	const sourceHeaders = sourceViewEmail ? getSourceHeaders(sourceViewEmail) : [];

	return (
		<>
			<Dialog.Root
				open={sourceViewEmail !== null}
				onOpenChange={(open) => {
					if (!open) onCloseSource();
				}}
			>
				<Dialog size="lg" className="ui-scroll">
					<Dialog.Title icon={FileText}>{t("source.title")}</Dialog.Title>
					<div className="ui-body">
						{sourceViewEmail?.subject && <p className="mb-3 font-semibold">{sourceViewEmail.subject}</p>}
						<dl className="ui-headers">
							{sourceHeaders.map((header, idx) => (
								<div key={`${header.key}-${idx}`}>
									<dt>{header.key}</dt>
									<dd>{header.value}</dd>
								</div>
							))}
						</dl>
						{!sourceHeaders.length && <p className="text-kumo-subtle">{t("source.noHeaders")}</p>}
					</div>
					<div className="ui-actions">
						<Dialog.Close className="ui-primary">{t("common:close")}</Dialog.Close>
					</div>
				</Dialog>
			</Dialog.Root>

			<Dialog.Root
				open={previewImage !== null}
				onOpenChange={(open) => {
					if (!open) onClosePreview();
				}}
			>
				<Dialog size="lg" className="ui-scroll">
					<Dialog.Title icon={Image}>{previewImage?.filename}</Dialog.Title>
					<div className="ui-body">
						{previewImage && (
							<img
								src={previewImage.url}
								alt={previewImage.filename}
								className="mx-auto max-w-full max-h-[60dvh] rounded-xl object-contain"
							/>
						)}
					</div>
					<div className="ui-actions">
						<button type="button" onClick={() => {
							if (previewImage) downloadFile(previewImage.url, previewImage.filename);
						}}>
							<Download size={16} aria-hidden="true" />
							{t("source.downloadOriginal")}
						</button>
						<Dialog.Close className="ui-primary">{t("common:close")}</Dialog.Close>
					</div>
				</Dialog>
			</Dialog.Root>
		</>
	);
}
