# Entrega do Lastro em 28 de dezembro de 2026

A [demonstração pública](https://lastro-juridico.vercel.app) usa o plano Vercel Hobby. O banco, a autenticação e os PDFs privados ficam no Neon Free. Consulte o [guia de operação](operacao.md) para configurar uma instância própria.

## Evidência da entrega

- A compilação de produção e a verificação de tipos terminaram com sucesso. Os 43 testes passaram, incluindo validações de conteúdo, autorização de rotas e políticas de acesso no PostgreSQL em PGlite.
- A [avaliação](pesquisa.md) executou 18 exemplos sintéticos separados, com 22 valores e 22 citações literais esperados encontrados. Ainda falta medir o tempo humano de conferência e a qualidade semântica em uma amostra maior.
- O Chrome abriu o site publicado em larguras de computador e celular. Foram verificados a leitura por OCR, os links de página, a correção persistente, as atividades, a pesquisa, a inclusão de uma fonte, a impressão, o histórico e a restauração do ZIP. No percurso de leitura, nenhum pedido saiu da origem do aplicativo.
- No serviço publicado, o titular entrou, enviou a ficha fictícia, autorizou um PDF, recuperou o original em outra sessão e importou a cópia. A exclusão respeitou a espera de seis minutos. Após a remoção havia zero fichas ativas e zero originais no banco. O registro de operação e de exclusão permanece para impedir repetições. Sem sessão, as rotas de casos e DataJud retornaram HTTP 401. O cadastro público retornou 404.
- A atualização do STJ trouxe três temas. A conferência online de CDC, Código Civil e CLT falhou. A interface preserva as versões disponíveis e os links de consulta oficial. Não foi feita pesquisa de processo real no DataJud.
- O modo local dispensa conexão com a nuvem. O limite de uso gratuito dos provedores pode interromper o acesso remoto. Veja [Vercel Hobby](https://vercel.com/docs/plans/hobby) e [Neon Free](https://neon.com/docs/introduction/plans). A aplicação não promove mudança de plano.

## Reprodução do vídeo

Com a aplicação em `http://127.0.0.1:3000`, Google Chrome e FFmpeg disponíveis, execute `node scripts/demo.mjs`. O script usa perfis temporários, captura 15 telas reais, imprime legendas, gera um backup sintético e comprova a restauração em outro perfil. Para a edição entregue, estes são os hashes SHA-256 dos arquivos locais. Uma nova execução gera identificadores e horários diferentes.

| Arquivo | SHA-256 |
| --- | --- |
| [Demonstração de 90 segundos](../output/Lastro-demo.mp4) | `956FC486AC3B90D82B8B54835AEE4B43285B981CFE8DD5B0AB130E4666FBC256` |
| Backup sintético gerado localmente em `output/lastro-exemplo.zip` | `5F236C85767A6D7EE1F0449EE590C3C358F8D5E0812EE2BC86B1E610D4894BCD` |
