import { describe, expect, it } from "vitest";
import {
  newChatFolder,
  newChatRepositoryKeys,
  FRAME_SOURCE,
  MAX_CHATS,
  OPEN_ADD_PROJECT,
  OPEN_NEW,
  OPEN_SCHEDULES,
  PARENT_SOURCE,
  frameStateMessage,
  isAllowedOrigin,
  normalizeOrigin,
  parseAllowedParents,
  parseParentMessage,
} from "./protocol";

describe("origin allow-list", () => {
  it("matches exact origins after normalization", () => {
    expect(isAllowedOrigin("https://devone.example.com", ["https://devone.example.com"])).toBe(
      true,
    );
    expect(isAllowedOrigin("https://devone.example.com/", ["https://devone.example.com"])).toBe(
      true,
    );
    expect(isAllowedOrigin("https://devone.example.com", ["https://devone.example.com/"])).toBe(
      true,
    );
    expect(isAllowedOrigin("https://DEVONE.example.com", ["https://devone.example.com"])).toBe(
      true,
    );
  });

  it("rejects bad origins", () => {
    expect(isAllowedOrigin("https://evil.example.com", ["https://devone.example.com"])).toBe(false);
    expect(
      isAllowedOrigin("https://devone.example.com.evil.example.com", [
        "https://devone.example.com",
      ]),
    ).toBe(false);
    expect(isAllowedOrigin("https://devone.example.com", ["https://devone.example.com:8443"])).toBe(
      false,
    );
    expect(isAllowedOrigin("http://devone.example.com", ["https://devone.example.com"])).toBe(
      false,
    );
    expect(isAllowedOrigin("*", ["*"])).toBe(false);
    expect(isAllowedOrigin("null", ["null"])).toBe(false);
    expect(isAllowedOrigin("", [""])).toBe(false);
    expect(isAllowedOrigin("https://devone.example.com", [])).toBe(false);
    expect(isAllowedOrigin("javascript:alert(1)", ["javascript:alert(1)"])).toBe(false);
  });

  it("normalizeOrigin", () => {
    expect(normalizeOrigin("https://Example.com:443/x")).toBe("https://example.com");
    expect(normalizeOrigin("http://example.com:80")).toBe("http://example.com");
    expect(normalizeOrigin("http://example.com:8080")).toBe("http://example.com:8080");
    expect(normalizeOrigin("ftp://example.com")).toBeNull();
    expect(normalizeOrigin("not a url")).toBeNull();
    expect(normalizeOrigin("*")).toBeNull();
    expect(normalizeOrigin("null")).toBeNull();
  });
});

describe("parseAllowedParents", () => {
  it("reads { parents: [...] }, drops junk, dedupes", () => {
    expect(
      parseAllowedParents({ parents: ["https://a.example", "https://a.example/", "x", 1, null] }),
    ).toEqual(["https://a.example"]);
    expect(parseAllowedParents({ parents: "https://a.example" })).toEqual([]);
    expect(parseAllowedParents({})).toEqual([]);
    expect(parseAllowedParents(null)).toEqual([]);
    expect(parseAllowedParents("x")).toEqual([]);
    expect(parseAllowedParents({ parents: ["*"] })).toEqual([]);
    expect(parseAllowedParents({ parents: ["http://127.0.0.1:31337"] })).toEqual([
      "http://127.0.0.1:31337",
    ]);
  });
});

describe("parseParentMessage", () => {
  const allowed = ["https://devone.example.com"];

  it("accepts archive for a chat key only", () => {
    const parse = (key: unknown) =>
      parseParentMessage(
        { source: PARENT_SOURCE, type: "archive", key },
        "https://devone.example.com",
        allowed,
      );
    expect(parse("srv_1:agent-1")).toEqual({
      source: PARENT_SOURCE,
      type: "archive",
      key: "srv_1:agent-1",
    });
    for (const key of ["", "new", ":agent-1", "srv_1:", 42, null, "a:".padEnd(2049, "b")]) {
      expect(parse(key)).toBeNull();
    }
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "archive", key: "srv_1:agent-1" },
        "https://evil.example.com",
        allowed,
      ),
    ).toBeNull();
  });

  it("accepts hello and open from an allowed origin", () => {
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "hello" },
        "https://devone.example.com",
        allowed,
      ),
    ).toEqual({
      source: PARENT_SOURCE,
      type: "hello",
    });
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open", target: "new" },
        "https://devone.example.com",
        allowed,
      ),
    ).toEqual({ source: PARENT_SOURCE, type: "open", target: OPEN_NEW });
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open", target: "add-project" },
        "https://devone.example.com",
        allowed,
      ),
    ).toEqual({ source: PARENT_SOURCE, type: "open", target: OPEN_ADD_PROJECT });
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open", target: "schedules" },
        "https://devone.example.com",
        allowed,
      ),
    ).toEqual({ source: PARENT_SOURCE, type: "open", target: OPEN_SCHEDULES });
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open", target: "srv:agent" },
        "https://devone.example.com",
        allowed,
      ),
    ).toEqual({ source: PARENT_SOURCE, type: "open", target: "srv:agent" });
  });

  it("rejects bad origin, bad source, malformed payloads", () => {
    // Bad origin.
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "hello" },
        "https://evil.example.com",
        allowed,
      ),
    ).toBeNull();
    expect(parseParentMessage({ source: PARENT_SOURCE, type: "hello" }, "*", allowed)).toBeNull();
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "hello" },
        "https://devone.example.com",
        [],
      ),
    ).toBeNull();
    // Bad source field.
    expect(
      parseParentMessage({ source: "paseo", type: "hello" }, "https://devone.example.com", allowed),
    ).toBeNull();
    expect(
      parseParentMessage({ source: "evil", type: "hello" }, "https://devone.example.com", allowed),
    ).toBeNull();
    expect(parseParentMessage({ type: "hello" }, "https://devone.example.com", allowed)).toBeNull();
    // Malformed payloads.
    for (const data of [
      null,
      undefined,
      1,
      "hello",
      {},
      [],
      { source: PARENT_SOURCE },
      { source: PARENT_SOURCE, type: "nope" },
    ]) {
      expect(parseParentMessage(data, "https://devone.example.com", allowed)).toBeNull();
    }
    // Bad open targets.
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open" },
        "https://devone.example.com",
        allowed,
      ),
    ).toBeNull();
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open", target: "" },
        "https://devone.example.com",
        allowed,
      ),
    ).toBeNull();
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open", target: "   " },
        "https://devone.example.com",
        allowed,
      ),
    ).toBeNull();
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open", target: 1 },
        "https://devone.example.com",
        allowed,
      ),
    ).toBeNull();
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "open", target: null },
        "https://devone.example.com",
        allowed,
      ),
    ).toBeNull();
    // We never emit `*`.
    expect(
      JSON.stringify(
        parseParentMessage(
          { source: PARENT_SOURCE, type: "hello" },
          "https://devone.example.com",
          allowed,
        ),
      ),
    ).not.toContain("*");
  });
});

describe("frameStateMessage", () => {
  it("caps chats at MAX_CHATS and uses source 'paseo'", () => {
    const chat = {
      key: "k",
      title: "t",
      project: "p",
      branch: "b",
      provider: "claude",
      status: "idle" as const,
      updatedAt: "2026-12-01T00:00:00.000Z",
    };
    const msg = frameStateMessage({
      connected: true,
      activeKey: null,
      chats: Array(120).fill(chat),
    });
    expect(msg.source).toBe(FRAME_SOURCE);
    expect(msg.source).toBe("paseo");
    expect(msg.type).toBe("state");
    expect(msg.chats.length).toBe(MAX_CHATS);
    expect(msg.chats.length).toBe(50);
    expect(msg.connected).toBe(true);
    expect(msg.activeKey).toBeNull();
  });
});

describe("newChatRepositoryKeys", () => {
  it("reads the repository keys of a new-chat target", () => {
    expect(newChatRepositoryKeys("new:github.com/a/b GitLab.com/c/d")).toEqual([
      "github.com/a/b",
      "gitlab.com/c/d",
    ]);
    expect(newChatRepositoryKeys("new")).toBeNull();
    expect(newChatRepositoryKeys("schedules")).toBeNull();
  });
});

describe("desktop host messages", () => {
  const allowed = ["https://devone.example.com"];
  const origin = "https://devone.example.com";

  it("accepts capabilities, and null when the app offers nothing", () => {
    const capabilities = { serverId: " srv_1 ", editors: true, pickDirectory: false };
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "capabilities", capabilities },
        origin,
        allowed,
      ),
    ).toEqual({
      source: PARENT_SOURCE,
      type: "capabilities",
      capabilities: { serverId: "srv_1", editors: true, pickDirectory: false },
    });
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "capabilities", capabilities: null },
        origin,
        allowed,
      ),
    ).toEqual({ source: PARENT_SOURCE, type: "capabilities", capabilities: null });
  });

  it("rejects malformed capabilities and responses, and other origins", () => {
    const bad = [
      { type: "capabilities", capabilities: { serverId: "", editors: true, pickDirectory: true } },
      {
        type: "capabilities",
        capabilities: { serverId: "s", editors: "yes", pickDirectory: true },
      },
      { type: "response", id: "", ok: true },
      { type: "response", id: "x".repeat(65), ok: true },
      { type: "response", id: "1", ok: "true" },
    ];
    for (const message of bad) {
      expect(parseParentMessage({ source: PARENT_SOURCE, ...message }, origin, allowed)).toBeNull();
    }
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "response", id: "1", ok: true },
        "https://evil.example.com",
        allowed,
      ),
    ).toBeNull();
  });

  it("accepts a response and caps its error", () => {
    expect(
      parseParentMessage(
        { source: PARENT_SOURCE, type: "response", id: "1", ok: false, error: "e".repeat(900) },
        origin,
        allowed,
      ),
    ).toEqual({
      source: PARENT_SOURCE,
      type: "response",
      id: "1",
      ok: false,
      result: undefined,
      error: "e".repeat(500),
    });
  });
});

describe("newChatFolder", () => {
  it("reads the folder of a new-chat-in-folder target", () => {
    expect(newChatFolder("new-folder:/work/my shop")).toBe("/work/my shop");
    expect(newChatFolder("new-folder:  ")).toBeNull();
    expect(newChatFolder("new:github.com/acme/shop")).toBeNull();
    expect(newChatFolder("new")).toBeNull();
  });
});
