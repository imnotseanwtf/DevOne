/**
 * DevOne's copy of Paseo calls itself DevOne. Applied to every locale's resources as they load,
 * so new upstream strings follow without editing the translation files.
 */
export const BRAND_NAME = "DevOne";

/**
 * Strings that name things still called Paseo: the `paseo` command and the Paseo mobile app,
 * which pairs with DevOne through the same link.
 */
const KEEP_PASEO = [
  "desktop.integrations.cli.",
  "settings.integrations.commandLine.accessibilityLabel",
  "onboarding.setup.steps.phone.description",
  "pairing.device.hint",
];

type Resources = { [key: string]: string | Resources };

export function brandResources<T>(resources: T, path = ""): T {
  if (typeof resources === "string") {
    const kept = KEEP_PASEO.some((key) => path === key || path.startsWith(key));
    return (kept ? resources : resources.replace(/\bPaseo\b/g, BRAND_NAME)) as T;
  }
  if (typeof resources !== "object" || resources === null) return resources;
  const branded: Resources = {};
  for (const [key, value] of Object.entries(resources as Resources)) {
    branded[key] = brandResources(value, path ? `${path}.${key}` : key);
  }
  return branded as T;
}
