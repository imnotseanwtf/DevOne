'use client';

import { useCallback, useEffect, useState } from 'react';
import { readAppearance } from '@/features/agents/appearance';
import {
  appearanceMessage,
  helloMessage,
  archiveMessage,
  openMessage,
  parseFrameMessage,
  parseFrameRequest,
  type PaseoChat,
  type PaseoOpenTarget,
  type PaseoUsage
} from '@/features/agents/bridge';
import { answerRequest, sendCapabilities } from '@/features/agents/paseo-host';

export interface PaseoBridge {
  /** Whether the frame has sent us a valid `state` message. */
  listed: boolean;
  /** No valid `state` arrived in time (an older Paseo, or a web page without the bridge). */
  listTimedOut: boolean;
  /** Whether Paseo reports it is connected to a computer. */
  connected: boolean;
  chats: PaseoChat[];
  /** Each agent login's limits; null when Paseo doesn't report usage. */
  usage: PaseoUsage[] | null;
  /** Chat key currently open in Paseo. */
  activeKey: string | null;
  open: (target: PaseoOpenTarget) => void;
  /** Archive the chat with this key in Paseo. */
  archive: (key: string) => void;
}

// Short, so Paseo takes on DevOne's look soon after it starts.
const HELLO_EVERY_MS = 200;
const GIVE_UP_AFTER_MS = 15000;

export const NO_CHATS = {
  listed: false,
  listTimedOut: false,
  connected: false,
  chats: [] as PaseoChat[],
  usage: null as PaseoUsage[] | null,
  activeKey: null as string | null
};

/**
 * The DevOne side of the postMessage bridge. DevOne never receives Paseo's password; only
 * shape-checked `state` messages from the frame's own origin, coming from the frame itself.
 */
export function usePaseoBridge(
  frame: HTMLIFrameElement | null,
  frameSrc: string | null
): PaseoBridge {
  const [state, setState] = useState(NO_CHATS);
  const origin = frameSrc ? new URL(frameSrc).origin : null;

  useEffect(() => {
    setState(NO_CHATS);
    if (!frame || !origin) return;
    let answered = false;
    // Paseo starts listening some time after the frame's load event, and forgets us when it
    // reloads: keep saying hello until it answers, and again after every load.
    const hello = () => frame.contentWindow?.postMessage(helloMessage(), origin);
    // Paseo uses DevOne's colours and fonts. Sent when it first answers (it forgets them on a
    // reload) and whenever DevOne's theme, light/dark or font changes.
    let sentAppearance = '';
    const sendAppearance = (force: boolean) => {
      const appearance = readAppearance();
      if (!appearance) return;
      const json = JSON.stringify(appearance);
      if (!force && json === sentAppearance) return;
      sentAppearance = json;
      frame.contentWindow?.postMessage(appearanceMessage(appearance), origin);
    };
    const themeChanged = new MutationObserver(() => {
      if (answered) sendAppearance(false);
    });
    const watched = { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] };
    themeChanged.observe(document.documentElement, watched);
    themeChanged.observe(document.body, watched);
    const onLoad = () => {
      answered = false;
      hello();
    };
    const post = (message: unknown) => frame.contentWindow?.postMessage(message, origin);
    const onMessage = (event: MessageEvent) => {
      const identity = { origin, source: frame.contentWindow };
      const request = parseFrameRequest(event, identity);
      if (request) {
        if (answered) void answerRequest(request, post);
        return;
      }
      const message = parseFrameMessage(event, identity);
      if (!message) return;
      if (!answered) {
        sendAppearance(true);
        // In the desktop app: Paseo's "Open in" editors and Add project's Browse button.
        void sendCapabilities(post);
      }
      answered = true;
      const { connected, chats, usage, activeKey } = message;
      setState({ listed: true, listTimedOut: false, connected, chats, usage, activeKey });
    };
    window.addEventListener('message', onMessage);
    frame.addEventListener('load', onLoad);
    const retry = setInterval(() => {
      if (!answered) hello();
    }, HELLO_EVERY_MS);
    const giveUp = setTimeout(
      () => setState((current) => ({ ...current, listTimedOut: !current.listed })),
      GIVE_UP_AFTER_MS
    );
    return () => {
      window.removeEventListener('message', onMessage);
      frame.removeEventListener('load', onLoad);
      themeChanged.disconnect();
      clearInterval(retry);
      clearTimeout(giveUp);
    };
  }, [frame, origin]);

  const open = useCallback(
    (target: PaseoOpenTarget) => {
      const message = openMessage(target);
      if (message && origin) frame?.contentWindow?.postMessage(message, origin);
    },
    [frame, origin]
  );

  const archive = useCallback(
    (key: string) => {
      const message = archiveMessage(key);
      if (message && origin) frame?.contentWindow?.postMessage(message, origin);
    },
    [frame, origin]
  );

  return { ...state, open, archive };
}
