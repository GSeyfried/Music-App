// The menu of the card (widget, Theory panel) a setting row sits in. A
// setting row's right-click opens setting details instead of the card menu
// (innermost wins), so the details popover offers this menu in its footer
// (SETTING_EXPLAINERS.md 1.3.7 and 1.5).

import { createContext } from "react";

export interface EnclosingMenu {
  label: string;
  open: (x: number, y: number) => void;
}

export const EnclosingMenuContext = createContext<EnclosingMenu | null>(null);
