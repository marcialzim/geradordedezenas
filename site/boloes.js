/* Bolões em destaque: regras de validação e de encerramento de data/boloes.json.
   Usado pelo site (index.html) e pelo validador (scripts/validar-boloes.mjs). */
(function () {
  // Só as loterias em que a lotérica monta bolões. "preco" é o da aposta simples; confira no site oficial se ele mudar.
  const LOTERIAS = {
    mega: { min: 6, max: 20, preco: 6 },
    lf: { min: 15, max: 20, preco: 3.5 },
    quina: { min: 5, max: 15, preco: 3 },
    dupla: { min: 6, max: 15, preco: 3 },
  };
  const UNIDADES = ["13115", "13114", "13116"];
  const TARIFA = 0.35;
  const CAMPOS = ["nome", "loteria", "concurso", "jogos", "cotas", "precoCota", "unidade", "encerra"];
  const DATA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?-03:00$/;

  const inteiro = (v) => Number.isInteger(v) && v > 0;
  const comb = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return Math.round(r); };
  const dataValida = (s) => {
    if (typeof s !== "string" || !DATA.test(s) || Number.isNaN(Date.parse(s))) return false;
    // Date.parse aceita 31/02 e passa para março; confere se o dia continua o mesmo em Brasília.
    return new Date(Date.parse(s) - 3 * 36e5).toISOString().slice(0, 16) === s.slice(0, 16);
  };

  /** Erros que impedem o bolão de aparecer no site. Lista vazia = bolão válido. */
  function erros(b) {
    if (!b || typeof b !== "object" || Array.isArray(b)) return ["o bolão precisa ser um objeto { ... }"];
    const e = [], L = Object.hasOwn(LOTERIAS, b.loteria) ? LOTERIAS[b.loteria] : null;
    for (const c of Object.keys(b)) if (!CAMPOS.includes(c)) e.push(`campo desconhecido: "${c}"`);
    if (b.nome !== undefined && (typeof b.nome !== "string" || !b.nome.trim() || b.nome.length > 40)) e.push("nome: texto de até 40 letras");
    if (!L) e.push(`loteria: use ${Object.keys(LOTERIAS).join(", ")}`);
    if (!inteiro(b.concurso)) e.push("concurso: número inteiro, ex.: 3100");
    if (!Array.isArray(b.jogos) || !b.jogos.length) e.push('jogos: lista como [{ "quantidade": 10, "dezenas": 8 }]');
    else for (const j of b.jogos) {
      if (!inteiro(j?.quantidade)) e.push("jogos: quantidade precisa ser um número inteiro");
      if (!inteiro(j?.dezenas) || (L && (j.dezenas < L.min || j.dezenas > L.max))) e.push(`jogos: dezenas${L ? ` de ${L.min} a ${L.max}` : " inválidas"}`);
    }
    if (!inteiro(b.cotas) || b.cotas < 2) e.push("cotas: número inteiro, no mínimo 2");
    if (typeof b.precoCota !== "number" || !(b.precoCota > 0) || Math.abs(b.precoCota * 100 - Math.round(b.precoCota * 100)) > 1e-6) e.push("precoCota: valor em reais com ponto, ex.: 56.70");
    if (!UNIDADES.includes(b.unidade)) e.push(`unidade: use "${UNIDADES.join('", "')}"`);
    if (!dataValida(b.encerra)) e.push('encerra: data como "2026-12-31T22:00:00-03:00"');
    return e;
  }

  /** Dia em que os preços foram conferidos ("2026-12-24") como "24/12/2026", ou "" se faltar ou estiver errado. */
  function conferido(dados) {
    const s = dados?.conferido;
    return typeof s === "string" && dataValida(s + "T00:00:00-03:00") ? s.split("-").reverse().join("/") : "";
  }

  /** Sinais de erro de digitação no preço. Não escondem o bolão: só avisam quem edita. */
  function avisos(b) {
    const L = LOTERIAS[b.loteria];
    const parte = b.jogos.reduce((s, j) => s + j.quantidade * comb(j.dezenas, L.min) * L.preco, 0) / b.cotas;
    const esperado = parte * (1 + TARIFA);
    // O site oficial arredonda as partes, então o preço real pode passar um pouco do cálculo (até 1%).
    if (Math.abs(b.precoCota - esperado) <= Math.max(0.05, esperado * 0.01)) return [];
    const r = (v) => "R$ " + v.toFixed(2).replace(".", ",");
    return [`precoCota ${r(b.precoCota)} não bate com o cálculo: ${r(parte)} de aposta + 35% de tarifa = ${r(esperado)}`];
  }

  /** Bolões válidos que ainda recebem apostas em "agora" (ms), do que encerra antes para o que encerra depois. */
  function abertos(dados, agora) {
    const lista = Array.isArray(dados?.boloes) ? dados.boloes : [];
    return lista.filter((b) => !erros(b).length && Date.parse(b.encerra) > agora)
      .sort((a, b) => Date.parse(a.encerra) - Date.parse(b.encerra));
  }

  globalThis.Boloes = { erros, avisos, abertos, conferido };
})();
