import { Redirect, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { useHostRuntimeBootstrapState } from "@/app/_layout";
import { HostRouteBootstrapBoundary } from "@/components/host-route-bootstrap-boundary";
import { useLocalDaemonServerIdState } from "@/hooks/use-is-local-daemon";
import { useHosts } from "@/runtime/host-runtime";
import SettingsScreen from "@/screens/settings-screen";
import { StartupSplashScreen } from "@/screens/startup-splash-screen";
import {
  buildSettingsHostSectionRoute,
  buildSettingsRoute,
  buildSettingsSectionRoute,
  isSettingsSectionSlug,
  normalizeHostSectionSlug,
  normalizeSettingsSectionSlug,
  type HostSectionSlug,
  type SettingsSectionSlug,
} from "@/utils/host-routes";

/**
 * A host section without a host (`/settings/providers`), as DevOne links to them: this
 * computer's daemon, else the first host. Also the old `/settings/daemon` address.
 */
function SettingsLocalHostRedirect({ section }: { section: HostSectionSlug }) {
  const hosts = useHosts();
  const localDaemon = useLocalDaemonServerIdState();
  const bootstrapState = useHostRuntimeBootstrapState();

  if (localDaemon.status === "loading") {
    return <StartupSplashScreen bootstrapState={bootstrapState} />;
  }

  if (
    localDaemon.status === "resolved" &&
    localDaemon.serverId !== null &&
    hosts.some((host) => host.serverId === localDaemon.serverId)
  ) {
    return <Redirect href={buildSettingsHostSectionRoute(localDaemon.serverId, section)} />;
  }
  const first = hosts[0]?.serverId;
  if (first) return <Redirect href={buildSettingsHostSectionRoute(first, section)} />;

  return <Redirect href={buildSettingsRoute()} />;
}

export default function SettingsSectionRoute() {
  const params = useLocalSearchParams<{ section?: string }>();
  const rawSection = typeof params.section === "string" ? params.section : "";
  const normalized = normalizeSettingsSectionSlug(rawSection);
  const section: SettingsSectionSlug = normalized ?? "general";
  const view = useMemo(() => ({ kind: "section" as const, section }), [section]);

  const hostSection = normalized ? null : normalizeHostSectionSlug(rawSection);
  if (hostSection) {
    return (
      <HostRouteBootstrapBoundary>
        <SettingsLocalHostRedirect section={hostSection} />
      </HostRouteBootstrapBoundary>
    );
  }

  if (normalized && !isSettingsSectionSlug(rawSection)) {
    return <Redirect href={buildSettingsSectionRoute(normalized)} />;
  }

  return <SettingsScreen view={view} />;
}
