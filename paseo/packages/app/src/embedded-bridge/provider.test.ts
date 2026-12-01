import { describe, expect, it } from "vitest";
import { activeChatKey } from "./routes";

const focused = (serverId: string) => (serverId === "srv_1" ? "agent_2" : null);

describe("activeChatKey", () => {
  it("reads agent routes", () => {
    expect(activeChatKey("/h/srv_1/agent/agent_1", focused)).toBe("srv_1:agent_1");
    expect(activeChatKey("/h/srv_1/agent/agent_1/foo", focused)).toBe("srv_1:agent_1");
    expect(
      activeChatKey(`/h/${encodeURIComponent("a b")}/agent/${encodeURIComponent("c:d")}`, focused),
    ).toBe("a b:c:d");
  });
  it("uses the focused chat inside a workspace", () => {
    expect(activeChatKey("/h/srv_1/workspace/ws_1", focused)).toBe("srv_1:agent_2");
    expect(activeChatKey("/h/srv_2/workspace/ws_1", focused)).toBeNull();
  });
  it("null elsewhere", () => {
    expect(activeChatKey("/new", focused)).toBeNull();
    expect(activeChatKey("/schedules", focused)).toBeNull();
    expect(activeChatKey("/", focused)).toBeNull();
  });
});
