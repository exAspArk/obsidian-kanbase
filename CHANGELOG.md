# Kanbase fork changelog

This changelog records changes in the fork since [upstream commit `a1623f2`](https://github.com/luciopaiva/obsidian-kanbase/commit/a1623f22da5e633243ff68e34c4ae7997135311b), which follows the upstream [1.3.3 release](https://github.com/luciopaiva/obsidian-kanbase/releases/tag/1.3.3).

## Unreleased

### Board

- Keep the board open when adding a card from a column.
- Use regular font weight for card titles.
- Display card titles 2 px larger than the configured size on mobile.
- Hide the Properties panel in card previews and notes opened from Kanbase. Task metadata remains available to the board and in Obsidian’s Properties sidebar.
- Skip hover previews for tasks with an empty note body.
- Show a subtle three-line icon at the bottom of cards with note content.
- Restore the regular card title when the rename input loses focus.
- Simplify the card edit menu to Rename card, Edit tags, and Delete card, with a separator before Delete card.
- Collapse the entire Bases toolbar from the pane header. Embedded boards and panes without visible header controls keep the compact toolbar toggle.
- Remove the duplicate Kanbase title bar and its menu. Card opening behavior, the cover property, the swimlane property, and new-card placement now live under **Display** in Obsidian’s view settings. Existing board preferences, including swimlanes, still apply.

### Local development

- Add `make install`, `make build`, and `make sync`. Devbox pins Node 24, and the Make targets use the pnpm already on your PATH. Local pnpm installs import the upstream npm lockfile.
- `make sync` rebuilds Kanbase and copies its three plugin files into the vault configured through the local `.env` file or the `VAULT` override.
