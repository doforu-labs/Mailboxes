// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

/**
 * [i18n-foundation] Compact English / 中文 language toggle.
 *
 * Switching does two things:
 *   1. `i18n.changeLanguage(locale)` — re-renders the tree via context.
 *   2. Persists the choice in the `lang` cookie so the NEXT server render
 *      (full reload / SSR) already starts in the right language.
 *
 * The cookie is intentionally non-HttpOnly: the client reads and writes it
 * directly, and it carries nothing sensitive — just a language preference.
 */

import { useTranslation } from "react-i18next";
import { LOCALE_COOKIE, SUPPORTED_LOCALES } from "shared/i18n/config";
import type { Locale } from "shared/i18n/types";

/** Short endonym shown in the toggle. */
const LOCALE_LABELS: Record<Locale, string> = {
	en: "EN",
	zh: "中文",
};

/** Full name for the accessible `aria-label`/`title`. */
const LOCALE_NAMES: Record<Locale, string> = {
	en: "English",
	zh: "中文",
};

function setLocaleCookie(locale: Locale) {
	// One year, site-wide, sent on same-origin navigations (and API calls).
	document.cookie = `${LOCALE_COOKIE}=${encodeURIComponent(locale)};path=/;max-age=31536000;samesite=lax`;
}

export default function LanguageSwitcher({ full = false }: { full?: boolean }) {
	const { t, i18n } = useTranslation("layout");
	const current = (i18n.resolvedLanguage ?? i18n.language ?? "en").split(
		"-",
	)[0] as Locale;

	const change = (locale: Locale) => {
		if (locale === current) return;
		setLocaleCookie(locale);
		void i18n.changeLanguage(locale);
	};

	return (
		<div
			role="group"
			aria-label={t("languageAria")}
			className={full
				? "inline-flex shrink-0 gap-1 rounded-full bg-kumo-fill p-1"
				: "inline-flex items-center gap-1 rounded-full bg-kumo-base p-1 shadow-sm"
			}
		>
			{SUPPORTED_LOCALES.map((locale) => {
				const active = locale === current;
				return (
					<button
						key={locale}
						type="button"
						onClick={() => change(locale)}
						aria-pressed={active}
						aria-label={LOCALE_NAMES[locale]}
						title={LOCALE_NAMES[locale]}
						lang={locale}
						className={full ? `rounded-full px-4 py-2 text-sm font-medium transition-colors ${active
							? "bg-[#ffdb60] text-[#26242b]"
							: "text-kumo-subtle hover:text-kumo-default"
						}` : `rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
							active
								? "bg-[#ffdb60] text-[#26242b]"
								: "text-kumo-subtle hover:text-kumo-default hover:bg-kumo-tint"
						}`}
					>
						{full ? LOCALE_NAMES[locale] : LOCALE_LABELS[locale]}
					</button>
				);
			})}
		</div>
	);
}

// This preference belongs to the browser, independently of any mailbox form.
export function LanguagePreference() {
	const { t } = useTranslation("settings");
	return (
		<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-kumo-line pb-5">
			<div>
				<div className="text-sm font-semibold text-kumo-default">{t("languageLabel")}</div>
				<p className="mt-1 text-xs text-kumo-subtle">{t("languageHint")}</p>
			</div>
			<LanguageSwitcher full />
		</div>
	);
}
