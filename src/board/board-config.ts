import { BasesEntryGroup, BasesViewConfig } from "obsidian";
import {
  CONFIG_KEY_ADD_TO_TOP,
  CONFIG_KEY_COVER_PROPERTY,
  CONFIG_KEY_OPEN_BEHAVIOR,
  CONFIG_KEY_SWIMLANE,
  CONFIG_KEY_SWIMLANE_PROPERTY,
} from "../support/constants";
import { applyGroupByValue, getGroupByValueType } from "./board-grouping";

export type CardOpenBehavior = "active" | "modal" | "split" | "tab";

export class BoardConfig {
  constructor(
    private readonly getConfig: () => BasesViewConfig | undefined,
    private readonly groups: () => BasesEntryGroup[],
  ) {}

  public getGroupByProperty(): string | null {
    const cfg = this.getConfig() as
      | { groupBy?: { property?: string }; get(key: string): unknown }
      | undefined;
    const groupBy = cfg?.groupBy;
    if (groupBy?.property) return stripNotePrefix(groupBy.property);

    const fromGet = cfg?.get("groupBy") as { property?: string } | undefined;
    if (fromGet?.property) return stripNotePrefix(fromGet.property);
    return null;
  }

  public getSwimlaneProperty(): string | null {
    const config = this.getConfig();
    const value = config?.get(CONFIG_KEY_SWIMLANE_PROPERTY);
    if (typeof value === "string") {
      return stripNotePrefix(value.trim()) || null;
    }
    return config ? getLegacySwimlaneProperty(config) : null;
  }

  public getCardOpenBehavior(): CardOpenBehavior {
    const value = this.getConfig()?.get(CONFIG_KEY_OPEN_BEHAVIOR);
    if (value === "modal" || value === "split" || value === "tab") {
      return value;
    }
    return "active";
  }

  public getCardCoverProperty(): string | null {
    const value = this.getConfig()?.get(CONFIG_KEY_COVER_PROPERTY);
    if (value === undefined || value === null) return "cover";
    return typeof value === "string" && value.trim() !== ""
      ? value.trim()
      : null;
  }

  public shouldAddNewCardsToTop(): boolean {
    return this.getConfig()?.get(CONFIG_KEY_ADD_TO_TOP) === true;
  }

  public applyGroupByValue(
    fm: Record<string, unknown>,
    groupByProp: string,
    columnName: string,
  ): void {
    applyGroupByValue(
      fm,
      groupByProp,
      columnName,
      getGroupByValueType(this.groups()),
    );
  }

  public ensureFileNameInOrder(): void {
    const config = this.getConfig();
    if (!config) return;
    const currentOrder = (config.get("order") as string[] | undefined) ?? [];
    if (
      !currentOrder.includes("file.name") &&
      !currentOrder.includes("file.file")
    ) {
      config.set("order", ["file.name", ...currentOrder]);
    }
  }
}

export function getLegacySwimlaneProperty(
  config: BasesViewConfig,
): string | null {
  const { swimlane } = config as BasesViewConfig & {
    swimlane?: { property?: unknown };
  };
  const stored = config.get(CONFIG_KEY_SWIMLANE) as
    { property?: unknown } | undefined;
  const value = swimlane?.property ?? stored?.property;
  return typeof value === "string"
    ? stripNotePrefix(value.trim()) || null
    : null;
}

function stripNotePrefix(property: string): string {
  return property.startsWith("note.") ? property.slice(5) : property;
}
