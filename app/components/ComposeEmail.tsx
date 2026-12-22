// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { Dialog } from "~/components/AppDialog";
import { Banner, Button, Input, Text } from "@cloudflare/kumo";
import { Save, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { useComposeForm } from "~/hooks/useComposeForm";
import RichTextEditor from "./LazyRichTextEditor";
import { useUIStore } from "~/hooks/useUIStore";

export default function ComposeEmail() {
	const { t } = useTranslation("compose");
	const { mailboxId, folder } = useParams<{
		mailboxId: string;
		folder: string;
	}>();
	
	const { isComposeModalOpen, closeComposeModal } = useUIStore();

	const {
		to,
		setTo,
		cc,
		setCc,
		bcc,
		setBcc,
		showCcBcc,
		setShowCcBcc,
		subject,
		setSubject,
		body,
		setBody,
		error,
		isSavingDraft,
		isSending,
		formTitle,
		handleSaveDraft,
		handleSend,
	} = useComposeForm(mailboxId, folder);

	return (
		<Dialog.Root
			open={isComposeModalOpen}
			onOpenChange={(open) => !open && !isSending && closeComposeModal()}
		>
			<Dialog size="lg">
				<Dialog.Title icon={Send} className="text-lg font-semibold mb-5">
					{formTitle}
				</Dialog.Title>
				<form onSubmit={(e) => handleSend(e, closeComposeModal)} className="space-y-4">
					{error && <Banner variant="error" text={error} />}
					<div className="flex items-center gap-2">
						<div className="flex-1">
							<Input
								label={t("fields.to")}
								type="text"
								placeholder={t("placeholder.recipientMultiple")}
								size="sm"
								value={to}
								onChange={(e) => setTo(e.target.value)}
								required
							/>
						</div>
						{!showCcBcc && (
							<button
								type="button"
								onClick={() => setShowCcBcc(true)}
								className="shrink-0 text-xs text-kumo-link hover:text-kumo-link-hover font-medium mt-5"
							>
								{t("showCcBcc")}
							</button>
						)}
					</div>
					{showCcBcc && (
						<Input
							label={t("fields.cc")}
							type="text"
							size="sm"
							value={cc}
							onChange={(e) => setCc(e.target.value)}
							placeholder={t("placeholder.separateAddresses")}
						/>
					)}
					{showCcBcc && (
						<Input
							label={t("fields.bcc")}
							type="text"
							size="sm"
							value={bcc}
							onChange={(e) => setBcc(e.target.value)}
							placeholder={t("placeholder.separateAddresses")}
						/>
					)}
					<Input
						label={t("fields.subject")}
						type="text"
						placeholder={t("placeholder.subject")}
						size="sm"
						value={subject}
						onChange={(e) => setSubject(e.target.value)}
						required
					/>
					<div>
						<Text size="sm" DANGEROUS_className="font-medium mb-1.5 block">
							{t("fields.message")}
						</Text>
						<RichTextEditor value={body} onChange={setBody} />
					</div>
					<div className="flex flex-wrap justify-between items-center gap-2 pt-2">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={closeComposeModal}
							disabled={isSending}
						>
							{t("actions.discard")}
						</Button>
						<div className="flex items-center gap-2">
							<Button
								type="button"
								variant="ghost" className="ui-secondary"
								size="sm"
								loading={isSavingDraft}
								disabled={isSending}
								icon={<Save size={14} />}
								onClick={handleSaveDraft}
							>
								{isSavingDraft ? t("actions.saving") : t("actions.saveAsDraft")}
							</Button>
							<Button
								type="submit"
								variant="ghost" className="ui-primary"
								size="sm"
								loading={isSending}
								disabled={isSavingDraft || isSending}
								icon={<Send size={14} />}
							>
								{isSending ? t("actions.sending") : t("actions.send")}
							</Button>
						</div>
					</div>
				</form>
			</Dialog>
		</Dialog.Root>
	);
}
