import type { Field, Fact, Rule, RuleResult, Source } from "../domain/types";

export const labels: Record<string, string> = {
  order: "Nº do pedido",
  store: "Fornecedor",
  product: "Produto",
  total: "Valor total",
  expected: "Entrega prevista",
  status: "Rastreio",
  event: "Data do rastreio",
  protocol: "Protocolo SAC",
  support: "Situação do SAC",
  paid: "Valor pago",
  paymentDate: "Data do pagamento",
  price: "Preço do produto",
  shipping: "Frete",
  reception: "Portaria",
};
function orders(text: string) {
  return [
    ...text.matchAll(
      /(?:pedido|compra)\s*(?:n[º°o.]*)?\s*[:#-]?\s*([A-Z0-9-]*\d[A-Z0-9-]*)\b/gi,
    ),
  ].map((m) => m[1].toUpperCase());
}
const amount = /(R\$\s*[\d.]+,\d{2})/;
const date = /(\d{2}\/\d{2}\/\d{4})/;
const after = (key: RegExp, val: RegExp) =>
  new RegExp("(?:" + key.source + ")\\s*[:–-]?\\s*" + val.source, "i");
const tests: Record<Field, RegExp> = {
  store: after(/Fornecedor|Vendedor|Loja\b(?=\s*:)/, /([^\n•|]{2,65})/),
  product: after(/Produto\b(?!\s*R\$)/, /([^\n•|]{2,80})/),
  total: after(/Total do pedido|Valor total|Total da compra|\bTotal/, amount),
  price: after(/Preço do produto|Valor do produto/, amount),
  paid: after(/Valor pago|Pagamento efetuado/, amount),
  shipping: after(/Frete/, amount),
  expected: after(
    /Entrega (?:prometida|prevista|até)|Previsão de entrega|Prazo de entrega/,
    /(?:até\s*)?(\d{2}\/\d{2}\/\d{4})/,
  ),
  paymentDate: after(/Data do pagamento|Pago em/, date),
  protocol: after(
    /Protocolo(?: de atendimento)?/,
    /(?:n[º°o.]*)?\s*([\dA-Z-]*\d[\dA-Z-]*)/,
  ),
  support: after(
    /Situação|Status/,
    /(Apuração em andamento|Em apuração|Em análise|Aberto|Encerrado|Resolvido)/,
  ),
  reception: /(Não localizamos registro de recebimento)/i,
};
const tracking =
  /(não entregue|entregue|saiu para entrega|em trânsito|entrega confirmada|devolvido ao remetente|aguardando retirada)/i;
export const consumerRule: Rule = (c, pages) => {
  const facts: Partial<Record<Field, Fact>> = {};
  const candidates: RuleResult["candidates"] = {};
  const warnings: string[] = [];
  const excluded: Source[] = [];
  const primary = (
    c.edits.order ||
    orders(c.report)[0] ||
    pages.filter(p => p.mode !== "Ilegível").flatMap((p) => orders(p.text))[0] ||
    ""
  )
    .trim()
    .toUpperCase();
  const ordersByDocument = new Map<string, Set<string>>();
  for (const page of pages) {
    const ids = ordersByDocument.get(page.documentVersionId) ?? new Set<string>();
    if (page.mode !== "Ilegível") for (const id of orders(page.text)) ids.add(id);
    ordersByDocument.set(page.documentVersionId, ids);
  }
  for (const { text, mode, page, documentVersionId: id, documentName } of pages) {
      if (mode === "Ilegível") continue;
      const source = { id, page };
      const ids = orders(text);
      function add(key: Field, value: string, excerpt = value) {
        const clean =
          key === "product" && mode === "OCR"
            ? value.trim().replace(/\s+[e•·]\s+\d+\s+unidades?$/i, "")
            : value.trim();
        if (!clean) return;
        const prior = facts[key];
        const fact = { ...source, key, value: clean, excerpt: excerpt.trim(), origin: "consumer.delivery@1" };
        const matches = candidates[key] ??= [];
        if (matches.some(match => match.id === id && match.page === page && match.value === clean)) return;
        matches.push(fact);
        if (prior && prior.value !== clean)
          warnings.push(
            labels[key] +
              " diverge em " +
              (documentName ?? id) +
              ", p. " +
              page +
              " (" +
              clean +
              "). Confira as fontes.",
          );
        else if (!prior) facts[key] = fact;
      }
      if (
        primary &&
        (ids.some((id) => id !== primary) ||
          (!ids.length && [...(ordersByDocument.get(id) ?? [])].some((id) => id !== primary)))
      ) {
        excluded.push(source);
        warnings.push(
          "Possível outro pedido. " +
            (documentName ?? id) +
            ", p. " +
            page +
            " ficou fora da análise.",
        );
        continue;
      }
      if (ids.length) add("order", ids[0]);
      // A instituição que processa o pagamento pode ser diferente do vendedor.
      const shop = text.match(
        /(?:^|\n)[ \t]*(Loja [^\n•|:/]{2,55}?)[ \t]*(?:•|\||\/|\n)/i,
      );
      if (shop) add("store", shop[1]);
      for (const [key, re] of Object.entries(tests)) {
        const match = text.match(re);
        if (match) add(key, match[1], match[0]);
      }
      if (
        /rastreio|rastreamento|transporte|status da entrega|entrega confirmada|objeto entregue/i.test(
          text,
        )
      ) {
        const last = [
          ...text.matchAll(
            new RegExp(date.source + "\\s*[-:–]?\\s*" + tracking.source, "gi"),
          ),
        ].at(-1);
        if (last) {
          add("status", last[2], last[0]);
          add("event", last[1], last[0]);
        } else {
          const state = text.match(tracking);
          if (state) add("status", state[1]);
        }
      }
  }
  const value = (key: Field) => c.edits[key] ?? facts[key]?.value ?? "";
  const delivered = /^(entregue|entrega confirmada)$/i.test(value("status"));
  const denies =
    /não (?:foi )?receb|não (?:foi )?entreg|não chegou|ninguém recebeu|não (?:o |a )?recebi/i.test(
      c.report,
    );
  const conflict = delivered && denies;
  if (
    value("total") &&
    value("paid") &&
    value("total").replace(/\s/g, "") !== value("paid").replace(/\s/g, "")
  )
    warnings.push(
      "O total difere do pagamento identificado. Confira parcelas e descontos.",
    );
  const questions: string[] = [];
  if (!value("order")) questions.push("Qual é o número do pedido?");
  if (!value("paid")) questions.push("Você tem o comprovante de pagamento?");
  if (!value("expected"))
    questions.push("Qual prazo de entrega a loja informou?");
  if (!value("status")) questions.push("Você tem o histórico de rastreamento?");
  if (conflict)
    questions.push(
      "Alguém no endereço recebeu a encomenda? A loja enviou um comprovante da entrega?",
    );
  if (!value("protocol"))
    questions.push("Você entrou em contato com a loja e recebeu um protocolo?");
  else if (!/resolvido|encerrado/i.test(value("support")))
    questions.push("A loja respondeu ao protocolo " + value("protocol") + "?");
  const timeline = (["paymentDate", "expected", "event"] as const)
    .filter((k) => value(k))
    .map((k) => ({
      key: k,
      date: value(k),
      source: c.edits[k] === undefined ? facts[k] : undefined,
      description:
        k === "paymentDate"
          ? "Pagamento " + value("paid")
          : k === "expected"
            ? "Entrega prevista"
            : "Rastreio • " + value("status"),
    }));
  return { candidates, conflict, warnings, questions, excluded, timeline };
};
