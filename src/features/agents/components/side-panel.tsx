'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { useAgentFrame } from '@/features/agents/components/agent-frame-provider';
import {
  PANEL_FRAME_NAME,
  clampPanelWidth,
  tabTitle,
  type PanelTab
} from '@/features/agents/side-panel';
import type { ProjectPage } from '@/hooks/use-project-pages';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';

const KEYBOARD_STEP = 32;
/** How often the active tab is checked for in-page navigation (DevOne pages route client-side). */
const TRACK_EVERY_MS = 1000;

/**
 * DevOne pages in tabs beside the chat. Each tab is a frame on this origin named
 * {@link PANEL_FRAME_NAME}, which DevOne's own layout sees and renders without its sidebar.
 * Inactive tabs stay loaded, so switching back keeps their scroll and state.
 */
export function AgentSidePanel({
  pages,
  containerWidth
}: {
  pages: ProjectPage[];
  containerWidth: number;
}) {
  const t = useT();
  const router = useRouter();
  const { panel } = useAgentFrame();
  const { tabs, activeId } = panel.state;
  const active = tabs.find((tab) => tab.id === activeId) ?? null;
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const width = clampPanelWidth(dragWidth ?? panel.state.width, containerWidth);
  const frames = useRef(new Map<string, HTMLIFrameElement>());

  const track = useCallback(
    (tab: PanelTab) => {
      const frame = frames.current.get(tab.id);
      try {
        const location = frame?.contentWindow?.location;
        if (!location || location.href === 'about:blank') return;
        panel.update(tab.id, {
          href: `${location.pathname}${location.search}${location.hash}`,
          title: tabTitle(frame.contentDocument?.title ?? '')
        });
      } catch {
        // A link that left DevOne: its page can't be read, and the tab keeps its last address.
      }
    },
    [panel]
  );

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => track(active), TRACK_EVERY_MS);
    return () => clearInterval(timer);
  }, [active, track]);

  function startResize(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const right = handle.parentElement?.getBoundingClientRect().right ?? window.innerWidth;
    const move = (e: PointerEvent) => setDragWidth(right - e.clientX);
    const end = (e: PointerEvent) => {
      handle.releasePointerCapture(e.pointerId);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      setDragWidth((last) => {
        if (last !== null) panel.setWidth(clampPanelWidth(last, containerWidth));
        return null;
      });
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  function resizeWithKeys(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? KEYBOARD_STEP * 4 : KEYBOARD_STEP;
    // The panel is on the right: moving the divider left makes it wider.
    const change = { ArrowLeft: step, ArrowRight: -step }[event.key];
    if (change === undefined) return;
    event.preventDefault();
    panel.setWidth(clampPanelWidth(width + change, containerWidth));
  }

  function openFullPage() {
    if (!active) return;
    track(active);
    const href = active.href;
    panel.close(active.id);
    router.push(href);
  }

  if (!panel.state.open || tabs.length === 0) return null;

  return (
    <>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a focusable splitter */}
      <div
        role='separator'
        aria-orientation='vertical'
        aria-label={t('agents.panel.resize')}
        aria-valuenow={width}
        aria-valuemin={0}
        aria-valuemax={containerWidth}
        tabIndex={0}
        onPointerDown={startResize}
        onKeyDown={resizeWithKeys}
        className='group/splitter relative z-10 -mx-1 w-2 shrink-0 cursor-col-resize touch-none outline-none'
      >
        <span
          className={cn(
            'bg-border absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-colors',
            'group-hover/splitter:bg-primary/60 group-focus-visible/splitter:bg-primary',
            dragWidth !== null && 'bg-primary'
          )}
        />
      </div>
      <section
        aria-label={t('agents.panel.label')}
        className='bg-background flex min-w-0 shrink-0 flex-col'
        style={{ width }}
      >
        <div className='flex h-9 shrink-0 items-center gap-1 border-b pr-1 pl-1.5'>
          <div
            role='tablist'
            aria-label={t('agents.panel.label')}
            className='no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto'
          >
            {tabs.map((tab) => (
              <PanelTabButton
                key={tab.id}
                tab={tab}
                selected={tab.id === activeId}
                icon={pageFor(pages, tab.href)?.icon}
                fallbackTitle={pageFor(pages, tab.href)?.title}
              />
            ))}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant='ghost'
                  size='icon'
                  className='text-muted-foreground size-7 shrink-0'
                  aria-label={t('agents.panel.add')}
                  title={t('agents.panel.add')}
                />
              }
            >
              <Icons.add aria-hidden='true' />
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-48'>
              {pages.map((page) => {
                const Icon = page.icon ? Icons[page.icon] : Icons.logo;
                return (
                  <DropdownMenuItem key={page.url} onClick={() => panel.open(page.href)}>
                    <Icon aria-hidden='true' />
                    {page.title}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant='ghost'
            size='icon'
            className='text-muted-foreground size-7 shrink-0'
            aria-label={t('agents.panel.openFull')}
            title={t('agents.panel.openFull')}
            onClick={openFullPage}
          >
            <Icons.maximize aria-hidden='true' />
          </Button>
          <Button
            variant='ghost'
            size='icon'
            className='text-muted-foreground size-7 shrink-0'
            aria-label={t('agents.panel.hide')}
            title={t('agents.panel.hide')}
            onClick={panel.hide}
          >
            <Icons.panelRight aria-hidden='true' />
          </Button>
        </div>
        <div className='relative min-h-0 flex-1'>
          {tabs.map((tab) => (
            <PanelFrame
              key={tab.id}
              tab={tab}
              active={tab.id === activeId}
              resizing={dragWidth !== null}
              onFrame={(frame) => {
                if (frame) frames.current.set(tab.id, frame);
                else frames.current.delete(tab.id);
              }}
              onLoad={() => track(tab)}
            />
          ))}
        </div>
      </section>
    </>
  );
}

function PanelTabButton({
  tab,
  selected,
  icon,
  fallbackTitle
}: {
  tab: PanelTab;
  selected: boolean;
  icon: ProjectPage['icon'];
  fallbackTitle: string | undefined;
}) {
  const t = useT();
  const { panel } = useAgentFrame();
  const Icon = icon ? Icons[icon] : Icons.page;
  const title = tab.title || fallbackTitle || t('agents.panel.loading');
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected]);

  return (
    <div
      ref={ref}
      className={cn(
        'group/tab flex h-7 max-w-44 shrink-0 items-center rounded-md text-[12.5px] transition-colors',
        selected
          ? 'bg-accent text-foreground'
          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
      )}
    >
      <button
        type='button'
        role='tab'
        aria-selected={selected}
        onClick={() => panel.activate(tab.id)}
        onAuxClick={(event) => {
          if (event.button === 1) panel.close(tab.id);
        }}
        title={title}
        className='focus-visible:ring-ring flex min-w-0 items-center gap-1.5 rounded-md py-1 pr-1 pl-2 outline-none focus-visible:ring-2'
      >
        <Icon aria-hidden='true' className='size-3.5 shrink-0' />
        <span className='truncate'>{title}</span>
      </button>
      <button
        type='button'
        aria-label={t('agents.panel.closeTab', { title })}
        title={t('agents.panel.closeTab', { title })}
        onClick={() => panel.close(tab.id)}
        className={cn(
          'focus-visible:ring-ring mr-1 flex size-5 shrink-0 items-center justify-center rounded outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:opacity-100 dark:hover:bg-white/10',
          selected ? 'opacity-100' : 'opacity-0 group-hover/tab:opacity-100'
        )}
      >
        <Icons.close aria-hidden='true' className='size-3' />
      </button>
    </div>
  );
}

function PanelFrame({
  tab,
  active,
  resizing,
  onFrame,
  onLoad
}: {
  tab: PanelTab;
  active: boolean;
  resizing: boolean;
  onFrame: (frame: HTMLIFrameElement | null) => void;
  onLoad: () => void;
}) {
  const t = useT();
  // The frame keeps the address it was opened with: following its later address would reload it.
  const [src] = useState(tab.href);
  return (
    // A DevOne page on the same origin; its title is the page's once loaded.
    // oxlint-disable-next-line jsx-a11y/iframe-has-title, react/iframe-missing-sandbox
    <iframe
      ref={onFrame}
      name={PANEL_FRAME_NAME}
      src={src}
      title={tab.title || t('agents.panel.loading')}
      onLoad={onLoad}
      className={cn(
        'absolute inset-0 block h-full w-full border-0',
        !active && 'invisible',
        resizing && 'pointer-events-none'
      )}
      inert={!active}
    />
  );
}

/** The sidebar page a tab shows, for its icon and a title before the page loads. */
function pageFor(pages: ProjectPage[], href: string): ProjectPage | undefined {
  const path = href.split(/[?#]/)[0];
  let best: ProjectPage | undefined;
  for (const page of pages) {
    const matches = path === page.href || path.startsWith(`${page.href}/`);
    if (matches && page.href.length > (best?.href.length ?? -1)) best = page;
  }
  return best;
}
