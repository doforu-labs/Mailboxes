// Copyright (c) 2026 Doforu. AGPL-3.0-only.
import { lazy, Suspense, type ComponentProps } from "react";

const Editor = lazy(() => import("./RichTextEditor"));

export default function LazyRichTextEditor(props: ComponentProps<typeof Editor>) {
	return (
		<Suspense fallback={<div className="min-h-40 animate-pulse" aria-busy="true" />}>
			<Editor {...props} />
		</Suspense>
	);
}
