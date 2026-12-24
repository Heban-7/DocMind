import type { Metadata } from "next";

import ContactForm from "./ContactForm";
import PageHero from "@/components/layout/PageHero";
import PublicPage from "@/components/layout/PublicPage";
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
    icon: <Icon name="mail" size={24} />,
  },
  {
    href: "https://www.linkedin.com/in/liul-j-teshome",
    title: "LinkedIn",
    text: "Liul Teshome",
    icon: <BrandIcon name="linkedin" size={24} />,
  },
  {
    href: "https://github.com/Heban-7/DocMind/issues",
    title: "GitHub issues",
    text: "For bugs, in the open",
    icon: <BrandIcon name="github" size={24} />,
  },
];

export default function ContactPage() {
  return (
    <PublicPage>
      <PageHero
        title="Talk to us"
        lead="A question about how DocMind reads your reports, a demo for your team, or hosting it on your own server: write to us and you will get a reply from the person who builds it."
      />
      <div className="mt-14 grid gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="relative min-w-0 lg:order-last lg:col-span-7">
          <ContactForm />
        </div>
        <ul className="space-y-3 lg:col-span-5" aria-label="Other ways to reach us">
          {CHANNELS.map((c) => (
            <li key={c.title}>
              <a
                href={c.href}
                target={c.href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                data-edge
                className="panel flex items-center gap-4 rounded-xl px-6 py-5"
              >
                <span className="shrink-0 text-brand">{c.icon}</span>
                <span className="min-w-0">
                  <span className="block font-display text-title font-semibold">{c.title}</span>
                  <span className="block truncate text-small text-graphite">{c.text}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </PublicPage>
  );
}
