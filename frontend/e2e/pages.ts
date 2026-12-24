/** The pages anyone can open without an account. */
export const PUBLIC_PAGES = [
  { name: "landing", path: "/" },
  { name: "login", path: "/login" },
  { name: "about", path: "/about" },
  { name: "contact", path: "/contact" },
  { name: "benchmarks", path: "/benchmarks" },
  { name: "demo", path: "/demo" },
] as const;

export const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

/** The signed-in pages have two themes; the public pages always look the same. */
export const THEMES = ["dark", "light"] as const;

/** WCAG 2.0, 2.1 and 2.2 at levels A and AA. */
export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
