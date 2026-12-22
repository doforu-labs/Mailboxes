// Copyright (c) 2026 Doforu
// Licensed under the GNU Affero General Public License v3.0 (AGPL-3.0-only).
//     See the LICENSE file or https://www.gnu.org/licenses/agpl-3.0.txt

import { EntryPage } from "~/components/EntryPage";
import { Button, Input, Loader, Text } from "@cloudflare/kumo";
import { type FormEvent, useState } from "react";
import { type MetaArgs, useRouteLoaderData } from "react-router";
import { useTranslation } from "react-i18next";
import { isLocale } from "shared/i18n/config";
import { translate } from "shared/i18n/translate";
import api, { ApiError } from "~/services/api";

export function meta({ matches }: MetaArgs) {
	const rootData = matches.find((m) => m?.id === "root")?.data as
		| { locale?: string }
		| undefined;
	const locale = isLocale(rootData?.locale) ? rootData.locale : "en";
	return [{ title: translate(locale, "auth:loginMetaTitle") }];
}

export default function LoginRoute() {
	const { t } = useTranslation("auth");
	// The public demo has no password to type: the root loader reports demo mode
	// straight from the Worker binding, and the visitor gets a one-click guest
	// session instead (see workers/demo/login.ts).
	const rootData = useRouteLoaderData("root") as { demo?: boolean } | undefined;
	const isDemo = rootData?.demo === true;
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);

	async function handleDemoEnter() {
		if (isSubmitting) return;
		setError(null);
		setIsSubmitting(true);
		try {
			await api.auth.demoLogin();
			window.location.href = "/";
		} catch (err) {
			setError(
				err instanceof Error && err.message ? err.message : t("demoError"),
			);
			setIsSubmitting(false);
		}
	}

	async function handleSubmit(e: FormEvent) {
		e.preventDefault();
		if (isSubmitting) return;
		setError(null);
		setIsSubmitting(true);
		try {
			await api.auth.login(username.trim(), password);
			// Full reload so the root auth guard picks up the new session.
			window.location.href = "/";
		} catch (err) {
			// Fresh deployment with no admin account yet — send them to the wizard.
			if (err instanceof ApiError && err.status === 409) {
				window.location.href = "/setup";
				return;
			}
			setError(
				err instanceof Error && err.message
					? err.message
					: t("loginError"),
			);
			setIsSubmitting(false);
		}
	}

	return (
		<EntryPage
			title={t("loginBrandTitle")}
			description={isDemo ? t("demoSubtitle") : t("loginSubtitle")}
			footer={t("footer")}
		>
			{isDemo ? (
				<div className="grid gap-4">
					{error && (
						<Text variant="error" size="sm">
							{error}
						</Text>
					)}

					<Button
						type="button"
						variant="ghost"
						className="ui-primary"
						disabled={isSubmitting}
						onClick={handleDemoEnter}
					>
						{isSubmitting ? (
							<span className="inline-flex items-center gap-2">
								<Loader size="sm" /> {t("demoEntering")}
							</span>
						) : (
							t("demoEnter")
						)}
					</Button>

					<p className="text-center text-xs text-kumo-subtle">{t("demoHint")}</p>
				</div>
			) : (
				<form onSubmit={handleSubmit} className="grid gap-4">
					<Input
						label={t("username")}
						autoComplete="username"
						value={username}
						onChange={(e) => setUsername(e.target.value)}
						required
						autoFocus
					/>
					<Input
						label={t("password")}
						type="password"
						placeholder={t("passwordPlaceholder")}
						autoComplete="current-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						required
					/>

					{error && (
						<Text variant="error" size="sm">
							{error}
						</Text>
					)}

					<Button
						type="submit"
						variant="ghost"
						className="ui-primary"
						disabled={isSubmitting}
					>
						{isSubmitting ? (
							<span className="inline-flex items-center gap-2">
								<Loader size="sm" /> {t("signingIn")}
							</span>
						) : (
							t("common:signIn")
						)}
					</Button>
				</form>
			)}
		</EntryPage>
	);
}
