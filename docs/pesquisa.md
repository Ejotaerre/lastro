# Pesquisa e avaliação local

## Estado desta entrega

Os roteiros especializados continuam classificados como **guiados**. O extrator determinístico atual foi avaliado em 18 casos sintéticos reservados: seis de consumo, seis de trabalho e seis de contratos. Os quatro casos de desenvolvimento de cada área ficam em `exemplos/<area>/casos.json` e não entram no comando de avaliação.

Execute na raiz do projeto:

```sh
node scripts/evaluate.mjs
```

O script imprime um JSON com acertos de valores esperados, verificações de suporte literal nas páginas, disputas, documentos intrusos e ausências conhecidas. Os dados são fictícios. Uma citação válida aqui significa apenas que o trecho extraído ocorre literalmente na página indicada; não mede se a interpretação jurídica está correta. Casos que lançam exceção aparecem em `errors` e não são contados como acertos.

## Resultado observado

A execução local dos 18 casos terminou sem erros após a correção dos rótulos de empregado e empregador. Os 22 valores esperados e os 22 trechos-fonte foram encontrados. A leitura reconheceu as duas disputas, as três exclusões e as cinco ausências esperadas.

Essas contagens descrevem somente os casos deste fixture e não constituem estimativa de desempenho geral. A exclusão contratual depende do identificador escolhido no relato; os dados de teste incluem esse identificador.

## Limites de medição

- Não há modelo de IA ou execução de modelo local neste ensaio. É uma referência de regras, sem comparação entre provedores.
- Não foram medidos latência, memória, consumo, tempo humano de revisão, falsos alertas globais ou precisão jurídica.
- A métrica de citação confere presença literal e vínculo de página; não avalia se o trecho dá suporte semântico à conclusão.
- A amostra é pequena, sintética e criada para cobrir documento ausente/ilegível, divergência, duplicação e identificador intruso. Não valida leiautes reais nem autoriza anunciar automação.
- Exemplos de pesquisa jurídica e fontes oficiais ainda exigem conferência de versão e vigência no momento de uso. Este documento não certifica atualização jurídica.

## Fontes de pesquisa

Para conferência manual, priorizar as páginas institucionais indicadas em [Lastro 2](lastro-v2.md#ia-e-atualização-jurídica): Planalto e Senado para legislação; STJ para precedentes qualificados; CNJ para tabelas processuais e metadados DataJud. Guardar URL, órgão, alcance, data de consulta, versão ou vigência conhecida e trecho efetivamente conferido. Se a consulta falhar, conservar a última conferência bem-sucedida e marcar a fonte como pendente; resposta vazia não comprova inexistência.

## Próximas verificações

1. Manter o teste de regressão dos rótulos trabalhistas.
2. Ampliar os casos reservados com novos leiautes sem reutilizar os casos de ajuste.
3. Instrumentar tempo de revisão humana e latência antes de publicar essas métricas.
4. Revisar manualmente a relação semântica entre cada achado e sua fonte; uma validação textual literal não substitui essa revisão.
