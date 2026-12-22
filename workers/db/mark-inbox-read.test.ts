// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import assert from "node:assert/strict";
import { it } from "node:test";
import { createDb, sqliteSkip } from "../demo/harness";
import { getMailboxUnreadCounts, markInboxRead } from "./index";

it("marks every page of one inbox read without changing other folders or mailboxes", { skip: sqliteSkip }, async () => {
	const { db, sqlite } = createDb();
	sqlite.exec(`
		INSERT INTO folders (mailbox_id, id, name) VALUES
			('a','inbox','inbox'), ('a','archive','archive'), ('b','inbox','inbox');
		INSERT INTO emails (mailbox_id, id, thread_id, folder_id, subject, sender, date, body, read) VALUES
			('a','old','shared','inbox','Already read','Alice','2026-01-01','',1),
			('a','new','shared','inbox','New','Alice','2026-01-02','',0),
			('a','archived','shared','archive','Archived','Alice','2026-01-01','',0),
			('b','another','shared','inbox','Other mailbox','Alice','2026-01-02','',0);
		WITH RECURSIVE page(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM page WHERE n < 30)
		INSERT INTO emails (mailbox_id, id, thread_id, folder_id, subject, sender, date, body, read)
			SELECT 'a', n, n, 'inbox', 'Subject', 'Alice', '2026-01-01', '', 0 FROM page;
	`);
	assert.equal(await markInboxRead(db, "a"), 31);
	assert.equal(await markInboxRead(db, "a"), 0);
	assert.deepEqual(await getMailboxUnreadCounts(db, ["a", "b"]), new Map([["b", 1]]));
	const unread = sqlite.prepare("SELECT id FROM emails WHERE read = 0 ORDER BY id").all();
	assert.deepEqual(unread.map((row) => row.id), ["another", "archived"]);
});
