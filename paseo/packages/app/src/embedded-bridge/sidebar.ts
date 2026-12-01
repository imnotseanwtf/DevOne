import { useMemo } from "react";
import {
  canDesktopAppSidebarShare,
  resolveDesktopAppChromeLayout,
  resolveDesktopSidebarVisibility,
  resolveLeftSidebarPresentation,
} from "@/components/desktop-sidebar-layout";
import type { LeftSidebarPresentation } from "@/stores/panel-store";
import type { DesktopDivisionLayout } from "@/window-layout";
import { useSettingsSidebarPresentation } from "@/navigation/settings-presentation";
import { useIsEmbedded } from "./provider";

type AppChromeLayout = ReturnType<typeof resolveDesktopAppChromeLayout>;

export interface SidebarLayoutInput {
  chromeEnabled: boolean;
  isCompactLayout: boolean;
  isWorkspaceFocusModeEnabled: boolean;
  isDesktopAgentListOpen: boolean;
  hasMountedDesktopSidebar: boolean;
  sidebarWidth: number;
  viewportWidth: number;
  divisionLayout: DesktopDivisionLayout | null;
  appContentMinimumWidth: number;
  hasTopLeftWindowControls: boolean;
  appSidebarWidth?: number;
}

export interface SidebarLayoutResult {
  embedded: boolean;
  desktopSidebarMounted: boolean;
  desktopSidebarVisible: boolean;
  sidebarPresentation: LeftSidebarPresentation;
  sidebarVisible: boolean;
  appChromeLayout: AppChromeLayout;
}

/** Paseo's own sidebar layout, forced hidden when embedded in DevOne (one sidebar: DevOne's). */
export function useSidebarLayout(input: SidebarLayoutInput): SidebarLayoutResult {
  const embedded = useIsEmbedded();
  const {
    chromeEnabled,
    isCompactLayout,
    isWorkspaceFocusModeEnabled,
    isDesktopAgentListOpen,
    hasMountedDesktopSidebar,
    sidebarWidth,
    viewportWidth,
    divisionLayout,
    appContentMinimumWidth,
    hasTopLeftWindowControls,
  } = input;

  const sidebarTogglesEnabled = chromeEnabled && !isWorkspaceFocusModeEnabled && !embedded;
  const desktopSidebarMounted =
    hasMountedDesktopSidebar && !isWorkspaceFocusModeEnabled && !embedded;
  const desktopSidebarVisible = resolveDesktopSidebarVisibility({
    chromeEnabled,
    isCompactLayout,
    isMounted: desktopSidebarMounted,
    isOpen: isDesktopAgentListOpen,
    divisionLayout,
    canShare: canDesktopAppSidebarShare({
      contentMinimumWidth: appContentMinimumWidth,
      requestedSidebarWidth: sidebarWidth,
      viewportWidth,
    }),
  });
  const { presentation: resolvedSidebarPresentation, visible: resolvedSidebarVisible } =
    useSettingsSidebarPresentation({
      visible: chromeEnabled,
      presentation: resolveLeftSidebarPresentation({
        chromeEnabled,
        isCompactLayout,
        isFocusModeEnabled: isWorkspaceFocusModeEnabled,
        desktopSidebarVisible,
      }),
    });

  return useMemo(() => {
    // Embedded in DevOne: DevOne owns the one sidebar; hide Paseo's own.
    const sidebarPresentation: LeftSidebarPresentation = embedded
      ? "hidden"
      : resolvedSidebarPresentation;
    const sidebarVisible = embedded ? false : resolvedSidebarVisible;
    const appChromeLayout = resolveDesktopAppChromeLayout({
      desktopSidebarRendered: desktopSidebarVisible && !embedded,
      hasTopLeftWindowControls,
      sidebarControlsEnabled: sidebarTogglesEnabled,
    });
    return {
      embedded,
      desktopSidebarMounted,
      desktopSidebarVisible: desktopSidebarVisible && !embedded,
      sidebarPresentation,
      sidebarVisible,
      appChromeLayout,
    };
  }, [
    embedded,
    resolvedSidebarPresentation,
    resolvedSidebarVisible,
    desktopSidebarVisible,
    hasTopLeftWindowControls,
    sidebarTogglesEnabled,
    desktopSidebarMounted,
  ]);
}
