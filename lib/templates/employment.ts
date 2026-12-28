import {
  datePattern,
  labelledRule,
  linePattern,
  moneyPattern,
} from "./labelled.ts";

export const employmentId = "employment.termination";
export const employmentRule = labelledRule(
  employmentId,
  {
    identifier: ["Identificador do vínculo|Matrícula funcional", linePattern],
    employee: ["Empregado(?:[(]a[)])?", linePattern],
    employer: ["Empregador(?:[(]a[)])?", linePattern],
    admission: ["Data de admissão|Admissão", datePattern],
    termination: [
      "Data de desligamento|Data de saída|Desligamento|Saída",
      datePattern,
    ],
    role: ["Função(?: exercida)?|Cargo", linePattern],
    receipt: [
      "Valor do recibo de rescisão|Valor pago na rescisão",
      moneyPattern,
    ],
  },
  "Identificador do vínculo|Matrícula funcional",
);
