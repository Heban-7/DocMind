import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Bricolage_Grotesque, Noto_Sans_Ethiopic, Source_Serif_4 } from "next/font/google";

import { ThemeProvider } from "@/components/ThemeProvider";
import { AuthProvider } from "@/context/AuthContext";
import { UploadProvider } from "@/context/UploadContext";
import "./globals.css";

// Self-hosted by next/font: no request to Google from the browser, no layout shift.
// Atkinson Hyperlegible keeps easily confused characters apart (0 and O, 1, l and I).
const sans = Atkinson_Hyperlegible_Next({ subsets: ["latin", "latin-ext"], variable: "--font-atkinson", display: "swap" });
// headings: a grotesque with some character, set tight at large sizes
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const mono = Atkinson_Hyperlegible_Mono({ subsets: ["latin"], variable: "--font-atkinson-mono", display: "swap", preload: false });
// words quoted from a document
const serif = Source_Serif_4({ subsets: ["latin", "latin-ext"], variable: "--font-source-serif", display: "swap", preload: false });
// Amharic in the corpus' forms and statements
const ethiopic = Noto_Sans_Ethiopic({ subsets: ["ethiopic"], variable: "--font-ethiopic", display: "swap", preload: false });

// The address the site is served from, for absolute links in shared previews.
// Unset, Next.js uses the Vercel deployment address, or localhost in development.
const site = process.env.NEXT_PUBLIC_SITE_URL;

const description =
  "DocMind reads annual reports, audited statements and scans, answers in plain language, and boxes every figure it cites on the page that prints it.";

export const metadata: Metadata = {
  ...(site ? { metadataBase: new URL(site) } : {}),
  title: "DocMind | Answers from financial reports, with the source boxed",
  description,
  openGraph: {
    type: "website",
    siteName: "DocMind",
    title: "DocMind: answers from financial reports, with the source boxed",
    description,
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${sans.variable} ${display.variable} ${mono.variable} ${serif.variable} ${ethiopic.variable} scroll-smooth`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('theme');
                  if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.classList.remove('light');
                  } else {
                    document.documentElement.classList.add('light');
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>

      <body className="bg-paper text-ink font-sans overflow-x-hidden">
        <ThemeProvider>
          <AuthProvider>
            <UploadProvider>{children}</UploadProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
