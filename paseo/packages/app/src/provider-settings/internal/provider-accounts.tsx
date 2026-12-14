import * as Clipboard from "expo-clipboard";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { SettingsCard, SettingsRow, SettingsSection } from "@/components/settings";
import { Button } from "@/components/ui/button";
import { useToast } from "@/contexts/toast-api-context";
import { useDaemonConfig } from "@/hooks/use-daemon-config";
import { useProvidersSnapshot } from "@/hooks/use-providers-snapshot";
import { buildAccountPatch, readAccountBase, readAccountSignIn } from "./accounts";
import type { ProviderEntry } from "./provider-config";

/**
 * Another login for the same provider, for when one account reaches its limit. An added account is
 * its own provider; its page shows how to sign in to it.
 */
export function ProviderAccounts({ serverId, entry }: { serverId: string; entry: ProviderEntry }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { config, patchConfig } = useDaemonConfig(serverId);
  const { entries, refresh } = useProvidersSnapshot(serverId);
  const [adding, setAdding] = useState(false);
  const addingRef = useRef(false);
  const providers = config?.providers;
  const base = readAccountBase(entry.provider, providers);
  const signIn = readAccountSignIn(entry.provider, providers);

  const add = useCallback(() => {
    if (!base || addingRef.current) return;
    addingRef.current = true;
    setAdding(true);
    const baseLabel = entries?.find((candidate) => candidate.provider === base)?.label ?? base;
    const taken = new Set([
      ...Object.keys(providers ?? {}),
      ...(entries?.map((candidate) => candidate.provider) ?? []),
    ]);
    const account = buildAccountPatch(base, baseLabel, taken);
    void patchConfig(account.patch)
      .then(() => refresh([account.id]))
      .then(() => {
        toast.show(t("settings.providers.accounts.added", { name: account.label }), {
          variant: "success",
        });
        return undefined;
      })
      .catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : String(error));
      })
      .finally(() => {
        addingRef.current = false;
        setAdding(false);
      });
  }, [base, entries, patchConfig, providers, refresh, t, toast]);

  if (!base) return null;
  return (
    <SettingsSection title={t("settings.providers.accounts.title")}>
      <SettingsCard>
        {signIn ? <SignInRow command={signIn.command} thenLogin={signIn.thenLogin} /> : null}
        <SettingsRow
          label={t("settings.providers.accounts.add")}
          hint={t("settings.providers.accounts.addHint")}
        >
          <Button variant="outline" onPress={add} loading={adding} testID="provider-add-account">
            {adding
              ? t("settings.providers.accounts.adding")
              : t("settings.providers.accounts.addButton")}
          </Button>
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  );
}

function SignInRow({ command, thenLogin }: { command: string; thenLogin: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const copy = useCallback(() => {
    void Clipboard.setStringAsync(command)
      .then(() => toast.show(t("settings.providers.accounts.copied"), { variant: "success" }))
      .catch((error: unknown) => {
        toast.error(error instanceof Error ? error.message : String(error));
      });
  }, [command, t, toast]);
  return (
    <View>
      <SettingsRow
        label={t("settings.providers.accounts.signIn")}
        hint={t("settings.providers.accounts.signInHint")}
      >
        <Button variant="outline" onPress={copy} testID="provider-account-copy">
          {t("settings.providers.accounts.copy")}
        </Button>
      </SettingsRow>
      <View style={styles.signIn}>
        <Text style={styles.command} selectable testID="provider-account-command">
          {command}
        </Text>
        {thenLogin ? (
          <Text style={styles.text}>{t("settings.providers.accounts.thenLogin")}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  signIn: {
    gap: theme.spacing[1],
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[3],
  },
  text: {
    color: theme.colors.foregroundMuted,
    fontSize: theme.fontSize.sm,
  },
  command: {
    color: theme.colors.foreground,
    fontFamily: theme.fontFamily.mono,
    fontSize: theme.fontSize.sm,
  },
}));
