import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "sonner";

import { AmbientBackground } from "@/components/layout/ambient-background";
import { Navbar } from "@/components/layout/navbar";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ViewerProvider, type PublicViewer } from "@/components/providers/viewer-provider";
import { getAppUrl } from "@/lib/env";
import { getViewer } from "@/server/auth/viewer";

import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

/**
 * `metadataBase` is what makes every relative OG/canonical URL in the app resolve to an
 * absolute one. Without it Next emits a build warning and social crawlers receive relative
 * image paths they cannot fetch — the original had no `metadataBase`, no OG tags and no
 * canonical URLs at all, so any shared link rendered as a bare URL.
 */
export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: {
    default: "Socially",
    // Per-route titles compose into this, so a profile reads "Ada Lovelace · Socially".
    template: "%s · Socially",
  },
  description: "A place to post short updates and follow the people you care about.",
  applicationName: "Socially",
  openGraph: {
    type: "website",
    siteName: "Socially",
    title: "Socially",
    description: "A place to post short updates and follow the people you care about.",
    url: "/",
  },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.png", apple: "/icon.png" },
  // The app is behind auth and has no public content worth ranking; keep it out of indexes
  // until that changes.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Two entries so the browser chrome matches the active theme instead of guessing. These are
  // the literal values of `--background` in each theme.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "oklch(0.994 0.001 286)" },
    { media: "(prefers-color-scheme: dark)", color: "oklch(0.155 0.005 285)" },
  ],
};

export default async function RootLayout({ children }: { readonly children: React.ReactNode }) {
  const viewer = await getViewer();

  // Narrowed to the client-safe projection: `email` and `clerkId` stay on the server. The type
  // is what enforces it — widening this object is a compile error, not an oversight.
  const publicViewer: PublicViewer | null = viewer
    ? { id: viewer.id, username: viewer.username, name: viewer.name, image: viewer.image }
    : null;

  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning>
        <body className={`${geistSans.variable} ${geistMono.variable}`}>
          <ThemeProvider>
            <ViewerProvider viewer={publicViewer}>
              <AmbientBackground />

              {/* Skip link. The header contains up to six focusable controls before the
                  content begins, so keyboard and screen-reader users otherwise tab through
                  the entire nav on every page. First element in the DOM by design. */}
              <a
                href="#main"
                className="sr-only z-nav rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-3"
              >
                Skip to content
              </a>

              <div className="relative z-base flex min-h-dvh flex-col">
                <Navbar />
                {/* `id` + `tabIndex={-1}` make this a valid skip-link target. */}
                <main id="main" tabIndex={-1} className="flex-1 outline-none">
                  {children}
                </main>
              </div>

              {/* `richColors` maps toasts onto the semantic tokens; `closeButton` gives a
                  pointer-free dismissal path alongside sonner's own F6 focus handling. */}
              <Toaster
                position="bottom-right"
                richColors
                closeButton
                toastOptions={{ classNames: { toast: "text-sm" } }}
              />
            </ViewerProvider>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
