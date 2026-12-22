// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import { Dialog as Base } from "@cloudflare/kumo/primitives/dialog";
import { Loader } from "@cloudflare/kumo";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { RemovalArt, type RemovalKind } from "./RemovalArt";

function Panel({ children, size = "sm", className = "" }: {
	children: ReactNode;
	size?: "sm" | "lg";
	className?: string;
}) {
	return (
		<Base.Portal>
			<Base.Backdrop className="ui-backdrop" />
			<Base.Popup className={`ui-dialog ui-fields ${className}`} data-size={size}>
				{children}
			</Base.Popup>
		</Base.Portal>
	);
}

function Title({ children, icon: Icon, className = "" }: {
	children: ReactNode;
	icon?: LucideIcon;
	className?: string;
}) {
	return (
		<Base.Title className={`ui-title ${className}`}>
			{Icon && <span className="ui-symbol"><Icon size={20} aria-hidden="true" /></span>}
			{children}
		</Base.Title>
	);
}

export const Dialog = Object.assign(Panel, {
	Root: Base.Root,
	Title,
	Description: Base.Description,
	Close: Base.Close,
});

export function ConfirmAction({
	open, title, children, action, onClose, onConfirm, kind, subject, busy = false, disabled = false,
}: {
	open: boolean;
	title: string;
	children: ReactNode;
	action: string;
	onClose: () => void;
	onConfirm: () => void;
	busy?: boolean;
	disabled?: boolean;
	kind: RemovalKind;
	subject?: string;
}) {
	const { t } = useTranslation("common");
	return (
		<Base.Root open={open} onOpenChange={(next) => {
			if (!next && !busy) onClose();
		}}>
			<Panel className="ui-confirm">
				<RemovalArt kind={kind} />
				<Title>{title}</Title>
				<Base.Description>
					{subject && <bdi className="ui-confirm-subject" dir="auto">{subject}</bdi>}
					{children}
				</Base.Description>
				<div className="ui-actions">
					<Base.Close disabled={busy}>{t("cancel")}</Base.Close>
					<button type="button" className="ui-danger"
						aria-busy={busy} disabled={busy || disabled} onClick={onConfirm}>
						{busy && <Loader size="sm" />}
						{action}
					</button>
				</div>
			</Panel>
		</Base.Root>
	);
}
