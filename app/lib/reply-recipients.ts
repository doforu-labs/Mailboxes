// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import type { Email } from "~/types";
import { splitEmailList } from "./utils";

/** Use the same recipients for the menu and the composer. Never inherit Bcc. */
export function replyRecipients(
	message: Pick<Email, "sender" | "recipient" | "cc">,
	self: string | undefined,
	all: boolean,
) {
	const seen = new Set([self?.trim().toLowerCase()]);
	const take = (address: string) => {
		const key = address.trim().toLowerCase();
		if (!key || seen.has(key)) return false;
		seen.add(key);
		return true;
	};
	const to = [message.sender.trim(), ...splitEmailList(message.recipient)].filter(take);
	const cc = splitEmailList(message.cc).filter(take);
	// A follow-up to our own sent mail goes to its first recipient.
	if (!to.length && cc.length) to.push(cc.shift()!);
	return all ? { to, cc } : { to: to.slice(0, 1), cc: [] };
}
