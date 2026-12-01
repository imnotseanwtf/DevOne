import { AccountSettings } from './account-settings';
import { SettingsDialog } from './settings-dialog';

export default function SettingsDialogPage({
  searchParams
}: {
  searchParams: Parameters<typeof AccountSettings>[0]['searchParams'];
}) {
  return (
    <SettingsDialog>
      <AccountSettings searchParams={searchParams} modal />
    </SettingsDialog>
  );
}
