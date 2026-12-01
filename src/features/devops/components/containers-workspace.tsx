'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Icons } from '@/components/icons';
import { listContainersAction } from '@/features/devops/actions';
import { ContainersTable } from '@/features/devops/components/containers-table';
import { useT } from '@/i18n/client';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

interface HostSummary {
  id: string;
  name: string;
  address: string;
}

interface ContainersWorkspaceProps {
  projectId: string;
  hosts: HostSummary[];
  policy: {
    allowed: boolean;
    access: 'DISABLED' | 'OWNERS' | 'MEMBERS';
    isOwner: boolean;
  };
}

const LOCAL = 'local';

export function ContainersWorkspace({ projectId, hosts, policy }: ContainersWorkspaceProps) {
  const t = useT();
  const [source, setSource] = useState<string>(policy.isOwner ? LOCAL : (hosts[0]?.id ?? ''));

  const sourceName =
    source === LOCAL
      ? t('devops.containers.local')
      : (hosts.find((h) => h.id === source)?.name ?? '');

  const containers = useQuery({
    queryKey: ['devops', 'containers', projectId, source],
    queryFn: async () => {
      const result = await listContainersAction({ projectId, source });
      if (!result.ok) throw new Error(result.error);
      return result.containers;
    },
    enabled: policy.allowed && source !== '',
    retry: false,
    refetchInterval: 5000
  });

  if (!policy.allowed) {
    return (
      <Card>
        <CardContent className='flex flex-wrap items-center gap-3 py-6 text-sm'>
          <Icons.lock className='text-muted-foreground size-4' />
          {policy.access === 'DISABLED'
            ? t('devops.terminal.disabled')
            : t('devops.terminal.ownersOnly')}
          {policy.isOwner && (
            <Link
              href={`/settings?section=project&project=${projectId}&tab=devops`}
              scroll={false}
              prefetch={false}
              className='underline underline-offset-4'
            >
              {t('devops.terminal.changeInSettings')}
            </Link>
          )}
        </CardContent>
      </Card>
    );
  }

  const running = containers.data?.filter((entry) => entry.state === 'running').length ?? 0;

  return (
    <div className='grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]'>
      <Card className='h-fit'>
        <CardHeader>
          <CardTitle className='text-base'>{t('devops.containers.servers')}</CardTitle>
        </CardHeader>
        <CardContent className='space-y-1'>
          {policy.isOwner && (
            <Button
              variant='ghost'
              className={cn(
                'h-auto w-full justify-start px-2 py-1.5 text-left',
                source === LOCAL && 'bg-muted'
              )}
              aria-pressed={source === LOCAL}
              onClick={() => setSource(LOCAL)}
              title={t('devops.containers.localHint')}
            >
              <Icons.product />
              <span className='min-w-0 text-sm font-medium'>{t('devops.containers.local')}</span>
            </Button>
          )}
          {hosts.map((host) => (
            <Button
              key={host.id}
              variant='ghost'
              className={cn(
                'h-auto w-full justify-start px-2 py-1.5 text-left',
                source === host.id && 'bg-muted'
              )}
              aria-pressed={source === host.id}
              onClick={() => setSource(host.id)}
            >
              <Icons.server />
              <span className='min-w-0'>
                <span className='block truncate text-sm font-medium'>{host.name}</span>
                <span className='text-muted-foreground block truncate text-xs'>{host.address}</span>
              </span>
            </Button>
          ))}
          {hosts.length === 0 && (
            <p className='text-muted-foreground px-2 pt-2 text-sm'>
              {t('devops.containers.noServers')}
            </p>
          )}
        </CardContent>
      </Card>

      <Card className='min-w-0'>
        <CardHeader className='flex flex-row items-center justify-between gap-3'>
          <CardTitle className='text-base'>
            {sourceName || t('devops.containers.selectSource')}
            {containers.data && (
              <span className='text-muted-foreground ml-3 text-xs font-normal'>
                {t('devops.containers.count', {
                  running: String(running),
                  total: String(containers.data.length)
                })}
              </span>
            )}
          </CardTitle>
          {containers.data && !containers.isError && (
            <span className='text-muted-foreground flex items-center gap-2 text-xs'>
              <span className='size-2 animate-pulse rounded-full bg-emerald-500' />
              {t('devops.containers.liveList')}
            </span>
          )}
        </CardHeader>
        <CardContent>
          {source === '' ? (
            <p className='text-muted-foreground text-sm'>{t('devops.containers.selectSource')}</p>
          ) : containers.isPending ? (
            <TableSkeleton />
          ) : containers.isError ? (
            <p role='alert' className='text-destructive text-sm'>
              {containers.error.message}
            </p>
          ) : containers.data.length === 0 ? (
            <p className='text-muted-foreground text-sm'>
              {t('devops.containers.empty', { source: sourceName })}
            </p>
          ) : (
            <ContainersTable projectId={projectId} source={source} containers={containers.data} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Rows the size of real ones, so the page doesn't jump when the list arrives (a server can take a second or two to answer). */
function TableSkeleton() {
  return (
    <div className='space-y-3' aria-busy='true'>
      <div className='flex items-center gap-3'>
        <Skeleton className='h-9 w-64' />
        <Skeleton className='h-5 w-28' />
      </div>
      <div className='divide-border divide-y'>
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className='flex items-center gap-4 py-3'>
            <Skeleton className='size-4' />
            <div className='w-56 space-y-1.5'>
              <Skeleton className='h-4 w-40' />
              <Skeleton className='h-3 w-24' />
            </div>
            <Skeleton className='h-4 w-52' />
            <div className='space-y-1.5'>
              <Skeleton className='h-5 w-16 rounded-full' />
              <Skeleton className='h-3 w-24' />
            </div>
            <Skeleton className='ml-auto h-6 w-24' />
          </div>
        ))}
      </div>
    </div>
  );
}
