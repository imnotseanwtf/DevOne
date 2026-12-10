// DevOne: one header menu for the workspace, in the style of T3 Code's. Shown only when Paseo
// runs inside DevOne; it gathers the header's separate buttons (editor, scripts, git) and adds
// changes, past agents and switching projects. The branch has its own searchable picker beside it
// (BranchSwitcher), since a flyout of every branch covered this menu. See paseo/UPSTREAM.md.
import { useCallback, useMemo, type ReactElement } from "react";
import { StyleSheet, withUnistyles } from "react-native-unistyles";
import {
  Check,
  FileDiff,
  FolderOpen,
  FolderPlus,
  GitPullRequest,
  History,
  LayoutList,
  Laptop,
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
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  type MenuPageDefinition,
} from "@/components/ui/dropdown-menu";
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
import { OpenTargetMenuItem, useWorkspaceOpenTargets } from "@/workspace/open-in-editor/button";
import type { WorkspaceScriptActions } from "@/screens/workspace/scripts/use-workspace-script-actions";
import type { GitAction } from "@/git/policy";
import type { OpenTarget } from "@/workspace/open-in-editor/button";

const muted = (theme: Theme) => ({ color: theme.colors.foregroundMuted });
const icon = (Icon: typeof Laptop) => {
  const Themed = withUnistyles(Icon);
  return <Themed size={14} uniProps={muted} />;
};
const LEADING = {
  host: icon(Laptop),
  script: icon(Plus),
  project: icon(FolderOpen),
  addProject: icon(FolderPlus),
  git: icon(GitPullRequest),
  changes: icon(FileDiff),
  agents: icon(History),
  play: icon(Play),
  stop: icon(Square),
  check: icon(Check),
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

export function WorkspacePanel(props: WorkspacePanelProps): ReactElement {
  const { serverId, cwd, isGitCheckout, scripts, scriptActions } = props;
  const { onAddScript, diffStat } = props;
  const hostLabel = useHosts().find((host) => host.serverId === serverId)?.label ?? serverId;
  const open = useWorkspaceOpenTargets({ serverId, cwd, projectId: props.projectId });
  const { targets, effectivePreferredEditorId, handleSelectTarget, handleOpenTarget } = open;
  const { gitActions } = useGitActions({ serverId, cwd, icons: GIT_ACTION_ICONS });
  const projects = useProjectChoices(serverId, props.projectId);
  const gitList = useMemo(
    () =>
      (gitActions.primary ? [gitActions.primary] : []).concat(actionsWithoutPrimary(gitActions)),
    [gitActions],
  );

  const pages = useMemo((): MenuPageDefinition[] => {
    const result: MenuPageDefinition[] = [];
    if (targets.length > 1) {
      result.push({
        id: "open",
        title: "Open in",
        content: targets.map((target) => (
          <OpenTargetMenuItem
            key={target.id}
            target={target}
            isPreferred={target.id === effectivePreferredEditorId}
            onSelect={handleSelectTarget}
          />
        )),
      });
    }
    if (projects.length > 0) {
      result.push({
        id: "projects",
        title: "Switch project",
        content: (
          <>
            {projects.map((project) => (
              <ProjectItem key={project.workspaceId} serverId={serverId} project={project} />
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem leading={LEADING.addProject} onSelect={openAddProject}>
              Add project…
            </DropdownMenuItem>
          </>
        ),
      });
    }
    if (gitList.length > 0) {
      result.push({
        id: "git",
        title: "Commit, push & PR",
        content: gitList.map((action) => <GitItem key={action.id} action={action} />),
      });
    }
    if (scripts.length > 0) {
      result.push({
        id: "scripts",
        title: "Project scripts",
        content: (
          <>
            {scripts.map((script) => (
              <ScriptItem key={script.scriptName} script={script} actions={scriptActions} />
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem leading={LEADING.script} onSelect={onAddScript}>
              Add project script
            </DropdownMenuItem>
          </>
        ),
      });
    }
    return result;
  }, [
    targets,
    effectivePreferredEditorId,
    handleSelectTarget,
    projects,
    serverId,
    gitList,
    scripts,
    scriptActions,
    onAddScript,
  ]);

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
  const primaryOpen = open.canResolveWorkspace ? open.primaryOption : null;

  return (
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
        width={300}
        pages={pages}
        scrollable
        testID="devone-workspace-panel-menu"
      >
        <DropdownMenuLabel>{hostLabel}</DropdownMenuLabel>
        {primaryOpen ? <OpenItem target={primaryOpen} onOpen={handleOpenTarget} /> : null}
        {targets.length > 1 ? (
          <DropdownMenuSubTrigger id="open" leading={LEADING.check}>
            Choose editor
          </DropdownMenuSubTrigger>
        ) : null}
        {scripts.length > 0 ? (
          <DropdownMenuSubTrigger id="scripts" leading={LEADING.script}>
            Project scripts
          </DropdownMenuSubTrigger>
        ) : (
          <DropdownMenuItem leading={LEADING.script} onSelect={onAddScript}>
            Add project script
          </DropdownMenuItem>
        )}
        {projects.length > 0 ? (
          <DropdownMenuSubTrigger id="projects" leading={LEADING.project}>
            Switch project
          </DropdownMenuSubTrigger>
        ) : (
          <DropdownMenuItem leading={LEADING.addProject} onSelect={openAddProject}>
            Add project…
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {gitList.length > 0 ? (
          <DropdownMenuSubTrigger id="git" leading={LEADING.git}>
            Commit, push & PR
          </DropdownMenuSubTrigger>
        ) : null}
        {isGitCheckout ? (
          <DropdownMenuItem
            leading={LEADING.changes}
            trailing={changesTrailing}
            onSelect={props.onOpenChanges}
          >
            Changes
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          leading={LEADING.agents}
          disabled={!props.canOpenPastAgents}
          onSelect={props.onOpenPastAgents}
        >
          Previous agents
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function OpenItem({
  target,
  onOpen,
}: {
  target: OpenTarget;
  onOpen: (target: OpenTarget) => void;
}): ReactElement {
  const handleSelect = useCallback(() => onOpen(target), [onOpen, target]);
  return (
    <DropdownMenuItem leading={target.icon} onSelect={handleSelect}>
      {`Open in ${target.label}`}
    </DropdownMenuItem>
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

function ProjectItem({
  serverId,
  project,
}: {
  serverId: string;
  project: ProjectChoice;
}): ReactElement {
  const handleSelect = useCallback(
    () => navigateToWorkspace({ serverId, workspaceId: project.workspaceId }),
    [serverId, project.workspaceId],
  );
  return (
    <DropdownMenuItem leading={LEADING.project} description={project.path} onSelect={handleSelect}>
      {project.name}
    </DropdownMenuItem>
  );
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
