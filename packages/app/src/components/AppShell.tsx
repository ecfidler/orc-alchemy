import { AlertNote, AlertNotes, Button, type FlagColor, FlagTab, FlagTabs, Shell } from "@orc-alchemy/ui";
import { useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { useDots } from "../state/notebook-preferences.ts";
import { useStorage } from "../storage/characters.ts";
import { ExportEverythingAction } from "./Export.tsx";
import { FeedbackLink } from "./FeedbackLink.tsx";
import { Potion } from "./Potion.tsx";
import { useTabTitle } from "./page-title.ts";
import { usePageWidth } from "./page-width.ts";
import { SaveFailedNote, useSaveFailed } from "./SaveFailedNote.tsx";

/** The flag tabs. A tab is current on its sections: each section is a path and the paths under it. Home has no tab. `short` is the label on a phone (ORC-413). */
const TABS: { label: string; short?: string; to: string; color: FlagColor; sections: string[] }[] = [
  { label: "Characters", to: "/characters", color: "yellow", sections: ["/characters", "/sheet", "/build"] },
  { label: "Compendium", to: "/compendium", color: "purple", sections: ["/compendium"] },
  { label: "Import", to: "/import", color: "blue", sections: ["/import"] },
  { label: "My Content", short: "Content", to: "/content", color: "green", sections: ["/content"] },
  { label: "Preferences", short: "Prefs", to: "/preferences", color: "orange", sections: ["/preferences"] },
];

const inSection = (path: string, section: string) => path === section || path.startsWith(`${section}/`);

export function AppShell() {
  const { inMemory, outdated } = useStorage();
  const saveFailed = useSaveFailed();
  const { pathname } = useLocation();
  const width = usePageWidth();
  const [dots] = useDots();
  useTabTitle();
  // Why the export from the "not saving" note failed, or its notice.
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  return (
    <Shell
      width={width}
      dots={dots}
      logo={
        // The feedback link of a beta build sits under the logo in the rail, and beside it in the phone strip.
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Link to="/" aria-label="Alchemy 5e" className="inline-flex items-center gap-2.5 text-ink no-underline">
            <Potion size={32} />
            <span className="text-xl leading-none font-[560] tracking-[-0.01em] whitespace-nowrap">
              Alchemy
              <small className="ml-1 align-[3px] font-sans text-[10.5px] font-semibold tracking-[0.1em] text-ink-muted">5E</small>
            </span>
          </Link>
          <FeedbackLink />
        </div>
      }
      nav={
        <FlagTabs label="Main">
          {TABS.map((tab) => (
            <FlagTab
              key={tab.to}
              color={tab.color}
              short={tab.short}
              current={tab.sections.some((section) => inSection(pathname, section))}
              render={<Link to={tab.to} />}
            >
              {tab.label}
            </FlagTab>
          ))}
        </FlagTabs>
      }
    >
      <AlertNotes>
        {inMemory && (
          <AlertNote tone="act">
            <b>This browser is not letting Alchemy 5e save.</b> Your characters are kept only until you close this tab.{" "}
            <ExportEverythingAction label="Export them now" onMessage={setExportMessage} />
            {exportMessage && <> {exportMessage}</>}
          </AlertNote>
        )}
        {outdated && (
          <AlertNote tone="act">
            <b>Alchemy 5e was updated in another tab.</b> Reload to keep saving.{" "}
            <Button variant="link" onClick={() => location.reload()}>
              Reload this page
            </Button>
          </AlertNote>
        )}
        {saveFailed && <SaveFailedNote />}
      </AlertNotes>
      <Outlet />
    </Shell>
  );
}
