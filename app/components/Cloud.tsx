"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CloudUpload, Database, LockKeyhole, RefreshCw } from "lucide-react";
import type { Case } from "../../lib/analyze";
import { projectCase, validCloudCase, type CloudCase } from "../../lib/local/cloud-data";
import {
  cloudRequest, flushPending, pdfDigest, pendingCopies, queueCopy, rememberRevision,
  resolveConflict, type PendingCopy, type RemoteCase, type RemoteOriginal, type RemoteSummary,
} from "../../lib/local/sync";
import "../cloud.css";

type Session = { enabled: boolean; member?: string; originals?: boolean };
type Page = { items: RemoteSummary[]; next: string | null };
type Operation = (member: string, signal: AbortSignal) => Promise<void>;

function Preview({ copy }: { copy: CloudCase | null }) {
  if (!copy) return <p>Remoção da cópia em nuvem.</p>;
  return (
    <div className="lastro-cloud-preview">
      <strong>{copy.title || "Caso sem título"} · {copy.id}</strong>
      {copy.subject && <p>{copy.subject}</p>}
      {copy.kind && <p>Natureza · {{
        judicial: "Judicial", administrative: "Administrativa", advisory: "Consultiva", extrajudicial: "Extrajudicial",
      }[copy.kind]}</p>}
      {copy.topics?.length ? <p>Áreas · {copy.topics.join(", ")}</p> : null}
      {copy.objective && <p>Objetivo · {copy.objective}</p>}
      {copy.report && <p>{copy.report}</p>}
      {!!Object.keys(copy.edits).length && <dl>
        {Object.entries(copy.edits).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
      </dl>}
      {!!copy.docs.length && <ul>{copy.docs.map((doc) => <li key={doc.id}>{doc.name} · {doc.pages} pág.</li>)}</ul>}
      {copy.work && <>
        <p>Etapa · {copy.work.stage}</p>
        <ul>
          {copy.work.people.map((person) => <li key={person.id}>{person.name} · {person.role} · {person.contact}</li>)}
          {copy.work.processes.map((entry) => <li key={entry.id}>{entry.number} · {entry.unit} · {entry.phase}</li>)}
          {copy.work.activities.map((entry) => <li key={entry.id}>
            {entry.type} · {entry.label} · {entry.date} {entry.time} {entry.zone} · {entry.owner} · {entry.done ? "Concluída" : "Pendente"}
          </li>)}
          {copy.work.amounts.map((entry) => <li key={entry.id}>
            {entry.label} · {new Intl.NumberFormat("pt-BR", { style: "currency", currency: entry.currency }).format(entry.cents / 100)}
          </li>)}
        </ul>
      </>}
    </div>
  );
}

export default function Cloud({ item, onImport }: { item?: Case; onImport: (item: Case) => Promise<void> }) {
  const [session, setSession] = useState<Session>();
  const [pending, setPending] = useState<PendingCopy[]>([]);
  const [page, setPage] = useState<Page>();
  const [remote, setRemote] = useState<RemoteCase>();
  const [verified, setVerified] = useState<Record<string, Blob>>({});
  const [preview, setPreview] = useState<CloudCase>();
  const [includeWork, setIncludeWork] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const lifecycle = useRef<AbortController | null>(null);
  const active = useRef(false);

  function hidePrivate() {
    setPage(undefined);
    setRemote(undefined);
    setVerified({});
    setPreview(undefined);
    setIncludeWork(false);
    setPending([]);
  }

  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;
    void fetch("/api/cloud/session", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (controller.signal.aborted) return;
        if (response.status === 401) setSession({ enabled: true });
        else if (response.status === 403) {
          setSession({ enabled: true });
          setNotice("Esta conta não tem acesso ao espaço privado.");
        } else if (response.ok) {
          const current: Session = await response.json();
          if (controller.signal.aborted) return;
          setSession(current);
          if (current.member) {
            const copies = await pendingCopies(current.member);
            if (!controller.signal.aborted) setPending(copies);
          }
        } else setNotice("Serviço de nuvem indisponível.");
      })
      .catch(() => {
        if (!controller.signal.aborted) setNotice("Sem conexão com o serviço de nuvem.");
      });
    return () => controller.abort();
  }, []);

  async function list(member: string, signal: AbortSignal, cursor?: string) {
    const { res, value } = await cloudRequest<Page>(
      member, cursor ? `cases?after=${encodeURIComponent(cursor)}` : "cases", signal,
    );
    if (!res.ok) throw Error(value.error || "Não foi possível consultar as cópias.");
    if (!signal.aborted) setPage((prior) => cursor ? { ...value, items: [...(prior?.items ?? []), ...value.items] } : value);
  }

  async function openCopy(member: string, signal: AbortSignal, uid: string) {
    const { res, value } = await cloudRequest<RemoteCase>(member, `cases/${uid}`, signal);
    if (!res.ok) throw Error(value.error || "Não foi possível abrir a cópia.");
    if (!signal.aborted) {
      setRemote(value);
      setVerified({});
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setNotice("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const signal = lifecycle.current?.signal;
    try {
      const login = await fetch("/api/auth/sign-in/email", {
        method: "POST", signal, cache: "no-store", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: data.get("email"), password: data.get("password"), rememberMe: false }),
      });
      form.reset();
      if (!login.ok) throw Error("Não foi possível entrar. Confira as credenciais da conta autorizada.");
      const response = await fetch("/api/cloud/session", { signal, cache: "no-store" });
      if (response.status === 403) {
        await fetch("/api/auth/sign-out", { method: "POST", signal, headers: { "content-type": "application/json" }, body: "{}" });
        throw Error("Esta conta não tem acesso ao espaço privado.");
      }
      if (!response.ok) throw Error("Não foi possível validar a sessão.");
      const current: Session = await response.json();
      if (!signal?.aborted && current.member) {
        hidePrivate();
        setSession(current);
        setPending(await pendingCopies(current.member));
      }
    } catch (error) {
      if (!signal?.aborted) setNotice(error instanceof Error ? error.message : "Serviço indisponível.");
    } finally {
      active.current = false;
      if (!signal?.aborted) setBusy(false);
    }
  }

  async function signOut() {
    lifecycle.current?.abort();
    const controller = new AbortController();
    lifecycle.current = controller;
    hidePrivate();
    setSession({ enabled: true });
    setNotice("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST", signal: controller.signal, cache: "no-store",
        headers: { "content-type": "application/json" }, body: "{}",
      });
      if (!response.ok) throw Error();
      setNotice("Sessão encerrada.");
    } catch {
      if (!controller.signal.aborted) {
        setNotice("Painel fechado. A rede não confirmou a saída da sessão.");
        setSession(session);
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function run(operation: Operation) {
    const member = session?.member;
    const signal = lifecycle.current?.signal;
    if (!member || !signal || signal.aborted || active.current) return;
    active.current = true;
    setBusy(true);
    setNotice("");
    try {
      await operation(member, signal);
    } catch (error) {
      if (!signal.aborted) setNotice(error instanceof Error ? error.message : "Serviço indisponível.");
    } finally {
      active.current = false;
      if (!signal.aborted) {
        setBusy(false);
        setPending(await pendingCopies(member).catch(() => []));
      }
    }
  }

  async function flush(member: string, signal: AbortSignal) {
    const result = await flushPending(member, signal);
    if (signal.aborted) return;
    if (result.accessLost) {
      hidePrivate();
      setSession({ enabled: true });
      signal.throwIfAborted();
    }
    setNotice(result.lastError || (result.sent ? "Cópia sincronizada." : "Fila conferida."));
    if (result.sent) {
      await list(member, signal);
      setRemote(undefined);
      setVerified({});
    }
  }

  function stage() {
    if (!item?.uid) return;
    const copy = projectCase(item, item.uid, includeWork);
    if (!validCloudCase(copy)) {
      setNotice("A ficha excede os limites da cópia. Revise campos, documentos e dados opcionais.");
      return;
    }
    setNotice("");
    setPreview(copy);
  }

  async function upload(member: string, signal: AbortSignal, uid: string, doc: Case["docs"][number]) {
    if (!window.confirm(`Copiar o PDF original “${doc.name}” para o armazenamento privado?`)) return;
    const digest = await pdfDigest(doc.file);
    signal.throwIfAborted();
    const reserve = await cloudRequest<{ id: string; url: string; warning: boolean }>(
      member, "files/sign", signal, "POST",
      { caseId: uid, documentId: doc.id, digest, bytes: doc.file.size },
    );
    if (!reserve.res.ok) throw Error(reserve.value.error || "Reserva indisponível.");
    const saved = await fetch(reserve.value.url, {
      method: "PUT", signal, credentials: "omit", redirect: "error",
      referrerPolicy: "no-referrer", headers: { "Content-Type": "application/pdf" }, body: doc.file,
    });
    if (!saved.ok) throw Error("O envio do original falhou. A cópia no dispositivo foi mantida.");
    const confirmation = await cloudRequest(member, "files/confirm", signal, "POST", { id: reserve.value.id });
    if (!confirmation.res.ok) throw Error(confirmation.value.error || "Original pendente de confirmação.");
    await openCopy(member, signal, uid);
    if (!signal.aborted) setNotice(reserve.value.warning ? "Original confirmado. Uso acima de 70% do orçamento interno." : "Original confirmado.");
  }

  async function verifyOriginal(member: string, signal: AbortSignal, file: RemoteOriginal) {
    const signed = await cloudRequest<{ url: string; digest: string; bytes: number; warning: boolean }>(
      member, `files/${file.id}`, signal, "POST",
    );
    if (!signed.res.ok) throw Error(signed.value.error || "Original indisponível.");
    const response = await fetch(signed.value.url, {
      cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal,
    });
    if (!response.ok) throw Error("A leitura do original falhou.");
    const blob = await response.blob();
    if (blob.size !== file.bytes || blob.size !== signed.value.bytes ||
        signed.value.digest !== file.digest || await pdfDigest(blob) !== file.digest) {
      throw Error("A integridade do original diverge. A cópia foi descartada.");
    }
    if (!signal.aborted) {
      setVerified((prior) => ({ ...prior, [file.id]: blob }));
      setNotice(signed.value.warning ? "Original verificado. Uso acima de 70% do orçamento interno." : "Original verificado e pronto para importar.");
    }
  }

  async function importCopy(member: string, signal: AbortSignal, copy: RemoteCase) {
    const { docs: metadata, work, ...payload } = copy.payload;
    const files = copy.originals.flatMap((original) => {
      const name = metadata.find((doc) => doc.id === original.documentId)?.name;
      return name && verified[original.id] ? [new File([verified[original.id]], name, { type: "application/pdf" })] : [];
    });
    const docs: Case["docs"] = [];
    if (files.length) {
      const { ingest } = await import("../../lib/pdf");
      const parsed = await ingest(files, [], (text) => { if (!signal.aborted) setNotice(text); });
      if (parsed.errors.length) throw Error(parsed.errors.join(" · "));
      docs.push(...parsed.docs);
    }
    signal.throwIfAborted();
    await onImport({
      ...payload, docs,
      ...(work && { work: { ...work, notes: "", references: [] } }),
      version: 1, updated: Date.now(),
    });
    await rememberRevision(member, payload.uid, copy.revision);
    if (!signal.aborted) setNotice("Cópia trazida para o dispositivo.");
  }

  return (
    <section className="lastro-cloud" aria-labelledby="lastro-cloud-title">
      <header>
        <div><Database size={20} aria-hidden="true" /><h2 id="lastro-cloud-title">Nuvem privada</h2></div>
        {session?.member && <button type="button" onClick={() => void signOut()}>Sair</button>}
      </header>
      {notice && <p className="lastro-cloud-notice" role="status">{notice}</p>}
      {!session && !notice && <p>Verificando a configuração…</p>}
      {session?.enabled === false && <p>Modo local ativo. As cópias em nuvem dependem da configuração do Lastro.</p>}
      {session?.enabled && !session.member && (
        <form onSubmit={(event) => void signIn(event)}>
          <label>E-mail <input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
          <label>Senha <input name="password" type="password" autoComplete="current-password" required maxLength={1024} /></label>
          <button type="submit" disabled={busy}><LockKeyhole size={16} /> Entrar</button>
        </form>
      )}
      {session?.member && <>
        <div className="lastro-cloud-actions">
          <button type="button" disabled={busy} onClick={() => void run(list)}><RefreshCw size={16} /> Consultar cópias</button>
          {pending.length > 0 && <button type="button" disabled={busy} onClick={() => void run(flush)}>Retomar {pending.length} pendente(s)</button>}
        </div>
        {item?.uid && <div className="lastro-cloud-box">
          <h3>Copiar caso aberto</h3>
          <p>Título, relato e campos podem conter dados pessoais. Notas privadas, histórico e texto de OCR ficam neste dispositivo.</p>
          <label className="lastro-cloud-check">
            <input type="checkbox" checked={includeWork} onChange={(event) => {
              setIncludeWork(event.currentTarget.checked);
              setPreview(undefined);
            }} /> Incluir partes e contatos, processos, agenda e valores
          </label>
          <button type="button" disabled={busy} onClick={stage}><CloudUpload size={16} /> Conferir o envio</button>
          {preview?.uid === item.uid && <div className="lastro-cloud-box">
            <h4>Conteúdo da cópia</h4>
            <Preview copy={preview} />
            <div className="lastro-cloud-actions">
              <button type="button" disabled={busy} onClick={() => void run(async (member, signal) => {
                await queueCopy(member, preview.uid, preview);
                setPreview(undefined);
                await flush(member, signal);
              })}>Confirmar cópia em nuvem</button>
              <button type="button" onClick={() => setPreview(undefined)}>Cancelar</button>
            </div>
          </div>}
        </div>}
        {pending.map((operation) => <div className="lastro-cloud-box" key={operation.operationId}>
          <h3>{operation.conflict ? "Conflito de versões" : "Pendente de sincronização"} · {operation.payload?.title || "Remoção"}</h3>
          {operation.conflict && <div className="lastro-cloud-versions">
            <details open><summary>Alteração pendente</summary><Preview copy={operation.payload} /></details>
            <details open><summary>Cópia na nuvem · revisão {operation.conflict.revision}</summary><Preview copy={operation.conflict.payload} /></details>
          </div>}
          <div className="lastro-cloud-actions">
            {operation.conflict?.payload && <button type="button" disabled={busy} onClick={() => void run(async (member, signal) => {
              await resolveConflict(member, operation, true);
              await flush(member, signal);
            })}>Aplicar minha versão à nuvem</button>}
            <button type="button" disabled={busy} onClick={() => void run(async (member) => {
              await resolveConflict(member, operation, false);
              setNotice("Envio retirado da fila. O caso continua no dispositivo.");
            })}>Retirar da fila</button>
          </div>
        </div>)}
        {page && <div className="lastro-cloud-box">
          <h3>Cópias disponíveis</h3>
          {page.items.length ? <ul className="lastro-cloud-list">{page.items.map((entry) => <li key={entry.uid}>
            <button type="button" disabled={busy} onClick={() => void run((member, signal) => openCopy(member, signal, entry.uid))}>
              {entry.title || "Caso sem título"} · {entry.id}
            </button>
            <span>Revisão {entry.revision}</span>
          </li>)}</ul> : <p>Nenhuma cópia enviada.</p>}
          {page.next && <button type="button" disabled={busy} onClick={() => void run((member, signal) => list(member, signal, page.next!))}>Mais cópias</button>}
        </div>}
        {remote && <div className="lastro-cloud-box">
          <h3>Cópia em nuvem · revisão {remote.revision}</h3>
          <Preview copy={remote.payload} />
          {!!remote.payload.docs.length && <h4>Originais</h4>}
          {remote.payload.docs.map((document) => {
            const original = remote.originals.find((file) => file.documentId === document.id);
            const local = item?.uid === remote.payload.uid && item.docs.find((doc) => doc.id === document.id);
            return <div className="lastro-cloud-file" key={document.id}>
              <span>{document.name} · {original ? verified[original.id] ? "verificado" : "disponível na nuvem" : "somente no dispositivo de origem"}</span>
              {session.originals && (
                original ? <div className="lastro-cloud-actions">
                  {!verified[original.id] && <button type="button" disabled={busy} onClick={() => void run((member, signal) => verifyOriginal(member, signal, original))}>Baixar e verificar</button>}
                  <button type="button" disabled={busy} onClick={() => void run(async (member, signal) => {
                    if (!window.confirm("Remover este original da nuvem?")) return;
                    const removed = await cloudRequest(member, `files/${original.id}`, signal, "DELETE");
                    if (!removed.res.ok) throw Error(removed.value.error || "Não foi possível remover o original.");
                    await openCopy(member, signal, remote.payload.uid);
                  })}>Remover original da nuvem</button>
                </div> : local && <button type="button" disabled={busy} onClick={() => void run((member, signal) => upload(member, signal, remote.payload.uid, local))}>Copiar PDF original</button>
              )}
            </div>;
          })}
          <div className="lastro-cloud-actions">
            <button type="button" disabled={busy} onClick={() => void run((member, signal) => importCopy(member, signal, remote))}>
              Trazer cópia para este dispositivo
            </button>
            <button type="button" disabled={busy || remote.originals.length > 0} onClick={() => void run(async (member, signal) => {
              if (!window.confirm("Excluir a cópia em nuvem?")) return;
              await queueCopy(member, remote.payload.uid, null, remote.revision);
              await flush(member, signal);
            })}>Excluir cópia em nuvem</button>
          </div>
        </div>}
      </>}
    </section>
  );
}
