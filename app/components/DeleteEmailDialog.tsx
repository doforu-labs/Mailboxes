// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import { useTranslation } from "react-i18next";
import { ConfirmAction } from "./AppDialog";

export function DeleteEmailDialog({
	mode, open, subject, onClose, onConfirm,
}: {
	mode: "trash" | "permanent" | "draft";
	open: boolean;
	subject?: string | null;
	onClose: () => void;
	onConfirm: () => void;
}) {
	const { t } = useTranslation("mail");
	const draft = mode === "draft";
	const trash = mode === "trash";
	return (
		<ConfirmAction
			open={open}
			kind={trash ? "trash" : "permanent"}
			title={draft ? t("mailPanel:desc.confirmDiscardDraft") : trash ? t("trashQuestion") : t("deleteForeverQuestion")}
			action={draft ? t("discardDraft") : trash ? t("trashAction") : t("deleteForever")}
			onClose={onClose}
			onConfirm={onConfirm}
		>
			<bdi dir="auto" className="ui-confirm-subject ui-mail-subject">
				{subject || t("dashboard:noSubject")}
			</bdi>
			{draft ? t("discardHelp") : trash ? t("trashConfirm") : t("deleteEmailDescription")}
		</ConfirmAction>
	);
}
