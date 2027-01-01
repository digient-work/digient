import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { VISUAL_EFFECTS, readVisualEffect, THEME_INIT_SCRIPT, THEME_OPTIONS, applyPalette, normalizePalette, isDarkTheme, isThemePreference } from "./theme.ts";

test("glass and waves are independently opt-in before first paint without a saved palette", () => {
  for (const value of [null, "true", "false", "invalid", ...VISUAL_EFFECTS]) {
    const root = { dataset: {}, classList: { toggle() {} }, toggleAttribute(key, enabled) { this[key] = enabled; } };
    runInNewContext(THEME_INIT_SCRIPT, {
      localStorage: { getItem: key => key === "pi-iridescent-waves" ? value : key === "pi-frosted-glass" ? "true" : null },
      window: { matchMedia: () => ({ matches: false }) },
      document: { documentElement: root },
    });
    assert.equal(root["data-frosted-glass"], true);
    const expected = value === "true" ? "waves" : VISUAL_EFFECTS.includes(value) ? value : "off";
    assert.equal(readVisualEffect(value), expected);
    assert.equal(root.dataset.visualEffect ?? "off", expected);
  }
});

test("system palettes agree before and after hydration, including bounded slider values", () => {
  function root() {
    const values = {};
    return { dataset: {}, classList: { toggle() {} }, values,
      toggleAttribute: (key, value) => { values[key] = value; },
      style: { setProperty: (key, value) => { values[key] = value; } } };
  }
  for (const theme of ["light", "dark"]) {
    const palette = { color: "#109abc", transparency: 32, gradient: 120 };
    const initial = root(), hydrated = root();
    runInNewContext(THEME_INIT_SCRIPT, {
      localStorage: { getItem: key => key === "pi-palette-" + theme ? JSON.stringify(palette) : null },
      window: { matchMedia: () => ({ matches: theme === "dark" }) },
      document: { documentElement: initial },
    });
    applyPalette(hydrated, normalizePalette(palette));
    assert.deepEqual(initial.values, hydrated.values);
    assert.equal(initial.values["--palette-opacity"], "68%");
    assert.equal(initial.values["--palette-gradient"], "100%");
  }
  assert.equal(normalizePalette({ color: "url(x)" }).color, "#808080");
});

test("first paint restores every palette and falls back to the system for invalid or blocked storage", () => {
  for (const systemDark of [false, true]) {
    for (const stored of [...THEME_OPTIONS.map(({ id }) => id), null, "", "unknown", new Error("Blocked")]) {
      const root = { dataset: {}, classList: { toggle: (name, value) => { root[name] = value; } } };
      runInNewContext(THEME_INIT_SCRIPT, {
        localStorage: { getItem: () => { if (stored instanceof Error) throw stored; return stored; } },
        window: { matchMedia: () => ({ matches: systemDark }) },
        document: { documentElement: root },
      });
      const expected = isThemePreference(stored) && stored !== "auto" ? stored : systemDark ? "dark" : "light";
      assert.equal(root.dataset.theme, expected);
      assert.equal(root.dark, isDarkTheme(expected));
    }
  }
});
