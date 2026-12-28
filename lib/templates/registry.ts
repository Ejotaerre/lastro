import type { Case, FieldDefinition, Template } from "../domain/types";
import { catalog, consumerId, generalId } from "./catalog.ts";

export { catalog, consumerId, generalId };

export function templateRef(template: Pick<Template, "id" | "version">) {
  return `${template.id}@${template.version}`;
}

export function topicIds(item: Pick<Case, "id" | "topics">): string[] {
  if (item.topics) return item.topics.length ? [...new Set(item.topics)] : [generalId];
  // The original unversioned analyzer API also accepted the standalone 041 sample.
  return !item.id || item.id === "041" ? [consumerId] : [generalId];
}

export function loadTemplate(id: string, version?: number, custom: Template[] = []) {
  const ref = version === undefined && id.includes("@") ? id : undefined;
  const templates = [...catalog, ...custom].filter(template => ref ? templateRef(template) === ref : template.id === id);
  if (version !== undefined) return templates.find(template => template.version === version);
  return templates.sort((a, b) => b.version - a.version)[0];
}

export function resolveTemplates(ids: string[], custom: Template[] = []): Template[] {
  const selected = new Map<string, Template>();
  for (const id of ids) {
    const template = loadTemplate(id, undefined, custom);
    if (template) selected.set(template.id, template);
  }
  return selected.size ? [...selected.values()] : catalog.filter(template => template.id === generalId);
}

export function resolveFields(ids: string[], custom: Template[] = [], customFields: FieldDefinition[] = []): FieldDefinition[] {
  const templates = resolveTemplates(ids, custom);
  const fields = new Map<string, FieldDefinition>();
  for (const template of templates) {
    for (const field of template.fields) fields.set(field.key, field);
  }
  for (const field of customFields) {
    if (!fields.has(field.key)) fields.set(field.key, field);
  }
  for (const template of [...custom].sort((a, b) => b.version - a.version)) {
    for (const field of template.fields) {
      if (!fields.has(field.key)) fields.set(field.key, { ...field, archived: true });
    }
  }
  return [...fields.values()];
}

export function topicLabel(item: Pick<Case, "topics" | "id" | "customTemplates">): string {
  return resolveTemplates(topicIds(item), item.customTemplates).map(template => template.label).join(" + ");
}
