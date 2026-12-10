import { create } from "zustand";
import { isWeb } from "@/constants/platform";
import type { BridgeAppearance, BridgeFontFace } from "./protocol";

interface EmbeddedAppearanceState {
  /** The parent's look while embedded; null otherwise. */
  appearance: BridgeAppearance | null;
  setAppearance: (appearance: BridgeAppearance) => void;
}

/**
 * Set by `EmbeddedBridgeProvider` when the parent sends its look, read by `AppearanceProvider`,
 * which sits above the bridge and so can't use its context.
 */
export const useEmbeddedAppearance = create<EmbeddedAppearanceState>((set, get) => ({
  appearance: null,
  setAppearance: (appearance) => {
    // The parent sends its look again on every change of its own; most repeat the last one.
    if (JSON.stringify(get().appearance) === JSON.stringify(appearance)) return;
    loadFontFaces(appearance.fonts.faces);
    set({ appearance });
  },
}));

const loadedFaces = new Set<string>();

/** Registers the parent's font files with the page, once each. Web only. */
function loadFontFaces(faces: readonly BridgeFontFace[]): void {
  if (!isWeb || typeof document === "undefined" || typeof FontFace === "undefined") return;
  for (const face of faces) {
    const key = `${face.family}|${face.src}|${face.unicodeRange ?? ""}`;
    if (loadedFaces.has(key)) continue;
    loadedFaces.add(key);
    try {
      const font = new FontFace(face.family, `url(${JSON.stringify(face.src)})`, {
        weight: face.weight,
        style: face.style,
        ...(face.unicodeRange ? { unicodeRange: face.unicodeRange } : {}),
      });
      document.fonts.add(font);
      // A face that fails to load leaves the next font in the stack in use.
      void font.load().catch(() => undefined);
    } catch {
      // An invalid descriptor drops only this face.
    }
  }
}
