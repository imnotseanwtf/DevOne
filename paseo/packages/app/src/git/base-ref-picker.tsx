// DevOne: pick the branch Changes compares against ("vs main"), searchable like the branch
// switcher. The daemon already diffs against any base ref from the merge base, as for a pull
// request; this only chooses the ref. See paseo/UPSTREAM.md.
import { useCallback, useMemo, useRef, useState, type ReactElement } from "react";
import { View } from "react-native";
import { StyleSheet } from "react-native-unistyles";
import { Combobox, ComboboxItem, type ComboboxProps } from "@/components/ui/combobox";
import { ToolbarLabelSelectTrigger } from "@/components/ui/toolbar-label-trigger";
import { useHostRuntimeClient, useHostRuntimeIsConnected } from "@/runtime/host-runtime";
import { useFetchQuery } from "@/data/query";
import { useWorkingDiffBaseRef } from "@/git/working-diff-comparison";

const DEFAULT_OPTION = "\u0000default";
const BRANCH_LIMIT = 200;

function branchLabel(ref: string): string {
  const trimmed = ref.replace(/^refs\/(heads|remotes)\//, "").trim();
  return trimmed.startsWith("origin/") ? trimmed.slice("origin/".length) : trimmed;
}

export interface BaseRefPickerProps {
  serverId: string;
  workspaceId?: string | null;
  cwd: string;
  /** The checkout's own base, used until another branch is picked. */
  defaultBaseRef: string | null;
  currentBranch: string | null;
}

export function BaseRefPicker({
  serverId,
  workspaceId,
  cwd,
  defaultBaseRef,
  currentBranch,
}: BaseRefPickerProps): ReactElement {
  const anchorRef = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const client = useHostRuntimeClient(serverId);
  const isConnected = useHostRuntimeIsConnected(serverId);
  const { baseRef, selectBaseRef } = useWorkingDiffBaseRef({ serverId, workspaceId, cwd });

  const branches = useFetchQuery({
    queryKey: ["baseRefBranches", serverId, cwd],
    queryFn: async (): Promise<string[]> => {
      if (!client) throw new Error("Not connected");
      const payload = await client.getBranchSuggestions({ cwd, limit: BRANCH_LIMIT });
      if (payload.error) throw new Error(payload.error);
      return payload.branches ?? [];
    },
    enabled: open && Boolean(client) && isConnected,
    dataShape: "list",
    retry: false,
    staleTimeMs: 15_000,
  });

  const defaultLabel = defaultBaseRef ? branchLabel(defaultBaseRef) : "base";
  const options = useMemo(() => {
    const names = (branches.data ?? []).filter((name) => name !== currentBranch);
    return [
      { id: DEFAULT_OPTION, label: defaultLabel, description: "Default" },
      ...names
        .filter((name) => branchLabel(name) !== defaultLabel)
        .map((name) => ({ id: name, label: name })),
    ];
  }, [branches.data, currentBranch, defaultLabel]);

  const handleSelect = useCallback(
    (id: string) => {
      setOpen(false);
      selectBaseRef(id === DEFAULT_OPTION ? null : id);
    },
    [selectBaseRef],
  );
  const handleOpen = useCallback(() => setOpen(true), []);
  const renderOption = useCallback<NonNullable<ComboboxProps["renderOption"]>>(
    ({ option, selected, active, onPress }) => (
      <ComboboxItem
        label={option.label}
        description={option.description}
        selected={selected}
        active={active}
        onPress={onPress}
      />
    ),
    [],
  );

  let emptyText = "No other branches";
  if (branches.isLoading) emptyText = "Loading…";
  else if (branches.isError) emptyText = "Branches can’t be listed";
  const label = `vs ${baseRef ? branchLabel(baseRef) : defaultLabel}`;

  return (
    <View ref={anchorRef} collapsable={false} style={styles.anchor}>
      <ToolbarLabelSelectTrigger
        testID="changes-base-ref-trigger"
        label={label}
        open={open}
        disabled={!isConnected}
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={`Compare against ${label.slice(3)}`}
      />
      <Combobox
        options={options}
        value={baseRef ?? DEFAULT_OPTION}
        onSelect={handleSelect}
        searchable
        placeholder="Compare against"
        searchPlaceholder="Search branches"
        emptyText={emptyText}
        title="Compare against"
        open={open}
        onOpenChange={setOpen}
        anchorRef={anchorRef}
        desktopPlacement="bottom-start"
        desktopPreventInitialFlash
        desktopMinWidth={280}
        renderOption={renderOption}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: { flexShrink: 1, minWidth: 0 },
});
