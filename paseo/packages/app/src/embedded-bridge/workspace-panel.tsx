// DevOne: one header menu for the workspace, in the style of T3 Code's. Shown only when Paseo
// runs inside DevOne. Flat sections and no submenus: the header sits at the window's right edge,
// where a submenu flyout covered the menu it came from. The editor has its own Open button
// (WorkspaceOpenInEditorButton) and the branch its own picker (BranchSwitcher) beside this menu;
// Switch project opens a searchable list. See paseo/UPSTREAM.md.
import { useCallback, useMemo, useRef, useState, type ReactElement } from "react";
import { View } from "react-native";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import {
  ArrowLeftRight,
  FileDiff,
  FolderOpen,
  FolderPlus,
  History,
  LayoutList,
  Play,
  Plus,
  Square,
} from "lucide-react-native";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Combobox, ComboboxItem, type ComboboxProps } from "@/components/ui/combobox";
import { DiffStat } from "@/components/diff-stat";
import { GIT_ACTION_ICONS } from "@/git/action-icons";
import { actionsWithoutPrimary } from "@/git/policy";
import { useGitActionRunner, useGitActions } from "@/git/use-actions";
import { useHosts } from "@/runtime/host-runtime";
import { useSessionStore } from "@/stores/session-store";
import { navigateToWorkspace } from "@/stores/navigation-active-workspace-store";
import type { Theme } from "@/styles/theme";
import { router } from "expo-router";
import { buildOpenProjectRoute } from "@/utils/host-routes";
import type { WorkspaceScriptActions } from "@/screens/workspace/scripts/use-workspace-script-actions";
import type { GitAction } from "@/git/policy";
import { BranchSwitcher } from "@/components/branch-switcher";
import type { WorkspaceDescriptor } from "@/stores/session-store";
import type { WorkspaceFileLocation } from "@/workspace/file-open";
import { WorkspaceOpenInEditorButton } from "@/workspace/open-in-editor/button";

const muted = (theme: Theme) => ({ color: theme.colors.foregroundMuted });
const icon = (Icon: typeof Play) => {
  const Themed = withUnistyles(Icon);
  return <Themed size={14} uniProps={muted} />;
};
const LEADING = {
  script: icon(Plus),
  project: icon(FolderOpen),
  switchProject: icon(ArrowLeftRight),
  addProject: icon(FolderPlus),
  changes: icon(FileDiff),
  agents: icon(History),
  play: icon(Play),
  stop: icon(Square),
};
const ThemedLayoutList = withUnistyles(LayoutList);
const TRIGGER_ICON = <ThemedLayoutList size={16} uniProps={muted} />;

interface WorkspaceScriptItem {
  scriptName: string;
  lifecycle?: string | null;
}

export interface WorkspacePanelProps {
  serverId: string;
  workspaceId: string;
  cwd: string;
  projectId: string | null;
  isGitCheckout: boolean;
  diffStat: { additions: number; deletions: number } | null;
  scripts: readonly WorkspaceScriptItem[];
  scriptActions: WorkspaceScriptActions;
  canOpenPastAgents: boolean;
  onOpenPastAgents: () => void;
  onOpenChanges: () => void;
  onAddScript: () => void;
}

/** The header's right side inside DevOne: branch, Open in editor, and the workspace menu. */
export function EmbeddedWorkspaceHeader(
  props: Omit<WorkspacePanelProps, "projectId" | "diffStat" | "scripts"> & {
    workspace: WorkspaceDescriptor | null;
    branchName: string | null;
    activeFile: WorkspaceFileLocation | null;
    /** The folder Open uses: the chat's worktree when it moved to one. */
    openDirectory: string;
  },
): ReactElement {
  const { workspace, branchName, activeFile, openDirectory, ...panel } = props;
  const projectId = workspace?.projectId ?? null;
  return (
    <>
      <BranchSwitcher
        currentBranchName={branchName}
        serverId={panel.serverId}
        workspaceId={panel.workspaceId}
        workspaceDirectory={panel.cwd}
        isGitCheckout={panel.isGitCheckout}
        testID="devone-branch-switcher"
      />
      <WorkspaceOpenInEditorButton
        serverId={panel.serverId}
        cwd={openDirectory}
        projectId={projectId}
        activeFile={activeFile}
        hideLabels
      />
      <WorkspacePanel
        {...panel}
        projectId={projectId}
        diffStat={workspace?.diffStat ?? null}
        scripts={workspace?.scripts ?? []}
      />
    </>
  );
}

export function WorkspacePanel(props: WorkspacePanelProps): ReactElement {
  const { serverId, cwd, isGitCheckout, scripts, scriptActions } = props;
  const { onAddScript, diffStat } = props;
  const hosts = useHosts();
  // Named only when there is more than one computer to tell apart.
  const hostLabel =
    hosts.length > 1 ? (hosts.find((host) => host.serverId === serverId)?.label ?? null) : null;
  const { gitActions } = useGitActions({ serverId, cwd, icons: GIT_ACTION_ICONS });
  const projects = useProjectChoices(serverId, props.projectId);
  const gitList = useMemo(
    () =>
      (gitActions.primary ? [gitActions.primary] : []).concat(actionsWithoutPrimary(gitActions)),
    [gitActions],
  );
  const anchorRef = useRef<View>(null);
  const [pickingProject, setPickingProject] = useState(false);
  const openProjectPicker = useCallback(() => setPickingProject(true), []);

  const changesTrailing = useMemo(
    () =>
      diffStat ? <DiffStat additions={diffStat.additions} deletions={diffStat.deletions} /> : null,
    [diffStat],
  );
  const triggerStyle = useCallback(
    ({ hovered, pressed, open: isOpen }: { hovered: boolean; pressed: boolean; open: boolean }) => [
      styles.trigger,
      (hovered || pressed || isOpen) && styles.triggerActive,
    ],
    [],
  );
  const showGit = gitList.length > 0 || isGitCheckout;

  return (
    <View ref={anchorRef} collapsable={false}>
      <DropdownMenu>
        <DropdownMenuTrigger
          testID="devone-workspace-panel"
          accessibilityRole="button"
          accessibilityLabel="Workspace"
          style={triggerStyle}
        >
          {TRIGGER_ICON}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          width={260}
          scrollable
          testID="devone-workspace-panel-menu"
        >
          {hostLabel ? <DropdownMenuLabel>{hostLabel}</DropdownMenuLabel> : null}
          {showGit ? <DropdownMenuLabel>Git</DropdownMenuLabel> : null}
          {gitList.map((action) => (
            <GitItem key={action.id} action={action} />
          ))}
          {isGitCheckout ? (
            <DropdownMenuItem
              leading={LEADING.changes}
              trailing={changesTrailing}
              onSelect={props.onOpenChanges}
            >
              Changes
            </DropdownMenuItem>
          ) : null}
          {showGit ? <DropdownMenuSeparator /> : null}
          <DropdownMenuLabel>Scripts</DropdownMenuLabel>
          {scripts.map((script) => (
            <ScriptItem key={script.scriptName} script={script} actions={scriptActions} />
          ))}
          <DropdownMenuItem leading={LEADING.script} onSelect={onAddScript}>
            Add script
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Project</DropdownMenuLabel>
          {projects.length > 0 ? (
            <DropdownMenuItem leading={LEADING.switchProject} onSelect={openProjectPicker}>
              Switch project…
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem leading={LEADING.addProject} onSelect={openAddProject}>
            Add project…
          </DropdownMenuItem>
          <DropdownMenuItem
            leading={LEADING.agents}
            disabled={!props.canOpenPastAgents}
            onSelect={props.onOpenPastAgents}
          >
            Previous agents
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ProjectPicker
        serverId={serverId}
        projects={projects}
        open={pickingProject}
        onOpenChange={setPickingProject}
        anchorRef={anchorRef}
      />
    </View>
  );
}

const PROJECT_LEADING = LEADING.project;

/** Searchable, like the branch picker; opened from the menu and anchored to its button. */
function ProjectPicker({
  serverId,
  projects,
  open,
  onOpenChange,
  anchorRef,
}: {
  serverId: string;
  projects: ProjectChoice[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: React.RefObject<View | null>;
}): ReactElement {
  const options = useMemo(
    () =>
      projects.map((project) => ({
        id: project.workspaceId,
        label: project.name,
        description: project.path,
      })),
    [projects],
  );
  const handleSelect = useCallback(
    (workspaceId: string) => {
      onOpenChange(false);
      navigateToWorkspace({ serverId, workspaceId });
    },
    [onOpenChange, serverId],
  );
  const renderOption = useCallback<NonNullable<ComboboxProps["renderOption"]>>(
    ({ option, selected, active, onPress }) => (
      <ComboboxItem
        label={option.label}
        description={option.description}
        selected={selected}
        active={active}
        onPress={onPress}
        leadingSlot={PROJECT_LEADING}
      />
    ),
    [],
  );
  return (
    <Combobox
      options={options}
      value=""
      onSelect={handleSelect}
      searchable
      placeholder="Switch project"
      searchPlaceholder="Search projects"
      emptyText="No other projects"
      title="Switch project"
      open={open}
      onOpenChange={onOpenChange}
      anchorRef={anchorRef}
      desktopPlacement="bottom-end"
      desktopPreventInitialFlash
      desktopMinWidth={320}
      renderOption={renderOption}
    />
  );
}

function GitItem({ action }: { action: GitAction }): ReactElement {
  const runGitAction = useGitActionRunner();
  const handleSelect = useCallback(() => runGitAction(action), [runGitAction, action]);
  return (
    <DropdownMenuItem
      leading={action.icon}
      disabled={action.disabled}
      muted={Boolean(action.unavailableMessage)}
      status={action.status}
      pendingLabel={action.pendingLabel}
      successLabel={action.successLabel}
      closeOnSelect={false}
      onSelect={handleSelect}
    >
      {action.label}
    </DropdownMenuItem>
  );
}

function ScriptItem({
  script,
  actions,
}: {
  script: WorkspaceScriptItem;
  actions: WorkspaceScriptActions;
}): ReactElement {
  const running = script.lifecycle === "running";
  const handleSelect = useCallback(
    () => (running ? actions.stop(script.scriptName) : actions.start(script.scriptName)),
    [running, actions, script.scriptName],
  );
  return (
    <DropdownMenuItem leading={running ? LEADING.stop : LEADING.play} onSelect={handleSelect}>
      {script.scriptName}
    </DropdownMenuItem>
  );
}

interface ProjectChoice {
  workspaceId: string;
  name: string;
  path: string;
}

/** The other projects on this host, each by the workspace in its own folder (or its latest). */
function useProjectChoices(serverId: string, currentProjectId: string | null): ProjectChoice[] {
  const workspaces = useSessionStore((state) => state.sessions[serverId]?.workspaces);
  return useMemo(() => {
    if (!workspaces) return [];
    const byProject = new Map<string, { choice: ProjectChoice; atRoot: boolean; at: number }>();
    for (const workspace of workspaces.values()) {
      if (workspace.background || workspace.archivingAt) continue;
      if (workspace.projectId === currentProjectId) continue;
      const atRoot = workspace.workspaceDirectory === workspace.projectRootPath;
      const at = workspace.lastUserMessageAt?.getTime() ?? workspace.createdAt?.getTime() ?? 0;
      const existing = byProject.get(workspace.projectId);
      if (existing && (existing.atRoot || (!atRoot && existing.at >= at))) continue;
      byProject.set(workspace.projectId, {
        atRoot,
        at,
        choice: {
          workspaceId: workspace.id,
          name: workspace.projectCustomName || workspace.projectDisplayName,
          path: workspace.projectRootPath,
        },
      });
    }
    return [...byProject.values()]
      .map((entry) => entry.choice)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [workspaces, currentProjectId]);
}

function openAddProject(): void {
  router.push(buildOpenProjectRoute() as never);
}

const styles = StyleSheet.create((theme) => ({
  triggerActive: { backgroundColor: theme.colors.surface2 },
  trigger: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
}));
