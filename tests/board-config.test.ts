import type { BasesViewConfig } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { BoardConfig } from "../src/board/board-config";

vi.mock("obsidian", () => ({}));

describe("swimlane view settings", () => {
  it.each([
    [undefined, "priority"],
    ["note.owner", "owner"],
    ["", null],
  ])(
    "resolves the swimlane property for a setting of %s",
    (value, expected) => {
      const settings: Record<string, unknown> = {
        swimlane: { property: "note.priority" },
        swimlaneProperty: value,
      };
      const config = { get: (key: string) => settings[key] } as BasesViewConfig;
      const boardConfig = new BoardConfig(
        () => config,
        () => [],
      );

      expect(boardConfig.getSwimlaneProperty()).toBe(expected);
    },
  );
});
