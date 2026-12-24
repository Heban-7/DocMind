import type { ButtonHTMLAttributes } from "react";

import Icon from "@/components/ui/Icon";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: string;
  /** required: the button has no visible words, so this is its name */
  label: string;
  size?: "sm" | "md";
  variant?: "quiet" | "secondary" | "primary";
}

const VARIANTS = {
  quiet: "text-ink hover:bg-well",
  secondary: "text-ink bg-glass border border-line hover:bg-well",
  primary: "bg-action text-on-action hover:bg-action-strong",
};

/** A round button with only an icon: at least 32 px, so it is an easy target. */
export default function IconButton({ icon, label, size = "md", variant = "quiet", className = "", type = "button", ...rest }: IconButtonProps) {
  const box = size === "sm" ? "w-8 h-8" : "w-10 h-10";
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`${box} inline-flex items-center justify-center rounded-full transition-colors disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      <Icon name={icon} size={size === "sm" ? 16 : 20} />
    </button>
  );
}
