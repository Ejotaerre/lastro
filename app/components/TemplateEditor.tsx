import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Case, FieldDefinition, Template } from "../../lib/analyze";
import type { FieldType, TemplateQuestion } from "../../lib/domain/types";
import { loadTemplate, templateRef, topicIds } from "../../lib/templates/registry";
import "../analysis.css";

const typeLabels: Record<FieldType, string> = {
  text: "Texto", date: "Data", money: "Valor com moeda",
  select: "Seleção", list: "Lista", reference: "Referência",
};
const makeId = (prefix: string) => `${prefix}.${crypto.randomUUID()}`;
const newField = (prefix: string): FieldDefinition => ({ key: makeId(prefix), label: "", type: "text" });
const newTemplate = (): Template => ({
  id: makeId("custom"), label: "", version: 1, level: "guided", fields: [], questions: [],
});

function FieldInputs({ field, set }: { field: FieldDefinition; set: (field: FieldDefinition) => void }) {
  return <>
    <label>Nome do campo
      <input value={field.label} onChange={e => set({ ...field, label: e.target.value })} maxLength={100} required />
    </label>
    <label>Tipo
      <select value={field.type} onChange={e => set({ ...field, type: e.target.value as FieldType, options: undefined })}>
        {Object.entries(typeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select>
    </label>
    {field.type === "select" && <label>Opções, uma por linha
      <textarea rows={3} value={field.options?.join("\n") ?? ""} onChange={e => set({ ...field, options: e.target.value.split("\n") })} required />
    </label>}
    <label className="analysis-checkbox">
      <input type="checkbox" checked={field.restricted ?? false} onChange={e => set({ ...field, restricted: e.target.checked })} />
      Restringir no resumo compartilhável
    </label>
  </>;
}

function normalizeField(field: FieldDefinition): FieldDefinition {
  return {
    ...field, label: field.label.trim(),
    options: field.type === "select" ? [...new Set(field.options?.map(value => value.trim()).filter(Boolean))] : undefined,
  };
}

function changes(previous: Template | undefined, next: Template) {
  const before = new Map(previous?.fields.map(field => [field.key, field]));
  const after = new Set(next.fields.map(field => field.key));
  const items = next.fields.flatMap(field => {
    const prior = before.get(field.key);
    if (!prior) return [`Adicionar ${field.label || "campo sem nome"}`];
    return JSON.stringify(prior) === JSON.stringify(field) ? [] : [`Alterar ${prior.label}${prior.label === field.label ? "" : ` para ${field.label}`}`];
  });
  for (const [key, field] of before) if (!after.has(key)) items.push(`Arquivar ${field.label}`);
  if (previous?.label && previous.label !== next.label) items.push(`Renomear ${previous.label} para ${next.label}`);
  if (JSON.stringify(previous?.questions ?? []) !== JSON.stringify(next.questions)) items.push("Alterar as perguntas do roteiro");
  return items;
}

export default function TemplateEditor({ item, onSave }: { item: Case; onSave: (patch: Partial<Case>) => void }) {
  const [model, setModel] = useState<Template>();
  const [singleField, setSingleField] = useState<FieldDefinition>();
  const [error, setError] = useState("");
  const custom = item.customTemplates ?? [];
  const topics = topicIds(item);
  const latest = [...new Set(custom.map(template => template.id))].map(id => loadTemplate(id, undefined, custom)!);
  const previous = model ? loadTemplate(model.id, undefined, custom) : undefined;
  const preview = model ? changes(previous, model) : [];

  function updateQuestion(index: number, question: TemplateQuestion) {
    if (model) setModel({ ...model, questions: model.questions.map((entry, i) => index === i ? question : entry) });
  }

  function activate(template: Template) {
    return [...topics.filter(id => id.split("@")[0] !== template.id), templateRef(template)];
  }

  function saveModel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!model) return;
    const next: Template = {
      ...model, label: model.label.trim(),
      version: previous ? previous.version + 1 : 1,
      fields: model.fields.map(normalizeField),
      questions: model.questions.map(question => ({ ...question, text: question.text.trim() })),
    };
    const keys = new Set(next.fields.map(field => field.key));
    if (!next.label || next.fields.some(field => !field.label || (field.type === "select" && !field.options?.length))) {
      setError("Preencha os nomes e as opções dos campos de seleção.");
      return;
    }
    if (next.questions.some(question => !question.text || (question.when && (!keys.has(question.when.field) ||
      (question.when.operator === "equals" && !question.when.value?.trim()))))) {
      setError("Complete o texto e as condições das perguntas. Use um campo desta versão.");
      return;
    }
    onSave({ customTemplates: [...custom, next], topics: activate(next) });
    setError("");
    setModel(undefined);
  }

  function saveField(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!singleField) return;
    const field = normalizeField(singleField);
    if (!field.label || (field.type === "select" && !field.options?.length)) {
      setError("Informe o nome do campo e as opções da seleção.");
      return;
    }
    onSave({ customFields: [...(item.customFields ?? []).filter(entry => entry.key !== field.key), field] });
    setError("");
    setSingleField(undefined);
  }

  function chooseModel(template?: Template) {
    setError("");
    setSingleField(undefined);
    setModel(template);
  }
  function chooseField(field?: FieldDefinition) {
    setError("");
    setModel(undefined);
    setSingleField(field);
  }
  return (
    <section className="template-editor" aria-label="Campos e modelos">
      <div className="template-section">
        <h3>Campos deste caso</h3>
        {(item.customFields ?? []).map(field => (
          <div key={field.key} className="template-list-entry">
            <span>{field.label} <small>{field.archived ? "Arquivado" : typeLabels[field.type]}</small></span>
            <div className="analysis-actions">
              <button className="outline" onClick={() => chooseField(field)}>Editar</button>
              <button className="outline" onClick={() => onSave({
                customFields: item.customFields?.map(entry => entry.key === field.key ? { ...entry, archived: !entry.archived } : entry),
              })}>{field.archived ? "Reativar" : "Arquivar"}</button>
            </div>
          </div>
        ))}
        {!singleField && <button className="outline" onClick={() => chooseField(newField("case"))}><Plus />Adicionar campo</button>}
        {singleField && <form className="analysis-form" onSubmit={saveField}>
          <FieldInputs field={singleField} set={setSingleField} />
          {error && <p role="alert">{error}</p>}
          <div className="analysis-actions">
            <button className="outline" type="button" onClick={() => chooseField()}>Cancelar</button>
            <button className="primary">Salvar campo</button>
          </div>
        </form>}
      </div>
      <div className="template-section">
        <h3>Modelos personalizados</h3>
        {latest.map(template => {
          const topic = topics.find(id => id.split("@")[0] === template.id);
          const selected = topic ? loadTemplate(topic, undefined, custom) : undefined;
          const versions = custom.filter(entry => entry.id === template.id).toSorted((a, b) => b.version - a.version);
          return (
            <div key={template.id} className="template-list-entry">
              <label>{template.label}
                <select value={selected ? templateRef(selected) : ""} onChange={e => {
                  const current = loadTemplate(e.target.value, undefined, custom);
                  onSave({ topics: current ? activate(current) : topics.filter(id => id.split("@")[0] !== template.id) });
                }}>
                  <option value="">Fora do roteiro ativo</option>
                  {versions.map(entry => <option key={entry.version} value={templateRef(entry)}>Versão {entry.version}</option>)}
                </select>
              </label>
              <button className="outline" onClick={() => chooseModel(template)}>Criar nova versão</button>
            </div>
          );
        })}
        {!model && <button className="outline" onClick={() => chooseModel(newTemplate())}><Plus />Criar modelo</button>}
        {model && <form className="analysis-form" onSubmit={saveModel}>
          <label>Nome do modelo
            <input value={model.label} onChange={e => setModel({ ...model, label: e.target.value })} required maxLength={100} />
          </label>
          {model.fields.map((field, index) => <fieldset key={field.key}>
            <legend>{field.label || "Novo campo"}</legend>
            <FieldInputs field={field} set={next => setModel({ ...model, fields: model.fields.map((entry, i) => index === i ? next : entry) })} />
            <button className="outline" type="button" onClick={() => setModel({ ...model, fields: model.fields.filter(entry => entry.key !== field.key) })}><Trash2 />Retirar da nova versão</button>
          </fieldset>)}
          <button className="outline" type="button" onClick={() => setModel({ ...model, fields: [...model.fields, newField(model.id)] })}><Plus />Adicionar campo ao modelo</button>
          {model.questions.map((question, index) => (
            <fieldset key={index}>
              <legend>Pergunta sugerida</legend>
              <label>Texto da pergunta
                <input value={question.text} onChange={e => updateQuestion(index, { ...question, text: e.target.value })} required maxLength={300} />
              </label>
              <label>Mostrar pergunta
                <select value={question.when?.operator ?? ""} onChange={e => {
                  const operator = e.target.value as NonNullable<TemplateQuestion["when"]>["operator"] | "";
                  updateQuestion(index, { ...question, when: operator ? { operator, field: question.when?.field || model.fields[0]?.key || "" } : undefined });
                }}>
                  <option value="">Sempre</option>
                  <option value="missing">Quando o campo estiver vazio</option>
                  <option value="present">Quando o campo estiver preenchido</option>
                  <option value="equals">Quando o campo tiver um valor específico</option>
                </select>
              </label>
              {question.when && <label>Campo da condição
                <select value={question.when.field} onChange={e => updateQuestion(index, { ...question, when: { ...question.when!, field: e.target.value } })} required>
                  <option value="">Selecione um campo</option>
                  {model.fields.map(field => <option key={field.key} value={field.key}>{field.label || "Campo sem nome"}</option>)}
                </select>
              </label>}
              {question.when?.operator === "equals" && <label>Valor esperado
                <input value={question.when.value ?? ""} onChange={e => updateQuestion(index, { ...question, when: { ...question.when!, value: e.target.value } })} required />
              </label>}
              <button className="outline" type="button" onClick={() => setModel({ ...model, questions: model.questions.filter((_, i) => index !== i) })}><Trash2 />Retirar pergunta</button>
            </fieldset>
          ))}
          <button className="outline" type="button" onClick={() => setModel({ ...model, questions: [...model.questions, { text: "" }] })}><Plus />Adicionar pergunta</button>
          <div className="template-preview">
            <h4>{previous ? `Versão ${previous.version + 1} · prévia` : "Versão 1 · prévia"}</h4>
            {preview.length ? <ul>{preview.map((change, i) => <li key={i}>{change}</li>)}</ul> : <p>Nenhuma mudança nos campos ou perguntas.</p>}
            {previous && <p>As versões anteriores e os valores arquivados continuam disponíveis.</p>}
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="analysis-actions">
            <button className="outline" type="button" onClick={() => chooseModel()}>Cancelar</button>
            <button className="primary">Salvar e aplicar versão</button>
          </div>
        </form>}
      </div>
    </section>
  );
}
