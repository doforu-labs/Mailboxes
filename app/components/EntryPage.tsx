// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PaperPlane } from "./MailVisuals";
import "./entry.css";

export function EntryPage({ title, description, children, footer }: {
	title: string;
	description: string;
	children: ReactNode;
	footer?: string;
}) {
	return (
		<main className="ui-page entry-page">
			<div className="entry-wrap">
				<section className="entry-card ui-fields">
					<header>
						<div className="entry-mark" aria-hidden="true">
							<img src="/logo.png" alt="" className="brand-logo-light" />
							<img src="/logo-dark.png" alt="" className="brand-logo-dark" />
							<PaperPlane />
						</div>
						<h1>{title}</h1>
						<p>{description}</p>
					</header>
					{children}
				</section>
				{footer && <p className="entry-footer">{footer}</p>}
			</div>
		</main>
	);
}

export function ErrorPage({ title, description }: { title: string; description: string }) {
	const { t } = useTranslation("common");
	return (
		<EntryPage title={title} description={description}>
			<div className="ui-actions">
				<a className="ui-primary" href="/">{t("goHome")}</a>
			</div>
		</EntryPage>
	);
}
