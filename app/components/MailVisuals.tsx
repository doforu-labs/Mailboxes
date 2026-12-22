// Copyright (c) 2026 Doforu
// Licensed under the GNU Affero General Public License v3.0 (AGPL-3.0-only).
import "./mail-visuals.css";

export function PaperPlane() {
	return (
		<svg
			className="desk-plane"
			aria-hidden="true"
			viewBox="0 0 106 48"
			fill="none"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path
				d="M2 33c20 13 50-7 37-16-11-8-23 19 4 20 10 1 20-5 26-12"
				stroke="currentColor"
				strokeWidth="1.7"
				strokeDasharray="3 5"
			/>
			<g stroke="#29272c" strokeWidth="1.9">
				<path d="m65 17 36-13-10 32-11-10-5 6 1-11Z" fill="#ffda59" />
				<path d="m76 21 25-17-21 22-5 6Z" fill="#ffa754" />
			</g>
			<path d="m56 7 1 4m-7 1 3 2m45 23 3 3" stroke="#ff8464" strokeWidth="2.4" />
		</svg>
	);
}

export function MailboxIcon({ email }: { email: string }) {
	const local = email.split("@")[0].toLowerCase();
	const ops = /^(ops|alerts|monitoring|status)$/.test(local);
	const billing = /^(billing|finance|invoices|payments)$/.test(local);
	const theme = ops ? "signal" : billing ? "bill" : "letter";
	return (
		<span className={`desk-icon desk-${theme}`} aria-hidden="true">
			<svg
				viewBox="0 0 32 32"
				fill="none"
				stroke="#302d36"
				strokeWidth="1.75"
				strokeLinejoin="round"
				strokeLinecap="round"
			>
				{ops ? (
					<>
						<rect x="3.5" y="5.5" width="25" height="19" rx="5" fill="#ba9cff" />
						<path d="M7 16h5l2-6 4 10 2.5-5h4" strokeWidth="2.2" />
						<path d="M12 28h8m-4 0v-3" />
					</>
				) : billing ? (
					<>
						<path
							d="M7 3.5 10 6l3-2.5L16 6l3-2.5L22 6l3-2.5v25L22 26l-3 2.5-3-2.5-3 2.5-3-2.5-3 2.5Z"
							fill="#84e6c4"
						/>
						<path d="M11.5 11h9m-9 5h5m-5 5h9" />
						<circle cx="20.5" cy="16" r="1" fill="#302d36" stroke="none" />
					</>
				) : (
					<>
						<rect x="3" y="7" width="26" height="19" rx="4" fill="#ffcf54" />
						<path d="m4 10 10.5 8a2.6 2.6 0 0 0 3 0L28 10" />
						<path d="m5 24 7.5-7m14.5 7-7.5-7" />
						<circle cx="16" cy="17.5" r="3.2" fill="#ff766e" />
					</>
				)}
			</svg>
		</span>
	);
}

/** The same sender keeps their colour across folders, search and message views. */
export function SenderAvatar({ label, unread = false }: { label: string; unread?: boolean }) {
	const name = label.trim() || "?";
	const first = Array.from(name)[0];
	const index = Array.from(name.toLowerCase()).reduce(
		(sum, c) => (sum * 31 + c.codePointAt(0)!) % 7,
		0,
	);
	return (
		<span
			aria-hidden="true"
			className="mail-avatar"
			data-tone={index}
			data-unread={unread || undefined}
		>
			{first.toUpperCase()}
		</span>
	);
}
