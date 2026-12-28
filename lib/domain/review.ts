import type { Case } from "./types";
import type { analyze } from "./analyze";

export function canExportFinal(item: Case) {
  if (!item.approved) return false;
  if (!item.history?.length) return true;
  return item.history.some(snapshot => snapshot.version === item.version && snapshot.approved === item.approved);
}

export function reportContent(item: Case, result: ReturnType<typeof analyze>, shared: boolean) {
  const hidden = new Set(item.hiddenFields);
  return {
    findings: result.findings.filter(({ field }) => !shared || (!field.restricted && !field.archived && !hidden.has(field.key))),
    timeline: result.timeline.filter(event => !shared || !event.restricted),
  };
}
