import { Wix_Madefor_Display, Wix_Madefor_Text } from "next/font/google";

// Only the homepage uses these, so only the homepage downloads them.
const display = Wix_Madefor_Display({ subsets: ["latin"], variable: "--font-madefor-display", display: "swap" });
const text = Wix_Madefor_Text({ subsets: ["latin"], variable: "--font-madefor-text", display: "swap" });

export const landingFonts = `${display.variable} ${text.variable}`;
