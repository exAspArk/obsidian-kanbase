import {
  BasesView,
  BasesViewConfig,
  BasesEntryGroup,
  BasesAllOptions,
  HoverParent,
  HoverPopover,
  QueryController,
  TFile,
} from "obsidian";
import type KanbasePlugin from "./main";
import { DragDropManager } from "./board/drag-drop";
import { ColumnManager } from "./board/column";
import { CardManager } from "./cards/card";
import { Tags } from "./tags/tags";
import { TagFilterBar } from "./tags/tag-filter-bar";
import { CardSelectionManager } from "./cards/card-selection";
import { CardMoveCoordinator } from "./cards/card-move";
import { BoardPreferences } from "./board/board-preferences";
import { CardCreationManager } from "./cards/card-creation";
import { getColumnName } from "./board/board-grouping";
import { BoardConfig, getLegacySwimlaneProperty } from "./board/board-config";
import {
  CONFIG_KEY_ADD_TO_TOP,
  CONFIG_KEY_COVER_PROPERTY,
  CONFIG_KEY_OPEN_BEHAVIOR,
  CONFIG_KEY_SWIMLANE_PROPERTY,
} from "./support/constants";
import { BoardRenderer } from "./board/board-renderer";
import { BoardHeader } from "./board/board-header";
import { BoardUpdateCoordinator } from "./board/board-update-coordinator";
import { CardNavigation } from "./cards/card-navigation";
import { SwimlaneManager } from "./board/swimlane-renderer";

// ---------------------------------------------------------------------------
//  Kanban View
// ---------------------------------------------------------------------------

export class KanbanView extends BasesView implements HoverParent {
  type = "kanbase";
  private cardPopover: HoverPopover | null = null;

  get hoverPopover(): HoverPopover | null {
    return this.cardPopover;
  }

  set hoverPopover(popover: HoverPopover | null) {
    this.cardPopover = popover;
    if (popover) {
      // Obsidian owns the popover. Mark its element once it has been constructed.
      queueMicrotask(() => popover.hoverEl.addClass("kanbase-card-popover"));
    }
  }
  scrollEl: HTMLElement;
  containerEl: HTMLElement;
  plugin: KanbasePlugin;

  public dragDropManager: DragDropManager;
  public columnManager: ColumnManager;
  /** Tag filter state, matching, counts, and filter-bar rendering. */
  public tagFilterBar: TagFilterBar;
  /** Card selection state, range selection, and batch actions. */
  public cardSelection: CardSelectionManager;
  /** Card ordering, cross-column moves, and optimistic render state. */
  public cardMoves: CardMoveCoordinator;
  /** Board display preferences and their persistence. */
  public preferences: BoardPreferences;
  /** Inline card creation, defaults, and initial ordering. */
  public cardCreation: CardCreationManager;
  public currentGroups: BasesEntryGroup[] = [];
  public boardConfig: BoardConfig;
  public renderer: BoardRenderer;
  private header: BoardHeader;
  public updates: BoardUpdateCoordinator;
  public navigation: CardNavigation;
  public cardManager: CardManager;
  /** Renders the board split into swimlane rows, when configured. */
  public swimlaneManager: SwimlaneManager;

  /** Tag metadata, colors, editing, and Base-filter suppression. */
  public tags: Tags;

  constructor(
    controller: QueryController,
    scrollEl: HTMLElement,
    plugin: KanbasePlugin,
  ) {
    super(controller);
    this.scrollEl = scrollEl;
    this.plugin = plugin;
    this.containerEl = scrollEl.createDiv({ cls: "kanbase-container" });
    this.boardConfig = new BoardConfig(
      // Obsidian replaces the config object after updates, so resolve it lazily.
      () => this.config,
      () => this.currentGroups,
    );
    this.renderer = new BoardRenderer(this);
    this.header = new BoardHeader(this);
    this.navigation = new CardNavigation(this);

    this.tags = new Tags(this);
    this.tagFilterBar = new TagFilterBar(this, this.tags);
    this.cardSelection = new CardSelectionManager(this);
    this.cardMoves = new CardMoveCoordinator(this);
    this.updates = new BoardUpdateCoordinator(
      () => this.cardMoves.acknowledge(),
      () => this.render(),
      () => this.dragDropManager.isDragging(),
    );
    this.preferences = new BoardPreferences(this);
    this.cardCreation = new CardCreationManager(this);
    this.cardManager = new CardManager(this);
    this.columnManager = new ColumnManager(this);
    this.swimlaneManager = new SwimlaneManager(this);

    this.dragDropManager = new DragDropManager(this.app, {
      onCardDrop: (
        filePath: string,
        targetColumn: string,
        orderedPaths: string[],
        rowChange?: { fromRow: string | null; toRow: string | null },
      ) =>
        this.cardMoves.handleDrop(
          filePath,
          targetColumn,
          orderedPaths,
          rowChange,
        ),
      onColumnReorder: (orderedNames: string[]) =>
        this.handleColumnReorder(orderedNames),
      onRowReorder: (orderedRowValues: string[]) =>
        this.handleRowReorder(orderedRowValues),
      onEdgeDrop: (filePath: string, toTop: boolean) =>
        this.renderer.requestFocus(filePath, toTop),
      getSelectedCards: () => this.cardSelection.getSelectedPaths(),
      onDragEnd: () => this.updates.notifyDragEnded(),
    });
  }

  static getViewOptions(config: BasesViewConfig): BasesAllOptions[] {
    return [
      {
        type: "group" as const,
        displayName: "Display",
        items: [
          {
            key: CONFIG_KEY_OPEN_BEHAVIOR,
            type: "dropdown" as const,
            displayName: "Open card in",
            default: "active",
            options: {
              active: "Active pane / tab",
              modal: "Floating modal",
              split: "Split to the right",
              tab: "New tab",
            },
          },
          {
            key: CONFIG_KEY_COVER_PROPERTY,
            type: "text" as const,
            displayName: "Cover property",
            default: "cover",
            placeholder: "E.g. cover",
          },
          {
            key: CONFIG_KEY_SWIMLANE_PROPERTY,
            type: "text" as const,
            displayName: "Swimlane property",
            default: getLegacySwimlaneProperty(config) ?? "",
            placeholder: "Leave empty for no swimlanes",
          },
          {
            key: CONFIG_KEY_ADD_TO_TOP,
            type: "toggle" as const,
            displayName: "Add new cards to top",
            default: false,
          },
        ],
      },
    ];
  }

  onload(): void {
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file instanceof TFile) this.cardManager.refreshNoteBody(file);
      }),
    );
  }

  onunload(): void {
    this.header.destroy();
    this.dragDropManager.destroy();
    this.updates.destroy();
  }

  public focus(): void {
    this.containerEl.focus({ preventScroll: true });
  }

  public onDataUpdated(): void {
    this.updates.onDataUpdated();
  }

  public getColumnName(key: unknown): string {
    return getColumnName(key);
  }

  // ---------------------------------------------------------------------------
  //  Rendering
  // ---------------------------------------------------------------------------

  public render(): void {
    this.header.render();
    this.renderer.render();
  }

  // ---------------------------------------------------------------------------
  //  Column & Filter management helpers
  // ---------------------------------------------------------------------------

  private handleColumnReorder(orderedNames: string[]): void {
    this.preferences.saveColumns(orderedNames);
    this.render();
  }

  private handleRowReorder(orderedRowValues: string[]): void {
    this.preferences.saveSwimlaneRows(orderedRowValues);
    this.render();
  }
}
