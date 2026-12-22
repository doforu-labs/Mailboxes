// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { Loader } from "@cloudflare/kumo";
import { ChevronRight, Globe, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type MetaArgs, Link as RouterLink, useLocation } from "react-router";
import { AddDomainWizard } from "~/components/AddDomainWizard";
import { AgentApiKeysSection } from "~/components/AgentApiKeysSection";
import { DomainFullStatus } from "~/components/DomainStatusBadge";
import { LanguagePreference } from "~/components/LanguageSwitcher";
import { PlatformSettingsSection } from "~/components/PlatformSettingsSection";
import { SettingsHeading, SettingsShell } from "~/components/SettingsShell";
import { useDomains } from "~/queries/domains";
import { isLocale } from "shared/i18n/config";
import { translate } from "shared/i18n/translate";

function DomainsSection() {
	const { t, i18n } = useTranslation("settings");
	const { data: domains = [], isLoading, isError, refetch } = useDomains();
	const [showAddWizard, setShowAddWizard] = useState(false);
	const closeWizard = () => setShowAddWizard(false);

	return (
		<>
			<SettingsHeading title={t("dashboard:manageDomains")} description={t("domainsIntro")}>
				<button className="settings-primary" onClick={() => setShowAddWizard(true)}>
					<Plus size={17} />{t("domains.addDomain")}
				</button>
			</SettingsHeading>
			{isLoading ? (
				<div className="settings-empty"><Loader size="base" /></div>
			) : isError ? (
				<div role="alert" className="settings-empty">
					{t("dashboard:domainFailed")}
					<button className="underline" onClick={() => void refetch()}>{t("common:retry")}</button>
				</div>
			) : domains.length === 0 ? (
				<div className="settings-empty"><Globe size={28} />{t("domains.empty")}</div>
			) : (
				<section aria-label={t("domainsTitle")}>
					<h2 className="domain-count">{t("domainsTitle")} <span>{domains.length}</span></h2>
					<ul>
						{domains.map((domain) => (
							<li key={domain.id}>
								<RouterLink className="domain-entry" to={`/settings/domains/${domain.id}`}>
									<span className="domain-symbol"><Globe size={22} /></span>
									<div className="domain-info">
										<strong>{domain.name}</strong>
										{domain.created_at && <time dateTime={domain.created_at}>
											{t("dashboard:domainAdded", { date: new Date(domain.created_at).toLocaleDateString(
												i18n.language, { month: "short", day: "numeric", year: "numeric" },
											) })}
										</time>}
										{domain.catch_all_mailbox && <span>{t("domains.catchAll", { mailbox: domain.catch_all_mailbox })}</span>}
									</div>
									<DomainFullStatus domain={domain} />
									<ChevronRight className="domain-chevron" size={17} />
								</RouterLink>
							</li>
						))}
					</ul>
				</section>
			)}
			{showAddWizard && <AddDomainWizard onClose={closeWizard} onSuccess={closeWizard} onComplete={closeWizard} />}
		</>
	);
}

export function meta({ matches }: MetaArgs) {
	const rootData = matches.find((m) => m?.id === "root")?.data as { locale?: string } | undefined;
	const locale = isLocale(rootData?.locale) ? rootData.locale : "en";
	return [{ title: translate(locale, "settings:metaTitle") }];
}

export default function SettingsRoute() {
	const { t } = useTranslation("settings");
	const { hash } = useLocation();
	const id = hash.slice(1);
	const section = id === "cloudflare" || id === "keys" || id === "general" ? id : "domains";
	return (
		<SettingsShell section={section}>
			{section === "domains" && <DomainsSection />}
			{section === "cloudflare" && <PlatformSettingsSection />}
			{section === "keys" && <AgentApiKeysSection />}
			{section === "general" && (
				<>
					<SettingsHeading title={t("generalTitle")} />
					<LanguagePreference />
				</>
			)}
		</SettingsShell>
	);
}
