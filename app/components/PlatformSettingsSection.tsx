// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { Badge, useKumoToastManager } from "@cloudflare/kumo";
import { Link, Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsHeading } from "./SettingsShell";
import api, { describeCfVerifyError } from "~/services/api";

// ── CF Credentials (D1 via API) ──────────────────────────────────

const CF_API_TOKEN_KEY = "cf_api_token";
const CF_ACCOUNT_ID_KEY = "cf_account_id";

export interface CfCredentials {
	cfApiToken: string;
	cfAccountId: string;
}

const LOCAL_STORAGE_KEY = "mailboxes_cf_credentials";

export async function loadCfCredentials(): Promise<CfCredentials> {
	try {
		const [tokenRes, accountRes] = await Promise.all([
			api.getPlatformSetting(CF_API_TOKEN_KEY),
			api.getPlatformSetting(CF_ACCOUNT_ID_KEY),
		]);
		const creds = {
			cfApiToken: tokenRes.value ?? "",
			cfAccountId: accountRes.value ?? "",
		};

		// One-time migration: if D1 is empty but localStorage has old data, migrate it
		if (!creds.cfApiToken && !creds.cfAccountId) {
			try {
				const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
				if (raw) {
					const parsed = JSON.parse(raw) as CfCredentials;
					if (parsed.cfApiToken && parsed.cfAccountId) {
						await saveCfCredentials(parsed);
						localStorage.removeItem(LOCAL_STORAGE_KEY);
						return parsed;
					}
				}
			} catch {
				// Ignore localStorage errors
			}
		}

		return creds;
	} catch {
		return { cfApiToken: "", cfAccountId: "" };
	}
}

export async function saveCfCredentials(creds: CfCredentials): Promise<void> {
	await Promise.all([
		api.setPlatformSetting(CF_API_TOKEN_KEY, creds.cfApiToken),
		api.setPlatformSetting(CF_ACCOUNT_ID_KEY, creds.cfAccountId),
	]);
}

// ── CF Token Template URL ────────────────────────────────────────

export const CF_TOKEN_TEMPLATE_URL = (() => {
	const permissions = [
		{ key: "dns", type: "edit" },
		{ key: "zone", type: "edit" },
		{ key: "zone_settings", type: "edit" },
		{ key: "email_routing", type: "edit" },
	];
	return `https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=${encodeURIComponent(
		JSON.stringify(permissions)
	)}&accountId=*&zoneId=all&name=Mailboxes%20Token`;
})();

// ── Platform Settings Section ────────────────────────────────────

export function PlatformSettingsSection() {
	const { t } = useTranslation("settings");
	const toastManager = useKumoToastManager();
	const [creds, setCreds] = useState<CfCredentials>({ cfApiToken: "", cfAccountId: "" });
	const [showToken, setShowToken] = useState(false);
	const [showAccountId, setShowAccountId] = useState(false);
	const [isConfigured, setIsConfigured] = useState(false);
	const [isLoading, setIsLoading] = useState(true);

	// Load credentials from D1 on mount
	useEffect(() => {
		loadCfCredentials().then((savedCf) => {
			setCreds(savedCf);
			setIsConfigured(!!(savedCf.cfApiToken.trim() && savedCf.cfAccountId.trim()));
			setIsLoading(false);
		});
	}, []);

	const [isVerifying, setIsVerifying] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	const handleSave = async () => {
		if (!creds.cfApiToken.trim() || !creds.cfAccountId.trim()) {
			toastManager.add({
				title: t("platform.bothRequired"),
				variant: "error",
			});
			return;
		}

		// Verify credentials before saving
		setIsVerifying(true);
		let result;
		try {
			result = await api.detectCfDomains({
				cfApiToken: creds.cfApiToken.trim(),
				cfAccountId: creds.cfAccountId.trim(),
			});
		} catch (err) {
			// Report WHY verification failed instead of a blanket "credentials are
			// invalid": a token can be perfectly valid and still be rejected — most
			// notably when its Client IP Address Filtering does not allow the
			// Worker's egress IP, in which case `curl` from the user's own machine
			// succeeds while every request the app makes fails. See
			// `describeCfVerifyError` in ~/services/api for the mapping.
			toastManager.add({
				title: t("platform.verificationFailed"),
				description: describeCfVerifyError(
					err,
					t("platform.timeout"),
					t("platform.verificationError"),
				),
				variant: "error",
			});
			setIsVerifying(false);
			return;
		}
		setIsVerifying(false);

		// Save to D1 via API
		setIsSaving(true);
		try {
			await saveCfCredentials(creds);
		} catch (err) {
			// Same rule as the verification step above: never assert a cause we did
			// not observe. This used to be a bare `catch {}` that always blamed the
			// database.
			toastManager.add({
				title: t("platform.saveFailed"),
				description: describeCfVerifyError(
					err,
					t("platform.timeout"),
					t("platform.databaseError"),
				),
				variant: "error",
			});
			setIsSaving(false);
			return;
		}
		setIsSaving(false);
		setIsConfigured(true);
		toastManager.add({
			title: t("platform.verified"),
			description: result.accountName
				? t("platform.accountSummary", {
						accountName: result.accountName,
						count: result.zones.length,
					})
				: t("platform.zonesFound", { count: result.zones.length }),
		});
	};

	return (
		<div className="settings-credentials">
			<SettingsHeading title={t("platform.credentialsSubtitle")} description={t("cloudflareIntro")}>
				<Badge variant={isConfigured ? "success" : "warning"}>
					{isLoading ? t("platform.loading") : isConfigured ? t("platform.configured") : t("platform.notConfigured")}
				</Badge>
			</SettingsHeading>
			<fieldset className="min-w-0 space-y-5" disabled={isLoading || isVerifying || isSaving}>
				<div>
					<label htmlFor="cf-Token" className="mb-1 block text-sm font-medium text-kumo-default">
						{t("platform.apiTokenLabel")}
					</label>
					<div className="relative">
						<input
							id="cf-Token"
							type={showToken ? "text" : "password"}
							className="credentials-input"
							placeholder={t("platform.apiTokenPlaceholder")}
							value={creds.cfApiToken}
							onChange={(e) =>
								setCreds((c) => ({ ...c, cfApiToken: e.target.value }))
							}
						/>
						<button
							type="button"
							className="absolute right-2 top-1/2 -translate-y-1/2 text-kumo-muted hover:text-kumo-default"
							aria-label={`${showToken ? t("hideValue") : t("showValue")} ${t("platform.apiTokenLabel")}`}
							onClick={() => setShowToken(!showToken)}
						>
							{showToken ? <EyeOff size={16} /> : <Eye size={16} />}
						</button>
					</div>
				</div>
				<div>
					<label htmlFor="cf-AccountId" className="mb-1 block text-sm font-medium text-kumo-default">
						{t("platform.accountIdLabel")}
					</label>
					<div className="relative">
						<input
							id="cf-AccountId"
							type={showAccountId ? "text" : "password"}
							className="credentials-input"
							placeholder={t("platform.accountIdPlaceholder")}
							value={creds.cfAccountId}
							onChange={(e) =>
								setCreds((c) => ({ ...c, cfAccountId: e.target.value }))
							}
						/>
						<button
							type="button"
							className="absolute right-2 top-1/2 -translate-y-1/2 text-kumo-muted hover:text-kumo-default"
							aria-label={`${showAccountId ? t("hideValue") : t("showValue")} ${t("platform.accountIdLabel")}`}
							onClick={() => setShowAccountId(!showAccountId)}
						>
							{showAccountId ? (
								<EyeOff size={16} />
							) : (
								<Eye size={16} />
							)}
						</button>
					</div>
				</div>

				<div className="settings-help">
					<p className="text-xs text-kumo-subtle">
						<a
							href={CF_TOKEN_TEMPLATE_URL}
							target="_blank"
							rel="noopener noreferrer"
							className="underline font-medium inline-flex items-center gap-1"
						>
							<Link size={12} />
							{t("platform.createToken")}
						</a>
					</p>
					<p className="text-xs text-kumo-subtle mt-2">
						{t("platform.autoSelectHint")}
					</p>
					<ul className="text-xs text-kumo-subtle list-disc list-inside mt-1 space-y-0.5">
						<li>
							{t("platform.permZoneEdit")}
						</li>
						<li>
							{t("platform.permDnsEdit")}
						</li>
						<li>
							{t("platform.permZoneSettingsEdit")}
						</li>
						<li>
							{t("platform.permEmailRoutingEdit")}
						</li>
					</ul>
					<p className="text-xs text-kumo-subtle mt-2">
						{t("platform.addMoreHint")}
					</p>
				</div>

				<div className="flex justify-end">
					<button
						className="settings-primary"
						type="button"
						onClick={handleSave}
						disabled={isVerifying || isSaving || !creds.cfApiToken.trim() || !creds.cfAccountId.trim()}
						aria-busy={isVerifying || isSaving}
					>
						{isVerifying
							? t("platform.verifying")
							: isSaving
								? t("platform.saving")
								: t("platform.verifyAndSave")}
					</button>
				</div>
			</fieldset>
		</div>
	);
}
