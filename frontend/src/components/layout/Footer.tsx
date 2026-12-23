import Image from "next/image";
import Link from "next/link";

import BrandIcon from "@/components/ui/BrandIcon";
import Icon from "@/components/ui/Icon";

const iconLink = "flex h-10 w-10 items-center justify-center rounded-full bg-night-raised text-on-night hover:bg-night-rule";
const textLink = "text-small text-on-night-muted underline-offset-4 hover:text-on-night hover:underline";

export default function Footer() {
  return (
    <footer className="night relative z-10 w-full py-12">
      <div className="mx-auto flex max-w-page flex-col items-start justify-between gap-8 px-4 sm:px-6 md:flex-row md:items-center">
        <div className="flex flex-col items-start">
          <div className="mb-2 flex items-center gap-2">
            <Image src="/logo.jpg" alt="" width={28} height={28} className="h-7 w-7 rounded-md object-cover" />
            <span className="font-display text-title font-bold text-on-night">DocMind</span>
          </div>
          <p className="text-small text-on-night-muted">© 2026 Linnet AI Solutions. All rights reserved.</p>
        </div>

        <ul className="flex items-center gap-3" aria-label="Contact">
          <li>
            <a className={iconLink} href="mailto:liuljima1896@gmail.com" aria-label="Email" title="Email">
              <Icon name="mail" size={20} />
            </a>
          </li>
          <li>
            <a
              className={iconLink}
              href="https://www.linkedin.com/in/liul-j-teshome"
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn profile"
              title="LinkedIn profile"
            >
              <BrandIcon name="linkedin" />
            </a>
          </li>
          <li>
            <a className={iconLink} href="https://x.com/linnet_ai" target="_blank" rel="noreferrer" aria-label="X profile" title="X profile">
              <BrandIcon name="x" />
            </a>
          </li>
          <li>
            <a
              className={iconLink}
              href="https://github.com/Heban-7/DocMind"
              target="_blank"
              rel="noreferrer"
              aria-label="DocMind on GitHub"
              title="DocMind on GitHub"
            >
              <BrandIcon name="github" />
            </a>
          </li>
        </ul>

        <nav aria-label="Footer" className="flex flex-wrap gap-6">
          <Link className={textLink} href="/demo">
            Demo
          </Link>
          <Link className={textLink} href="/benchmarks">
            Benchmarks
          </Link>
          <Link className={textLink} href="/about">
            About
          </Link>
          <Link className={textLink} href="/contact">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}
