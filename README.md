# Lastro

[Explorar a demonstração fictícia](https://lastro-juridico.vercel.app) · [Operação da nuvem](docs/operacao.md) · [Avaliação](docs/pesquisa.md) · [Pesquisa de produto](PESQUISA.md) · [Plano original](docs/superpowers/plans/2026-12-27-lastro-multiarea.md)

Aplicação pessoal para organizar casos jurídicos brasileiros. Next.js, React e TypeScript. A página inicial abre o caso fictício 041. O navegador lê os documentos com PDF.js, usa Tesseract para OCR em português e guarda a biblioteca em IndexedDB. A demonstração usa Vercel Hobby e Neon Free. Não há assinatura, cobrança por token ou serviço de IA pago.

[Vídeo de 90 segundos](output/Lastro-demo.mp4) · [Registro dos testes e da publicação](docs/entrega.md)

![Conferência do caso fictício 041 com o PDF à esquerda e os dados extraídos com referências à direita](docs/demonstracao.png)

## Percurso de demonstração

1. No caso 041, clique em **p. 3** e compare o rastreio com o relato. Abra a conferência do campo, indique a divergência e consulte **Pendências**.
2. Abra **Gestão** para cadastrar pessoas, processos, valores e atividades. **Visão geral** permite filtrar casos e exportar a agenda. Os prazos são informados manualmente.
3. Em **Base jurídica**, consulte o art. 35 do CDC, confira o texto oficial e adicione a referência ao dossiê. Em **Material do caso**, selecione os PDFs e pesquise “entrega prevista”. A busca ampliada usa sinônimos e ordenação local em um worker. A saída é extrativa, sem geração de pareceres.
4. Conclua a revisão e use **Exportar dossiê** para imprimir ou salvar em PDF. Alterações reabrem a revisão. **Histórico** mantém o texto da versão aprovada. Confira a versão reduzida antes de compartilhar, pois o texto livre pode identificar alguém.
5. Crie um caso com uma ou mais áreas. A leitura específica cobre entrega contestada, contratos e cobrança e fim de vínculo trabalhista. Oito áreas adicionais têm roteiros guiados. Para assuntos diferentes use **Geral** e crie campos ou modelos em **Roteiros**.
6. **Backup** exporta o caso ou a biblioteca com os PDFs e dados restritos em ZIP sem criptografia. Guarde em local privado. A restauração ignora identificadores já existentes e informa conflitos. Use uma aba por vez.

## Limites

Use dados fictícios. Os arquivos locais pertencem ao perfil e ao endereço de acesso. A instalação local e o site publicado têm bibliotecas diferentes. Limpar dados do navegador pode apagá-las. A migração mantém a biblioteca antiga separada. Remover um caso na biblioteca atual não apaga backups nem cópias externas.

Cada caso aceita 12 PDFs de até 15 MiB e 40 páginas por arquivo. A leitura pode falhar com digitalizações, leiautes desconhecidos e dados conflitantes. A conferência humana é indispensável.

A base contém uma seleção de artigos do CDC, da CLT e do Código Civil e temas do STJ. Confira redação, vigência e aplicabilidade nas fontes oficiais. A atualização é sob demanda e depende do acesso à fonte. A consulta privada do DataJud exige autorização por pesquisa. [Termos do CNJ](https://formularios.cnj.jus.br/wp-content/uploads/2023/05/Termos-de-uso-api-publica-V1.1.pdf).

## Desenvolvimento

Use Node.js 24 ou 26. Execute `npm ci`, `npm run build` e `npm start` e abra [a instalação local](http://127.0.0.1:3000). Para desenvolvimento use `npm run dev`. O modo padrão dispensa chaves. `scripts/assets.mjs` copia os recursos do navegador e os três arquivos públicos do exemplo para `public`. Não coloque dados particulares nessa pasta.

Execute `npm test`, `npm run check` e `node scripts/evaluate.mjs`. A avaliação usa casos sintéticos e não estima acurácia em documentos de clientes. Consulte o [estudo inicial em PDF](output/pdf/Lastro-pesquisa.pdf) para as hipóteses do projeto.

## Como usar o caso fictício 041

1. Abra o [relato](exemplos/caso-041/relato.txt), a [compra com pagamento e rastreio](exemplos/caso-041/compra.pdf) e o [protocolo](exemplos/caso-041/sac.pdf). Tente preencher uma ficha manualmente e marque o tempo.
2. Acrescente a [declaração da portaria](exemplos/caso-041/portaria.pdf). Verifique se o novo documento muda a conclusão sobre o recebimento.
3. Misture o [comprovante de outro pedido](exemplos/caso-041/outro-pedido.pdf) ao lote. Confira se o pedido 482 foi mantido separado do 481.
4. Compare as respostas com o [gabarito em JSON](exemplos/caso-041/gabarito.json). Reserve esse arquivo para a avaliação. Enviá-lo ao extrator invalidaria o teste.

Os quatro PDFs têm texto selecionável. Os testes conferem os valores e páginas das fontes. As metas do relatório ainda precisam ser medidas em uma amostra mais ampla.

## Skills do projeto

As oito skills ficam em `.agents/skills`. O [arquivo de controle](skills-lock.json) registra a origem, a revisão do Git e o hash local. As skills orientam o Codex e não são dependências de execução.

| Skill | Origem | Instalações aproximadas | Uso |
|---|---|---|---|
| [find-skills](https://skills.sh/vercel-labs/skills/find-skills) | [vercel-labs/skills](https://github.com/vercel-labs/skills/tree/cf40f6eb937e8ec9212250622e95d59b276f6802/skills/find-skills) | 4,9 mi | Buscar e conferir novas skills. |
| [pdf](https://skills.sh/openai/skills/pdf) | [openai/skills](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/pdf) | 14,6 mil | Preparar e conferir amostras de PDF. |
| [playwright](https://skills.sh/openai/skills/playwright) | [openai/skills](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/playwright) | 11,9 mil | Testar a interface pelo navegador. |
| [security-best-practices](https://skills.sh/openai/skills/security-best-practices) | [openai/skills](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/security-best-practices) | 15,7 mil | Revisar práticas de segurança em código. |
| [vercel-react-best-practices](https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices) | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-best-practices) | 1 mi | Revisar React e desempenho em Next.js. |
| [ai-sdk](https://skills.sh/vercel/ai/ai-sdk) | [vercel/ai](https://github.com/vercel/ai/tree/1dff0048275319340ba4a1f073a1e331dde90003/skills/ai-sdk) | 77,4 mil | Integrar modelos e validar saídas em TypeScript. |
| [supabase-postgres-best-practices](https://skills.sh/supabase/agent-skills/supabase-postgres-best-practices) | [supabase/agent-skills](https://github.com/supabase/agent-skills/tree/c9be0e931b7930f7d02126d04774d904c381e7d7/skills/supabase-postgres-best-practices) | 532,5 mil | Modelar dados, acesso e índices em PostgreSQL. |
| [llm-evaluation](https://skills.sh/wshobson/agents/llm-evaluation) | [wshobson/agents](https://github.com/wshobson/agents/tree/6bd882757248cbe78282d8625b61fec169bf3045/plugins/llm-application-dev/skills/llm-evaluation) | 14,8 mil | Definir gabaritos, métricas e testes de regressão. |

Os números são referências do [diretório Skills](https://skills.sh/) e da busca da CLI consultados em 27/12/2026. Popularidade não avalia a validade jurídica das respostas. A base de Direito do Consumidor precisa de fontes oficiais e revisão profissional.

Para verificar a instalação local, use `npx skills list -a codex`. Para restaurar em outra cópia do projeto que contenha o arquivo de controle, use `npx skills install --frozen-lockfile`.
