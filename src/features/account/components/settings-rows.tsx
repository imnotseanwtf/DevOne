import Link from 'next/link';
import { Icons } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';

/** One line of Settings: what it is on the left, what to do about it on the right. */
export function SettingsRow({
  label,
  detail,
  children
}: {
  label: React.ReactNode;
  detail?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className='flex min-h-14 items-center justify-between gap-3 border-t py-2 text-sm'>
      <span className='flex min-w-0 items-center gap-2'>
        {label}
        {detail !== undefined && <span className='text-muted-foreground'>· {detail}</span>}
      </span>
      {children}
    </div>
  );
}

// Inside Settings every link shares one path, which Next's preloading confuses.
export function SettingsRowLink({ query, children }: { query: string; children: React.ReactNode }) {
  return (
    <Link
      href={`/settings?${query}`}
      replace
      scroll={false}
      prefetch={false}
      className={buttonVariants({ variant: 'outline', size: 'sm' })}
    >
      {children}
    </Link>
  );
}

export function SettingsBack({ query, children }: { query: string; children: React.ReactNode }) {
  return (
    <Link
      href={`/settings?${query}`}
      replace
      scroll={false}
      prefetch={false}
      className='text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1 text-sm'
    >
      <Icons.chevronLeft aria-hidden='true' className='size-4' />
      {children}
    </Link>
  );
}
