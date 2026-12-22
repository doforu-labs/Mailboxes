// Copyright (c) 2026 Doforu. AGPL-3.0-only.
export type RemovalKind = "trash" | "permanent" | "mailbox" | "domain" | "key";

function Letter() {
	return (
		<g fill="var(--desk-accent)">
			<rect x="-24" y="-17" width="48" height="34" rx="6" />
			<path d="M-23-13-3 2a5 5 0 0 0 6 0l20-15M-22 15l15-15m29 15L7 0" />
			<circle r="4.5" cy="2" fill="var(--desk-coral)" />
		</g>
	);
}

/** A return arrow marks messages that can still be restored. */
export function RemovalArt({ kind }: { kind: RemovalKind }) {
	const recoverable = kind === "trash";
	return (
		<svg className="ui-removal-art" aria-hidden="true" viewBox="0 0 124 88"
			fill="none" stroke="#302936" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
			<circle cx="60" cy="44" r="42" fill="currentColor" stroke="none" />
			<path d="m19 20 4 6m-13 2 7 3m86 7 7-3" stroke="var(--desk-coral)" strokeWidth="3" />
			<path d="M97 7q0 8 7 8-7 0-7 8 0-8-7-8 7 0 7-8ZM21 57q0 6 6 6-6 0-6 6 0-6-6-6 6 0 6-6Z"
				fill="var(--desk-accent)" strokeWidth="1.8" />
			{kind === "domain" ? (
				<g transform="rotate(-14 57 43)">
					<circle cx="57" cy="43" r="28" fill="#c1abff" />
					<ellipse cx="57" cy="43" rx="13" ry="28" />
					<path d="M32 32q25 7 50 0M32 54q25-7 50 0" />
				</g>
			) : kind === "key" ? (
				<g transform="rotate(-42 58 42)">
					<path d="M52 35h36l5 6-6 7-6-4-6 5-5-5-5 4H52a18 18 0 1 1 0-13Z" fill="var(--desk-accent)" />
					<circle cx="31" cy="41.5" r="5" fill="white" />
				</g>
			) : kind === "mailbox" ? (
				<g transform="translate(57 43) rotate(-10) scale(1.18)"><Letter /></g>
			) : (
				<g transform="rotate(-6 57 48)">
					<g transform="translate(60 26) rotate(21) scale(.78)"><Letter /></g>
					<path d="m35 35 4 33q1 5 6 5h24q5 0 6-5l4-33Z" fill="#ffaf92" />
					<path d="m48 46 1.5 16M57 46v16m9-16-1.5 16" />
					<rect x="31" y="32" width="52" height="8" rx="4" fill="#ffdbc0" />
				</g>
			)}
			<circle cx="84" cy="62" r="15" fill={recoverable ? "#86ebcc" : "var(--desk-coral)"} />
			{recoverable ? (
				<path d="m81 54-5 5 5 5m-4-5h9a5 5 0 0 1 0 10h-3" />
			) : (
				<path d="m79 57 10 10m0-10-10 10" strokeWidth="3.2" />
			)}
		</svg>
	);
}
