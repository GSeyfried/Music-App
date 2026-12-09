// A live widget alone on a small page (REQUESTS #20, the widget gallery):
// Practice › Tuner | Live chord | Live pitch curve. The page id is "widget"
// with params { widget }; the widget itself is the one Tuner & range shows
// (practice/LivePage.tsx LiveWidget), on its own page layout "widget-<id>"
// (src/widgets/pageWidgets.ts), so it has the ⋯ menu, settings popover,
// resize and Esc dashboard like every widget. Input starts from the top bar
// or the strip; the page is never gated.

import { InputGate } from "../components/InputGate";
import { PageHeader } from "../components/ui/primitives";
import { STANDALONE_WIDGETS, type StandaloneWidget } from "../nav/catalog";
import { LiveWidget } from "../practice/LivePage";
import { PageMenu, PageSettingsButton, WidgetsProvider } from "./WidgetPage";
import { pageDecl } from "./pageWidgets";

export const standaloneWidget = (params: Record<string, unknown> | undefined): StandaloneWidget => {
  const id = params?.widget;
  return STANDALONE_WIDGETS.includes(id as StandaloneWidget) ? (id as StandaloneWidget) : "tuner";
};

export function WidgetGalleryPage({ params }: { params?: Record<string, unknown> }) {
  const id = standaloneWidget(params);
  const key = `widget-${id}`;
  return (
    <WidgetsProvider key={key} page={key}>
      <>
        <PageHeader
          eyebrow="Widget"
          title={pageDecl(key)?.title ?? id}
          trailing={
            <div className="pl-row">
              <PageSettingsButton />
              <PageMenu />
            </div>
          }
        />
        <InputGate needs={{ mic: true }} purpose="see your pitch" />
        <LiveWidget id={id} />
      </>
    </WidgetsProvider>
  );
}
