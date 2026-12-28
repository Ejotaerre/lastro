export type Page = { text: string; mode: "Texto" | "OCR" | "Ilegível" };
export type Doc = { id: string; name: string; file: Blob; pages: Page[] };
export type Field = string;
export type Source = { id: string; page: number; value?: string };
export type Fact = Source & { value: string; key: Field; excerpt?: string; origin?: string };
export type CaseKind = "judicial" | "administrative" | "advisory" | "extrajudicial";
export type FieldType = "text" | "date" | "money" | "select" | "list" | "reference";
export type FieldDefinition = {
  key: Field;
  label: string;
  type: FieldType;
  options?: string[];
  restricted?: boolean;
  archived?: boolean;
};
export type TemplateQuestion = {
  text: string;
  when?: { field: Field; operator: "missing" | "present" | "equals"; value?: string };
};
export type Template = {
  id: string;
  label: string;
  version: number;
  level: "general" | "guided" | "automated";
  fields: FieldDefinition[];
  questions: TemplateQuestion[];
  documents?: string[];
  roles?: string[];
};
export type FieldReview = {
  state: "confirmed" | "disputed" | "unreadable";
  reviewer?: string;
  at: number;
  source?: Source;
  note?: string;
};
export type ManualEvent = {
  id: string;
  date: string;
  description: string;
  source?: Source;
  restricted?: boolean;
};
export type Case = {
  id: string;
  uid?: string;
  title: string;
  report: string;
  docs: Doc[];
  edits: Record<string, string | undefined>;
  approved?: string;
  version: number;
  updated: number;
  topics?: string[];
  kind?: CaseKind;
  subject?: string;
  objective?: string;
  customFields?: FieldDefinition[];
  customTemplates?: Template[];
  fieldReviews?: Record<string, FieldReview>;
  events?: ManualEvent[];
  hiddenFields?: string[];
  draft?: string;
  work?: import("../work").Work;
  history?: import("../work").Snapshot[];
};
export type PageInput = {
  documentVersionId: string;
  documentName?: string;
  page: number;
  text: string;
  mode?: Page["mode"];
};
export type FieldState = "missing" | "unreadable" | "suggested" | "disputed" | "reported" | "confirmed";
export type Finding = { field: FieldDefinition; state: FieldState; value: string; sources: Fact[]; review?: FieldReview };
export type TimelineEvent = {
  key: string;
  date: string;
  description: string;
  source?: Source;
  restricted?: boolean;
  disputed?: boolean;
};
export type RuleResult = {
  candidates: Record<string, Fact[]>;
  warnings: string[];
  questions: string[];
  excluded: Source[];
  conflict: boolean;
  timeline: TimelineEvent[];
};
export type Rule = (item: Case, pages: PageInput[]) => RuleResult;
