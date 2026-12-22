// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import assert from "node:assert/strict";
import { it, mock } from "node:test";
import { Hono } from "hono";
import type { Env } from "../types";
import type { SendEmailParams } from "../email-sender";
import * as db from "../db";

const sent: SendEmailParams[] = [];
const saved: Record<string, string>[] = [];
mock.module("../email-sender", {
	namedExports: {
		sendEmailFromMailbox: async (_bucket: unknown, _id: string, params: SendEmailParams) => {
			sent.push(params);
		},
	},
});
mock.module("../db", {
	namedExports: {
		...db,
		getEmail: async () => ({
			id: "original",
			message_id: "first@example.org",
			sender: "sender@example.org",
			subject: "Review",
		}),
		checkSendRateLimit: async () => ({
			hourlyCount: 0,
			hourlyLimit: 5,
			dailyCount: 0,
			dailyLimit: 10,
		}),
		createEmail: async (_db: unknown, _box: string, _folder: string, row: Record<string, string>) =>
			saved.push(row),
		markThreadRead: async () => {},
		updateEmailSendStatus: async () => {},
	},
});

const { handleReplyEmail, handleForwardEmail } = await import("./reply-forward");
const app = new Hono<{ Bindings: Env }>();
app.post("/:mailboxId/:id/reply", handleReplyEmail);
app.post("/:mailboxId/:id/forward", handleForwardEmail);

const submit = (mode: string, fields: Record<string, unknown>) =>
	app.request(
		"/me@example.org/original/" + mode,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ text: "test", ...fields }),
		},
		{},
	);

for (const mode of ["reply", "forward"]) {
	it(
		mode + " delivers and stores the edited envelope without exposing Bcc in headers",
		async () => {
			const fields = {
				to: ["one@example.org", "two@example.org"],
				cc: "three@example.org",
				bcc: "private@example.org",
				subject: "Edited subject",
			};
			const before = sent.length;
			assert.equal((await submit(mode, fields)).status, 200);
			assert.equal(sent.length, before + 1);
			const outgoing = sent.at(-1)!;
			const row = saved.at(-1)!;
			assert.deepEqual(outgoing.to, fields.to);
			assert.equal(row.recipient, fields.to.join(", "));
			for (const key of ["cc", "bcc", "subject"] as const) {
				assert.equal(outgoing[key], fields[key]);
				assert.equal(row[key], fields[key]);
			}
			assert.ok(!JSON.stringify(outgoing.headers ?? {}).includes(fields.bcc));
			assert.ok(!row.raw_headers.includes(fields.bcc));
			if (mode === "reply") assert.equal(outgoing.headers?.["In-Reply-To"], "<first@example.org>");
		},
	);
	it(mode + " rejects empty recipient lists instead of falling back to the sender", async () => {
		const before = sent.length;
		assert.equal((await submit(mode, { to: [] })).status, 400);
		assert.equal(sent.length, before);
	});
}

it("body-only replies still use the original sender", async () => {
	assert.equal((await submit("reply", {})).status, 200);
	assert.deepEqual(sent.at(-1)?.to, ["sender@example.org"]);
	assert.equal(sent.at(-1)?.subject, "Re: Review");
});
