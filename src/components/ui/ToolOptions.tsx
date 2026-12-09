// The shared "options for this tool" row: registry settings rendered with the
// shared SettingControl, plus any custom controls a tool passes as children.
// Used by every game and by Practice tools instead of per-file `Setting`
// helpers. Presentational only, so a popover or ⋯ menu (src/widgets, drift
// audit step 3) can host it unchanged.

import type { ReactNode } from "react";
import { SettingControl } from "../../settings/SettingControl";
import { settingById } from "../../settings/registry";

/** One registry setting with its shared control; nothing for an unknown id. */
export function SettingRow({ id }: { id: string }) {
  const def = settingById(id);
  return def ? <SettingControl def={def} /> : null;
}

/**
 * A wrapping row of options: custom `children` first (course pickers and the
 * like), then `ids` as SettingRows (falsy entries are skipped, so conditions
 * read inline).
 */
export function ToolOptions({
  ids = [],
  label = "Options",
  className,
  children,
}: {
  ids?: (string | false | null | undefined)[];
  label?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={className ? `tool-options ${className}` : "tool-options"} role="group" aria-label={label}>
      {children}
      {ids.filter((id): id is string => !!id).map((id) => (
        <SettingRow key={id} id={id} />
      ))}
    </div>
  );
}
