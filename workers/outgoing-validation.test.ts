// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { app } from "./index";
import { ForwardBodySchema, ReplyBodySchema, SendEmailRequestSchema } from "./lib/schemas";

const address = "me@example.org";
const message = { from: address, to: "contact@example.org", subject: "Hello", text: "Hello" };
const file = { filename: "a.txt", content: "YQ==", type: "text/plain", disposition: "attachment" };

describe("outgoing mail validation", () => {
	for (const schema of [SendEmailRequestSchema, ReplyBodySchema]) {
		const action = schema === SendEmailRequestSchema ? "send" : "reply/forward";
		it(action + " accepts the upper bounds and preserves recipients and attachments", () => {
			const to = Array(50).fill(address);
			const attachments = Array(100).fill(file);
			const parsed = schema.parse({ ...message, to, attachments });
			assert.deepEqual(parsed.to, to);
			assert.deepEqual(parsed.attachments, attachments);
		});
		it(action + " rejects oversized collections before inspecting individual items", () => {
			for (const field of ["to", "cc", "bcc", "attachments"]) {
				const items = Array(field === "attachments" ? 101 : 51);
				Object.defineProperty(items, 0, { get: () => assert.fail("item validated before size") });
				const result = schema.safeParse({ ...message, [field]: items });
				assert.equal(result.success, false);
				assert.deepEqual(result.error?.issues[0].path, [field]);
			}
		});
	}
	it("bounds the References list", () => {
		const references = Array(1000).fill("<ref@example.org>");
		assert.ok(SendEmailRequestSchema.safeParse({ ...message, references }).success);
		references.push("<next@example.org>");
		assert.equal(SendEmailRequestSchema.safeParse({ ...message, references }).success, false);
	});
	it("retains the optional legacy attachment fields for replies and forwards only", () => {
		const attachments = [{ content: file.content, filename: file.filename }];
		assert.ok(ForwardBodySchema.safeParse({ body: "Hi", attachments }).success);
		assert.equal(SendEmailRequestSchema.safeParse({ ...message, attachments }).success, false);
	});
});

// Exercise the real router with only session lookup and mailbox existence stubbed.
// No database writes, delivery credentials or external services are available.
function post(path: string, data: unknown, options: { anonymous?: boolean; oversized?: boolean } = {}) {
	const env = {
		DB: {
			prepare(sql: string) {
				assert.match(sql, /FROM sessions/);
				return { bind: () => ({ first: async () => ({ expires_at: "2099-01-01T00:00:00Z" }) }) };
			},
		},
		BUCKET: { head: async (key: string) => key === "mailboxes/" + address + ".json" ? {} : null },
	};
	return app.request("/api/v1/mailboxes/" + path, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...(options.anonymous ? {} : { Cookie: "mailboxes_session=test" }),
			...(options.oversized ? { "Content-Length": String(42 * 1024 * 1024 + 1) } : {}),
		},
		body: JSON.stringify(data),
	}, env);
}

for (const route of ["emails", "emails/id/reply", "emails/id/forward"]) {
	describe("POST " + route, () => {
		it("checks session and mailbox before validating mail", async () => {
			assert.equal((await post(address + "/" + route, {}, { anonymous: true })).status, 401);
			assert.equal((await post("missing@example.org/" + route, {})).status, 404);
		});
		it("returns a 413 JSON error for an oversized request", async () => {
			const response = await post(address + "/" + route, {}, { oversized: true });
			assert.equal(response.status, 413);
			assert.match((await response.json() as { error: string }).error, /42 MiB/);
		});
		it("retains the 400 response and details path on invalid recipients", async () => {
			const response = await post(address + "/" + route, { ...message, cc: Array(51).fill(address) });
			assert.equal(response.status, 400);
			const body = await response.json() as { details: { path: string[] }[] };
			assert.deepEqual(body.details.map((issue) => issue.path), [["cc"]]);
		});
	});
}
