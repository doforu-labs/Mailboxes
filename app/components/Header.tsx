// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

// [i18n-foundation] LanguageSwitcher mounted here; preserve on text extraction
import { Button, Tooltip } from "@cloudflare/kumo";
import { Settings, Menu, Search, Sparkles, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { useUIStore } from "~/hooks/useUIStore";
import LanguageSwitcher from "~/components/LanguageSwitcher";

export default function Header() {
	const { t } = useTranslation("layout");
	const searchRef = useRef<HTMLInputElement>(null);
	const [searchQuery, setSearchQuery] = useState("");
	const [isSearchExpanded, setIsSearchExpanded] = useState(false);
	useEffect(() => {
		if (isSearchExpanded) searchRef.current?.focus();
	}, [isSearchExpanded]);
	const { mailboxId } = useParams<{ mailboxId: string }>();
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams] = useSearchParams();
	const { toggleSidebar, toggleAiPanel, isAiPanelOpen } = useUIStore();

	// Sync search input with URL query param so it stays populated
	const urlQuery = searchParams.get("q") || "";
	useEffect(() => {
		if (location.pathname.includes("/search") && urlQuery) {
			setSearchQuery(urlQuery);
		}
	}, [urlQuery, location.pathname]);

	const performSearch = () => {
		if (mailboxId && searchQuery.trim()) {
			const q = searchQuery.trim();
			navigate(`/mailbox/${mailboxId}/search?q=${encodeURIComponent(q)}`);
			setIsSearchExpanded(false);
		}
	};

	const clearSearch = () => {
		setSearchQuery("");
		if (location.pathname.includes("/search") && mailboxId) {
			navigate(`/mailbox/${mailboxId}/emails/inbox`);
		}
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		if (e.nativeEvent.isComposing) return;
		if (e.key === "Enter") {
			performSearch();
		}
		if (e.key === "Escape") {
			if (searchQuery) {
				clearSearch();
			} else {
				setIsSearchExpanded(false);
			}
		}
	};

	const isSettingsActive = location.pathname.includes("/settings");

	return (
		<header className="mail-topbar flex items-center gap-2 sticky top-0 z-10 md:gap-4">
			{/* Hamburger menu - mobile only */}
			<Button
				variant="ghost"
				shape="square"
				size="sm"
				icon={<Menu size={20} />}
				onClick={toggleSidebar}
				aria-label={t("header.toggleSidebar")}
				className="md:hidden shrink-0"
			/>

			{!isSearchExpanded && (
				<span className="md:hidden text-sm truncate font-semibold flex-1">{mailboxId}</span>
			)}
			{/* Search - full on desktop, collapsible on mobile */}
			<div className={`mail-search ${isSearchExpanded ? "flex" : "hidden md:flex"}`}>
				<button type="button" onClick={performSearch} aria-label={t("header.search")}>
					<Search size={18} />
				</button>
				<input
					aria-label={t("header.searchEmailsLabel")}
					placeholder={t("header.searchEmailsLabel")}
					title={t("header.searchEmailsPlaceholder")}
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
					onKeyDown={handleKeyDown}
					ref={searchRef}
				/>
				{searchQuery && (
					<button type="button" aria-label={t("header.clearSearch")} onClick={clearSearch}>
						<X size={16} />
					</button>
				)}
			</div>

			{/* Search toggle button - mobile only, hidden when search is expanded */}
			{!isSearchExpanded && (
				<Button
					variant="ghost"
					shape="square"
					size="sm"
					icon={<Search size={20} />}
					onClick={() => setIsSearchExpanded(true)}
					aria-label={t("header.search")}
					className="md:hidden shrink-0"
				/>
			)}

			{/* Close search button - mobile only, visible when search is expanded */}
			{isSearchExpanded && (
				<Button
					variant="ghost"
					shape="square"
					size="sm"
					icon={<X size={20} />}
					onClick={() => setIsSearchExpanded(false)}
					aria-label={t("header.closeSearch")}
					className="md:hidden shrink-0"
				/>
			)}

			<div
				className={`mail-tools items-center ml-auto shrink-0 ${isSearchExpanded ? "hidden md:flex" : "flex"}`}
			>
				{/* [i18n-foundation] LanguageSwitcher mounted here; preserve on text extraction */}
				<div className="mail-language">
					<LanguageSwitcher />
				</div>
				<Tooltip content={t("header.aiAssistant")} side="bottom" asChild>
					<Button
						variant="ghost"
						shape="square"
						className="mail-assistant-toggle"
						aria-pressed={isAiPanelOpen}
						icon={<Sparkles size={19} />}
						onClick={toggleAiPanel}
						aria-label={t("header.aiAssistant")}
					/>
				</Tooltip>
				<Tooltip content={t("common:settings")} side="bottom" asChild>
					<Button
						variant={isSettingsActive ? "secondary" : "ghost"}
						shape="square"
						icon={<Settings size={20} />}
						onClick={() =>
							navigate(
								isSettingsActive
									? `/mailbox/${mailboxId}/emails/inbox`
									: `/mailbox/${mailboxId}/settings`,
							)
						}
						aria-label={t("common:settings")}
					/>
				</Tooltip>
			</div>
		</header>
	);
}
