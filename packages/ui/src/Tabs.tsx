import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { type ReactNode, useRef } from "react";
import { useHeightVar } from "./height-var.ts";
import type { FlagColor } from "./Shell.tsx";

export type Tab = { value: string; label: string; color: FlagColor; content: ReactNode };

export type TabsProps = { label: string; tabs: Tab[]; value?: string; onValueChange?: (value: string) => void };

/**
 * Flag tabs that switch panels, with Base UI Tabs inside. The tab row stands
 * on a rule and sticks to the top of the page; the current tab is taller. The
 * first tab is open at first, or the owner gives the open tab as `value` and
 * gets a click in `onValueChange`. Left and Right, Home and End move between
 * the tabs. After a switch with the row stuck, the page scrolls back so the
 * new panel starts under the row. The root holds the height of the row as
 * `--ui-tabs-height`, so a part of a panel can stick below the row.
 */
export function Tabs({ label, tabs, value, onValueChange }: TabsProps) {
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useHeightVar(list, root, "--ui-tabs-height");
  return (
    <BaseTabs.Root
      ref={root}
      // An open tab that is not there now shows the first one.
      {...(value === undefined ? { defaultValue: tabs[0]?.value } : { value: tabs.some((tab) => tab.value === value) ? value : tabs[0]?.value })}
      onValueChange={(next: string) => {
        onValueChange?.(next);
        if (root.current && root.current.getBoundingClientRect().top < 0) root.current.scrollIntoView({ block: "start" });
      }}
      className="ui-tabs"
    >
      <BaseTabs.List ref={list} aria-label={label} className="ui-tabs-list">
        {tabs.map((tab) => (
          <BaseTabs.Tab key={tab.value} value={tab.value} data-flag={tab.color} className="ui-tab">
            {tab.label}
          </BaseTabs.Tab>
        ))}
      </BaseTabs.List>
      {tabs.map((tab) => (
        <BaseTabs.Panel key={tab.value} value={tab.value} className="ui-tabs-panel">
          {tab.content}
        </BaseTabs.Panel>
      ))}
    </BaseTabs.Root>
  );
}
