// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { PaperPlane } from "~/components/MailVisuals";
import { Badge, Button, Input, Loader, Switch, useKumoToastManager } from "@cloudflare/kumo";
import {
	Bot,
	Eye,
	EyeOff,
	SlidersHorizontal,
	Cpu,
	RotateCcw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { LanguagePreference } from "~/components/LanguageSwitcher";
import { useMailbox, useUpdateMailbox } from "~/queries/mailboxes";
import type { AiProviderSettings } from "~/types";

// [i18n] Intentionally NOT translated: this is the example system prompt content
// that gets sent to the AI model. Keeping it in English preserves a stable,
// predictable instruction for the model regardless of the UI language.
const PROMPT_PLACEHOLDER = `You are an email assistant that helps manage this inbox. You read emails, draft replies, and help organize conversations.\n\nWrite like a real person. Short, direct, flowing prose. Plain text only.\n\n(Leave empty to use the full built-in default prompt)`;

export default function MailboxSettingsRoute() {
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const { t } = useTranslation("settings");
	const toastManager = useKumoToastManager();
	const { data: mailbox } = useMailbox(mailboxId);
	const updateMailboxMutation = useUpdateMailbox();

	const [displayName, setDisplayName] = useState("");
	const [agentPrompt, setAgentPrompt] = useState("");

	// AI Provider state
	const [useCustomAi, setUseCustomAi] = useState(false);
	const [aiBaseUrl, setAiBaseUrl] = useState("");
	const [aiModelName, setAiModelName] = useState("");
	const [aiApiKey, setAiApiKey] = useState("");
	const [showAiApiKey, setShowAiApiKey] = useState(false);

	const [isSaving, setIsSaving] = useState(false);

	useEffect(() => {
		if (mailbox) {
			setDisplayName(mailbox.settings?.fromName || mailbox.name || "");
			setAgentPrompt(mailbox.settings?.agentSystemPrompt || "");
			const ap = mailbox.settings?.aiProvider;
			setUseCustomAi(ap?.provider === "openai-compatible" && !!ap?.baseUrl);
			setAiBaseUrl(ap?.baseUrl || "");
			setAiModelName(ap?.modelName || "");
			setAiApiKey(ap?.apiKey || "");
		}
	}, [mailbox]);

	const handleSave = async () => {
		if (!mailbox || !mailboxId) return;

		setIsSaving(true);

		const aiProviderSettings: AiProviderSettings | undefined =
			useCustomAi && aiBaseUrl.trim()
				? {
						provider: "openai-compatible",
						baseUrl: aiBaseUrl.trim().replace(/\/+$/, ""),
						modelName: aiModelName.trim() || undefined,
						apiKey: aiApiKey.trim() || undefined,
					}
				: undefined;

		const settings = {
			...mailbox.settings,
			fromName: displayName,
			agentSystemPrompt: agentPrompt.trim() || undefined,
			aiProvider: aiProviderSettings,
		};

		try {
			await updateMailboxMutation.mutateAsync({ mailboxId, settings });
			toastManager.add({ title: t("mailbox.saved") });
		} catch {
			toastManager.add({
				title: t("mailbox.saveFailed"),
				variant: "error",
			});
		} finally {
			setIsSaving(false);
		}
	};

	const handleResetPrompt = useCallback(() => {
		setAgentPrompt("");
	}, []);

	if (!mailbox) {
		return (
			<div className="flex items-center justify-center h-full py-20">
				<Loader size="lg" />
			</div>
		);
	}

	const isCustomPrompt = agentPrompt.trim().length > 0;
	const isCustomAi = useCustomAi && aiBaseUrl.trim().length > 0;

	return (
		<div className="h-full overflow-y-auto">
			<div className="account-settings ui-fields">
				<header>
					<h1>{t("dashboard:boxSettings")}</h1>
					<PaperPlane />
				</header>

				<div className="space-y-6">
					{/* General */}
					<section>
						<h2 className="mb-4"><SlidersHorizontal />{t("mailbox.general")}</h2>
						<div className="space-y-3">
							<LanguagePreference />
							<Input
								label={t("mailbox.displayNameLabel")}
								value={displayName}
								onChange={(e) => setDisplayName(e.target.value)}
							/>
							<Input label={t("mailbox.emailLabel")} type="email" value={mailbox.email} disabled />
						</div>
					</section>

					{/* AI Model */}
					<section>
						<div className="mb-4 flex flex-wrap items-center justify-between gap-2">
							<div className="flex flex-wrap items-center gap-2">
								<h2><Cpu />{t("mailbox.aiModelTitle")}</h2>
								{isCustomAi ? (
									<Badge variant="primary">{t("mailbox.badgeCustom")}</Badge>
								) : (
									<Badge variant="secondary">
										{t("mailbox.badgeCloudflare")}
									</Badge>
								)}
							</div>
							<Switch
								aria-label={t("mailbox.aiModelTitle")}
								checked={useCustomAi}
								onCheckedChange={(checked) => setUseCustomAi(checked)}
							/>
						</div>

						{useCustomAi ? (
							<div className="space-y-3">
								<Input
									label={t("mailbox.baseUrlLabel")}
									type="url"
									placeholder={t("mailbox.baseUrlPlaceholder")}
									value={aiBaseUrl}
									onChange={(e) => setAiBaseUrl(e.target.value)}
								/>
								<Input
									label={t("mailbox.modelNameLabel")}
									placeholder={t("mailbox.modelNamePlaceholder")}
									value={aiModelName}
									onChange={(e) => setAiModelName(e.target.value)}
								/>
								<div className="account-secret">
									<Input
										label={t("mailbox.apiKeyLabel")}
										type={showAiApiKey ? "text" : "password"}
										placeholder={t("mailbox.apiKeyPlaceholder")}
										value={aiApiKey}
										onChange={(e) => setAiApiKey(e.target.value)}
									/>
									<button
										type="button"
										onClick={() => setShowAiApiKey(!showAiApiKey)}
										aria-label={showAiApiKey ? t("mailbox.hideKey") : t("mailbox.showKey")}
										title={showAiApiKey ? t("mailbox.hideKey") : t("mailbox.showKey")}
									>
										{showAiApiKey ? <EyeOff size={17} /> : <Eye size={17} />}
									</button>
								</div>
								<p className="text-xs text-kumo-subtle">
									{t("mailbox.customFallbackHint")}
								</p>
							</div>
						) : (
							<p className="text-xs text-kumo-subtle">
								<Trans
									t={t}
									i18nKey="mailbox.cloudflareInUse"
									values={{ model: aiModelName || "@cf/moonshotai/kimi-k2.6" }}
									components={{ strong: <strong /> }}
								/>
							</p>
						)}
					</section>

					{/* AI Agent Prompt */}
					<section>
						<div className="mb-4 flex flex-wrap items-center justify-between gap-2">
							<div className="flex flex-wrap items-center gap-2">
								<h2><Bot />{t("mailbox.agentPromptTitle")}</h2>
								{isCustomPrompt ? (
									<Badge variant="primary">{t("mailbox.badgeCustom")}</Badge>
								) : (
									<Badge variant="secondary">{t("mailbox.badgeDefault")}</Badge>
								)}
							</div>
							{isCustomPrompt && (
								<Button
									variant="ghost"
									size="xs"
									icon={<RotateCcw size={14} />}
									onClick={handleResetPrompt}
								>
									{t("mailbox.resetToDefault")}
								</Button>
							)}
						</div>
						<p className="mb-3 text-xs text-kumo-subtle">
							{t("mailbox.agentPromptHint")}
						</p>
						<textarea
							aria-label={t("mailbox.agentPromptTitle")}
							value={agentPrompt}
							onChange={(e) => setAgentPrompt(e.target.value)}
							placeholder={PROMPT_PLACEHOLDER}
							rows={7}
							className="w-full resize-y rounded-lg border border-kumo-line bg-kumo-recessed px-3 py-2 font-mono text-xs text-kumo-default placeholder:text-kumo-subtle focus:outline-none focus:ring-1 focus:ring-kumo-ring leading-relaxed"
						/>
						<p className="mt-2 text-xs text-kumo-subtle">
							{t("mailbox.agentPromptNote")}
						</p>
					</section>

					{/* Save */}
					<div className="flex justify-end">
						<Button variant="ghost" className="ui-primary" onClick={handleSave} loading={isSaving}>
							{t("mailbox.saveChanges")}
						</Button>
					</div>

				</div>
			</div>
		</div>

	);
}
