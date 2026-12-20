import { BasesEntry, Notice, TFile } from "obsidian";
import { ORDER_PROPERTY } from "../support/constants";
import { generateOrderKey, isOrderKey, OrderValue } from "../support/order";
import { addRowValue } from "../board/swimlanes";
import type { KanbanView } from "../kanban-view";
import { InputModal } from "../ui/modals";

export class CardCreationManager {
  private view: KanbanView;

  constructor(view: KanbanView) {
    this.view = view;
  }

  public startInline(
    columnName: string,
    orderedEntries: BasesEntry[],
    rowValue?: string,
  ): void {
    const initialOrder = this.getInitialOrder(orderedEntries);
    new InputModal(
      this.view.app,
      `New card in ${columnName}`,
      "Card title…",
      (title: string) => {
        void this.createCard(title, columnName, initialOrder, rowValue);
      },
    ).open();
  }

  private getInitialOrder(orderedEntries: BasesEntry[]): OrderValue {
    if (orderedEntries.length === 0) return generateOrderKey(null, null);

    const addToTop = this.view.boardConfig.shouldAddNewCardsToTop();
    const orders = orderedEntries.map((entry) =>
      entry.file?.path
        ? this.view.cardMoves.getFileOrder(entry.file.path)
        : null,
    );
    if (orders.every(isOrderKey)) {
      return addToTop
        ? generateOrderKey(null, orders[0])
        : generateOrderKey(orders[orders.length - 1], null);
    }

    const numericOrders = orders.filter(
      (order): order is number => typeof order === "number",
    );
    return addToTop
      ? Math.min(...numericOrders, 0) - 1000
      : Math.max(...numericOrders, -1000) + 1000;
  }

  private async createCard(
    title: string,
    columnName: string,
    order: OrderValue,
    rowValue?: string,
  ): Promise<void> {
    const groupByProperty = this.view.boardConfig.getGroupByProperty();
    if (!groupByProperty) {
      new Notice("Cannot create card: no group by property configured.");
      return;
    }

    const applyDefaults = (frontmatter: Record<string, unknown>) => {
      const newItemProperties = this.view.config?.get("newItemProperties");
      if (newItemProperties && typeof newItemProperties === "object") {
        const properties = newItemProperties as Record<string, unknown>;
        for (const key of Object.keys(properties)) {
          if (key !== "__proto__" && key !== "constructor") {
            frontmatter[key] = properties[key];
          }
        }
      }
      this.view.boardConfig.applyGroupByValue(
        frontmatter,
        groupByProperty,
        columnName,
      );
      if (rowValue) {
        const swimlaneProperty = this.view.boardConfig.getSwimlaneProperty();
        if (swimlaneProperty) {
          addRowValue(frontmatter, swimlaneProperty, rowValue);
        }
      }
      frontmatter[ORDER_PROPERTY] = order;
    };

    try {
      const { vault, fileManager } = this.view.app;
      const keepBoardOpen = new Error("Keep Kanbase board open");
      const observedFiles: TFile[] = [];
      const creationListener = vault.on("create", (file) => {
        if (file instanceof TFile) observedFiles.push(file);
      });
      let pending:
        { file: TFile; properties: Record<string, unknown> } | undefined;

      try {
        await this.view.createFileForView(
          title,
          (frontmatter: Record<string, unknown>, file?: TFile) => {
            // Current Obsidian versions supply the created file. Older versions
            // only supply frontmatter, so accept one matching creation event.
            if (!file) {
              const basename =
                title.split("/").pop()?.replace(/\.md$/i, "") ?? title;
              const matching = observedFiles.filter(
                (candidate) =>
                  candidate.extension === "md" &&
                  (candidate.basename === basename ||
                    (candidate.basename.startsWith(basename) &&
                      /^ \d+$/.test(
                        candidate.basename.slice(basename.length),
                      ))),
              );
              if (matching.length !== 1) {
                throw new Error(
                  "Could not identify the newly created task note.",
                );
              }
              file = matching[0];
            }

            pending = { file, properties: { ...frontmatter } };

            // Bases opens its editor after this callback saves. Stop that flow
            // and save the native defaults ourselves using the public API.
            throw keepBoardOpen;
          },
        );
      } catch (error) {
        if (error !== keepBoardOpen) throw error;
      } finally {
        vault.offref(creationListener);
      }

      if (!pending) return;
      const { file, properties } = pending;
      await fileManager.processFrontMatter(
        file,
        (frontmatter: Record<string, unknown>) => {
          for (const key of Object.keys(properties)) {
            if (key !== "__proto__" && key !== "constructor") {
              frontmatter[key] = properties[key];
            }
          }
          applyDefaults(frontmatter);
        },
      );
      this.view.renderer.requestFocus(file.path);
      this.view.updates.scheduleRender();
    } catch (error) {
      new Notice(`Failed to create card: ${String(error)}`);
    }
  }
}
