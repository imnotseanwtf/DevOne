'use client';

import { useRouter } from 'next/navigation';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useT } from '@/i18n/client';

export function SettingsDialog({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const t = useT();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
    >
      {/* One height for every section, so the window doesn't jump between them. */}
      <DialogContent className='flex h-[85dvh] flex-col px-0 sm:max-w-5xl'>
        <DialogTitle className='px-4 pr-10 text-xl'>{t('nav.settings')}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
