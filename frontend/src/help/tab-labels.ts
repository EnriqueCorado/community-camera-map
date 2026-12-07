import type { Lang } from "../i18n";

/** Sub-tab labels for tools that load on demand: kept here so a tab doesn't
 *  pull a tool's whole copy file into its own chunk just for one label. */
export const TAB_LABELS: Record<"smoke" | "injury" | "evacuate", Record<Lang, string>> = {
  smoke: { en: "Smoke at work", es: "Humo en el trabajo" },
  injury: { en: "Hurt at work", es: "Lesión en el trabajo" },
  evacuate: { en: "Ready to evacuate", es: "Listos para evacuar" },
};
