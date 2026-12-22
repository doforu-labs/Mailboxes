// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import { ArrowLeft, Cloud, Globe, KeyRound, Languages } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useRouteLoaderData } from "react-router";
import { PaperPlane } from "./MailVisuals";
import "./settings.css";

const sections = [
	{ id: "domains", icon: Globe, label: "domainsTitle" },
	{ id: "cloudflare", icon: Cloud, label: "cloudflareTitle" },
	{ id: "keys", icon: KeyRound, label: "keysTitle" },
	{ id: "general", icon: Languages, label: "generalTitle" },
] as const;

type Section = (typeof sections)[number]["id"];

export function SettingsShell({ section, children }: { section: Section; children: ReactNode }) {
	const { t } = useTranslation("settings");
	const demo = (useRouteLoaderData("root") as { demo?: boolean } | undefined)?.demo;
	return (
		<div className={demo ? "settings-shell settings-demo" : "settings-shell"}>
			<aside className="settings-rail">
				<Link to="/" className="settings-brand">
					<img src="/logo.png" alt="" className="brand-logo-light" />
					<img src="/logo-dark.png" alt="" className="brand-logo-dark" />
					Mailboxes
				</Link>
				<Link to="/" className="settings-return">
					<ArrowLeft size={17} /> {t("dashboard:allBoxes")}
				</Link>
				<div className="settings-label">{t("title")}</div>
				<nav aria-label={t("title")}>
					{sections.map(({ id, icon: Icon, label }) => (
						<Link key={id} to={`/settings#${id}`} aria-current={section === id ? "page" : undefined}>
							<Icon size={17} />
							{t(label)}
						</Link>
					))}
				</nav>
			</aside>
			<main className="settings-content">{children}</main>
		</div>
	);
}

export function SettingsHeading({
	title, description, children,
}: { title: string; description?: string; children?: ReactNode }) {
	return (
		<header className="settings-heading">
			<div>
				<div className="settings-title"><h1>{title}</h1><PaperPlane /></div>
				{description && <p>{description}</p>}
			</div>
			{children}
		</header>
	);
}
