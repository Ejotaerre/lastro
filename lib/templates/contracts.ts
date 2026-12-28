import { datePattern, labelledRule, linePattern, moneyPattern } from "./labelled.ts";

export const contractId = "civil.contracts";
export const contractRule = labelledRule(contractId, {
  identifier: ["Identificador do contrato|Número do contrato", linePattern],
  parties: ["Partes do contrato|Partes", linePattern],
  clause: ["Cláusula aplicável|Cláusula", linePattern],
  obligation: ["Obrigação contratual|Objeto do contrato", linePattern],
  due: ["Vencimento da obrigação|Data de vencimento", datePattern],
  expected: ["Valor contratado|Valor previsto no contrato", moneyPattern],
  charged: ["Valor cobrado", moneyPattern],
  paid: ["Valor pago", moneyPattern],
  payment: ["Data do pagamento", datePattern],
}, "Identificador do contrato|Número do contrato");
