// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import assert from "node:assert/strict";
import { it } from "node:test";
import { createDb, sqliteSkip } from "../demo/harness";
import { getEmail, getThreadedEmails, countThreadedEmails } from "./index";

it("pages conversations before reading bodies and preserves mailbox and thread boundaries", { skip: sqliteSkip }, async () => {
	const { db, sqlite } = createDb();
	sqlite.exec(`
		INSERT INTO folders (mailbox_id, id, name) VALUES
			('a','inbox','inbox'), ('a','sent','sent'), ('b','inbox','inbox');
		INSERT INTO emails (mailbox_id, id, thread_id, folder_id, subject, sender, date, body, read) VALUES
			('a','1','first','inbox','One','Alice','2026-01-01','old',1),
			('a','2','first','inbox','One','Bob','2026-01-03','new',0),
			('a','3','first','sent','One','Me','2026-01-04','reply',1),
			('a','4','second','inbox','Two','Lee','2026-01-02',printf('%04000d',1),1),
			('b','5','first','inbox','One','Other','2026-01-05','private',0);
		INSERT INTO attachments (id,email_id,mailbox_id,filename,mimetype,size)
			VALUES ('file','2','a','a.txt','text/plain',20);
	`);
	const list = (page: number) => getThreadedEmails(db, "a", { folder: "inbox", limit: 1, page });
	const [one, two, empty] = await Promise.all([list(1), list(2), list(3)]);
	assert.equal(await countThreadedEmails(db, "a", "inbox"), 2);
	assert.equal(one.length, 1);
	assert.equal(one[0].id, "2");
	assert.equal(one[0].snippet, "new");
	assert.equal(one[0].thread_count, 3);
	assert.equal(one[0].thread_unread_count, 1);
	assert.equal(two[0].id, "4");
	assert.equal(two[0].snippet?.length, 300);
	assert.deepEqual(empty, []);
	assert.equal(await getEmail(db, "b", "2"), null);
	const detail = await getEmail(db, "a", "2");
	assert.equal(detail?.attachments[0].id, "file");
	assert.equal(detail?.read, false);
	assert.equal((await list(1))[0].thread_unread_count, 1);
});
