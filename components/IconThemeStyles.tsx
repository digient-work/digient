"use client";

import { useMemo } from "react";
import { useIconThemes } from "@/hooks/useIconThemes";
import { useTheme } from "@/hooks/useTheme";
import { iconKeys, resolvedIcons } from "@/lib/icon-theme";

// Style by semantic key so portal menus and memoized history rows switch
// together. Only fixed application keys and validated PNG data enter CSS.
// Removing these rules restores the exact original DOM, including Catppuccin.
export function IconThemeStyles() {
  const { library } = useIconThemes();
  const { theme } = useTheme();
  const css = useMemo(() => {
    const icons = resolvedIcons(library, library[theme]);
    return iconKeys.map(key => {
      const icon = icons[key];
      if (!icon) return "";
      const target = `[data-ui-icon="${key}"]`;
      const image = `url("${icon.png}") center/contain no-repeat`;
      const paint = icon.mono
        ? `background:currentColor!important;-webkit-mask:${image}!important;mask:${image}!important`
        : `background:${image}!important;-webkit-mask:none!important;mask:none!important`;
      return `html ${target}{${paint}}html svg${target}>*{display:none!important}
        html .icon-glyph${target}{display:inline-block;width:1em;height:1em;vertical-align:-0.12em}
        html .icon-glyph${target}>span{visibility:hidden}`;
    }).join("");
  }, [library, theme]);
  return css ? <style data-icon-theme={library[theme]}>{css}</style> : null;
}
