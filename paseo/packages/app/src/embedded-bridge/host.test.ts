import { afterEach, describe, expect, it } from "vitest";
import {
  embeddedEditorBridge,
  embeddedPickDirectory,
  parseEditorTargets,
  receiveEmbeddedHostResponse,
  setEmbeddedHostSender,
  useEmbeddedHost,
} from "./host";
import { FRAME_SOURCE, PARENT_SOURCE, type FrameRequestMessage } from "./protocol";

afterEach(() => setEmbeddedHostSender(null));

function respond(id: string, ok: boolean, result: unknown, error: string | null = null) {
  receiveEmbeddedHostResponse({ source: PARENT_SOURCE, type: "response", id, ok, result, error });
}

describe("parseEditorTargets", () => {
  it("keeps well-formed targets and drops the rest", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    expect(
      parseEditorTargets([
        { id: "vscode", label: "VS Code", kind: "editor", icon: { kind: "image", dataUrl: png } },
        {
          id: "files",
          label: "Files",
          kind: "file-manager",
          icon: { kind: "symbol", name: "folder" },
        },
        { id: "x", label: "X", kind: "browser", icon: { kind: "symbol", name: "folder" } },
        { id: "y", label: "Y", kind: "editor", icon: { kind: "image", dataUrl: "javascript:1" } },
        { id: "", label: "Z", kind: "editor", icon: { kind: "symbol", name: "terminal" } },
        "junk",
      ]),
    ).toEqual([
      { id: "vscode", label: "VS Code", kind: "editor", icon: { kind: "image", dataUrl: png } },
      {
        id: "files",
        label: "Files",
        kind: "file-manager",
        icon: { kind: "symbol", name: "folder" },
      },
    ]);
    expect(parseEditorTargets(null)).toEqual([]);
  });
});

describe("requests to DevOne", () => {
  it("sends a request and resolves with the matching response", async () => {
    const sent: FrameRequestMessage[] = [];
    setEmbeddedHostSender((message) => sent.push(message));
    const listing = embeddedEditorBridge.listTargets();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      source: FRAME_SOURCE,
      type: "request",
      method: "editors.list",
    });
    respond(sent[0]!.id, true, [
      { id: "zed", label: "Zed", kind: "editor", icon: { kind: "symbol", name: "terminal" } },
    ]);
    await expect(listing).resolves.toEqual([
      { id: "zed", label: "Zed", kind: "editor", icon: { kind: "symbol", name: "terminal" } },
    ]);
  });

  it("rejects with DevOne's error, and when DevOne goes away", async () => {
    const sent: FrameRequestMessage[] = [];
    setEmbeddedHostSender((message) => sent.push(message));
    const opening = embeddedEditorBridge.openTarget({ editorId: "zed", workspacePath: "/tmp" });
    expect(sent[0]!.params).toEqual({ editorId: "zed", workspacePath: "/tmp" });
    respond(sent[0]!.id, false, null, "That app isn’t installed.");
    await expect(opening).rejects.toThrow("That app isn’t installed.");

    useEmbeddedHost
      .getState()
      .setCapabilities({ serverId: "s", editors: true, pickDirectory: true });
    const picking = embeddedPickDirectory();
    setEmbeddedHostSender(null);
    await expect(picking).rejects.toThrow("no longer connected");
    expect(useEmbeddedHost.getState().capabilities).toBeNull();
  });

  it("fails at once without DevOne", async () => {
    await expect(embeddedPickDirectory()).rejects.toThrow("not connected");
  });
});
