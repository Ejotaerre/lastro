# Operação do Lastro

## Usar no dispositivo

Com Node.js 24 ou 26 e as dependências instaladas, execute `npm run build` e `npm start`. Use `http://127.0.0.1:3000` no mesmo perfil do navegador para voltar aos seus dados locais. A biblioteca fica em IndexedDB, vinculada à origem e ao perfil. Exporte um ZIP pela biblioteca antes de mudar de computador, reinstalar o navegador ou limpar os dados do site. Guarde esse arquivo em local protegido, pois pode conter fichas, histórico, OCR e PDFs.

O modo local funciona com a configuração padrão de [.env.example](../.env.example). A extração de texto e o OCR dos PDFs acontecem no navegador. Sem internet, use a instalação local e os arquivos já presentes no dispositivo.

## Copiar uma ficha para a nuvem

1. Entre com a conta autorizada no painel **Nuvem privada** e abra o caso que quer copiar.
2. Clique em **Conferir o envio**. A ficha inclui o identificador, título, relato, campos manuais permitidos, natureza, assunto, objetivo e áreas, quando preenchidos, além do nome e do número de páginas dos anexos. Título, relato e nomes dos arquivos podem conter informações pessoais.
3. Para incluir etapa, partes e contatos, processos, agenda e valores, marque a opção correspondente e abra a prévia de novo. Campos ocultos ou restritos, anotações privadas, referências, revisões, rascunhos, histórico e texto extraído ou de OCR ficam fora da projeção.
4. Clique em **Confirmar cópia em nuvem**. Em caso de falha, **Retomar pendente(s)** usa a fila do proprietário no mesmo navegador. A saída da conta interrompe os pedidos do painel. Se houver conflito, compare as versões antes de aplicar sua alteração à revisão exibida ou retirá-la da fila.
5. Para recuperar a ficha em outro navegador, entre com o mesmo proprietário, consulte as cópias e abra a ficha. Se houver PDFs, use **Baixar e verificar** em cada original que pretende trazer antes de clicar em **Trazer cópia para este dispositivo**.

A sincronização é manual e por caso. A ficha é uma cópia parcial. O ZIP local é o recurso para preservar a biblioteca e seus originais, notas e histórico. Mantenha acesso ao navegador de origem para retomar operações da fila durante falhas do serviço.

## Preparar um ambiente sintético

Use um projeto e um banco dedicados ao teste, com casos e contas fictícios. Confira o plano, a região, os recursos disponíveis e as cotas no painel do provedor antes de ativá-los. Mantenha `LASTRO_CLOUD_ENABLED=0` e `LASTRO_ORIGINALS_ENABLED=0` até concluir as verificações do ambiente.

1. Na conexão administrativa separada, aplique [0001_cases.sql](../db/migrations/0001_cases.sql) e [0002_documents.sql](../db/migrations/0002_documents.sql) em ordem. A primeira migração cria `lastro_app` com `NOLOGIN`. Para habilitar a conexão de execução como esse papel, provisione uma senha por um canal seguro e habilite `LOGIN` no mesmo papel. Confira que o papel continua sem propriedade das tabelas, sem `BYPASSRLS` e sem privilégios administrativos. O dono do objeto e o papel da aplicação têm responsabilidades diferentes.
2. Configure Neon Auth para a origem exata da aplicação. Cadastre a conta proprietária no provedor, registre seu ID imutável em `LASTRO_OWNER_ID` e mantenha a URL do serviço em `NEON_AUTH_BASE_URL`. Configure `NEON_AUTH_COOKIE_SECRET` com pelo menos 32 caracteres. O proxy do Lastro encaminha apenas entrada por e-mail e senha e saída. A API confere a sessão gerenciada e permite acesso ao ID configurado neste ambiente.
3. Em `.env.local` ou nas variáveis privadas do ambiente, defina `LASTRO_ORIGIN` sem barra final e `DATABASE_URL` com a conexão agrupada do Neon, `lastro_app` e `sslmode=verify-full`. Use HTTPS para a publicação. O preflight aceita HTTP nas origens de loopback em execução local. Segredos ficam somente no servidor, fora de `NEXT_PUBLIC_*`.
4. Ative `LASTRO_CLOUD_ENABLED=1` e execute `node scripts/preflight.mjs`. O comando valida a forma da configuração. Em dois perfis separados, confirme que a conta proprietária abre a cópia e que a outra conta recebe uma recusa. Teste sair, entrar novamente, repetir uma operação na fila e comparar conflitos.

### Originais sob demanda

Configure um bucket privado com acesso restrito às credenciais de execução. Em `LASTRO_S3_ENDPOINT`, informe apenas a origem HTTPS do armazenamento. Preencha `LASTRO_S3_REGION`, `LASTRO_S3_BUCKET`, `LASTRO_S3_ACCESS_KEY_ID` e `LASTRO_S3_SECRET_ACCESS_KEY`. Configure o CORS do bucket para a origem exata do Lastro, permitindo os `PUT`/`GET` necessários e o cabeçalho `Content-Type` do envio. Verifique de ponta a ponta com um PDF fictício após habilitar `LASTRO_ORIGINALS_ENABLED=1` e rodar o preflight de novo.

Depois de sincronizar a ficha, **Copiar PDF original** exige confirmação por anexo. O envio usa uma URL temporária vinculada ao tamanho e tipo. A confirmação confere tamanho, tipo, marcadores de PDF e SHA-256, e move o arquivo para a chave de leitura. A URL de envio vale cinco minutos e a URL de leitura vale um minuto. Trate esses links como acesso temporário de quem os possui. No navegador, o download é verificado novamente antes de importar. Retire os originais confirmados antes de excluir a ficha da nuvem. Uma reserva vencida pode ser limpa durante uma solicitação posterior de envio, após seis minutos.

### Limites da aplicação

| Operação | Limite implementado |
| --- | --- |
| Anexar no dispositivo | Até 12 PDFs por caso, 15 MiB e 40 páginas por PDF. |
| Copiar ficha pela API | Corpo JSON de até 128 KiB, com ficha serializada abaixo de 100 KiB. Até 20 fichas em cada página de resultados. |
| Contagem de fichas e alterações | 256 fichas ativas por proprietário. Novos envios de fichas param ao atingir 10.000 operações registradas. |
| Reserva de originais | Até 15 MiB por arquivo e 256 registros de originais e reservas por proprietário. |
| Armazenamento de originais | Orçamento interno de 128 MiB por proprietário, com a aplicação contando duas vezes o tamanho de cada registro para reservar espaço às etapas do envio. |
| Transferência de originais | Orçamento interno de 512 MiB por mês UTC por proprietário. O Lastro registra duas vezes o tamanho na reserva e o tamanho do arquivo ao emitir um link de leitura. |

Os dois orçamentos internos avisam a partir de 70% do uso projetado e recusam operações acima de 80%. São contadores da aplicação. Verifique o consumo total e as cotas compartilhadas no painel do provedor. Se a conta perder acesso ou a cota pausar uma operação, use o modo local e o ZIP exportado. Uma ficha disponível apenas na nuvem depende do serviço para ser recuperada.

## Verificar localmente

Execute `npm test` e `npm run check`. Os testes `tests/cloud*.test.mjs` usam identidades e configurações sintéticas. Eles exercitam as rotas de sessão, fichas e originais com o SDK de autenticação substituído, executam as migrações em PostgreSQL local via PGlite e verificam RLS com o papel `lastro_app`. Também cobrem a projeção usada pela prévia, validação da carga, idempotência, conflito, recuperação da fila e conferência de tamanho e hash. Os testes da fila substituem o IndexedDB por um armazenamento de teste com cópia estruturada.

Cookies e login gerenciados, concorrência entre conexões do pooler do Neon, configuração real do papel, CORS, URLs assinadas, ciclo de vida dos objetos e cotas do provedor dependem de verificação no ambiente sintético. A suíte local roda sem credenciais, deploy ou conexão a serviços externos.

## Demonstração publicada

Antes de publicar sua própria instância, confira a conta, a equipe gratuita e a lista de arquivos. Para a demonstração, inclua apenas código da aplicação, configuração de build, dependências declaradas e os três arquivos fictícios usados pelo script de assets. Configure as variáveis privadas no ambiente de produção. Mantenha arquivos de acesso e backups fora do repositório.

O acesso à sincronização usa a conta provisionada no Neon Auth. A conta de hospedagem e o login do aplicativo são independentes.

O envio da ficha exige prévia e confirmação. Os originais são opcionais e a exclusão exige aguardar seis minutos depois da reserva. Ao importar uma ficha com o mesmo identificador, o Lastro oferece abrir uma cópia independente. Confira os originais antes da importação. A saída da conta mantém os dados locais.

A consulta de processo exige sessão do titular, consentimento e `DATAJUD_API_KEY`, chave pública publicada pelo [CNJ](https://datajud-wiki.cnj.jus.br/api-publica/acesso/). Se a chave mudar, atualize a variável de produção e publique novamente. Não armazene resultados em exemplos públicos.
