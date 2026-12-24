import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

import Icon from "@/components/ui/Icon";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-bold whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed";
const SIZES: Record<ButtonSize, string> = { sm: "h-8 px-3.5 text-small", md: "h-10 px-5 text-body", lg: "h-13 px-7 text-body" };
const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-action text-on-action hover:bg-action-strong",
  secondary: "bg-glass text-ink border border-line hover:bg-well",
  quiet: "text-ink hover:bg-well",
  danger: "bg-query-wash text-query border border-query/40 hover:border-query",
};

/** The class list of a button, for elements that cannot be <Button> (a label, a summary). */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra = ""): string {
  return `${BASE} ${SIZES[size]} ${VARIANTS[variant]} ${extra}`.trim();
}

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** an icon before the words */
  icon?: string;
  children: ReactNode;
}

/** One action. Its words say what happens: "Upload a PDF", not "Submit". */
export default function Button({
  variant,
  size,
  icon,
  className = "",
  children,
  type = "button",
  ...rest
}: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest}>
      {icon && <Icon name={icon} size={size === "sm" ? 16 : size === "lg" ? 20 : 18} />}
      {children}
    </button>
  );
}

/** A link that looks like a button: for actions that go to another page. */
export function ButtonLink({
  variant,
  size,
  icon,
  className = "",
  children,
  href,
  ...rest
}: Common & { href: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...rest}>
      {icon && <Icon name={icon} size={size === "sm" ? 16 : size === "lg" ? 20 : 18} />}
      {children}
    </Link>
  );
}
