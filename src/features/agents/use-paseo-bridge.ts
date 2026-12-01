'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  helloMessage,
  openMessage,
  parseFrameMessage,
  type PaseoChat,
  type PaseoOpenTarget
} from '@/features/agents/bridge';

export interface PaseoBridge {
  /** Whether the frame has sent us a valid `state` message. */
  listed: boolean;
  /** No valid `state` arrived in time (an older Paseo, or a web page without the bridge). */
  listTimedOut: boolean;
  /** Whether Paseo reports it is connected to a computer. */
  connected: boolean;
  chats: PaseoChat[];
  /** Chat key currently open in Paseo. */
  activeKey: string | null;
  open: (target: PaseoOpenTarget) => void;
}

const HELLO_EVERY_MS = 1000;
const GIVE_UP_AFTER_MS = 15000;

export const NO_CHATS = {
  listed: false,
  listTimedOut: false,
  connected: false,
  chats: [] as PaseoChat[],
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
    const onLoad = () => {
      answered = false;
      hello();
    };
    const onMessage = (event: MessageEvent) => {
      const message = parseFrameMessage(event, { origin, source: frame.contentWindow });
      if (!message) return;
      answered = true;
      const { connected, chats, activeKey } = message;
      setState({ listed: true, listTimedOut: false, connected, chats, activeKey });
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

  return { ...state, open };
}
