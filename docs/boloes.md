# Como editar os bolões do site

Os bolões em destaque ficam em `site/data/boloes.json`. Inclua só bolões reais, abertos no site oficial das loterias.
Com a lista vazia (`"boloes": []`), o site mostra apenas os cartões de cada loteria.

O exemplo abaixo mostra o formato. Os números são fictícios.

```json
{
  "boloes": [
    {
      "nome": "Mega da Virada",
      "loteria": "mega",
      "concurso": 3100,
      "jogos": [{ "quantidade": 10, "dezenas": 8 }],
      "cotas": 40,
      "precoCota": 56.70,
      "unidade": "13115",
      "encerra": "2026-12-31T22:00:00-03:00"
    }
  ]
}
```

- `nome`: opcional. Sem ele, aparece o nome da loteria.
- `loteria`: `mega`, `lf` (Lotofácil), `quina` ou `dupla` (Dupla Sena).
- `jogos`: se o bolão mistura tamanhos, inclua um item para cada um.
- `precoCota`: preço final da cota, já com a tarifa de 35%. Use ponto, não vírgula.
- `unidade`: `13115`, `13114` ou `13116`. O botão leva à página dessa unidade no site oficial das loterias.
- `encerra`: fim das apostas no horário de Brasília. Nessa hora o bolão sai do site sozinho.

As cotas acabaram antes? Apague o bolão da lista.

Depois de editar, confira com `npm run boloes`. No GitHub, a mesma conferência roda sozinha a cada mudança no arquivo. Um bolão com erro não aparece no site.
