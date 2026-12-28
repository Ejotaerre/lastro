import { suggest } from "./provider.ts";
import type { PageInput } from "./validate.ts";

const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<{ pages: PageInput[]; question: string }>) => void) | null;
  postMessage(message: unknown): void;
};

scope.onmessage = async ({ data }) => {
  try {
    scope.postMessage({ findings: await suggest(data.pages, data.question, "expanded") });
  } catch {
    scope.postMessage({ failed: true });
  }
};
