// The widget page context (src/widgets/WidgetPage.tsx): the page's layout and
// edits, the widgets on screen, and the page dashboard. Its own module so the
// dashboard and Theory's panels can read it without an import cycle.

import { createContext, useContext, type ReactNode } from "react";
import type { AppSettingId } from "../settings/registry";
import type { PopoverAnchor } from "../components/ui/Popover";
import type { PageLayout } from "./pageLayout";
import type { PageDecl } from "./pageWidgets";

/** A widget on the page (mounted; it may be hidden). */
export interface RegisteredWidget {
  id: string;
  label: string;
  hasSettings: boolean;
  /** Its settings popover: over the widget, or at `anchor` when it is hidden. */
  openSettings(anchor?: PopoverAnchor): void;
  /** Scroll to it and focus it. */
  focus(): void;
  /** Not hideable (e.g. Theory's prompt panel). */
  locked?: string;
}

export interface PageSettings {
  ids: readonly AppSettingId[];
  /** Bespoke controls after the registry rows (e.g. Play along's control keys). */
  extra?: ReactNode;
  /** The page has its own settings surface (Theory's Options drawer): the dashboard opens it instead. */
  open?: () => void;
}

export interface WidgetsState {
  /** Layout key in `widgets.layouts`, size prefix in `widgets.sizes`. */
  page: string;
  title: string;
  decl: PageDecl | null;
  layout: PageLayout;
  /** Declared ids, then any undeclared registered ones. */
  ids: string[];
  /** Mounted, visible widget ids in layout order. */
  visible: string[];
  edit(fn: (layout: PageLayout) => PageLayout): void;
  isHidden(id: string): boolean;
  setHidden(id: string, hidden: boolean): void;
  setAll(hidden: boolean): void;
  move(id: string, step: -1 | 1): void;
  drop(dragged: string, target: string): void;
  /** Default order, nothing hidden, default widths and heights. */
  reset(): void;
  expanded: string | null;
  setExpanded(id: string | null): void;
  register(w: RegisteredWidget): () => void;
  registered: RegisteredWidget[];
  pageSettings: PageSettings;
  dashboardOpen: boolean;
  openDashboard(anchor?: PopoverAnchor): void;
  closeDashboard(): void;
}

export const WidgetsCtx = createContext<WidgetsState | null>(null);

export function useWidgets(): WidgetsState {
  const ctx = useContext(WidgetsCtx);
  if (!ctx) throw new Error("useWidgets must be used inside <WidgetsProvider>");
  return ctx;
}

export const useOptionalWidgets = (): WidgetsState | null => useContext(WidgetsCtx);
