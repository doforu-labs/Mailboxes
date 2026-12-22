// Copyright (c) 2026 Doforu
// Licensed under the GNU Affero General Public License v3.0 (AGPL-3.0-only).
//     See the LICENSE file or at https://www.gnu.org/licenses/agpl-3.0.txt

/**
 * "Agent API Keys" management section for the Settings page.
 *
 * These are the *global* keys an external LLM / MCP client presents to the
 * root-mounted agent gateway (`POST /mcp`, `GET /tools`, `POST /tools/call`)
 * as `Authorization: Bearer <key>`. Keys are managed at account level and
 * can be restricted to selected mailboxes.
 *
 * Three flows, all backed by the admin endpoints under
 * `/api/v1/agent-api-keys` (session-cookie auth):
 *   1. list    — GET, Name / Prefix / Scopes / Created / Last Used
 *   2. create  — POST { name } → the plaintext key is shown exactly once
 *   3. revoke  — DELETE /:id, behind a confirmation dialog
 */

import { SettingsHeading } from "./SettingsShell";
import {
	Badge,
	Button,
	Dialog,
	Input,
	Loader,
	Radio,
	useKumoToastManager,
} from "@cloudflare/kumo";
import {
	Check,
	Copy,
	Key,
	Plus,
	Trash2,
	TriangleAlert,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import {
	useAgentApiKeys,
	useCreateAgentApiKey,
	useRevokeAgentApiKey,
} from "~/queries/agent-api-keys";
import { ApiError, type AgentApiKeyPublic } from "~/services/api";

/** Mirrors `MAX_NAME_LENGTH` in `workers/routes/agent-api-keys.ts`. */
const MAX_NAME_LENGTH = 64;

/**
 * A just-minted key plus what the backend actually stored for it. The reveal
 * dialog turns this into the "paste this to your agent" brief, so the scope and
 * the allow-list it announces are the enforced ones, not the ones the form
 * happened to be showing.
 */
interface CreatedKey {
	apiKey: string;
	prefix: string;
	scopes: string;
	mailboxes: string[] | null;
}

/**
 * The one-time brief handed to an agent. It exists because the first thing a
 * fresh agent gets is a key and no idea what to do with it: the gateway mounts
 * at the app root (`/mcp`, `/tools`, `/tools/call`), not under `/api/v1`, and
 * every tool below `list_mailboxes` needs a `mailboxId`. Both are discoverable
 * but only by trial and error, so the text spells them out.
 */
function buildAgentBrief(
	t: TFunction,
	created: CreatedKey,
	origin: string,
): string {
	const lines = [
		t("briefIntro", { origin }),
		t("briefKey", { key: created.apiKey }),
		t("briefAuth", { key: created.apiKey }),
		"",
		t("briefHowTo"),
		t("briefMcp", { mcpUrl: `${origin}/mcp` }),
		t("briefHttp", {
			toolsUrl: `${origin}/tools`,
			callUrl: `${origin}/tools/call`,
			example: '{"name":"list_mailboxes","arguments":{}}',
		}),
		"",
		t("briefFirst"),
		created.scopes === "read" ? t("briefScopeRead") : t("briefScopeAll"),
	];
	if (created.mailboxes?.length) {
		lines.push(t("briefMailboxes", { list: created.mailboxes.join(", ") }));
	}
	lines.push(t("briefReview"));
	return lines.join("\n");
}

/** Keys whose `revoked_at` is set stay in the list but are no longer usable. */
function isRevoked(key: AgentApiKeyPublic): boolean {
	return !!key.revoked_at;
}

/**
 * Best-effort extraction of the backend's localized error message. Returns
 * `undefined` when the failure carried no message, so callers can hand it
 * straight to a toast `description` (which renders nothing for undefined).
 */
function errorMessage(err: unknown): string | undefined {
	if (err instanceof ApiError && typeof err.body.error === "string") {
		return err.body.error;
	}
	return undefined;
}

function formatDate(value: string | null, locale: string): string | null {
	if (!value) return null;
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return null;
	return date.toLocaleDateString(locale === "zh" ? "zh-CN" : "en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
	});
}

// ── Create dialog ───────────────────────────────────────────────

function CreateKeyDialog({
	open,
	onOpenChange,
	onCreated,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreated: (created: CreatedKey) => void;
}) {
	const { t } = useTranslation("agentApiKeys");
	const toastManager = useKumoToastManager();
	const createKey = useCreateAgentApiKey();
	const [name, setName] = useState("");
	// Default `all`: identical to every key minted before scopes were enforced,
	// so the dialog's default does not narrow an existing workflow.
	const [scope, setScope] = useState<"all" | "read">("all");
	const [mailboxes, setMailboxes] = useState("");

	const trimmed = name.trim();

	/**
	 * The allow-list, parsed the way the backend parses it: split on commas AND
	 * whitespace (both are what people actually type), trimmed, lower-cased,
	 * de-duplicated. Empty → `undefined`, i.e. no restriction. The backend
	 * rejects `[]` on purpose, so an empty box must mean "omit the field".
	 */
	const allowedMailboxes = [
		...new Set(
			mailboxes
				.split(/[\s,]+/)
				.map((entry) => entry.trim().toLowerCase())
				.filter(Boolean),
		),
	];

	const close = () => {
		setName("");
		setScope("all");
		setMailboxes("");
		onOpenChange(false);
	};

	const handleCreate = async () => {
		if (!trimmed) {
			toastManager.add({ title: t("createKeyName"), variant: "error" });
			return;
		}
		try {
			const result = await createKey.mutateAsync({
				name: trimmed,
				scopes: scope,
				allowedMailboxes: allowedMailboxes.length ? allowedMailboxes : undefined,
			});
			setName("");
			setScope("all");
			setMailboxes("");
			onOpenChange(false);
			onCreated({
				apiKey: result.api_key,
				prefix: result.prefix,
				scopes: result.scopes ?? scope,
				mailboxes:
					result.allowed_mailboxes ??
					(allowedMailboxes.length ? allowedMailboxes : null),
			});
		} catch (err) {
			toastManager.add({
				title: t("createFailed"),
				description: errorMessage(err),
				variant: "error",
			});
		}
	};

	return (
		<Dialog.Root
			open={open}
			onOpenChange={(isOpen) => {
				if (!isOpen) close();
			}}
		>
			<Dialog size="sm" className="p-6">
				<Dialog.Title className="text-base font-semibold text-kumo-default">
					{t("createKeyTitle")}
				</Dialog.Title>
				<div className="flex flex-col gap-4 py-4">
					<Input
						label={t("createKeyName")}
						placeholder={t("createKeyNamePlaceholder")}
						maxLength={MAX_NAME_LENGTH}
						value={name}
						onChange={(e) => setName(e.target.value)}
					/>
					<Radio.Group
						legend={t("createKeyScopes")}
						value={scope}
						onValueChange={(value) => setScope(value === "read" ? "read" : "all")}
						appearance="card"
						description={t("createKeyScopeHint")}
					>
						<Radio.Item
							value="all"
							label={t("createKeyScopeAll")}
							description={t("createKeyScopeAllDescription")}
						/>
						<Radio.Item
							value="read"
							label={t("createKeyScopeRead")}
							description={t("createKeyScopeReadDescription")}
						/>
					</Radio.Group>
					<div>
						<Input
							label={t("createKeyMailboxes")}
							placeholder={t("createKeyMailboxesPlaceholder")}
							value={mailboxes}
							onChange={(e) => setMailboxes(e.target.value)}
						/>
						<div className="mt-1 text-xs text-kumo-subtle">
							{t("createKeyMailboxesHint")}
						</div>
					</div>
				</div>
				<div className="flex justify-end gap-2">
					<Button
						variant="secondary"
						size="sm"
						onClick={close}
						disabled={createKey.isPending}
					>
						{t("common:cancel")}
					</Button>
					<Button
						variant="primary"
						size="sm"
						onClick={handleCreate}
						disabled={createKey.isPending || !trimmed}
						loading={createKey.isPending}
					>
						{createKey.isPending ? t("createKeyCreating") : t("createKeySubmit")}
					</Button>
				</div>
			</Dialog>
		</Dialog.Root>
	);
}

// ── One-time plaintext reveal dialog ────────────────────────────

function RevealKeyDialog({
	created,
	onClose,
}: {
	created: CreatedKey | null;
	onClose: () => void;
}) {
	const { t } = useTranslation("agentApiKeys");
	const [copied, setCopied] = useState(false);
	const [briefCopied, setBriefCopied] = useState(false);

	const handleCopy = async () => {
		if (!created) return;
		try {
			await navigator.clipboard.writeText(created.apiKey);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch {
			// Clipboard can be unavailable (insecure context); the key is still
			// selectable in the <code> block below.
		}
	};

	// This dialog only ever renders from a mint result, i.e. on the client, but
	// the guard keeps a future SSR pass from throwing on `window`.
	const origin = typeof window === "undefined" ? "" : window.location.origin;
	const brief = created ? buildAgentBrief(t, created, origin) : "";

	const handleCopyBrief = async () => {
		if (!brief) return;
		try {
			await navigator.clipboard.writeText(brief);
			setBriefCopied(true);
			setTimeout(() => setBriefCopied(false), 2000);
		} catch {
			// Same fallback as the key itself: the text stays selectable below.
		}
	};

	return (
		<Dialog.Root
			open={created !== null}
			onOpenChange={(isOpen) => {
				if (!isOpen) onClose();
			}}
		>
			<Dialog size="lg" className="p-6">
				<Dialog.Title className="text-base font-semibold text-kumo-default">
					{t("createdTitle")}
				</Dialog.Title>
				<div className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto py-4">
					<p className="text-sm text-kumo-default">{t("createdSaveNow")}</p>
					<div className="flex items-center justify-between gap-2 rounded border border-kumo-line bg-kumo-recessed p-3">
						<code className="break-all font-mono text-sm text-kumo-default">
							{created?.apiKey}
						</code>
						<Button
							variant="ghost"
							size="sm"
							onClick={handleCopy}
							aria-label={t("copied")}
						>
							{copied ? (
								<Check size={14} className="text-green-500" />
							) : (
								<Copy size={14} />
							)}
						</Button>
					</div>
					<div className="flex gap-2 rounded border border-red-200 bg-red-50 p-3 text-sm">
						<TriangleAlert size={16} className="mt-0.5 shrink-0 text-red-500" />
						<span className="text-kumo-default">{t("createdWarning")}</span>
					</div>
					{/* Ready-to-paste instructions, key included — the dialog is the one
					    moment the plaintext exists, so it is the only place a complete
					    brief can be assembled. */}
					<div className="rounded border border-kumo-line bg-kumo-recessed p-3">
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0">
								<div className="text-sm font-medium text-kumo-default">
									{t("briefTitle")}
								</div>
								<div className="mt-0.5 text-xs text-kumo-subtle">
									{t("briefHint")}
								</div>
							</div>
							<Button
								variant="secondary"
								size="sm"
								onClick={handleCopyBrief}
								icon={
									briefCopied ? (
										<Check size={14} className="text-green-500" />
									) : (
										<Copy size={14} />
									)
								}
							>
								{briefCopied ? t("briefCopied") : t("briefCopy")}
							</Button>
						</div>
						<pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-kumo-subtle">
							{brief}
						</pre>
					</div>
				</div>
				<div className="flex justify-end">
					<Button variant="primary" size="sm" onClick={onClose}>
						{t("createdDismiss")}
					</Button>
				</div>
			</Dialog>
		</Dialog.Root>
	);
}

// ── Revoke confirmation dialog ──────────────────────────────────

function RevokeKeyDialog({
	target,
	onClose,
}: {
	target: { id: string; name: string } | null;
	onClose: () => void;
}) {
	const { t } = useTranslation("agentApiKeys");
	const toastManager = useKumoToastManager();
	const revokeKey = useRevokeAgentApiKey();

	const handleRevoke = async () => {
		if (!target) return;
		try {
			await revokeKey.mutateAsync(target.id);
			toastManager.add({ title: t("revokeSuccess") });
			onClose();
		} catch (err) {
			toastManager.add({
				title: t("revokeFailed"),
				description: errorMessage(err),
				variant: "error",
			});
		}
	};

	return (
		<Dialog.Root
			open={target !== null}
			onOpenChange={(isOpen) => {
				if (!isOpen) onClose();
			}}
		>
			<Dialog size="sm" className="p-6">
				<Dialog.Title className="text-base font-semibold text-kumo-default">
					{t("revokeKeyTitle")}
				</Dialog.Title>
				<div className="py-4">
					<div className="flex gap-2 rounded border border-red-200 bg-red-50 p-3 text-sm">
						<TriangleAlert size={16} className="mt-0.5 shrink-0 text-red-500" />
						<span className="text-kumo-default">
							{t("revokeConfirmPrefix")} <strong>“{target?.name}”</strong>
							{t("revokeConfirmSuffix")}
						</span>
					</div>
				</div>
				<div className="flex justify-end gap-2">
					<Button
						variant="secondary"
						size="sm"
						onClick={onClose}
						disabled={revokeKey.isPending}
					>
						{t("common:cancel")}
					</Button>
					<Button
						variant="destructive"
						size="sm"
						onClick={handleRevoke}
						disabled={revokeKey.isPending}
						loading={revokeKey.isPending}
					>
						{revokeKey.isPending ? t("revoking") : t("revokeKey")}
					</Button>
				</div>
			</Dialog>
		</Dialog.Root>
	);
}

// ── Section ─────────────────────────────────────────────────────

export function AgentApiKeysSection() {
	const { t, i18n } = useTranslation("agentApiKeys");
	const toastManager = useKumoToastManager();
	const { data: keys = [], isLoading, isError, refetch } = useAgentApiKeys();
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [created, setCreated] = useState<CreatedKey | null>(null);
	const [revokeTarget, setRevokeTarget] = useState<{
		id: string;
		name: string;
	} | null>(null);

	const activeCount = keys.filter((key) => !isRevoked(key)).length;

	return (
		<>
			<SettingsHeading title={t("settings:keysTitle")} description={t("settings:keysIntro")}>
				<button className="settings-primary" onClick={() => setIsCreateOpen(true)}>
					<Plus size={17} />{t("createKey")}
				</button>
			</SettingsHeading>
			<p className="settings-help">{t("expandedDescription")}</p>
			{isLoading ? (
				<div className="settings-empty"><Loader size="base" /></div>
			) : isError ? (
				<div role="alert" className="settings-empty">
					{t("loadFailed")}
					<button className="underline" onClick={() => void refetch()}>{t("common:retry")}</button>
				</div>
			) : keys.length === 0 ? (
				<div className="settings-empty"><Key size={28} />{t("empty")}</div>
			) : (
				<section>
					<h2 className="domain-count">{t("badgeCount", { count: activeCount })}</h2>
					<ul>
						{keys.map((key) => (
							<li key={key.id} className="settings-key">
								<div>
									<strong>{key.name}</strong>
									<code>{key.prefix}…</code>
								</div>
								<Badge variant="secondary">
									{isRevoked(key) ? t("revoked") : key.scopes === "read" ? t("createKeyScopeRead") : t("createKeyScopeAll")}
								</Badge>
								<div>
									<span>{t("columnCreated")} {formatDate(key.created_at, i18n.language) ?? "—"}</span>
									<span>{t("columnLastUsed")} {formatDate(key.last_used_at, i18n.language) ?? t("never")}</span>
								</div>
								<Button
									variant="ghost"
									size="sm"
									disabled={isRevoked(key)}
									onClick={() => setRevokeTarget({ id: key.id, name: key.name })}
									aria-label={`${t("revokeKey")} ${key.name}`}
									title={t("revokeKey")}
									className="text-kumo-subtle hover:text-red-500"
								>
									<Trash2 size={16} />
								</Button>
							</li>
						))}
					</ul>
				</section>
			)}

			<CreateKeyDialog
				open={isCreateOpen}
				onOpenChange={setIsCreateOpen}
				onCreated={(next) => {
					setCreated(next);
					toastManager.add({ title: t("createSuccess") });
				}}
			/>
			<RevealKeyDialog created={created} onClose={() => setCreated(null)} />
			<RevokeKeyDialog
				target={revokeTarget}
				onClose={() => setRevokeTarget(null)}
			/>
		</>
	);
}
