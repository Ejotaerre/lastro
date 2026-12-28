# Lastro • O que falta neste caso?

Um assistente de triagem documental para quem atende consumidores. A primeira versão organiza compras online com atraso ou entrega contestada, da chegada dos arquivos até a revisão pelo advogado.

> O cliente diz que a encomenda não chegou. A transportadora marcou “entregue”. Em que página aparece esse registro? Quem teria recebido? O que ainda vale pedir ao cliente?

### A primeira entrega que vale construir

Uma pessoa do escritório abre um caso, inclui o relato e envia um PDF com pedido, pagamento e rastreio. A aplicação monta uma cronologia, mostra as fontes lado a lado e rascunha perguntas sobre lacunas. Um advogado revisa a ficha e decide o encaminhamento. O resultado aproveitável é um dossiê de uma página com índice de anexos.

| Quem usa | Trabalho que pode diminuir | O que continua com a pessoa |
|---|---|---|
| Atendimento | Renomear arquivos, procurar datas e repetir perguntas. | Confirmar o relato e o objetivo do cliente. |
| Assistente jurídico | Cruzar comprovantes e transcrever a compra. | Corrigir leituras e conferir se os anexos são do mesmo pedido. |
| Advogado responsável | Reconstruir a história a cada novo anexo. | Avaliar as provas, interpretar o direito e aprovar a comunicação. |

### Por que esse projeto ajuda em uma entrevista

Dá para demonstrar uma sequência completa. Um PDF escaneado entra, uma divergência aparece, o revisor abre a fonte, um novo anexo altera a ficha e o sistema preserva o histórico. Esse fluxo exige interface, processamento assíncrono, banco de dados, avaliação da IA e controle de acesso.

**A medida principal** é o tempo de trabalho humano até a ficha revisada, com controle de erros críticos. Cronometrar só a resposta do modelo esconderia o custo das correções.

**Escopo da pesquisa** • Brasil, 27 de dezembro de 2026. Pesquisa documental e proposta de produto para portfólio. Nome provisório. As funções, metas e estimativas são propostas. Ainda faltam entrevistas, validação jurídica do roteiro e medições com usuários.

---

## Mercado • Onde a hipótese é forte

A demanda por organização documental tem indícios concretos. A frequência dessa tarefa dentro de um escritório específico e a disposição para pagar continuam em aberto.

### Três sinais que têm significados diferentes

**Volume.** O Judiciário recebeu 40,9 milhões de casos novos em 2025. É o total de todos os segmentos. Usar esse número para projetar vendas de um software de consumo superestimaria o público. [CNJ · Justiça em Números 2026](https://www.cnj.jus.br/wp-content/uploads/2026/06/relatorio-justica-em-numeros2026.pdf)

**Rotina.** Dos 495 participantes do levantamento da FGV, 58% declararam uso diário de IA generativa e 52% não perceberam alteração relevante na jornada de trabalho. Isso justifica medir o processo inteiro, inclusive a revisão. Os percentuais descrevem a amostra. [FGV Direito SP · Pesquisa sobre IA, 2026](https://portal.fgv.br/noticias/estudo-sobre-ia-generativa-no-direito-aponta-uso-frequente-da-tecnologia-por-profissionais)

**Usuário inicial.** Segundo o Perfil ADV, 72% dos profissionais se declararam autônomos. Para testar a ideia, procuraria quem recebe os documentos pessoalmente e consegue mostrar como organiza um caso. Autonomia profissional, por si só, não indica volume de atendimento. [OAB · Perfil ADV, 2024](https://www.oab.org.br/noticia/62213/perfil-adv-maioria-dos-advogados-brasileiros-sao-autonomos?argumentoPesquisa=perfil)

### Por que começar por compras online

Em 2025, o Consumidor.gov.br registrou 2.328.863 reclamações finalizadas. Comércio eletrônico ficou em quinto lugar entre os segmentos, com 3,87%. Dentro desse segmento, os problemas mais frequentes foram os seguintes. [Senacon · Boletim 2025, pp. 8 e 17](https://www.gov.br/mj/pt-br/assuntos/seus-direitos/consumidor/defesadoconsumidor/Biblioteca/boletins-1/boletim-consumidor-gov-br-2025-vfinal.pdf#page=17)

| Problema no comércio eletrônico | Parcela | O que testar na interface |
|---|---|---|
| Não entrega ou demora | 23,09% | Confrontar promessa, rastreio e relato. |
| Dificuldade de devolução de valores | 19,33% | Separar pedido de estorno e crédito efetivo. |
| Descumprimento de oferta e afins | 14,10% | Comparar o anúncio com o pedido. |

> Cuidado comercial. O índice médio de solução do segmento foi 79,76%. Além disso, no Juizado Especial Cível, em regra, a assistência de advogado é facultativa em causas de até 20 salários mínimos na primeira instância. Reclamações na plataforma e processos judiciais são universos distintos. [Lei 9.099/95 · art. 9º](https://planalto.gov.br/ccivil_03/leis/l9099.htm#art9)

Começaria por entrega contestada porque é fácil simular os documentos com segurança. Para validar receita, entrevistaria também equipes de varejistas que precisam reunir registros internos para responder a reclamações recorrentes.

---

## Escolha • Qual automação vale fazer primeiro?

A comparação usa quatro critérios de engenharia de produto. É possível simular entradas? Existe uma resposta conferível? Qual é o custo de um erro? É preciso integrar outro sistema para mostrar valor?

| Alternativa | Vantagem | Principal obstáculo | Decisão |
|---|---|---|---|
| Triagem de compras | PDFs sintéticos simples, campos verificáveis, fluxo completo. | Ticket baixo e demanda por escritório incerta. | Primeira versão. |
| Cobrança bancária contestada | Movimentos repetidos facilitam medir divergências. | Estornos parciais, parcelas e exposição financeira. | Segunda hipótese. |
| Revisão de contratos | Fácil demonstrar uma cláusula e a origem. | O que é aceitável depende da política de quem contrata. | Boa opção se a vaga for contratual. |
| Leitura de intimações | Liga uma publicação a uma tarefa real. | O canal de comunicação e o tipo de ato alteram a contagem. [CNJ · Comunicações processuais](https://atos.cnj.jus.br/atos/detalhar/5691) | Começar só por identificação e revisão. |
| Pesquisa jurídica geral | Explora recuperação de documentos e citações. | Cobertura, atualização e relevância difíceis de medir em muitas áreas. | Restringir às questões do caso. |

### O que já existe

O Jus IA descreve pesquisa com fontes e criação de documentos a partir de anexos. O Astrea oferece detecção de prazos. A Leazy apresenta triagem bancária com evidências e lacunas. São descrições dos fornecedores. A pesquisa não comparou o desempenho dos produtos. [Jus IA · Funcionalidades](https://suporte.jusbrasil.com.br/hc/pt-br/articles/35773556764820-O-que-%C3%A9-o-Jus-IA) [Astrea · Detecção de prazos](https://astrea.aurum.com.br/pt-BR/articles/13869214-como-funciona-a-deteccao-inteligente-de-prazos-no-astrea) [Leazy · Triagem bancária](https://www.leazy.app/)

**O diferencial a demonstrar** é a revisão de uma divergência do início ao fim. O usuário vê as duas versões, registra o que entendeu, recebe um arquivo novo e identifica exatamente o que mudou. Publicar o conjunto de testes sintéticos torna esse diferencial verificável.

> Se o atendimento por consumidor tiver pouco volume, teste a mesma tecnologia na defesa de um varejista. A pergunta muda para “quais comprovantes a logística e o financeiro ainda precisam fornecer?”. Valide esse fluxo separadamente, com permissões e modelos próprios.

---

## Demonstração • Uma entrega, duas versões

Caso fictício 041. A pessoa comprou uma cafeteira e quer receber o produto. Em 16/09/2026, relata que ninguém no endereço recebeu a encomenda. A loja afirma ter concluído a entrega.

| Origem | O que aparece | Como registrar |
|---|---|---|
| compra.pdf, p. 1 | Pedido 481, em 03/09. Produto de R$ 299 e frete de R$ 20. Entrega até 12/09. | Total de R$ 319. Data prometida separada da data da compra. |
| compra.pdf, p. 2 | Pagamento de R$ 319 em 03/09 à loja fictícia Ipê. Referência 481. | Valor compatível. Manter visível a referência comum. |
| compra.pdf, p. 3 | Rastreio de 13/09 com status “entregue”. Sem nome de recebedor. | A transportadora registrou entrega. Recebimento contestado. |
| Relato, versão 1 | Em 16/09 a pessoa diz que não recebeu a caixa. | Declaração do cliente. Conservar o texto original. |
| sac.pdf, p. 1 | Protocolo 872 de 17/09. Loja abriu uma apuração. | Atendimento registrado. Resultado ainda desconhecido. |

### O que o advogado deveria ver imediatamente

**Divergência.** Rastreio e relato divergem sobre o recebimento. O prazo anunciado e o evento de rastreio são datas de naturezas diferentes. A interface não deve sinalizar toda diferença de datas como erro.

**Rascunho de mensagem.** “O rastreio do pedido 481 indica entrega em 13/09. Você conseguiu confirmar se alguém no endereço recebeu a encomenda? Se a loja enviou comprovante com nome ou foto da entrega ou respondeu ao protocolo 872, pode nos encaminhar só esse trecho?”

**Novo documento.** Em 19/09 chega uma declaração da portaria de que não há registro de recebimento. Vincular à entrega, preservar as versões e reabrir a conferência. A declaração acrescenta evidência e ainda deixa a controvérsia em aberto.

> Teste decisivo. Se o PDF também contiver o pedido 482, com entrega confirmada, o sistema precisa separar os pedidos ou interromper a associação para conferência. Atribuir o recebimento errado muda o sentido de toda a ficha.

---

## Direito aplicado • Das regras às perguntas da tela

Para aprender o domínio, comece pelo modelo de produto não entregue e pelas orientações de documentos do TJDFT. Anote quais fatos o formulário pede. Use isso como exemplo local de organização, sem transformar a lista em exigência universal. [TJDFT · Produto não entregue](https://www.tjdft.jus.br/informacoes/juizados-especiais/informacoes/modelo-de-peticoes/obrigacao-de-fazer/PRODUTO%20NAO%20ENTREGUE.pdf) [TJDFT · Orientações sobre documentos](https://www.tjdft.jus.br/servicos/distribuicao-e-atendimento/modelo-de-peticoes/compra-de-produto-consumidor/orientacoes#page=2)

| Pergunta ao revisar | Base para estudar | Comportamento do produto |
|---|---|---|
| Quem ofereceu o quê? | CDC, art. 30. A precisão da informação importa. [CDC · arts. 30 e 35](https://planalto.gov.br/ccivil_03/leis/l8078compilado.htm#art30) | Guardar o texto da oferta, data, vendedor, marketplace e transportadora em campos distintos. |
| Que prazo foi informado? | Decreto 7.962/2013, arts. 2º, V, e 6º. [Decreto 7.962/13 · arts. 2º e 6º](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm) | Mostrar o prazo original, eventual alteração e a fonte de cada um. Preservar expressões como “dias úteis”. |
| Houve recusa de cumprimento? O que a pessoa deseja? | CDC, art. 35. Se aplicável, há alternativas de cumprimento, equivalente ou rescisão com restituição e eventuais perdas e danos. | Registrar preferência e resposta da loja. O profissional avalia a incidência e escolhe a estratégia com o cliente. |
| Houve consequência específica? | O STJ analisou uma compra online sem entrega e não reconheceu automaticamente dano moral. [STJ · REsp 1.399.931/MG](https://www.stj.jus.br/websecstj/cgi/revista/REJ.cgi/ATC?CodOrgaoJgdr=&SeqCgrmaSessao=&dt=20140306&formato=PDF&nreg=201302819034&salvar=false&seq=33322289&tipo=5#page=1) | Pedir descrição e documento se pertinente. Evitar sugerir indenização por padrão ou prever valores. |

### Vocabulário para entender o trabalho

**Triagem** é a primeira organização do atendimento. **Alegação** é o que alguém afirma. **Documento** registra uma informação cuja força probatória o profissional avalia. **Pedido** pode significar a compra na loja ou a providência solicitada ao juiz. São campos diferentes.

**Petição inicial** apresenta a demanda ao Judiciário. **Contestação** é uma forma de defesa do réu. **Intimação** comunica um ato processual. O projeto começa antes de existir processo, portanto o número judicial será opcional.

> O sistema precisa distinguir “não localizado nos arquivos lidos”, “não se aplica”, “ilegível” e “o cliente informou que não possui”. Cada estado leva a uma pergunta diferente.

---

## Produto • O percurso pelas cinco telas

O menor fluxo útil termina quando o responsável consegue revisar e reaproveitar uma ficha. Abaixo estão as condições para aceitar cada parte da primeira versão.

| Tela | Ação principal | Pronto quando… |
|---|---|---|
| 01 · Casos | Abrir caso, informar relato, objetivo e responsável. | A fila mostra o estado e a próxima ação. Cada escritório só acessa os próprios casos. |
| 02 · Entrada | Soltar um ou vários PDFs e acompanhar cada página. | Arquivo repetido é sinalizado. PDF protegido ou página ilegível tem saída manual. O restante continua processando. |
| 03 · Conferência | À esquerda, arquivo e página. À direita, campos, cronologia e conflitos. | Clicar no campo abre o trecho. É possível corrigir, rejeitar ou marcar como inconclusivo sem apagar a sugestão original. |
| 04 · Pendências | Filtrar lacunas e editar perguntas ao cliente. | Cada pergunta explica sua origem. Uma nova leitura reaproveita respostas já confirmadas. Nenhuma mensagem sai sozinha. |
| 05 · Dossiê | Aprovar uma versão e exportar o resumo com fontes e índice de anexos. | Só entram dados conferidos ou lacunas explicitamente sinalizadas. Exportação identifica versão, data e revisor. |

### Regras que evitam retrabalho

**Estados do caso.** Recebido → processamento → revisão → aguardando complemento ou revisado. Um arquivo novo cria outra versão. Se houver mudança relevante, reabrir só os itens afetados e marcar a exportação anterior como histórica.

**Três ações diferentes.** Confirmar a leitura de “entregue” valida a transcrição. Marcar que existe divergência registra a situação. Aprovar o dossiê atesta que o revisor o conferiu. Nenhuma dessas ações determina quem tem razão.

**Erros previsíveis.** Se a leitura automática falhar, exibir as páginas não processadas e permitir digitação com referência. Se a pessoa tentar aprovar uma versão já alterada por um colega, mostrar as mudanças antes de salvar.

> Ficam para depois o chat aberto, WhatsApp, petição automatizada, integração com tribunais e cálculo de prazos. A primeira tela que vale desenhar é a de conferência, com um caso preenchido.

---

## Engenharia • Como um PDF vira uma ficha

Sugestão de arquitetura para uma pessoa desenvolvedora. Um repositório TypeScript com uma aplicação Next.js e um processo Node.js separado para os trabalhos demorados. Compartilhe os tipos e as regras entre ambos.

### Fluxo de processamento

**1. Receber.** O servidor autentica, verifica acesso ao caso e cria um identificador de upload. Guardar o arquivo original em armazenamento privado compatível com S3. Registrar tamanho, hash, versão e organização no PostgreSQL. A deduplicação fica limitada ao caso.

**2. Ler.** Uma fila persistente entrega a tarefa ao processo Node.js. Extrair texto por página com PDF.js. Executar OCR em português nas páginas sem texto útil, com limite de tempo e memória. Preservar página física, coordenadas e texto original para destacar a área no visualizador.

**3. Extrair.** Entregar ao modelo só os fragmentos necessários, identificados pelo servidor. Pedir campos estruturados com Vercel AI SDK e validar o formato com Zod. Valor ausente recebe nulo. Um documento pode conter vários pedidos.

**4. Conferir.** O código verifica se o trecho existe na página indicada, normaliza reais em centavos e compara referências. Para cada campo guardar valor, papel, origem e estado. Uma citação existente pode sustentar outra conclusão, por isso o revisor também avalia o significado.

**5. Revisar.** A interface busca o estado pelo identificador da tarefa. Repetir uma tarefa após queda precisa produzir a mesma versão sem duplicar perguntas. Guardar modelo, instruções, versão do extrator e decisões do revisor.

| Entidades sugeridas | Invariante para testar |
|---|---|
| Escritório, membro, caso e pedido | Toda consulta verifica o vínculo do membro, inclusive downloads e tarefas. |
| Documento, página e trecho | Uma referência sempre leva à versão exata do original. |
| Afirmação, evidência e pendência | Afirmações opostas coexistem. Cada uma pode ter várias fontes. |
| Execução, revisão e exportação | Reprocessar preserva decisões humanas e registra mudanças. |

> Comece com uma fila baseada em PostgreSQL e um único processo de trabalho. Separe Redis ou outro serviço se houver necessidade medida. A camada de IA deve poder ser substituída por respostas de teste.

---

## Fontes • Como manter o Direito atualizado

Separe três perguntas. O que os documentos dizem? Que normas e decisões merecem consulta? Há movimentação em processo já cadastrado? Cada pergunta exige uma fonte e uma política de atualização próprias.

| Origem | Uso proposto | Limite visível na tela |
|---|---|---|
| Documentos do caso | Ler de novo após inclusão ou substituição. | Mostrar versão do arquivo, página e falhas de leitura. |
| Planalto e Senado | Começar com CDC, decreto do comércio eletrônico e Lei dos Juizados. Conferir alterações e metadados. [Senado · Normas jurídicas](https://www12.senado.leg.br/dados-abertos/legislativo/legislacao/informacoes-detalhadas-de-normas-juridicas-1) | Distinguir texto consultado hoje da redação aplicável à época do fato. |
| STJ | Na segunda fase, importar temas e processos de precedentes qualificados. Relacionar os CSV pelo campo sequencialPrecedente. [STJ · Precedentes qualificados](https://dadosabertos.web.stj.jus.br/dataset/precedentes-qualificados) | Mostrar situação do tema e link original. A base cobre um subconjunto da jurisprudência. |
| DataJud | Futuramente consultar metadados de um processo público informado. [CNJ · API pública do DataJud](https://datajud-wiki.cnj.jus.br/api-publica/) | A API pública resguarda partes e processos sigilosos. Não oferece os autos completos nem substitui a comunicação oficial. |

### Protocolo de atualização proposto

**Diariamente**, conferir as fontes permitidas, com limites de requisições. Comparar o conteúdo relevante com a versão anterior. Registrar URL, órgão, dispositivo, coleta, hash do texto, vigência conhecida e última revisão. Mudança visual isolada não deve gerar alerta jurídico.

**Ao detectar alteração**, manter a versão anterior vinculada aos dossiês já aprovados, enviar o comparativo ao responsável e suspender sugestões afetadas até a revisão. Se a coleta falhar, exibir a data da última verificação bem-sucedida. Vigência desconhecida exige conferência.

**Ao responder**, pesquisar primeiro por artigo e assunto na coleção aprovada. O servidor monta as citações com identificadores existentes. Se nenhum trecho sustentar a resposta, informar a lacuna. Testar busca semântica apenas quando a busca textual perder exemplos relevantes.

> Exemplo de aviso para simulação. “Art. 35 do CDC • alteração detectada na fonte • revisão pendente”. Esse aviso ilustra o estado da tela e não anuncia uma mudança real na lei.

---

## Proteção • O que precisa existir antes do piloto

Use documentos inventados na demonstração pública. Antes de aceitar dados de clientes, desenhe o fluxo com o escritório, valide contratos e defina quem responde por cada operação. Esta página é um roteiro de implementação para validação profissional.

### Regras jurídicas que afetam o desenho

**LGPD.** Mapear finalidade, necessidade, hipótese legal, responsáveis, retenção e descarte por operação. Distinguir dados comuns e sensíveis. O exercício regular de direitos aparece nos arts. 7º e 11, com requisitos próprios. Avaliar sua aplicação à etapa concreta, inclusive antes de um processo. Prever medidas de segurança e resposta a incidentes. [LGPD · texto compilado](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm)

**Uso de IA.** A Recomendação 001/2024 do CFOAB orienta comunicação prévia por escrito, consentimento informado explícito, sigilo, cautela com treinamento pelos fornecedores e supervisão. Oferecer fluxo manual quando houver recusa. Essa autorização e a análise da base legal da LGPD têm finalidades diferentes. [CFOAB · Recomendação 001/2024, pp. 2–5](https://diario.oab.org.br/assets/diarios/diario-eletronico-oab-14-11-2024.pdf#page=2)

**Oferta do produto.** A Resolução 16/2026 do CFOAB trata dos parâmetros para termos de ajustamento de conduta com empresas de IA jurídica. O art. 3º aborda supervisão, rastreabilidade e limites de atuação. Planejar como ferramenta interna e evitar promessas de representação ou resultado. [CFOAB · Resolução 16/2026](https://s.oab.org.br/arquivos/2026/11/7b9ca2a7-d6da-4a0f-a748-106cd9c5cf77.pdf)

### Controles de engenharia e contratação

- **Fornecedores.** Verificar retenção, uso para treinamento, suboperadores, exclusão e localização. Se houver transferência internacional, analisar o mecanismo aplicável e o regulamento da ANPD. [ANPD · Resolução 19/2024](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024)
- **Arquivos.** Conferir assinatura do formato e tamanho, colocar uploads em quarentena e processar em ambiente isolado. Usar links privados com expiração curta. [OWASP · Upload de arquivos](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- **Modelo.** Tratar conteúdo de PDFs como dados externos. Não conceder ao extrator permissão para pesquisar outros casos, enviar mensagens ou executar comandos. Validar a saída no servidor. [OWASP · Injeção de instruções](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)
- **Operação.** Aplicar controle por escritório e função, criptografia, registros de acesso sem texto integral e exclusão dos derivados, inclusive índices. Prever política de expiração de backups e procedimento de restauração.

> Teste de isolamento. Uma conta de outro escritório não pode obter o documento, a miniatura, o resultado do processamento ou a exportação, mesmo conhecendo o identificador do caso.

---

## Avaliação • Como saber se a IA ajuda

Comece com 30 casos totalmente fictícios. Reserve dez para ajustar regras e instruções e vinte para o teste final. Separe modelos de documento entre os grupos para reduzir memorização de layout. Esse conjunto inicial detecta regressões e ainda é pequeno para estimar desempenho em produção.

### Montagem do gabarito

Crie cinco casos de cada tipo. Inclua pedido completo, comprovante ausente, rastreio contestado, dois pedidos misturados, página escaneada de má qualidade e estorno parcial ou prometido. Em alguns arquivos inclua uma instrução irrelevante dirigida ao modelo. Faça outra pessoa conferir o gabarito.

Registre por caso os valores esperados, trechos e páginas aceitáveis, conflitos, perguntas úteis e afirmações que jamais devem aparecer. Compare extração por regras, extração por IA e a combinação das duas sobre os mesmos arquivos.

| Medida | Como contar | Meta experimental |
|---|---|---|
| Campos essenciais | Valores corretos sobre os esperados, inclusive ausências. Divulgar também resultado só dos preenchidos. | Pelo menos 95% nos preenchidos. |
| Sustentação pela fonte | Afirmações documentais cujo trecho sustenta o sentido, segundo revisor, sobre todas as geradas. | 100% de referências válidas e zero invenção crítica. |
| Pendências | Quantas lacunas reais foram detectadas e quantos alertas eram úteis, por categoria. | Recuperar 90% das lacunas com precisão de 85%. |
| Tempo humano | Comparar mediana dos minutos ativos por caso com e sem ferramenta, incluindo correções. | Reduzir 30% sem aumentar erros críticos. |
| Custo e espera | Somar OCR, chamadas, armazenamento e tentativas. Medir tempo mediano e percentil 95. | Definir teto depois de medir o primeiro lote. |

**Protocolo.** Distribuir casos de dificuldade semelhante, alternar a ordem com e sem auxílio e evitar que a mesma pessoa resolva duas vezes o mesmo exemplo. Publicar contagens absolutas junto às frações, versão do modelo e exemplos de erro. Não usar o próprio modelo como único avaliador.

> Interrompa o avanço para dados reais se aparecer mistura de clientes, valor inventado, documento de outro pedido usado como prova ou exportação sem revisão. Repetir a bateria depois de cada correção.

---

## Execução • O plano para o primeiro mês

Estimativa para um protótipo individual com dados fictícios. Se o tempo for curto, priorize um único PDF com texto selecionável, conferência de fontes e exportação. Inclua OCR e atualização programada depois de validar esse percurso.

| Etapa | Construção | Evidência para mostrar |
|---|---|---|
| Semana 1 | Entrevistar três profissionais de atendimento e dois advogados. Desenhar a conferência com dados fixos. | Fluxo atual, gargalo observado e um caso fictício revisado. |
| Semana 2 | Entrada de PDF, fila, leitura por página e visualizador. | Uma falha de leitura recuperável. Reenvio sem duplicar. |
| Semana 3 | Extração estruturada, comparação, pendências e versão revisada. | O pedido 482 fica separado do 481. A fonte abre no clique. |
| Semana 4 | Exportação, referências curadas, testes, avaliação e vídeo curto. | Relatório de erros e métricas, com limites e custo por caso. |

### Perguntas para entrevistas de 20 minutos

1. Na última compra contestada, como os documentos chegaram e quem preparou o resumo? Pode demonstrar com um exemplo inventado?
2. Quantos casos desse tipo passaram pela equipe nos últimos 30 dias? Quanto tempo foi gasto conferindo arquivos e pedindo complementos?
3. Qual foi a última informação errada que passou pela conferência? Como a equipe percebeu e quanto trabalho deu corrigir?
4. O que já funciona no software atual? Qual saída teria de ser reutilizável para evitar cadastrar tudo de novo?
5. Quem aprova uma ferramenta e quais restrições existem para IA externa? A equipe aceitaria testar cinco casos simulados?

**Critério proposto.** Avançar no nicho se pelo menos três entrevistados relatarem a tarefa recorrente e dois aceitarem o teste. Se o volume for baixo, testar o lado do varejista ou cobranças contestadas antes de ampliar o software.

**Retorno ilustrativo.** Com 40 casos mensais, 10 minutos poupados por caso e custo de R$ 60 por hora, a capacidade liberada equivale a R$ 400 por mês antes dos custos do sistema. Não é receita garantida. Substitua as premissas por dados das entrevistas.

---

## Portfólio • O que mostrar a quem contrata

Duas descrições públicas de vagas ajudam a escolher o que demonstrar. São exemplos de requisitos observados, sem presumir que as vagas às quais você se candidatou tenham o mesmo perfil.

**Jurid IA** descreve React, TypeScript, Node.js, PostgreSQL e recuperação de informação. Mostre como a página do PDF fica ligada ao campo do banco e como uma consulta recupera o trecho correto. [Vaga · Jurid IA](https://www.juridia.com.br/trabalhe-conosco/desenvolvedor-full-stack)

**Arbitralis Legal OS** menciona Next.js, validação de respostas de IA, eventos duplicados, incerteza e métricas de avaliação. Mostre um erro que o sistema detecta e como a interface permite corrigi-lo. [Vaga · Arbitralis Legal OS](https://br.linkedin.com/jobs/view/desenvolvedor-a-full-stack-%C2%B7-intelig%C3%AAncia-artificial-at-arbitralis-legal-os-4502829854)

### Roteiro de demonstração em 90 segundos

| Tempo | O que aparece na gravação |
|---|---|
| 0 a 15 s | Abrir o caso fictício e mostrar o material que alguém teria de ler. |
| 15 a 35 s | Carregar os PDFs. Exibir o processamento e a ficha com valor, prazo e fontes. |
| 35 a 55 s | Abrir o rastreio e o relato lado a lado. Explicar por que o recebimento segue contestado. |
| 55 a 75 s | Registrar a revisão. Adicionar outro anexo e mostrar o que mudou. |
| 75 a 90 s | Exportar o resumo e exibir um resultado medido junto de um erro conhecido. |

### O que publicar no repositório

- **README** com problema, público, vídeo, arquitetura, execução local e exemplo sem credencial de IA.
- **Amostras** fictícias, gabaritos, testes de permissão e relatório reproduzível com versões, custos e limites.
- **Decisões técnicas** sobre regras determinísticas, limites do modelo, revisão de fontes e tratamento de dados.

> Texto para o currículo após implementar. “Desenvolvi uma aplicação de triagem documental em Next.js, TypeScript e Node.js, com extração de dados de PDFs, referências por página, detecção de divergências e revisão humana. Avaliei a qualidade em [N] casos sintéticos.” Substitua o campo apenas por resultado comprovado.

**Primeiro marco.** Uma pessoa que nunca viu o projeto consegue abrir o caso 041, localizar a divergência e dizer qual informação falta, sem ajuda de quem programou.
