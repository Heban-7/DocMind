"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";

type Theme = "light" | "dark";

interface ThemeCtx {
  theme: Theme;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeCtx>({ theme: "dark", toggle: () => {} });
/** Where the choice is kept, and the event that tells this tab about it. The script in app/layout.tsx reads the same key. */
const THEME_KEY = "docmind-theme";

export function useTheme() {
  return useContext(ThemeContext);
}

/** Dark blue and gold, unless this person chose the light version. */
function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark"; // storage blocked
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_KEY, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_KEY, onChange);
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // shared by every tab
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.classList.toggle("light", theme !== "dark");
  }, [theme]);

  const toggle = useCallback(() => {
    try {
      localStorage.setItem(THEME_KEY, readTheme() === "light" ? "dark" : "light");
    } catch {
      // storage blocked: the change lasts for this page only
    }
    window.dispatchEvent(new Event(THEME_KEY));
  }, []);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}
