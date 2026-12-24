// Endereços da API da CAIXA e regras de cada loteria, usados pela rotina e pelo servidor do site.
export const BASES = [
  "https://servicebus3.caixa.gov.br/portaldeloterias/api",
  "https://servicebus2.caixa.gov.br/portaldeloterias/api",
];

// n = maior dezena, k = dezenas sorteadas, topo = texto da faixa principal
export const LOTERIAS = {
  mega: { api: "megasena", n: 60, k: 6, topo: "6 acertos" },
  lf: { api: "lotofacil", n: 25, k: 15, topo: "15 acertos" },
  quina: { api: "quina", n: 80, k: 5, topo: "5 acertos" },
  mais: { api: "maismilionaria", n: 50, k: 6, topo: "6 acertos e 2 trevos" },
  time: { api: "timemania", n: 80, k: 7, topo: "7 acertos" },
  dupla: { api: "duplasena", n: 50, k: 6, topo: "6 acertos no 1º sorteio" },
};
