// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

/**
 * Shared email helpers to eliminate duplication across API routes and agent.
 *
 * Includes: D1 helpers, sender validation, message-ID generation,
 * threading, HTML utilities, and tool-logic (getFullEmail / getFullThread).
 */
import type { EmailFull } from "../db";
import { Folders } from "../../shared/folders";
import type { Env } from "../types";
import { formatQuotedDate } from "../../shared/dates";
import * as dbService from "../db";
// [i18n apiSetup] `validateSender` produces user-facing messages that callers
// return verbatim in a 400 response, so they must be localized. It is a plain
// helper (no Hono context), so the request locale is an optional trailing
// parameter that defaults to English to stay backward compatible.
import { DEFAULT_LOCALE } from "../../shared/i18n/config";
import { getBackendT } from "../../shared/i18n/translate";
import type { Locale } from "../../shared/i18n/types";

// ── D1 Database ────────────────────────────────────────────────────

// ── Mailbox Listing ────────────────────────────────────────────────

/** Store only the display name in listable metadata. Settings may include secrets. */
export function mailboxMetadata(value: unknown): R2PutOptions {
	const name = typeof value === "string" ? value.trim() : "";
	return { customMetadata: name.length <= 256 ? { displayName: name } : {} };
}

// Older mailboxes predate custom metadata. Cache only their label, keyed by
// the R2 version so edits invalidate it without rewriting objects during GET.
const legacyNames = new Map<string, string>();
async function displayName(bucket: R2Bucket, obj: R2Object) {
	const listed = obj.customMetadata?.displayName;
	if (listed !== undefined) return listed;
	const key = obj.version;
	if (key && legacyNames.has(key)) return legacyNames.get(key)!;
	try {
		const file = await bucket.get(obj.key);
		const settings = await file?.json<{ fromName?: unknown }>();
		const name = typeof settings?.fromName === "string" ? settings.fromName.trim() : "";
		if (key) {
			if (legacyNames.size >= 256) legacyNames.delete(legacyNames.keys().next().value!);
			legacyNames.set(key, name);
		}
		return name;
	} catch {
		return "";
	}
}

export async function listMailboxes(bucket: R2Bucket, withNames = false) {
	const rows: { id: string; email: string; created_at: string; name?: string }[] = [];
	let cursor: string | undefined;
	do {
		const page = await bucket.list({
			prefix: "mailboxes/",
			cursor,
			include: withNames ? ["customMetadata"] : [],
		});
		// Bound concurrent reads of legacy settings on a cold worker.
		for (let i = 0; i < page.objects.length; i += 6) {
			const batch = page.objects.slice(i, i + 6);
			const names = withNames
				? await Promise.all(batch.map((obj) => displayName(bucket, obj)))
				: [];
			batch.forEach((obj, j) => {
				const id = obj.key.slice("mailboxes/".length).replace(/\.json$/, "");
				rows.push({
					id,
					email: id,
					created_at: obj.uploaded.toISOString(),
					...(withNames ? { name: names[j] || id } : {}),
				});
			});
		}
		cursor = page.truncated ? page.cursor : undefined;
	} while (cursor);
	return rows;
}

// ── Sender Validation ──────────────────────────────────────────────

/**
 * Normalise to/from addresses and validate the sender matches the mailbox.
 * Returns the normalised values or throws with a user-facing message.
 *
 * @param locale - Request locale for the thrown message (trailing, optional so
 *   existing callers keep working). Defaults to `DEFAULT_LOCALE` (English).
 */
export function validateSender(
	to: string | string[],
	from: string | { email: string; name: string },
	mailboxId: string,
	locale: Locale = DEFAULT_LOCALE,
): { toStr: string; fromEmail: string; fromDomain: string } {
	const toStr = (Array.isArray(to) ? to.join(", ") : to).toLowerCase();
	const fromEmail = (typeof from === "string" ? from : from.email).toLowerCase();

	// The thrown `message` is surfaced verbatim in the API response, so build it
	// in the request's language (namespace `apiSetup`).
	if (fromEmail !== mailboxId.toLowerCase()) {
		throw new SenderValidationError(
			getBackendT(locale, "apiSetup")("senderMustMatchMailbox") as string,
		);
	}

	const fromDomain = fromEmail.split("@")[1];
	if (!fromDomain) {
		throw new SenderValidationError(
			getBackendT(locale, "apiSetup")("invalidSenderAddress") as string,
		);
	}

	return { toStr, fromEmail, fromDomain };
}

export class SenderValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "SenderValidationError";
	}
}

// ── Message ID ─────────────────────────────────────────────────────

/**
 * Generate an internal UUID and a proper RFC 2822 Message-ID.
 */
export function generateMessageId(fromDomain: string): {
	messageId: string;
	outgoingMessageId: string;
} {
	const messageId = crypto.randomUUID();
	const outgoingMessageId = `${messageId}@${fromDomain}`;
	return { messageId, outgoingMessageId };
}

// ── Threading ──────────────────────────────────────────────────────

/**
 * Build the References chain and In-Reply-To from an original email.
 */
export function buildReferencesChain(original: EmailFull): {
	originalMsgId: string;
	references: string[];
	threadId: string;
} {
	const originalMsgId = original.message_id || original.id;
	let existingRefs: string[] = [];
	if (original.email_references) {
		try {
			existingRefs = JSON.parse(original.email_references);
		} catch {
			// Malformed JSON in email_references — treat as empty
		}
	}
	const references = [...existingRefs, originalMsgId].filter(Boolean);
	const threadId = original.thread_id || original.id;
	return { originalMsgId, references, threadId };
}

/**
 * Build threading headers (In-Reply-To + References) for the email binding.
 */
export function buildThreadingHeaders(
	originalMsgId: string,
	references: string[],
): Record<string, string> {
	return {
		"In-Reply-To": `<${originalMsgId}>`,
		...(references.length > 0
			? { References: references.map((r) => `<${r}>`).join(" ") }
			: {}),
	};
}

// ── Draft-follows-in_reply_to ──────────────────────────────────────

// ── HTML Utilities ─────────────────────────────────────────────────

/**
 * Escape all five OWASP-recommended HTML special characters in plain text.
 * Safe for use in both text content and attribute contexts.
 */
export function escapeHtml(text: string): string {
	if (!text) return "";
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

/**
 * Convert plain text to a simple HTML block with preserved whitespace.
 * Uses both `white-space:pre-wrap` (modern clients) and `<br>` tags
 * (clients that strip inline styles, e.g. Outlook) as a belt-and-suspenders approach.
 */
export function textToHtml(text: string): string {
	if (!text) return "";
	const escaped = escapeHtml(text).replace(/\n/g, "<br>");
	return `<div style="white-space:pre-wrap">${escaped}</div>`;
}

/**
 * Strip HTML tags and normalize whitespace to produce plain text.
 * Removes <style> and <script> blocks first to avoid injecting their
 * content into the output.
 */
export function stripHtmlToText(html: string): string {
	if (!html) return "";
	return html
		.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
		.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Format a date string for use in quoted reply blocks.
 * @deprecated Use `formatQuotedDate` from `shared/dates` directly.
 */
export const formatEmailDate = formatQuotedDate;

/**
 * Build a quoted reply block HTML string from original email data.
 */
export function buildQuotedReplyBlock(original: {
	date?: string;
	sender?: string;
	body?: string;
}): string {
	if (!original.body) return "";
	
	// HTML-escape sender and date to prevent injection
	const originalSender = escapeHtml(original.sender || "unknown");
	const originalDate = escapeHtml(formatEmailDate(original.date || ""));

	// Sanitize the body to plain text to prevent stored XSS.
	// The original HTML renders safely in the sandboxed iframe, but quoted
	// reply blocks are injected into the compose editor and outgoing emails
	// where raw HTML would execute. Convert to escaped plain text instead.
	const plainBody = stripHtmlToText(original.body);
	const bodyToQuote = escapeHtml(plainBody).replace(/\n/g, "<br>");

	return `<br><blockquote style="border-left: 2px solid #ccc; margin: 0; padding-left: 1em; color: #666;">On ${originalDate}, ${originalSender} wrote:<br><br>${bodyToQuote}</blockquote>`;
}

// ── Tool Logic (getFullEmail / getFullThread) ──────────────────────

/**
 * Fetch a single email and return it with both HTML and plain-text body.
 * Returns null if the email is not found.
 */
export async function getFullEmail(
	db: D1Database,
	mailboxId: string,
	emailId: string,
) {
	const email = await dbService.getEmail(db, mailboxId, emailId);
	if (!email) return null;

	const textBody = email.body ? stripHtmlToText(email.body) : "";
	return { ...email, body_text: textBody, body_html: email.body };
}

/**
 * Fetch all emails in a thread with full bodies in a single D1 call.
 * Uses `getThreadEmails` which runs 2 SQL queries (emails + attachments).
 */
export async function getFullThread(
	db: D1Database,
	mailboxId: string,
	threadId: string,
) {
	const emails = await dbService.getThreadEmails(db, mailboxId, threadId);

	const enriched = emails.map((email) => {
		const textBody = email.body ? stripHtmlToText(email.body) : "";
		return { ...email, body_text: textBody };
	});

	// Already sorted ASC by the D1 query, but ensure consistency
	enriched.sort(
		(a, b) => new Date(a.date ?? 0).getTime() - new Date(b.date ?? 0).getTime(),
	);

	return { thread_id: threadId, message_count: enriched.length, messages: enriched };
}
