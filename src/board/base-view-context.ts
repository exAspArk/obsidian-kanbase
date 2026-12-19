import { App, WorkspaceLeaf } from "obsidian";

/** Return whether a workspace leaf is still attached to the workspace. */
export function isLeafAttached(app: App, leaf: WorkspaceLeaf): boolean {
  let found = false;
  app.workspace.iterateAllLeaves((candidate) => {
    if (candidate === leaf) found = true;
  });
  return found;
}
