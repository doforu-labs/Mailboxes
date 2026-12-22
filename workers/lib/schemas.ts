// Copyright (c) 2026 Doforu
// Copyright (c) 2026 Cloudflare, Inc.
// Licensed under the Apache 2.0 license found in the LICENSE-APACHE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modifications Copyright (c) 2026 Doforu, distributed under the AGPL-3.0-only (see LICENSE).

/**
 * Shared types and Zod schemas for email data.
 *
 * Types: used by the agent and route handlers to avoid `as any` casting.
 *
 * Zod schemas: used across route handlers to eliminate duplication.
 */
import { z } from "zod";
import { DEFAULT_LOCALE } from "../../shared/i18n/config";
import { getBackendT } from "../../shared/i18n/translate";
import type { Locale } from "../../shared/i18n/types";

/**
 * [i18n apiAuth] These zod schemas are module-level singletons, so they cannot
 * capture a per-request locale. The refine messages below are therefore
 * resolved ONCE, at module load, against `DEFAULT_LOCALE` (English) — there is
 * no request-scoped/parameterized localization path for a schema's `message`.
 * English here is intentionally a last-resort fallback (schema-level wording
 * also ends up in `details`): handlers localize the user-facing `error` field
 * themselves via `api:validationFailed`.
 */
function schemaMessage(locale: Locale, key: string): string {
	return getBackendT(locale, "apiAuth")(key) as string;
}

// ── TypeScript Interfaces ──────────────────────────────────────────

export interface EmailMetadata {
	id: string;
	subject: string;
	sender: string;
	sender_name?: string | null;
	recipient: string;
	cc?: string | null;
	bcc?: string | null;
	date: string;
	read: boolean;
	starred: boolean;
	in_reply_to?: string | null;
	email_references?: string | null;
	thread_id?: string | null;
	folder_id?: string | null;
	snippet?: string | null;
}

export interface EmailFull extends EmailMetadata {
	body?: string | null;
	message_id?: string | null;
	raw_headers?: string | null;
	attachments?: AttachmentInfo[];
}

export interface AttachmentInfo {
	id: string;
	filename: string;
	mimetype: string;
	size: number;
	content_id?: string | null;
	disposition?: string | null;
}

// ── Zod Schemas ────────────────────────────────────────────────────

// Reject over-limit arrays before parsing their elements or collecting issues.
// Resend accepts up to 50 addresses per recipient field. The other two caps
// bound the number of storage writes and the size of the reference list.
function boundedArray<T extends z.ZodType>(item: T, max: number, min = 0) {
	return z.custom<unknown[]>(
		(value) => Array.isArray(value) && value.length <= max,
		{ error: `Expected an array with at most ${max} items` },
	).pipe(z.array(item).min(min));
}

const RecipientFieldSchema = z.union([z.email(), boundedArray(z.email(), 50, 1)]);

const attachmentFields = {
	content: z.string(), // base64 encoded
	filename: z.string(),
	type: z.string(),
	disposition: z.enum(["attachment", "inline"]),
};
const sendAttachment = z.object({ ...attachmentFields, contentId: z.string().optional() });
const replyAttachment = z.object(attachmentFields).partial({ type: true, disposition: true });
const MAX_ATTACHMENTS = 100;

export const ErrorResponseSchema = z.object({
	error: z.string(),
});

export const SendEmailRequestSchema = z
	.object({
		to: RecipientFieldSchema,
		cc: RecipientFieldSchema.optional(),
		bcc: RecipientFieldSchema.optional(),
		from: z.union([
			z.email(),
			z.object({ email: z.email(), name: z.string() }),
		]),
		subject: z.string(),
		html: z.string().optional(),
		text: z.string().optional(),
		attachments: boundedArray(sendAttachment, MAX_ATTACHMENTS).optional(),
		in_reply_to: z.string().optional(),
		references: boundedArray(z.string(), 1_000).optional(),
		thread_id: z.string().optional(),
	})
	.refine((data) => data.html || data.text, {
		message: schemaMessage(DEFAULT_LOCALE, "eitherHtmlOrTextRequired"),
	});

// Older clients omit these fields and rely on the defaults from the original message.
const composeFields = {
	to: RecipientFieldSchema.optional(),
	cc: RecipientFieldSchema.optional(),
	bcc: RecipientFieldSchema.optional(),
	subject: z.string().optional(),
};

export const ReplyBodySchema = z
	.object({
		...composeFields,
		body: z.string().optional(),
		html: z.string().optional(),
		text: z.string().optional(),
		attachments: boundedArray(replyAttachment, MAX_ATTACHMENTS).optional(),
	})
	.refine((data) => data.body || data.html || data.text, {
		message: schemaMessage(DEFAULT_LOCALE, "eitherBodyHtmlOrTextRequired"),
	});

export const ForwardBodySchema = ReplyBodySchema;

export const SendEmailResponseSchema = z.object({
	id: z.string(),
	status: z.string(),
});
