import { describe, expect, test } from "vitest";
import { MAX_FONT_FACES, parseAppearance, parseParentMessage } from "./protocol";

const PARENT = "https://devone.example.com";

const appearance = {
  mode: "dark",
  colors: {
    background: "#000000",
    foreground: "#ededee",
    raised: "#121214",
    control: "#121214",
    border: "#262628",
    accent: "#3f6fe6",
    mutedForeground: "#96969e",
    ring: "#3f6fe6",
    sidebar: "#0b0b0c",
    sidebarSelected: "#262628cc",
  },
  fonts: {
    ui: '"Geist", "Geist Fallback", ui-sans-serif',
    mono: '"Geist Mono", ui-monospace',
    faces: [
      {
        family: "Geist",
        src: `${PARENT}/_next/static/media/geist.woff2`,
        weight: "100 900",
        style: "normal",
        unicodeRange: "U+0000-00FF, U+0131",
      },
    ],
  },
};

describe("parseAppearance", () => {
  test("accepts DevOne's look", () => {
    expect(parseAppearance(appearance, PARENT)).toEqual(appearance);
  });

  test("arrives as a parent message from an allowed origin", () => {
    const message = { source: "devone", type: "appearance", appearance };
    expect(parseParentMessage(message, PARENT, [PARENT])).toEqual(message);
    expect(parseParentMessage(message, "https://evil.example.com", [PARENT])).toBeNull();
  });

  test("loads font files only from the parent", () => {
    const face = { ...appearance.fonts.faces[0], src: "https://fonts.example.com/geist.woff2" };
    const fonts = { ...appearance.fonts, faces: [face] };
    expect(parseAppearance({ ...appearance, fonts }, PARENT)).toBeNull();
  });

  test.each([
    ["a non-hex colour", { colors: { ...appearance.colors, accent: "oklch(0.6 0.1 40)" } }],
    ["a missing colour", { colors: { ...appearance.colors, ring: undefined } }],
    ["an unknown mode", { mode: "dim" }],
    [
      "a font stack that closes the rule",
      { fonts: { ...appearance.fonts, ui: "Geist; } body {" } },
    ],
    [
      "a weight that isn't a weight",
      {
        fonts: {
          ...appearance.fonts,
          faces: [{ ...appearance.fonts.faces[0], weight: "bold;color:red" }],
        },
      },
    ],
  ])("rejects %s", (_name, change) => {
    expect(parseAppearance({ ...appearance, ...change }, PARENT)).toBeNull();
  });

  test("caps the font files", () => {
    const faces = Array.from({ length: MAX_FONT_FACES + 10 }, () => appearance.fonts.faces[0]);
    const fonts = { ...appearance.fonts, faces };
    expect(parseAppearance({ ...appearance, fonts }, PARENT)?.fonts.faces).toHaveLength(
      MAX_FONT_FACES,
    );
  });
});
