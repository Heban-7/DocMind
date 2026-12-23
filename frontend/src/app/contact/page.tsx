import type { Metadata } from "next";

import ContactForm from "./ContactForm";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import BrandIcon from "@/components/ui/BrandIcon";
import Icon from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "Contact | DocMind",
  description: "Ask about DocMind, book a demo for your team, or report a problem.",
};

const CHANNELS = [
  {
    href: "mailto:liuljima1896@gmail.com",
    title: "Email",
    text: "liuljima1896@gmail.com",
    icon: <Icon name="mail" size={20} />,
  },
  {
    href: "https://www.linkedin.com/in/liul-j-teshome",
    title: "LinkedIn",
    text: "Liul Teshome",
    icon: <BrandIcon name="linkedin" size={20} />,
  },
  {
    href: "https://github.com/Heban-7/DocMind/issues",
    title: "GitHub issues",
    text: "For bugs, in the open",
    icon: <BrandIcon name="github" size={20} />,
  },
];

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />

      <main className="mx-auto grid max-w-page gap-12 px-4 pt-28 pb-24 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:pt-36">
        <div className="lg:col-span-5">
          <h1 className="font-display text-display font-bold text-ink sm:text-hero">Talk to us</h1>
          <p className="mt-5 max-w-md text-lead text-graphite">
            A question about how DocMind reads your reports, a demo for your team, or hosting it on your own server: write below and you will get a
            reply from the person who builds it.
          </p>

          <ul className="mt-10 space-y-3" aria-label="Other ways to reach us">
            {CHANNELS.map((c) => (
              <li key={c.title}>
                <a
                  href={c.href}
                  target={c.href.startsWith("http") ? "_blank" : undefined}
                  rel="noreferrer"
                  className="flex items-center gap-4 rounded-lg border border-rule bg-sheet px-4 py-3.5 transition-colors hover:border-brand"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-wash text-brand">{c.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-small font-bold text-ink">{c.title}</span>
                    <span className="block truncate text-small text-graphite">{c.text}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative lg:col-span-7">
          <ContactForm />
        </div>
      </main>

      <Footer />
    </div>
  );
}
