"use client";

import type { ReactNode } from "react";

import { ViewerProvider, type PublicViewer } from "@/components/providers/viewer-provider";

/**
 * Supplies a fixture viewer to the preview tree.
 *
 * The root layout already renders a `ViewerProvider` with the real (here: `null`) viewer. Nesting
 * a second one overrides it for this subtree only, which is what lets the gallery show signed-in
 * surfaces — the composer, the delete control, the follow button — without an authenticated
 * session.
 *
 * A separate file because `ViewerProvider` is a client component and the preview page is a Server
 * Component; this is the boundary between them.
 */
export function PreviewViewer({
  viewer,
  children,
}: {
  readonly viewer: PublicViewer;
  readonly children: ReactNode;
}) {
  return <ViewerProvider viewer={viewer}>{children}</ViewerProvider>;
}
