// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

import { Button, Dialog, Input, Loader, Text, useKumoToastManager } from "@cloudflare/kumo";
import { Dialog as DeleteDialog } from "@cloudflare/kumo/primitives/dialog";
import { CircleAlert, Globe, Inbox, LogOut, Menu, Plus, Search, Settings, Trash2, X } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { Link as RouterLink, type MetaArgs, useRouteLoaderData } from "react-router";
import { useTranslation } from "react-i18next";
import { isLocale } from "shared/i18n/config";
import { translate } from "shared/i18n/translate";
import { useCreateMailbox, useDeleteMailbox, useMailboxes } from "~/queries/mailboxes";
import { useDomains, useSetCatchAll } from "~/queries/domains";
import api, { ApiError } from "~/services/api";
import MailboxList, { type SortOrder, type SortKey } from "~/components/MailboxList";
import type { Mailbox } from "~/types";
import "./home.css";

import { MailboxIcon, PaperPlane } from "~/components/MailVisuals";

export function meta({ matches }: MetaArgs) {
	const data = matches.find((m) => m?.id === "root")?.data as { locale?: string } | undefined;
	return [{ title: translate(isLocale(data?.locale) ? data.locale : "en", "dashboard:metaTitle") }];
}

const domainOf = (box: Mailbox) => box.email.split("@")[1]?.toLowerCase();

export default function HomeRoute() {
	const { t } = useTranslation("dashboard");
	const isDemo = (useRouteLoaderData("root") as { demo?: boolean } | undefined)?.demo === true;
	const toastManager = useKumoToastManager();
	const boxesQuery = useMailboxes(),
		domainsQuery = useDomains();
	const mailboxes = boxesQuery.data ?? [],
		domains = domainsQuery.data ?? [];
	const createMailbox = useCreateMailbox(),
		deleteMailbox = useDeleteMailbox(),
		setCatchAll = useSetCatchAll();
	const drawer = useRef<HTMLDialogElement>(null);
	const [filter, setFilter] = useState("");
	const [search, setSearch] = useState("");
	const [onlyUnread, setOnlyUnread] = useState(false);
	const [sort, setSort] = useState<SortOrder>({ key: "time", descending: true });
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [localPart, setLocalPart] = useState("");
	const [selectedDomain, setSelectedDomain] = useState("");
	const [newName, setNewName] = useState("");
	const [createError, setCreateError] = useState<string | null>(null);
	const [mailboxToDelete, setMailboxToDelete] = useState<Mailbox | null>(null);
	const [isLoggingOut, setIsLoggingOut] = useState(false);
	const isCreating = createMailbox.isPending || setCatchAll.isPending;
	const isDeleting = deleteMailbox.isPending;
	// Only the empty state and domain-dependent actions need the domain result.
	const loading = boxesQuery.isPending || (!mailboxes.length && domainsQuery.isPending);
	const canDelete = !isDemo && domainsQuery.isSuccess;
	const active = domains.find((d) => d.name === filter);
	const counts = new Map<string, number>();
	for (const box of mailboxes) {
		const key = domainOf(box);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	const q = search.trim().toLowerCase();
	const visible = mailboxes
		.filter(
			(box) =>
				(!active || domainOf(box) === active.name.toLowerCase()) &&
				(!onlyUnread || box.unread_count) &&
				(!q ||
					[box.email, box.name, box.latest_sender, box.latest_sender_name, box.latest_subject].some(
						(value) => value?.toLowerCase().includes(q),
					)),
		)
		.sort((a, b) => {
			const byCount = (b.unread_count ?? 0) - (a.unread_count ?? 0);
			if (sort.key === "unread" && byCount) return sort.descending ? byCount : -byCount;
			if (!a.latest_date || !b.latest_date)
				return Number(!!b.latest_date) - Number(!!a.latest_date) || a.email.localeCompare(b.email);
			const byTime = Date.parse(b.latest_date) - Date.parse(a.latest_date);
			return (
				(sort.key === "time" && !sort.descending ? -byTime : byTime) ||
				a.email.localeCompare(b.email)
			);
		});
	const unread = visible.reduce((total, b) => total + (b.unread_count ?? 0), 0);
	const catchDomain =
		mailboxToDelete &&
		domains.find((d) => d.catch_all_mailbox?.replace(/^@/, "*@") === mailboxToDelete.email);
	function changeSort(key: SortKey) {
		setSort((prev) => ({ key, descending: prev.key !== key || !prev.descending }));
	}
	function selectDomain(name: string) {
		setFilter(name);
		setSearch("");
		setOnlyUnread(false);
		drawer.current?.close();
	}
	function startCreation() {
		setSelectedDomain(active?.name ?? (domains.length === 1 ? domains[0].name : ""));
		setLocalPart("");
		setNewName("");
		setCreateError(null);
		setIsCreateOpen(true);
	}
	async function handleLogout() {
		setIsLoggingOut(true);
		try {
			await api.auth.logout();
			window.location.href = "/login";
		} catch {
			setIsLoggingOut(false);
			toastManager.add({ title: t("logoutFailed"), variant: "error" });
		}
	}
	async function handleCreate(e: FormEvent) {
		e.preventDefault();
		if (isCreating) return;
		const local = localPart.trim();
		const domain = domains.find((d) => d.name === selectedDomain);
		if (!local) return setCreateError(t("errorLocalPartRequired"));
		if (!domain) return setCreateError(t("errorDomainRequired"));
		setCreateError(null);
		const email = `${local}@${domain.name}`;
		try {
			if (local === "*") {
				// This endpoint both provisions the mailbox and enables the route.
				await setCatchAll.mutateAsync({ domainId: domain.id, catchAllMailbox: email });
			} else {
				await createMailbox.mutateAsync({ email, name: newName.trim() || local });
			}
			toastManager.add({
				title: local === "*" ? t("catchAllCreated", { email }) : t("mailboxCreated"),
			});
			setIsCreateOpen(false);
			selectDomain(active ? domain.name : "");
		} catch (err) {
			const details = err instanceof ApiError ? err.body.details : null;
			setCreateError(
				Array.isArray(details) && details.some((issue) => issue?.path?.[0] === "email")
					? t("errorInvalidEmail")
					: err instanceof Error
						? err.message
						: t("mailboxCreateFailed"),
			);
		}
	}
	async function handleDelete() {
		if (!mailboxToDelete || isDeleting || catchDomain || !canDelete) return;
		try {
			await deleteMailbox.mutateAsync(mailboxToDelete.id);
			toastManager.add({ title: t("mailboxDeleted") });
			setMailboxToDelete(null);
		} catch {
			toastManager.add({ title: t("mailboxDeleteFailed"), variant: "error" });
		}
	}

	const sidebar = (
		<>
			<div className="desk-brand">
				<img src="/logo.png" alt="" className="brand-logo-light" />
				<img src="/logo-dark.png" alt="" className="brand-logo-dark" />
				{t("heading")}
				<button
					className="desk-mobile ml-auto"
					aria-label={t("common:close")}
					onClick={() => drawer.current?.close()}
				>
					<X size={18} />
				</button>
			</div>
			<nav aria-label={t("filterDomains")}>
				<button aria-pressed={!active} onClick={() => selectDomain("")}>
					<Inbox size={18} />
					{t("allBoxes")}
					<small>{boxesQuery.data && mailboxes.length}</small>
				</button>
				<div className="desk-nav-label">{t("filterDomains")}</div>
				{domains.map((d) => (
					<button
						key={d.id}
						aria-pressed={active?.id === d.id}
						onClick={() => selectDomain(d.name)}
					>
						<Globe size={17} />
						<span className="truncate" title={d.name}>
							{d.name}
						</span>
						{d.status === "failed" && (
							<span className="text-kumo-danger" title={t("failedDomain")}>
								<CircleAlert size={14} aria-label={t("failedDomain")} />
							</span>
						)}
						<small>{boxesQuery.data && (counts.get(d.name.toLowerCase()) ?? 0)}</small>
					</button>
				))}
			</nav>
			<footer className="desk-tools">
				<RouterLink className="desk-nav-link" to="/settings">
					<Settings size={18} />
					{t("settingsAria")}
				</RouterLink>
				<button
					onClick={handleLogout}
					disabled={isLoggingOut}
					title={t("signOutTitle")}
					aria-label={t("signOutAria")}
				>
					<LogOut size={17} />
				</button>
			</footer>
		</>
	);
	const error = boxesQuery.isError || domainsQuery.isError;
	return (
		<>
			<div className={`mailbox-desk ${isDemo ? "desk-demo" : ""}`}>
				<aside className="desk-sidebar">{sidebar}</aside>
				<dialog
					className="desk-drawer"
					ref={drawer}
					aria-label={t("filterDomains")}
					onClick={(e) => {
						if (e.target === e.currentTarget) drawer.current?.close();
					}}
				>
					<div className="desk-sidebar">{sidebar}</div>
				</dialog>
				<main>
					<header>
						<div className="flex gap-2 items-start min-w-0">
							<button
								className="desk-mobile"
								aria-label={t("menu")}
								onClick={() => drawer.current?.showModal()}
							>
								<Menu size={21} />
							</button>
							<div className="min-w-0">
								<div className="desk-title">
									<h1>{active?.name ?? t("allBoxes")}</h1>
									{!active && <PaperPlane />}
								</div>
								{boxesQuery.data && (
									<p aria-live="polite">{t("summary", { total: visible.length, unread })}</p>
								)}
							</div>
						</div>
						{!isDemo && domains.length > 0 && (
							<button className="desk-create" onClick={startCreation}>
								<Plus size={17} />
								{t("newMailbox")}
							</button>
						)}
					</header>
					{error && (
						<div className="flex items-center gap-3 mt-5 text-kumo-danger" role="alert">
							{boxesQuery.isError ? t("loadFailed") : t("domainFailed")}
							<Button
								variant="secondary"
								onClick={() => {
									void boxesQuery.refetch();
									void domainsQuery.refetch();
								}}
							>
								{t("common:retry")}
							</Button>
						</div>
					)}
					{loading ? (
						<div className="flex justify-center py-24">
							<Loader size="lg" />
						</div>
					) : (
						boxesQuery.data && (
							<>
								{mailboxes.length > 0 && (
									<div className="desk-bar">
										<label className="desk-find">
											<Search size={17} />
											<input
												type="search"
												placeholder={t("search")}
												aria-label={t("search")}
												value={search}
												onChange={(e) => setSearch(e.target.value)}
											/>
										</label>
										<div className="desk-switch">
											<button aria-pressed={!onlyUnread} onClick={() => setOnlyUnread(false)}>
												{t("all")}
											</button>
											<button aria-pressed={onlyUnread} onClick={() => setOnlyUnread(true)}>
												{t("unreadOnly")}
											</button>
										</div>
									</div>
								)}
								{visible.length > 0 ? (
									<MailboxList
										items={visible}
										sort={sort}
										changeSort={changeSort}
										readOnly={isDemo}
										onDelete={canDelete ? setMailboxToDelete : undefined}
									/>
								) : (
									!error && (
										<div className="py-16 text-center text-kumo-subtle">
											{q || onlyUnread ? (
												<>
													<p>{t("noMatch")}</p>
													<button className="mt-3 underline" onClick={() => selectDomain(filter)}>
														{t("resetFilters")}
													</button>
												</>
											) : domains.length === 0 ? (
												<>
													<h2>{t("emptyTitle")}</h2>
													<p>{t("emptyDescription")}</p>
													{!isDemo && (
														<RouterLink className="underline" to="/settings#domains">
															{t("addDomain")}
														</RouterLink>
													)}
												</>
											) : (
												<p>{active ? t("noMailboxesOnDomain") : t("emptyTitle")}</p>
											)}
										</div>
									)
								)}
							</>
						)
					)}
				</main>
			</div>
			{/* Create Dialog */}
			<Dialog.Root
				open={isCreateOpen}
				onOpenChange={(open) => {
					if (!isCreating) setIsCreateOpen(open);
				}}
			>
				<Dialog size="sm" className="p-6">
					<Dialog.Title className="text-base font-semibold mb-5">
						{t("createDialogTitle")}
					</Dialog.Title>
					<form onSubmit={handleCreate} className="space-y-4">
						{createError && (
							<Text variant="error" size="sm">
								{createError}
							</Text>
						)}
						<div className="grid gap-2">
							<label
								htmlFor="mailbox-local"
								className="m-0 text-base font-medium text-kumo-default"
							>
								{t("emailAddressLabel")}
							</label>
							<div className="flex items-center">
								<input
									id="mailbox-local"
									type="text"
									className="h-7 min-w-0 flex-1 rounded-l-md border border-kumo-hairline border-r-0 bg-kumo-control px-2 text-xs text-kumo-default placeholder:text-kumo-subtle focus:outline-none"
									placeholder={t("emailLocalPartPlaceholder")}
									value={localPart}
									onChange={(e) => setLocalPart(e.target.value)}
									required
								/>
								<span className="flex h-7 shrink-0 items-center border-y border-kumo-hairline bg-kumo-control px-1 text-xs text-kumo-subtle">
									@
								</span>
								{domains.length > 0 ? (
									<select
										aria-label={t("selectDomainPlaceholder")}
										className="h-7 min-w-0 flex-1 appearance-none rounded-r-md border border-kumo-hairline border-l-0 bg-kumo-control px-2 pr-4 text-xs text-kumo-default focus:outline-none"
										value={selectedDomain}
										onChange={(e) => setSelectedDomain(e.target.value)}
										required
									>
										<option value="" disabled>
											{t("selectDomainPlaceholder")}
										</option>
										{domains.map((domain) => (
											<option key={domain.id} value={domain.name}>
												{domain.name}
											</option>
										))}
									</select>
								) : (
									<p className="text-xs text-kumo-subtle">
										{t("noDomainsConfigured")}{" "}
										<RouterLink to="/settings" className="underline">
											{t("addDomainLink")}
										</RouterLink>{" "}
										{t("noDomainsConfiguredSuffix")}
									</p>
								)}
							</div>
						</div>
						{localPart.trim() !== "*" && (
							<Input
								label={t("displayNameLabel")}
								placeholder={t("displayNamePlaceholder")}
								size="sm"
								value={newName}
								onChange={(e) => setNewName(e.target.value)}
							/>
						)}
						<div className="flex justify-end gap-2 pt-2">
							<Dialog.Close
								render={(props) => (
									<Button {...props} variant="secondary" size="sm">
										{t("common:cancel")}
									</Button>
								)}
							/>
							<Button type="submit" variant="primary" size="sm" loading={isCreating}>
								{t("common:create")}
							</Button>
						</div>
					</form>
				</Dialog>
			</Dialog.Root>

			<DeleteDialog.Root
				open={!!mailboxToDelete}
				onOpenChange={(open) => {
					if (!open && !isDeleting) setMailboxToDelete(null);
				}}
			>
				<DeleteDialog.Portal>
					<DeleteDialog.Backdrop className="desk-delete-backdrop" />
					<DeleteDialog.Popup className="desk-delete">
						{mailboxToDelete && <MailboxIcon email={mailboxToDelete.email} />}
						<DeleteDialog.Title>
							{t(catchDomain ? "catchAllInUse" : "deleteQuestion")}
						</DeleteDialog.Title>
						<DeleteDialog.Description>
							<bdi dir="ltr">{mailboxToDelete?.email}</bdi>
							{t(catchDomain ? "catchAllHelp" : "deleteHelp")}
						</DeleteDialog.Description>
						<div className="desk-delete-actions">
							<DeleteDialog.Close disabled={isDeleting}>{t("common:cancel")}</DeleteDialog.Close>
							{catchDomain ? (
								<RouterLink to={`/settings/domains/${catchDomain.id}`}>
									{t("domainSettings")}
								</RouterLink>
							) : (
								<button
									type="button"
									className="desk-delete-confirm"
									disabled={!canDelete || isDeleting}
									aria-busy={isDeleting}
									onClick={handleDelete}
								>
									{isDeleting ? <Loader size="sm" /> : <Trash2 size={16} aria-hidden="true" />}
									{t("deleteDialogTitle")}
								</button>
							)}
						</div>
					</DeleteDialog.Popup>
				</DeleteDialog.Portal>
			</DeleteDialog.Root>
		</>
	);
}
