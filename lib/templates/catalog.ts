import type { FieldDefinition, FieldType, Template } from "../domain/types";
import { labels } from "./consumer.ts";

type FieldSpec = [key: string, label: string, type?: FieldType, restricted?: boolean];
type QuestionSpec = [field: string, question: string];

function guide(
  id: string,
  label: string,
  fields: FieldSpec[],
  questions: QuestionSpec[],
  documents: string[],
  roles: string[],
  level: Template["level"] = "guided",
): Template {
  return {
    id, label, version: 1, level,
    fields: fields.map(([key, label, type = "text", restricted]) => ({
      key: `${id}.${key}`, label, type, restricted,
    })),
    questions: questions.map(([field, text]) => ({ text, when: { field: `${id}.${field}`, operator: "missing" } })),
    documents, roles,
  };
}

const deliveryDates = new Set(["paymentDate", "expected", "event"]);
const deliveryAmounts = new Set(["price", "shipping", "total", "paid"]);
export const generalId = "general";
export const consumerId = "consumer.delivery";
export const catalog: Template[] = [
  guide(generalId, "Geral", [
    ["facts", "Fatos informados", "list"],
    ["requests", "Pedidos ou providências", "list"],
    ["reference", "Referência do caso", "reference"],
  ], [], [], [], "general"),
  {
    id: consumerId, label: "Consumo · entrega contestada", version: 1, level: "automated",
    fields: Object.entries(labels).map(([key, label]): FieldDefinition => ({
      key, label, type: deliveryDates.has(key) ? "date" : deliveryAmounts.has(key) ? "money" : "text",
    })),
    questions: [],
    documents: ["Comprovante de compra e pagamento", "Histórico de rastreamento", "Atendimento do fornecedor"],
    roles: ["Consumidor", "Fornecedor", "Transportadora"],
  },
  guide("employment.termination", "Trabalho · fim de vínculo", [
    ["identifier", "Identificador do vínculo", "reference"],
    ["employee", "Empregado"], ["employer", "Empregador"], ["admission", "Data de admissão", "date"],
    ["termination", "Data de desligamento", "date"], ["role", "Função"],
    ["receipt", "Valor do recibo de rescisão", "money"],
  ], [
    ["admission", "Qual é a data de admissão informada no contrato ou no registro?"],
    ["termination", "Quais documentos informam a data do desligamento?"],
    ["receipt", "Há recibos dos valores pagos na saída?"],
  ], ["Contrato ou registro do vínculo", "Recibos de pagamento", "Termo de rescisão"], ["Empregado", "Empregador"]),
  guide("civil.contracts", "Cível · contratos e cobrança", [
    ["identifier", "Identificador do contrato", "reference"], ["parties", "Partes do contrato"], ["clause", "Cláusula aplicável"],
    ["obligation", "Obrigação contratual"], ["due", "Vencimento da obrigação", "date"],
    ["expected", "Valor contratado", "money"], ["charged", "Valor cobrado", "money"],
    ["paid", "Valor pago", "money"], ["payment", "Data do pagamento", "date"],
  ], [
    ["obligation", "Qual obrigação está em discussão e onde está registrada?"],
    ["due", "O contrato informa o vencimento da obrigação?"],
    ["charged", "Há documento que indique o valor cobrado?"],
    ["paid", "Há comprovante do pagamento ou informação de que ainda está em aberto?"],
  ], ["Contrato e aditivos", "Documentos da cobrança", "Comprovantes de pagamento"], ["Contratante", "Contratado", "Credor", "Devedor"]),
  guide("family.succession", "Família e sucessões", [
    ["relationship", "Vínculos familiares", "list", true], ["representative", "Representação", "text", true],
    ["assets", "Bens informados", "list", true], ["date", "Data do ato", "date"],
    ["record", "Referência do documento", "reference", true],
  ], [
    ["relationship", "Quais vínculos precisam ser documentados?"],
    ["record", "Há certidão, decisão ou instrumento relacionado?"],
  ], ["Certidões pertinentes", "Instrumentos de representação", "Documentos dos bens"], ["Interessado", "Representante", "Herdeiro"]),
  guide("socialsecurity.benefits", "Previdenciário", [
    ["benefit", "Benefício solicitado"], ["application", "Data do requerimento", "date"],
    ["decision", "Data da decisão", "date"], ["periods", "Períodos a conferir", "list", true],
    ["statement", "Referência do extrato", "reference", true],
  ], [
    ["application", "Há protocolo do requerimento com a data?"],
    ["periods", "Quais períodos constam dos comprovantes ou extratos?"],
  ], ["Requerimento", "Comunicado da decisão", "Extratos e comprovantes dos períodos"], ["Requerente", "Órgão responsável"]),
  guide("property.realestate", "Imobiliário", [
    ["property", "Identificação do imóvel"], ["registry", "Matrícula e cartório", "reference"],
    ["agreement", "Contrato relacionado", "reference"], ["occupancy", "Situação da ocupação"], ["guarantee", "Garantias", "list"],
  ], [
    ["registry", "Qual matrícula e cartório correspondem ao imóvel?"],
    ["agreement", "Há contrato ou aditivo que identifique o imóvel?"],
  ], ["Certidão de matrícula", "Contrato e aditivos", "Comprovantes de ocupação ou garantia"], ["Proprietário", "Possuidor", "Locador", "Locatário"]),
  guide("corporate.organization", "Empresarial e societário", [
    ["entity", "Sociedade"], ["partners", "Sócios ou administradores", "list"],
    ["authority", "Poderes registrados"], ["instrument", "Instrumento e versão", "reference"], ["change", "Data da alteração", "date"],
  ], [
    ["instrument", "Qual versão do instrumento societário foi consultada?"],
    ["authority", "Quais poderes estão registrados no instrumento?"],
  ], ["Ato constitutivo", "Alterações", "Instrumentos de representação"], ["Sócio", "Administrador", "Representante"]),
  guide("criminal.records", "Penal", [
    ["people", "Pessoas e papéis", "list", true], ["act", "Ato registrado"],
    ["date", "Data do ato", "date"], ["statements", "Declarações e versões", "list", true],
    ["chain", "Referência e origem do registro", "reference", true],
  ], [
    ["statements", "Quais declarações estão documentadas e quem as prestou?"],
    ["chain", "Qual documento registra a origem e o percurso do material?"],
  ], ["Termos de declaração", "Registros dos atos", "Documentação da origem do material"], ["Declarante", "Investigado", "Ofendido", "Representante"]),
  guide("tax.assessment", "Tributário", [
    ["tax", "Tributo"], ["period", "Competência"], ["notice", "Identificador do lançamento", "reference"],
    ["amount", "Valor lançado", "money"], ["payment", "Pagamento registrado", "money"], ["challenge", "Data da impugnação", "date"],
  ], [
    ["period", "Qual competência consta do lançamento?"],
    ["notice", "Há notificação ou documento que identifique o lançamento?"],
  ], ["Notificação ou lançamento", "Comprovantes de pagamento", "Impugnação e protocolo"], ["Contribuinte", "Órgão arrecadador"]),
  guide("administrative.proceeding", "Administrativo", [
    ["body", "Órgão"], ["file", "Número do expediente", "reference"], ["decision", "Data da decisão", "date"],
    ["notice", "Data da ciência", "date"], ["appeal", "Data do recurso", "date"],
  ], [
    ["decision", "Qual data consta do ato ou da decisão?"],
    ["notice", "Há registro separado da data de ciência?"],
  ], ["Expediente", "Decisão", "Registro de ciência", "Recurso e protocolo"], ["Interessado", "Órgão responsável"]),
  guide("health.sensitive", "Saúde e temas sensíveis", [
    ["entity", "Entidade responsável"], ["request", "Solicitação"], ["care", "Detalhes do atendimento", "list", true],
    ["response", "Resposta da entidade"], ["date", "Data da resposta", "date"], ["record", "Referência do registro", "reference", true],
  ], [
    ["request", "Qual solicitação foi registrada junto à entidade?"],
    ["response", "Há resposta documentada da entidade?"],
  ], ["Protocolo da solicitação", "Resposta da entidade", "Documentos indispensáveis à análise"], ["Interessado", "Entidade responsável", "Representante"]),
];
