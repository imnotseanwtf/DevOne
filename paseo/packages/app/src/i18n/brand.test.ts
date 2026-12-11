import { describe, expect, test } from "vitest";
import { brandResources } from "./brand";

describe("brandResources", () => {
  test("names the app DevOne", () => {
    const resources = {
      onboarding: { title: "Welcome to Paseo" },
      rootError: { title: "Paseo ran into a problem." },
    };
    expect(brandResources(resources)).toEqual({
      onboarding: { title: "Welcome to DevOne" },
      rootError: { title: "DevOne ran into a problem." },
    });
  });

  test("keeps the paseo command and the Paseo mobile app", () => {
    const resources = {
      desktop: { integrations: { cli: { installFailed: "Unable to install the Paseo CLI." } } },
      pairing: { device: { hint: "Scan this QR code with Paseo on your phone." } },
    };
    expect(brandResources(resources)).toEqual(resources);
  });

  test("leaves $PASEO_PORT and other words alone", () => {
    expect(brandResources({ a: "Assigns a port via $PASEO_PORT" })).toEqual({
      a: "Assigns a port via $PASEO_PORT",
    });
  });
});
