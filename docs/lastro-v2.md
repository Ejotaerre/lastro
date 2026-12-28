# Lastro 2 • Do primeiro atendimento ao encerramento

**Decisão de produto em 27/12/2026** — aplicação pessoal e de portfólio, voltada ao Brasil, com custo de serviços de R$ 0. Proposta de evolução do MVP, sem publicação ou migração nesta etapa. [Plano técnico e tarefas](superpowers/plans/2026-12-27-lastro-multiarea.md).

## O primeiro resultado que importa

Uma pessoa abre um caso de rescisão trabalhista, inclui contrato e recibos, cadastra empregado e empregador, confere datas no PDF, registra versões diferentes sobre a saída, solicita um documento e exporta o dossiê. O mesmo sistema continua abrindo a compra contestada do caso 041. Num terceiro caso, de uma área que ainda não tem modelo, consegue fazer o percurso inteiro com campos personalizados.

**Cobertura universal significa poder organizar, pesquisar, acompanhar e revisar qualquer caso.** Cada automação especializada terá escopo explícito e exemplos de teste próprios. O sistema indicará quando só conseguir organizar o material manualmente.

| Nível | O que está disponível | Quando anunciar |
|---|---|---|
| Geral | Ficha livre, pessoas e organizações, processos vinculados, fatos, documentos, tarefas, notas, revisão e relatório | O percurso completo funciona com uma área inédita e sem número processual |
| Guiado | Campos, perguntas, papéis e lista de documentos sugeridos por assunto | Os exemplos de cada roteiro incluem dados ausentes e casos mistos |
| Automatizado | Extração específica, comparações e alertas com fontes | A versão do extrator passou nos testes do assunto e os limites aparecem na tela |

## Onde hospedar e onde guardar

| Decisão | Justificativa e restrição |
|---|---|
| **Vercel Hobby + Next.js** | Escolha para este projeto pessoal em Next.js. Usar subdomínio gratuito. A seção 4 dos [termos](https://vercel.com/legal/terms) restringe o Hobby ao uso pessoal ou não comercial. O [plano Hobby](https://vercel.com/docs/plans/hobby) pode restringir recursos até a renovação das cotas. Desativar [treinamento de modelos](https://vercel.com/changelog/updates-to-terms-of-service-march-2026) nas preferências antes do primeiro envio. |
| **Netlify Free** | Alternativa se a Vercel deixar de atender ao uso. A [tabela atual](https://www.netlify.com/pricing/) inclui 300 créditos mensais e desconta 15 por publicação de produção, além do consumo de tráfego e funções. Vinte publicações esgotariam esse orçamento mesmo sem tráfego adicional. O serviço pode pausar. Manter as rotas compatíveis com Node e validar o adaptador Next.js antes de migrar. |
| **Neon Free** | [Plano consultado](https://neon.com/docs/introduction/plans) por projeto com 1 GB de PostgreSQL, 100 CU-h de computação mensais, 5 GB de armazenamento de objetos e 5 GB de saída mensal compartilhada. A cota de saída pode suspender também o banco. O [login gerenciado](https://neon.com/docs/auth/quick-start/nextjs-api-only) cobre o cenário pessoal. |
| **Arquivos privados** | Para os casos que o dono escolher sincronizar, testar [Neon Object Storage](https://neon.com/docs/storage/overview) em região compatível. Para o portfólio fictício proponho [Norte da Virgínia](https://neon.com/docs/introduction/regions), com a aplicação próxima ao banco. Conservar a alternativa de anexos locais. |

Um PDF atual de 15 MiB ultrapassa os 4,5 MB padrão de uma [Vercel Function](https://vercel.com/docs/functions/limitations). Proponho enviar o conteúdo diretamente ao armazenamento privado com [URL temporária](https://neon.com/docs/storage/objects). A API valida a sessão, reserva espaço e registra os metadados. Nem o download nem o upload de arquivos dependem de aumentar o limite da função.

### O que acontece se o uso crescer

- **Orçamento interno conservador.** Alertar com 70% de uso observado. A partir de 80%, suspender novas cópias grandes e consultas em lote. Aplicar o limite sobre o consumo atual mais o envio reservado. Mostrar data e origem da medição. Sem medição confiável, manter cópias novas locais e consultar o painel antes de retomar. Esses limites são escolhas do Lastro.
- **Exemplo ilustrativo.** Cem casos com quatro PDFs de 8 MB ocupam cerca de 3,2 GB. Baixá-los duas vezes no mês consumiria cerca de 6,4 GB, acima da cota compartilhada. Por isso, abrir o painel busca apenas nomes e metadados. Baixar o arquivo sob demanda e reaproveitar a cópia local autorizada.
- **Sem cobrança automática.** Usar somente contas gratuitas, sem cartão, recarga, avaliação paga, domínio comprado ou melhoria automática. Não depender de serviços pagos de e-mail, SMS, vetores ou modelos. Revalidar cotas no painel ao publicar. Não prometer disponibilidade ilimitada ou manutenção das condições pelo fornecedor.
- **Continuidade.** Falha de rede ou cota mantém alterações na fila local. Mostrar “Pendente de sincronização” e oferecer exportação do que estiver no dispositivo. Se a hospedagem estiver suspensa, usar a versão local e o último backup portátil. Uma cópia presente apenas na nuvem continua inacessível durante a falha. Para abrir o programa sem rede, manter a instalação local preparada.

## Navegação e jornada

| Tela | Trabalho que deve permitir |
|---|---|
| Início | Encontrar pendências, próximos compromissos, falhas de leitura, casos sem próxima ação e sincronizações incompletas. Cada indicador abre a lista filtrada. |
| Pessoas e organizações | Cadastrar uma vez, pesquisar duplicatas, vincular papéis por caso e consultar atendimentos relacionados. Evitar CPF, saúde e dados de menores no portfólio. |
| Casos | Criar, buscar, filtrar por assunto, etapa, pessoa e período. Escolher judicial, extrajudicial, administrativo ou consultivo. Informar zero ou vários processos. |
| Ficha | Ver objetivo, relato, envolvidos, assuntos, unidade, fase, pedidos, valores discriminados e notas privadas. Um mesmo envolvido pode ocupar papéis distintos. |
| Documentos | Importar, acompanhar OCR por página, pesquisar, anotar, conferir original, classificar e comparar versões. Oferecer registro manual quando a leitura for parcial. |
| Fatos e provas | Comparar afirmações, quem as fez, data do evento, registro, documento, página e trecho. Conservar versões incompatíveis até revisão. |
| Agenda | Registrar audiências, prazos informados por pessoa, tarefas, lembretes dentro do app, fusos e responsáveis. Exportar calendário ICS sem dados sensíveis por padrão. |
| Pesquisa | Separar resultados do caso, legislação, precedentes e movimentações externas. Mostrar jurisdição, alcance da fonte, versão e data da última conferência. |
| Revisão e produção | Gerar resumo, índice, lista de providências e rascunho por modelo. Editar, comparar versões, aprovar e exportar PDF. O envio ou protocolo fica com a pessoa. |
| Encerramento | Registrar resultado, custos e valores informados, gerar backup, arquivar, reabrir ou excluir segundo a política definida. Sem cálculo de honorários ou movimentação financeira automática. |
| Configurações | Modelos personalizados, privacidade, sincronização, uso de cota, histórico de ações e restauração. |

Fluxo padrão de atendimento → triagem → aguardando documentos → análise → acompanhamento → encerrado. São estados de organização do trabalho. Podem ser pulados ou reabertos e coexistem com a fase de cada processo. Uma revisão aprovada fica ligada a uma versão. Uma nova evidência invalida a aprovação da versão corrente sem alterar a anterior.

## Áreas e modelos iniciais

A área pode ser múltipla. Um modelo acrescenta campos e verificações com nomes próprios, sem substituir o relato nem alterar achados de outro modelo. Papéis, documentos e perguntas abaixo são sugestões de organização, sem efeito de requisito jurídico.

| Lote e assunto | Informação relevante | Exemplo de checagem |
|---|---|---|
| 1 • Geral e personalizado | Questão, objetivo, pessoas, datas e fontes | Um fato sem confirmação continua atribuído ao relato |
| 1 • Consumo, entrega contestada | Compra, fornecedor, pagamento, frete, rastreio, SAC | Preservar a divergência do 041 e separar o 482 |
| 1 • Trabalho, fim de vínculo | Admissão, saída, função, recibos, termo de rescisão | Datas de saída diferentes levam às duas páginas |
| 1 • Cível, contratos e cobrança | Partes, cláusulas, obrigação, vencimentos, pagamentos | Separar valor previsto, cobrado e pago |
| 2 • Família e sucessões | Vínculos, representações, bens, atos e documentos | Ocultar dados restritos na versão de compartilhamento |
| 2 • Previdenciário | Benefício, requerimento, decisão, períodos e extratos | Marcar intervalos que pedem conferência |
| 2 • Imobiliário | Imóvel, matrícula, contratos, ocupação, garantias | Separar imóveis com identificadores diferentes |
| 2 • Empresarial e societário | Sócios, poderes, instrumentos e alterações | Indicar qual versão foi consultada |
| 3 • Penal | Pessoas e seus papéis, atos, declarações e cadeia documental | Separar versões dos depoimentos, sem inferir culpa |
| 3 • Tributário | Tributo, competência, lançamento, pagamento e impugnação | Separar competências e valores de referência |
| 3 • Administrativo | Órgão, expediente, decisão, comunicação e recurso | Distinguir data do ato e data de ciência |
| 3 • Saúde e outros temas sensíveis | Entidade, solicitação, atendimento, resposta | Excluir detalhes desnecessários do resumo |

A inclusão de um ramo novo deve funcionar com um formulário de configuração, sem criar outra tabela de casos. O editor aceita texto, datas, valores com moeda, seleções, listas e referências. Só permite condições declarativas aprovadas, nunca código digitado no formulário. Em caso misto, por exemplo locação e cobrança, compartilhar partes e documentos, preservar os dois roteiros e eliminar perguntas idênticas. A mudança de modelo mostra uma prévia e mantém os dados antigos acessíveis.

## Arquitetura e privacidade

```text
Navegador
  PDF.js + OCR em português → páginas → sugestões → conferência
  IndexedDB por perfil → casos locais, cópias autorizadas e fila
  Backup portátil → arquivo local para importar em outra origem

Modo sincronizado por adesão
  Navegador → Next.js na Vercel → sessão e autorização → Neon PostgreSQL
  Navegador → URL temporária de gravação ou leitura → bucket privado
  Next.js → conectores de pesquisa sob demanda → fontes oficiais
```

| Modo | Enviado | Consequência em outro computador |
|---|---|---|
| Local, padrão | Nenhum conteúdo de caso | Precisa do backup para abrir o caso |
| Ficha sincronizada | Dados estruturados selecionados, inclusive trechos confirmados e referências | Pode revisar a ficha. O original aparece como local até ser associado pelo hash |
| Ficha e anexos | Ficha mais os originais autorizados em bucket privado | Pode baixar um original por vez e refazer a leitura |

Antes da primeira sincronização, mostrar exatamente o que vai sair do dispositivo. Texto integral e imagens de OCR permanecem locais. A ficha também pode identificar pessoas. Busca geral em outro dispositivo cobre dados sincronizados e sinaliza quais PDFs precisam ser recuperados para busca integral.

**Migração crítica.** O [IndexedDB é separado por origem](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API). A versão publicada não consegue abrir o banco de 127.0.0.1. Primeiro liberar o exportador no endereço original, no mesmo perfil. Validar a restauração dos PDFs e correções antes de oferecer sincronização. O PDF impresso é um relatório, não serve para restaurar o caso.

**Acesso.** A demonstração pública usa somente exemplos sintéticos locais. O espaço sincronizado exige login e autorização do proprietário. Aplicar controle em cada rota e políticas por linha no banco. Nenhum segredo em código do cliente, nenhuma URL pública de PDF, nenhuma cópia de produção em prévias. Não registrar conteúdo, nomes de arquivos nem links assinados em logs. Encerrar sessão separa os dados em cache e interrompe a fila do usuário.

**Dados reais.** Antes de um piloto profissional, reavaliar o plano de hospedagem, finalidade, base aplicável, sigilo, retenção, exclusão, incidentes, contratos e transferência internacional. O uso de IA requer avaliação de transparência, autorização e revisão profissional. Referências para a análise incluem a [LGPD](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), o [regulamento da ANPD](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024), a [recomendação do CFOAB](https://www.oab.org.br/noticia/62704/oab-aprova-recomendacoes-para-uso-de-ia-na-pratica-juridica) e os [parâmetros de TAC do CFOAB](https://s.oab.org.br/arquivos/2026/11/7b9ca2a7-d6da-4a0f-a748-106cd9c5cf77.pdf). O plano não certifica conformidade.

## IA e atualização jurídica

1. **Extração verificável.** Primeiro OCR e regras. O extrator geral propõe datas, valores, identificadores e partes. Sugestão que não tem evidência fica pendente. Ausência, ilegibilidade e informação incompatível têm estados diferentes.
2. **IA opcional no dispositivo.** Experimentar modelo pequeno com licença adequada e execução local em navegador compatível. Pedir autorização para baixar os pesos, mostrar tamanho, testar memória e latência. Sem suporte, o fluxo manual e as regras continuam funcionando. Evitar uma dependência de servidor de IA pago ou de acesso remoto ao computador do dono.
3. **Pesquisa com fontes.** Começar com busca por palavra e artigo no material selecionado. A geração assistida só recebe trechos autorizados daquele caso e referências aprovadas. Exigir citação por afirmação e resposta “Fonte insuficiente” na ausência de suporte. Nenhum comando embutido no documento pode acionar uma ferramenta.
4. **Atualização.** Usar [Planalto](https://www.planalto.gov.br/) e [Senado](https://www12.senado.leg.br/dados-abertos/legislativo/legislacao/informacoes-detalhadas-de-normas-juridicas-1) para conferir redações. [STJ](https://dadosabertos.web.stj.jus.br/dataset/precedentes-qualificados) para temas e processos vinculados. Usar [tabelas do CNJ](https://www.cnj.jus.br/tabela-processuais-unificadas/) como vocabulário opcional e [DataJud](https://www.cnj.jus.br/sistemas/datajud/api-publica/) somente para metadados públicos. Consultar termos de uso e limites antes de habilitar cada integração. A API não substitui os autos ou a intimação oficial.
5. **Frequência proposta.** Conferir fontes selecionadas por botão, lembrar após sete dias sem verificação e só agendar coleta se couber nas cotas. Congelar a versão consultada em cada dossiê. Se a fonte mudar, marcar revisão pendente. Se a consulta falhar, manter data do último sucesso. Nunca apresentar a base como integral ou sempre atualizada.

## Entregas e esforço

Estimativa de planejamento para uma pessoa com 10 horas por semana, usando dados fictícios. Revisar após a primeira entrega. O limite superior pode aumentar com a diversidade de documentos e o hardware de IA. A validação jurídica especializada fica fora da estimativa.

| Entrega utilizável | Tarefas técnicas | Horas | Prova para o portfólio |
|---|---|---:|---|
| A • Geral e portátil | 01 a 03 | 24–38 | Restaurar o 041 em outro perfil e abrir um caso de assunto inédito |
| B • Nuvem privada | 04 a 07 | 36–56 | Acessar em dois navegadores, bloquear terceiro usuário e recuperar conflito |
| C • Operação jurídica | 08 a 10 | 34–50 | Atendimento, agenda, revisão e dossiê em consumo, trabalho e contratos |
| D • Pesquisa e IA | 11 e 12 | 26–46 | Comparar extração por regras e por modelo local com referências |
| E • Expansão e publicação | 13 e 14 | 40–72 | Roteiros dos lotes 2 e 3, restauração, teste de cotas e vídeo público sintético |

**Primeira versão conectada e operacional** após A–C, entre 94 e 144 horas. **Plano completo proposto** entre 160 e 262 horas, cerca de 16 a 27 semanas. A marcação “automatizado” depende dos resultados por assunto. Os lotes 2 e 3 começam guiados.

**Critério de lançamento.** Nenhum vazamento entre casos ou contas nos testes, nenhum arquivo perdido na restauração, nenhuma troca de versão silenciosa e nenhum dado inventado apresentado como confirmado. Tornar públicos somente os exemplos, o método de teste e as métricas realmente medidas.
