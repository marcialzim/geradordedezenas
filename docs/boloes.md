# Como editar os bolões do site

Os bolões em destaque ficam em `site/data/boloes.json`. Inclua só bolões reais, abertos no site oficial das loterias.
Se houver vários bolões iguais (mesmos jogos, cotas e preço), inclua um só: o cartão vale para todos.
Com a lista vazia (`"boloes": []`), o site mostra apenas os cartões de cada loteria.

O exemplo abaixo mostra o formato. Os números são fictícios.

```json
{
  "conferido": "2026-12-24",
  "boloes": [
    {
      "nome": "Mega da Virada",
      "loteria": "mega",
      "concurso": 3100,
      "jogos": [{ "quantidade": 10, "dezenas": 8 }],
      "cotas": 40,
      "precoCota": 56.70,
      "unidade": "13115",
      "encerra": "2027-01-01T09:00:00-03:00"
    }
  ]
}
```

- `conferido`: dia em que os preços foram olhados no site oficial. Aparece abaixo dos cartões. Atualize sempre que conferir a lista.
- `nome`: opcional. Sem ele, aparece o nome da loteria.
- `loteria`: `mega`, `lf` (Lotofácil), `quina` ou `dupla` (Dupla Sena).
- `jogos`: se o bolão mistura tamanhos, inclua um item para cada um.
- `cotas`: total de cotas de cada bolão, não as que ainda estão livres.
- `precoCota`: preço final da cota, já com a tarifa de 35%, igual ao do site oficial. Use ponto, não vírgula.
- `unidade`: `13115`, `13114` ou `13116`. O botão leva à página dessa unidade no site oficial das loterias.
- `encerra`: fim da venda de cotas no site oficial das loterias, no horário de Brasília. Nessa hora o bolão sai do site sozinho. Na Mega da Virada de 2026, as apostas comuns vão até 22h de 31/12, e as cotas de bolão no site oficial, até 9h de 01/01.

As cotas de todos os bolões daquele formato acabaram? Apague o cartão da lista.

Depois de editar, confira com `npm run boloes`. No GitHub, a mesma conferência roda sozinha a cada mudança no arquivo. Um bolão com erro não aparece no site.
