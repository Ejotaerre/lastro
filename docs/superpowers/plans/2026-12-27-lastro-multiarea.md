# Lastro multiárea • Plano de implementação

> **Para execução por agentes** — aplicar o fluxo de `superpowers:executing-plans` ou `superpowers:subagent-driven-development` conforme o método escolhido para a execução. Usar as caixas de verificação para acompanhar as entregas. A execução individual sequencial é a recomendação para este projeto.

**Objetivo** — permitir que uma pessoa organize e acompanhe casos judiciais e extrajudiciais de qualquer assunto, com automação verificável por especialidade e sincronização opcional.

**Arquitetura** — manter a leitura de arquivos no navegador. Isolar o domínio das regras de consumo. Um único projeto Next.js fornece interface e rotas privadas para PostgreSQL e arquivos no Neon. Preservar o modo local independente de credenciais.

**Tecnologias** — Next.js App Router, TypeScript, IndexedDB, PDF.js, Tesseract.js, Node.js 24 ou 26, Neon PostgreSQL, autenticação gerenciada, armazenamento privado de objetos e Vercel Hobby.

**Especificação** — [Lastro 2, comportamento, limites, fontes e critérios](../../lastro-v2.md). As tarefas 01–14 estão planejadas. Nenhuma delas representa implantação concluída.

## Restrições globais

- R$ 0 em serviços. Uso pessoal, dados fictícios, sem cartão, planos pagos ou APIs tarifadas. Nenhuma integração é obrigatória para abrir e editar um caso local.
- Preservar o endereço local `http://127.0.0.1:3000`, os originais e o banco `lastro-v1` durante a transição. Limites iniciais por caso de 12 PDFs, 15 MiB por arquivo e 40 páginas por PDF. Cada rejeição informa o motivo. O registro manual funciona sem arquivo.
- Isolar os exemplos fictícios, o espaço local e cada proprietário autenticado. Autorização sempre no servidor. Não confiar em IDs de usuário enviados pelo cliente. A cópia em nuvem depende de adesão explícita por caso.
- Alertar em 70% e pausar operações grandes a partir de 80% de uso projetado. Verificar plano e região antes de ativar serviços. Sem cota verificada para arquivos, preservar o modo local.
- Nenhuma geração, protocolo, comunicação externa, cálculo definitivo de prazo ou conclusão jurídica sem revisão. O sistema não envia nem protocola automaticamente. O gabarito só entra nos testes.

## Pontos de revisão

| Risco | Resultado observável | Teste |
|---|---|---|
| Importar duas vezes ou trazer um arquivo incompleto | Sem duplicação nem remoção do original | 01 |
| Texto de outra área contém “pedido” ou “entregue” | Nunca aciona regras de entrega no modo geral | 02 |
| Usuário troca de conta e a fila antiga continua | A fila para e o novo usuário não consegue descobrir os dados | 04–06 |
| Upload expira, cota acaba ou duas abas editam | Rascunho recuperável, estado explícito e nenhum sobrescrito silencioso | 06–07 |
| Documento ou fonte muda depois da revisão | Histórico preservado e nova versão marcada para conferência | 09–12 |

## Mapa de alterações

| Atual | Destino e responsabilidade |
|---|---|
| `app/page.tsx` | Página inicial e navegação. Extrair diálogos e armazenamento para `app/components/` e `lib/local/`. A página hoje contém a biblioteca inteira, links e rótulo fixo de consumo. |
| `lib/analyze.ts` | Migrar regras de compra para `lib/templates/consumer.ts`. Manter adaptador para testes legados até concluir a migração. |
| `lib/pdf.ts`, `app/Viewer.tsx` | Preservar leitura local, paginação e realce. Separar obtenção do Blob da exibição. |
| `app/Analysis.tsx` | Remover os seis campos fixos e o texto de entrega da tela geral. Criar `app/components/CaseReview.tsx` e `app/components/Dossier.tsx`. |
| `app/api/`, `lib/server/`, `db/migrations/` | Rotas autenticadas, validação, transações, políticas e conectores de fontes. Criar estes diretórios na execução. |
| `tests/triagem.test.mjs`, `exemplos/caso-041/` | Preservar os seis testes do MVP e acrescentar testes de domínio, banco e navegador. |

### Contratos compartilhados

```ts
type ID = string
type Scope = 'local' | 'record' | 'files'
type Origin = { documentVersionId: ID, page: number, quote: string }
type Finding = {
  id: ID, field: string, value: string | null, sources: Origin[],
  state: 'suggested' | 'confirmed' | 'disputed' | 'missing' | 'unreadable' | 'rejected',
  author: 'report' | 'human' | 'rule' | 'model'
}
type Entry = { id: ID, text: string, role: string, date?: string }
type CaseV2 = {
  id: ID, title: string, number: string, scope: Scope, revision: number,
  kind: 'judicial' | 'administrative' | 'advisory' | 'extrajudicial',
  topics: string[], templates: string[], reports: Entry[], findings: Finding[]
}
type PageInput = { documentVersionId: ID, page: number, text: string }
type Review = { findings: Finding[], questions: string[], warnings: string[] }
type Rule = (item: CaseV2, pages: PageInput[]) => Review
type Change = { opId: ID, caseId: ID, baseRevision: number, patch: Record<string,unknown> }
type Result = { kind:'ok', revision:number } | { kind:'conflict', current:CaseV2 }
```

IDs internos em UUID. O número visível do caso é independente do número judicial. Página física começa em 1. Datas civis usam AAAA-MM-DD. Compromissos guardam instante e fuso IANA. Valores monetários usam centavos e moeda. Um campo aceita vários achados. Dados manuais preservam autoria e dispensam citação documental. Versões de anexo são imutáveis.

### Modelo relacional mínimo

| Migração | Tabelas e regras |
|---|---|
| 0001 | `workspaces`, `memberships`, `cases`, `case_revisions`, `sync_operations`, `audit_events`. Únicos por espaço e identificador de operação, versão por caso. Índice por espaço e atualização decrescente. |
| 0002 | `documents`, `document_versions`, `upload_reservations`, `findings`, `finding_sources`. Hash por caso e arquivo, chave de objeto aleatória, tamanho e estado de disponibilidade. A fonte referencia versão do mesmo caso. |
| 0003 | `contacts`, `case_roles`, `proceedings`, `events`, `tasks`, `notes`, `amounts`. Relações muitos para muitos por papel. Índices por espaço, situação e vencimento. |
| 0004 | `templates`, `template_versions`, `case_templates`, `reviews`, `exports`, `legal_sources`, `source_versions`, `research_links`. Fixar revisões e versões em cada aprovação. |

Usar chaves estrangeiras compostas que incluam o espaço e, quando aplicável, o caso. Adotar validação estrita para JSON de configurações e alterações. Guardar diferenças ou versões compactas das fichas, sem duplicar binários nem OCR integral. Executar migrações por conexão administrativa separada. A aplicação usa conexão agrupada e papel sem privilégios de proprietário. Consultar [políticas PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) e [pool do Neon](https://neon.com/docs/connect/connection-pooling).

## Como executar as tarefas

Cada tarefa é uma entrega testável. Começar pela falha prevista no teste indicado. Manter `npm test` e `npm run check` verdes em cada tarefa. Ao fechar cada entrega A–E, executar `npm run build` com o servidor local parado e repetir o percurso de aceitação. Comandos e arquivos novos abaixo são alvos da implementação futura.

A pasta atual não é um repositório Git. Ao começar a implementação, criar histórico local e revisar `.gitignore`, `.vercelignore` e a lista de arquivos antes do primeiro commit. Nunca publicar exemplos reais, credenciais, cópias, relatórios privados ou `.agents/` por acidente. O preparo do repositório não autoriza publicação externa.

### Ordem de integração

1. Fazer 01–03 antes da troca de origem. O exportador 01 lê o formato antigo. Na 02, o importador aceita tanto o pacote antigo como o novo. Na 03, adaptar também a impressão existente aos campos dinâmicos. A 09 acrescenta histórico e aprovação.
2. Na 04, validar o dono por identificador de conta permitido no servidor. Na 05, consultar também a associação ao espaço. Até terminar a 07, sincronizar apenas os campos básicos do caso. Os formulários personalizados ficam locais até a 09. A tela informa todas as exclusões antes do envio.
3. Para cada entidade nova a partir da 07, estender o arquivo portátil, a fila, a validação do servidor, a política de acesso e o teste de restauração na mesma tarefa. Incluir originais disponíveis e listar anexos ausentes. Não classificar uma cópia incompleta como backup integral.
4. Usar no desenvolvimento um projeto Neon Free sintético separado do espaço de demonstração. Isolar alterações de esquema em uma ramificação temporária. Rodar os testes de integração nesse ambiente. Se não houver credenciais, reportar os testes remotos como não executados. Não usar a base pessoal como ambiente de teste.

## A • Geral e portátil

### 01 • Backup antes da migração

**Arquivos** — `lib/local/archive.ts`, `app/components/Backup.tsx`, `app/page.tsx`.

**Contrato** — `exportArchive(ids: ID[]): Promise<Blob>` e `importArchive(file: Blob): Promise<{added:number, skipped:number}>`.

- [ ] Em `tests/archive.test.mjs`, criar o cenário `archive` com os dados sintéticos indicados e verificar a asserção `assert.equal((await importArchive(sameFile)).added, 0)`.
- [ ] Executar `node --test tests/archive.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Gerar um pacote ZIP com manifesto de versão, JSON da ficha, lista de páginas, correções, aprovações e originais identificados por SHA-256. Informar que o arquivo contém dados privados e precisa ser guardado em local protegido.
- [ ] Validar caminhos, formato, tamanho expandido, contagem, referência e hash antes de gravar. Rejeitar o pacote inteiro em caso de corrupção. Importar numa base de teste, abrir os anexos, comparar hashes e repetir sem duplicar.
- [ ] Repetir o teste até passar. No mesmo navegador e endereço do MVP, exportar 041 e restaurar em perfil vazio com as referências do gabarito. O banco antigo continua intacto.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 01 - Backup antes da migração"` após selecionar os arquivos da tarefa.

### 02 • Domínio geral e conversão

**Arquivos** — `lib/domain/types.ts`, `lib/domain/analyze.ts`, `lib/local/migrate.ts`, `lib/templates/consumer.ts`, `lib/analyze.ts`.

**Contrato** — `migrateV1(data: unknown): Promise<CaseV2[]>` e `analyzeCase: Rule`.

- [ ] Em `tests/domain.test.mjs`, criar o cenário `general` com os dados sintéticos indicados e verificar a asserção `assert.equal(analyzeCase(general, [{documentVersionId: docId, page: 1, text: "Pedido de tutela entregue"}]).questions.some(q=>q.includes("rastreio")), false)`.
- [ ] Executar `node --test tests/domain.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Converter IDs, relatos e edições para um armazenamento local v2 separado. Manter tabela de correspondência de IDs locais por instalação e número de exibição. Separar todos os anexos de um mesmo caso dos outros casos.
- [ ] Extrair as regras existentes para consumer.delivery@1. Aplicá-las ao 041. Pedir confirmação da área em casos antigos sem metadados. Oferecer general@1 em qualquer área nova.
- [ ] Repetir o teste até passar. Rerodar os seis testes, validar o caso sem documentos e dois casos com o mesmo número de exibição vindos de perfis diferentes.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 02 - Domínio geral e conversão"` após selecionar os arquivos da tarefa.

### 03 • Ficha universal e editor

**Arquivos** — `app/page.tsx`, `app/Analysis.tsx`, `app/components/CaseReview.tsx`, `app/components/TemplateEditor.tsx`, `lib/templates/registry.ts`.

**Contrato** — `resolveFields(ids: string[]): {key:string,label:string,type:string}[]`.

- [ ] Em `tests/templates.test.mjs`, criar o cenário `mixed` com os dados sintéticos indicados e verificar a asserção `assert.equal(new Set(fields.map(f=>f.key)).size, fields.length)`.
- [ ] Executar `node --test tests/templates.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Criar formulário de assunto livre, objetivo, participantes, processos opcionais, fatos e pedidos. Remover dependência da etiqueta fixa de consumidor. Permitir criar campos e perguntas condicionais sem código e sem nova publicação.
- [ ] Persistir definições versionadas com prefixo por modelo. Mostrar comparativo de mudança e preservar campos antigos. Renderizar estados ausente, ilegível e em disputa separadamente.
- [ ] Repetir o teste até passar. Criar o modelo “locação” pela interface, combiná-lo com cobrança, recarregar e imprimir um resumo sem campos de rastreamento.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 03 - Ficha universal e editor"` após selecionar os arquivos da tarefa.

## B • Nuvem privada

### 04 • Login com espaço pessoal

**Arquivos** — `lib/server/session.ts`, `app/api/auth/[...path]/route.ts`, `app/entrar/page.tsx`, `next.config.mjs`, `.env.example`, `.gitignore`.

**Contrato** — `requireMember(request: Request): Promise<{userId:ID,workspaceId:ID}>`.

- [ ] Em `tests/session.test.mjs`, criar o cenário `access` com os dados sintéticos indicados e verificar a asserção `assert.equal((await openPrivateRoute(anonymous)).status,401)`.
- [ ] Executar `node --test tests/session.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Em projeto Neon Free separado para desenvolvimento, habilitar login gerenciado e permitir acesso ao espaço privado só à identidade previamente cadastrada. Usar HTTPS no ambiente de teste de autenticação e manter a origem antiga para exportar. Guardar segredos apenas no servidor.
- [ ] Restringir origens, callbacks e CSP aos destinos necessários. Validar sessão e origem em alterações. Proteger todas as rotas privadas. Limpar a visualização e interromper filas no logout. A página pública abre apenas dados fictícios ou locais.
- [ ] Repetir o teste até passar. Duas contas sintéticas em perfis separados. A segunda, mesmo autenticada, não vê dados nem inicia downloads da primeira. A ausência de configuração de nuvem mantém a versão local utilizável.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 04 - Login com espaço pessoal"` após selecionar os arquivos da tarefa.

### 05 • Banco e API de casos

**Arquivos** — `db/migrations/0001_cases.sql`, `lib/server/db.ts`, `lib/server/cases.ts`, `app/api/cases/route.ts`, `app/api/cases/[id]/route.ts`, `package.json`.

**Contrato** — `applyChange(actor: {userId:ID,workspaceId:ID}, change: Change): Promise<Result>`.

- [ ] Em `tests/cases.test.mjs`, criar o cenário `isolation` com os dados sintéticos indicados e verificar a asserção `assert.equal(await findCase(otherAccount,privateId),null)`.
- [ ] Executar `node --test tests/cases.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Usar driver PostgreSQL agrupado e SQL parametrizado. Aplicar a migração 0001 em ambiente sintético. Habilitar RLS com USING e WITH CHECK. Dentro da mesma transação, instalar identidade validada via set_config local. Negar acesso na ausência de contexto.
- [ ] Criar GET paginado, POST e PATCH com validação por lista permitida. A mesma transação confirma a versão esperada, aplica mudança, grava auditoria mínima e registra a chave idempotente. Responder 409 a revisões antigas, 404 a recursos alheios.
- [ ] Repetir o teste até passar. Na conexão reutilizada, alternar contas e comprovar isolamento, incluindo leitura direta pelo papel de aplicação. Rodar duas escritas concorrentes na mesma versão e obter um sucesso e um conflito.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 05 - Banco e API de casos"` após selecionar os arquivos da tarefa.

### 06 • Sincronização recuperável

**Arquivos** — `lib/local/outbox.ts`, `lib/local/sync.ts`, `app/components/SyncStatus.tsx`, `app/page.tsx`.

**Contrato** — `flushPending(workspaceId: ID): Promise<{sent:number,failed:number}>`.

- [ ] Em `tests/sync.test.mjs`, criar o cenário `offline` com os dados sintéticos indicados e verificar a asserção `assert.equal((await flushPending(accountB)).sent,0)`.
- [ ] Executar `node --test tests/sync.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Fila por usuário e caso com operação persistida antes do envio. Agrupar alterações sequenciais por revisão. Exigir prévia das informações que serão enviadas. Manter o perfil local isolado de exemplos e contas.
- [ ] Em falha transitória, limitar tentativas e permitir retomada. Em 401 pausar até autenticar o mesmo dono. Em 402 ou 429 informar limite. Em 409 mostrar diferenças e pedir escolha. Nenhuma tentativa muda o dono da fila.
- [ ] Repetir o teste até passar. Desconectar, editar, recarregar, tentar outra conta e voltar ao dono. Repetir uma operação após perder a resposta e verificar uma única revisão no servidor.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 06 - Sincronização recuperável"` após selecionar os arquivos da tarefa.

### 07 • Arquivos e orçamento

**Arquivos** — `db/migrations/0002_documents.sql`, `lib/server/objects.ts`, `app/api/files/sign/route.ts`, `app/api/files/confirm/route.ts`, `app/api/files/[id]/route.ts`, `lib/pdf.ts`, `app/Viewer.tsx`.

**Contrato** — `reserveUpload(actor:{userId:ID,workspaceId:ID}, caseId: ID, bytes:number, digest:string): Promise<{kind:'signed',url:string,uploadId:ID}|{kind:'local-only'}>`.

- [ ] Em `tests/files.test.mjs`, criar o cenário `quota` com os dados sintéticos indicados e verificar a asserção `assert.equal((await reservationAtUsage(0.80)).kind,"local-only")`.
- [ ] Executar `node --test tests/files.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Criar bucket privado e credenciais exclusivas no servidor. Ajustar CORS. Reservar espaço antes de emitir URL de envio por cinco minutos, com chave temporária única. Assinar leitura por um minuto após autorização. Nunca confiar no nome ou no tipo fornecido pelo cliente.
- [ ] Confirmar por metadados, tamanho e integridade. Validar tipo e assinatura do arquivo. Só promover da área temporária para chave final imutável após validação. Tratar reenvio expirado, limpeza de órfãos e exclusão de derivados. Confirmar novamente o hash antes de usar o download.
- [ ] Repetir o teste até passar. Enviar PDF de 15 MiB diretamente. Simular cota esgotada, link expirado, troca de conta e arquivo corrompido. Manter o original local e mostrar estado correto no segundo computador.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 07 - Arquivos e orçamento"` após selecionar os arquivos da tarefa.

## C • Operação jurídica

### 08 • Pessoas, processos, agenda e painel

**Arquivos** — `db/migrations/0003_work.sql`, `lib/domain/work.ts`, `app/components/Contacts.tsx`, `app/components/Agenda.tsx`, `app/components/Overview.tsx`, `app/api/work/route.ts`.

**Contrato** — `listUpcoming(caseId:ID, now:string): {id:ID, due:string, zone:string}[]`.

- [ ] Em `tests/work.test.mjs`, criar o cenário `calendar` com os dados sintéticos indicados e verificar a asserção `assert.equal(listUpcoming(closedCase,now).length,0)`.
- [ ] Executar `node --test tests/work.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Criar dados compartilhados entre IndexedDB e API com contatos e papéis, zero ou vários processos, audiências, tarefas, notas privadas, valores informados e prazos inseridos manualmente. Aplicar RLS e controle de revisão também nesses registros.
- [ ] Criar filtros por área, parte, data, fase e pendência, próxima ação e calendário ICS. Usar data civil para prazos e instante mais fuso para audiências. Alertar sobre tarefas abertas antes de encerrar.
- [ ] Repetir o teste até passar. Criar caso consultivo e outro com dois processos e uma parte em comum. Testar virada de dia, exportação ICS e reabertura sem duplicar compromissos.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 08 - Pessoas, processos, agenda e painel"` após selecionar os arquivos da tarefa.

### 09 • Provas, versões e relatórios

**Arquivos** — `db/migrations/0004_review.sql`, `lib/domain/review.ts`, `app/components/Dossier.tsx`, `app/Analysis.tsx`, `app/Viewer.tsx`, `app/api/reviews/route.ts`.

**Contrato** — `approve(caseId:ID, revision:number): Promise<{exportId:ID,revision:number}>`.

- [ ] Em `tests/review.test.mjs`, criar o cenário `revision` com os dados sintéticos indicados e verificar a asserção `assert.equal(canExportFinal(afterNewEvidence),false)`.
- [ ] Executar `node --test tests/review.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Persistir vínculo entre fato, relato, data, versão, página e trecho. Aceitar evidência contraditória. Exibir sugestão original, correção e revisor. Vincular aprovação à versão exata, incluindo modelo e fontes jurídicas consultadas.
- [ ] Montar dossiê com campos dinâmicos, linha do tempo, alertas, valores, índice e perguntas. Permitir minuta editável e versão de compartilhamento com ocultação explícita de campos. Excluir notas privadas e revisar texto livre antes de compartilhar.
- [ ] Repetir o teste até passar. Editar depois da aprovação e verificar que o dossiê histórico permanece íntegro. Negar aprovação de versão antiga. Conferir o PDF em A4, com texto longo, moeda, acentos e uma fonte removida.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 09 - Provas, versões e relatórios"` após selecionar os arquivos da tarefa.

### 10 • Roteiros iniciais de trabalho e contratos

**Arquivos** — `lib/templates/employment.ts`, `lib/templates/contracts.ts`, `lib/templates/registry.ts`, `exemplos/trabalho/`, `exemplos/contratos/`.

**Contrato** — `employmentRule: Rule` e `contractRule: Rule`.

- [ ] Em `tests/specialties.test.mjs`, criar o cenário `specialized` com os dados sintéticos indicados e verificar a asserção `assert.equal(analyzeCase(labor,conflictingDates).findings.filter(f=>f.state==="disputed").length,2)`.
- [ ] Executar `node --test tests/specialties.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Implementar os três roteiros específicos do lote 1 e o geral. Mapear cada sugestão à origem. Exigir a área selecionada para disparar comparações e rotular sugestões por extrator.
- [ ] Preparar dez casos sintéticos por especialidade inicial. Por área, reservar quatro para ajuste e seis para avaliação separada por leiaute. Incluir documento ausente, escaneado, duplicado, contraditório e intruso.
- [ ] Repetir o teste até passar. Demonstrar o exemplo trabalhista da especificação, um contrato sem processo e a compra 041. Se o extrator falhar nos controles de evidência, manter o rótulo guiado.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 10 - Roteiros iniciais de trabalho e contratos"` após selecionar os arquivos da tarefa.

## D • Pesquisa e IA

### 11 • Pesquisa jurídica com versões

**Arquivos** — `lib/research/sources.ts`, `lib/research/datajud.ts`, `app/api/research/route.ts`, `app/components/Research.tsx`.

**Contrato** — `lookup(query:string, sourceId:string): Promise<{url:string,checkedAt:string,version:string,excerpt:string}[]>`.

- [ ] Em `tests/research.test.mjs`, criar o cenário `version` com os dados sintéticos indicados e verificar a asserção `assert.equal(afterFailedRefresh.checkedAt,lastSuccess.checkedAt)`.
- [ ] Executar `node --test tests/research.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Cadastrar fonte oficial, órgão, alcance territorial, dispositivo, situação, texto, vigência conhecida, data de coleta e revisão. Selecionar apenas temas necessários. Buscar por artigo e texto usando índices PostgreSQL ou busca local.
- [ ] Permitir consultas explícitas a destinos aprovados pelo servidor. Integrar metadados do DataJud por tribunal e número e importar conjunto selecionado do STJ. Usar cache e limites. Oferecer link manual se faltar conector, permissão ou disponibilidade. Não enviar peças ou relatos às fontes.
- [ ] Repetir o teste até passar. Simular fonte alterada, tema sem tese, vigência desconhecida, resposta vazia e instabilidade. Nenhuma dessas condições vira confirmação de ausência de processo ou lei vigente.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 11 - Pesquisa jurídica com versões"` após selecionar os arquivos da tarefa.

### 12 • Sugestões locais avaliadas

**Arquivos** — `lib/ai/provider.ts`, `lib/ai/validate.ts`, `lib/ai/local.worker.ts`, `app/components/Assistant.tsx`, `scripts/evaluate.mjs`.

**Contrato** — `suggest(pages:PageInput[], question:string): Promise<Finding[]>`.

- [ ] Em `tests/ai.test.mjs`, criar o cenário `grounding` com os dados sintéticos indicados e verificar a asserção `assert.equal(validateFinding(inventedQuote,casePages).accepted,false)`.
- [ ] Executar `node --test tests/ai.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Implementar opção desligada e provedor local em worker. Comparar um modelo aberto compatível com o hardware a uma referência só com regras. Registrar versão, licença, tamanho e consumo. Se o dispositivo não comportar o modelo, manter funções existentes.
- [ ] Restringir contexto por caso e versão. Validar tipo, existência do trecho e página. Marcar tudo como sugestão. Bloquear ações externas e tratar instruções em anexos como texto. Testar busca semântica somente se a busca textual falhar em exemplos conhecidos.
- [ ] Repetir o teste até passar. Rodar node scripts/evaluate.mjs nos 18 exemplos reservados, medir campos, falsos alertas, tempo humano e citações por área. Revisar sentido das citações manualmente. Nenhuma citação inventada aceita. Não liberar geração se não houver benefício demonstrado.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 12 - Sugestões locais avaliadas"` após selecionar os arquivos da tarefa.

## E • Expansão e publicação

### 13 • Novos ramos sem modificar o núcleo

**Arquivos** — `lib/templates/catalog.ts`, `exemplos/areas/`, `app/components/TemplateEditor.tsx`.

**Contrato** — `loadTemplate(id:string, version:number): {id:string,version:number,fields:string[],questions:string[]}`.

- [ ] Em `tests/catalog.test.mjs`, criar o cenário `coverage` com os dados sintéticos indicados e verificar a asserção `assert.ok(catalog.every(t=>new Set(t.fields).size===t.fields.length))`.
- [ ] Executar `node --test tests/catalog.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Adicionar primeiro os quatro roteiros do lote 2 e depois os quatro do lote 3, conforme a matriz da especificação. Reutilizar o editor e habilitar campos restritos para dados sensíveis.
- [ ] Para cada roteiro criar amostra completa, incompleta e mista. Conferir perguntas sugeridas, exclusão de campos privados e mudança de versão. Guardar o formulário anterior junto da revisão já aprovada.
- [ ] Repetir o teste até passar. Executar os 24 novos cenários e criar um assunto livre fora do catálogo. As áreas novas ficam guiadas até terem avaliação própria.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 13 - Novos ramos sem modificar o núcleo"` após selecionar os arquivos da tarefa.

### 14 • Publicação, restauração e demonstração

**Arquivos** — `scripts/preflight.mjs`, `.vercelignore`, `next.config.mjs`, `docs/operacao.md`, `README.md`, `tests/browser/lastro.mjs`.

**Contrato** — `preflight(env:Record<string,string|undefined>): {ok:boolean,errors:string[]}`.

- [ ] Em `tests/release.test.mjs`, criar o cenário `release` com os dados sintéticos indicados e verificar a asserção `assert.equal(preflight(exposedSecret).ok,false)`.
- [ ] Executar `node --test tests/release.test.mjs`. Confirmar falha pela funcionalidade ausente.
- [ ] Revisar opt-out, cotas, região, subdomínio gratuito, cookie, CSP, variáveis exclusivas de servidor e origens de login. Rodar prévia contra projeto isolado com amostras. Excluir dados privados, arquivos de teste e credenciais da publicação.
- [ ] Testar com dois perfis e uma tela móvel. Fazer cópia portátil e restauração em origem vazia. Validar remoção de arquivos, chaves, índices e dados locais, com prazo de expiração dos backups documentado. Confirmar que o navegador não envia documentos a terceiros fora dos destinos escolhidos.
- [ ] Repetir o teste até passar. Depois de autorização para publicar, liberar demonstração sintética e área privada. Verificar fluxo completo, regressão do 041 e simulação de cota. Para voltar, desligar sincronização, manter a fila, reverter a aplicação compatível com o esquema e restaurar em cópia antes de substituir dados.
- [ ] Executar `npm test` e `npm run check`. Revisar o diff e registrar a entrega local com `git commit -m "lastro 14 - Publicação, restauração e demonstração"` após selecionar os arquivos da tarefa.

## Verificação de saída

| Entrega | Artefato a guardar | Bloqueia avanço |
|---|---|---|
| A | Backup de exemplo, hashes e vídeo de restauração | Qualquer perda ou importação duplicada |
| B | Matriz de acesso e evidência de retomada | Leitura indevida, exposição de segredo ou perda de alteração |
| C | Três dossiês sintéticos e uma agenda ICS | Mistura de pedidos, perda de contradição ou publicação de nota privada |
| D | Ficha de avaliação com contagens, latência e limites por tema | Citação inválida ou afirmativa sem fonte apresentada como confirmada |
| E | Registro de cotas, restauração, vídeo de 90 segundos e instruções de execução | Cobrança necessária, publicação com dados reais ou falha do modo local |

**Critério final de demonstração** — alguém que nunca usou o Lastro deve cadastrar um caso sem roteiro, anexar um PDF, localizar uma afirmação contestada, agendar uma ação, revisar e salvar um dossiê. Depois deve conseguir abrir um caso sincronizado em outro perfil autorizado e entender quais arquivos permanecem só no computador de origem.
