import { setIcon, setTooltip } from "obsidian";
import type { KanbanView } from "../kanban-view";
import { CONFIG_KEY_HEADER_COLLAPSED } from "../support/constants";

export class BoardHeader {
  private toggle: HTMLButtonElement | null = null;
  private baseHeader: HTMLElement | null = null;
  private paneActions: HTMLElement | null = null;
  private readonly paneHeaderObserver = new ResizeObserver(() => this.render());

  constructor(private readonly view: KanbanView) {}

  public render(): void {
    const switcher = this.findViewSwitcher();
    const toolbar = switcher?.parentElement;
    const baseHeader = toolbar?.parentElement;
    if (!switcher || !toolbar || !baseHeader) {
      this.destroy();
      return;
    }

    if (this.baseHeader !== baseHeader) {
      this.baseHeader?.removeClass("kanbase-base-header-hidden");
      this.baseHeader = baseHeader;
    }

    const paneActions = baseHeader.closest(".bases-embed")
      ? null
      : (baseHeader
          .closest('.workspace-leaf-content[data-type="bases"]')
          ?.querySelector<HTMLElement>(
            ":scope > .view-header > .view-actions",
          ) ?? null);
    if (this.paneActions !== paneActions) {
      this.paneHeaderObserver.disconnect();
      this.paneActions = paneActions;
      if (paneActions) this.paneHeaderObserver.observe(paneActions);
    }

    if (!this.toggle) {
      const toggle = toolbar.createEl("button", {
        cls: "clickable-icon kanbase-header-toggle",
        attr: { type: "button" },
      });
      toggle.addEventListener("click", () => {
        const config = this.view.config;
        if (!config) return;
        const collapsed = toggle.getAttribute("aria-expanded") === "true";
        this.setCollapsed(toggle, collapsed);
        config.set(CONFIG_KEY_HEADER_COLLAPSED, collapsed);
      });
      this.toggle = toggle;
    }

    if (paneActions?.getClientRects().length) {
      this.toggle.addClass("view-action");
      if (this.toggle.parentElement !== paneActions) {
        paneActions.prepend(this.toggle);
      }
    } else {
      this.toggle.removeClass("view-action");
      if (switcher.nextElementSibling !== this.toggle) {
        switcher.after(this.toggle);
      }
    }
    this.setCollapsed(
      this.toggle,
      this.view.config?.get(CONFIG_KEY_HEADER_COLLAPSED) === true,
    );
  }

  public destroy(): void {
    this.paneHeaderObserver.disconnect();
    this.paneActions = null;
    this.baseHeader?.removeClass("kanbase-base-header-hidden");
    this.baseHeader = null;
    this.toggle?.remove();
    this.toggle = null;
  }

  private findViewSwitcher(): HTMLElement | null {
    // Standalone and embedded Bases both keep the toolbar outside the custom view.
    for (
      let host: HTMLElement | null = this.view.scrollEl;
      host;
      host = host.parentElement
    ) {
      const switcher = host.querySelector<HTMLElement>(
        ":scope > .bases-header > .bases-toolbar > .bases-toolbar-views-menu",
      );
      if (switcher) return switcher;
      if (host.matches(".bases-embed, .view-content")) break;
    }
    return null;
  }

  private setCollapsed(toggle: HTMLButtonElement, collapsed: boolean): void {
    this.baseHeader?.toggleClass(
      "kanbase-base-header-hidden",
      collapsed && this.paneActions === toggle.parentElement,
    );
    const expanded = String(!collapsed);
    if (toggle.getAttribute("aria-expanded") === expanded) return;

    const label = collapsed ? "Expand Bases toolbar" : "Collapse Bases toolbar";
    toggle.setAttribute("aria-expanded", expanded);
    toggle.setAttribute("aria-label", label);
    setTooltip(toggle, label);
    setIcon(toggle, collapsed ? "lucide-chevron-down" : "lucide-chevron-up");
  }
}
