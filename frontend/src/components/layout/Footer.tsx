import Link from "next/link";
import type { ReactNode } from "react";

import BrandIcon from "@/components/ui/BrandIcon";
import Icon from "@/components/ui/Icon";

const LINKS = [
  { href: "/demo", label: "Demo" },
  { href: "/benchmarks", label: "Benchmarks" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const CHANNELS = [
  { href: "mailto:liuljima1896@gmail.com", label: "Email", icon: <Icon name="mail" size={20} /> },
  { href: "https://www.linkedin.com/in/liul-j-teshome", label: "LinkedIn profile", icon: <BrandIcon name="linkedin" /> },
  { href: "https://x.com/linnet_ai", label: "X profile", icon: <BrandIcon name="x" /> },
  { href: "https://github.com/Heban-7/DocMind", label: "DocMind on GitHub", icon: <BrandIcon name="github" /> },
];

/** The links at the foot of a public page. Dark blue on the light of the horizon, so only for the bottom of a `sunrise` or a Sky. */
export function FooterLinks() {
  return (
    <div className="on-horizon flex flex-col items-center gap-4 px-(--gutter) pb-8 text-center">
      <ul className="flex items-center gap-2" aria-label="Contact">
        {CHANNELS.map((c) => (
          <li key={c.href}>
            <a
              href={c.href}
              target={c.href.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
              aria-label={c.label}
              title={c.label}
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/40"
            >
              {c.icon}
            </a>
          </li>
        ))}
      </ul>
      <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-7 gap-y-2 text-small font-bold">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="underline-offset-4 hover:underline">
            {l.label}
          </Link>
        ))}
      </nav>
      <p className="text-small">© 2026 Linnet AI Solutions. All rights reserved.</p>
    </div>
  );
}

/** The end of a public page: the page's last words, then the sun on the horizon with the links on it. */
export default function Footer({ children }: { children?: ReactNode }) {
  return (
    <footer className="sunrise mt-20 sm:mt-28">
      <div className={`px-(--gutter) text-center ${children ? "pt-16 pb-72" : "pt-72 pb-16"}`}>{children}</div>
      <FooterLinks />
    </footer>
  );
}

/** A page's last words: a line and the one or two things to do next. */
export function Closing({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="font-display text-hero font-semibold">{title}</h2>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </>
  );
}
