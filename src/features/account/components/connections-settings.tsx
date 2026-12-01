'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { GithubTokenLink } from '@/features/git/components/github-token-link';
import { Icons } from '@/components/icons';
import {
  clearConnectionTokenAction,
  connectAccountAction,
  removeConnectionAction
} from '@/features/account/actions';
import type { AccountConnection } from '@/features/account/service';
import { useAppForm } from '@/lib/form';
import { useT } from '@/i18n/client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

type ConnectionSummary = Pick<
  AccountConnection,
  | 'id'
  | 'provider'
  | 'providerUserId'
  | 'providerUsername'
  | 'baseUrl'
  | 'kind'
  | 'repositoryCount'
  | 'isSignIn'
  | 'hasToken'
  | 'canRemoveToken'
>;

type TokenDialog = { mode: 'add' } | { mode: 'replace'; connection: ConnectionSummary } | null;

const accountLabel = (c: ConnectionSummary) =>
  `${c.providerUsername ? '@' + c.providerUsername : '#' + c.providerUserId} · ${hostOf(c.baseUrl)}`;

const hostOf = (baseUrl: string) => {
  try {
    return new URL(baseUrl).host;
  } catch {
    return baseUrl;
  }
};

export function ConnectionsSettings({
  connections,
  promptForToken,
  clerkOnly
}: {
  connections: ConnectionSummary[];
  promptForToken?: boolean;
  clerkOnly?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [dialog, setDialog] = useState<TokenDialog>(
    promptForToken && !connections.some((c) => c.hasToken) ? { mode: 'add' } : null
  );
  const [removing, setRemoving] = useState<ConnectionSummary | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('account.tabs.connections')}</CardTitle>
        <CardDescription>{t('account.connections.description')}</CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        {connections.length === 0 ? (
          <p className='text-muted-foreground text-sm'>{t('account.connections.empty')}</p>
        ) : (
          <ul className='divide-border divide-y rounded-md border'>
            {connections.map((connection) => (
              <li key={connection.id} className='flex flex-wrap items-center gap-3 p-3'>
                {connection.provider === 'GITHUB' ? (
                  <Icons.github className='size-5' />
                ) : (
                  <Icons.gitlab className='size-5' />
                )}
                <div className='min-w-0 flex-1'>
                  <p className='flex flex-wrap items-center gap-2 text-sm font-medium'>
                    {accountLabel(connection)}
                    {connection.isSignIn && !clerkOnly && (
                      <Badge variant='secondary'>{t('account.connections.signInAccount')}</Badge>
                    )}
                  </p>
                  <p className='text-muted-foreground text-xs'>
                    {!connection.hasToken
                      ? t('account.connections.noToken')
                      : connection.kind === 'oauth'
                        ? `${t('account.connections.oauth')} · ${t('account.connections.expires')}`
                        : t('account.connections.token')}{' '}
                    · {t('account.connections.repositories', { count: connection.repositoryCount })}
                  </p>
                </div>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setDialog({ mode: 'replace', connection })}
                >
                  {t(
                    connection.hasToken
                      ? 'account.connections.replaceToken'
                      : 'account.connections.pasteToken'
                  )}
                </Button>
                {connection.hasToken ? (
                  <Button
                    variant='ghost'
                    size='sm'
                    disabled={!connection.canRemoveToken || pending}
                    title={
                      !connection.canRemoveToken ? t('account.connections.cannotRemove') : undefined
                    }
                    onClick={() => setRemoving(connection)}
                  >
                    {t('account.connections.removeToken')}
                  </Button>
                ) : (
                  !connection.isSignIn && (
                    <Button
                      variant='ghost'
                      size='sm'
                      disabled={pending}
                      onClick={() => setRemoving(connection)}
                    >
                      {t('account.connections.deleteConnection')}
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
        <Button variant='outline' onClick={() => setDialog({ mode: 'add' })}>
          <Icons.add /> {t('account.connections.add')}
        </Button>
      </CardContent>

      {dialog && (
        <TokenDialogForm
          dialog={dialog}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setDialog(null);
            toast.success(message);
            router.refresh();
          }}
        />
      )}

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t(
                removing?.hasToken
                  ? 'account.connections.removeTokenTitle'
                  : 'account.connections.removeTitle'
              )}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                removing?.hasToken
                  ? 'account.connections.removeTokenDescription'
                  : 'account.connections.removeDescription',
                {
                  count: removing?.repositoryCount ?? 0
                }
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant='destructive'
              disabled={pending}
              onClick={() => {
                const connection = removing;
                setRemoving(null);
                if (!connection) return;
                startTransition(async () => {
                  const action = connection.hasToken
                    ? clearConnectionTokenAction
                    : removeConnectionAction;
                  const result = await action({ connectionId: connection.id });
                  if (!result.ok) toast.error(result.error);
                  else router.refresh();
                });
              }}
            >
              {t(
                removing?.hasToken
                  ? 'account.connections.removeToken'
                  : 'account.connections.deleteConnection'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function TokenDialogForm({
  dialog,
  onClose,
  onDone
}: {
  dialog: NonNullable<TokenDialog>;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useT();
  const replacing = dialog.mode === 'replace' ? dialog.connection : null;
  const [error, setError] = useState<string>();
  const form = useAppForm({
    defaultValues: {
      provider: (replacing?.provider === 'GITLAB' ? 'gitlab' : 'github') as 'github' | 'gitlab',
      gitlabBaseUrl: replacing?.provider === 'GITLAB' ? replacing.baseUrl : 'https://gitlab.com',
      token: ''
    },
    onSubmit: async ({ value }) => {
      setError(undefined);
      const result = await connectAccountAction({ ...value, connectionId: replacing?.id });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      form.reset();
      onDone(
        result.replaced
          ? t('account.connections.replaced')
          : t('account.connections.connected', { username: result.username })
      );
    }
  });
  function close() {
    form.reset();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className='sm:max-w-md'>
        <form
          className='flex flex-col gap-4'
          autoComplete='off'
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {replacing
                ? t(
                    replacing.hasToken
                      ? 'account.connections.replaceTitle'
                      : 'account.connections.pasteTitle',
                    { host: accountLabel(replacing) }
                  )
                : t('account.connections.addTitle')}
            </DialogTitle>
            <DialogDescription>
              {replacing
                ? `${t('account.connections.replaceHint')} ${t('account.connections.tokenHint')}`
                : t('account.connections.tokenHint')}
            </DialogDescription>
          </DialogHeader>
          <form.AppForm>
            {!replacing && (
              <>
                <form.AppField
                  name='provider'
                  children={(field) => (
                    <field.SelectField
                      label={t('account.connections.provider')}
                      options={[
                        { value: 'github', label: 'GitHub' },
                        { value: 'gitlab', label: 'GitLab' }
                      ]}
                    />
                  )}
                />
                <form.Subscribe selector={(state) => state.values.provider}>
                  {(provider) =>
                    provider === 'gitlab' && (
                      <form.AppField
                        name='gitlabBaseUrl'
                        children={(field) => (
                          <field.TextField label={t('account.connections.gitlabUrl')} />
                        )}
                      />
                    )
                  }
                </form.Subscribe>
              </>
            )}
            <form.Subscribe selector={(state) => state.values.provider}>
              {(provider) => provider === 'github' && <GithubTokenLink />}
            </form.Subscribe>
            <form.AppField
              name='token'
              children={(field) => (
                <field.TextField
                  label={t('account.connections.accessToken')}
                  type='password'
                  required
                  maxLength={2048}
                  autoComplete='off'
                  spellCheck={false}
                />
              )}
            />
            {error && (
              <p role='alert' className='text-destructive text-sm'>
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type='button' variant='outline' onClick={close}>
                {t('common.cancel')}
              </Button>
              <form.SubmitButton>{t('common.save')}</form.SubmitButton>
            </DialogFooter>
          </form.AppForm>
        </form>
      </DialogContent>
    </Dialog>
  );
}
