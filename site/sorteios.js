// Regras de cada loteria e leitura dos resultados oficiais.
// Usado pela rotina do GitHub (scripts/atualizar.mjs), pelo servidor (cloudflare/worker.js)
// e pela página inicial, que busca sozinha o sorteio que a rotina ainda não trouxe.

// n = maior dezena, k = dezenas sorteadas, topo = texto da faixa principal
export const LOTERIAS = {
  mega: { api: "megasena", n: 60, k: 6, topo: "6 acertos" },
  lf: { api: "lotofacil", n: 25, k: 15, topo: "15 acertos" },
  quina: { api: "quina", n: 80, k: 5, topo: "5 acertos" },
  mais: { api: "maismilionaria", n: 50, k: 6, topo: "6 acertos e 2 trevos" },
  time: { api: "timemania", n: 80, k: 7, topo: "7 acertos" },
  dupla: { api: "duplasena", n: 50, k: 6, topo: "6 acertos no 1º sorteio" },
};

const pad = (x) => String(x).padStart(2, "0");

/* ---------- validação ---------- */

export function lerData(br) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br ?? "");
  const d = m && new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  if (!d || d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) throw new Error(`data inválida: ${br}`);
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export function lerDezenas(lista, k, n) {
  const d = (lista ?? []).map(Number).sort((a, b) => a - b);
  if (d.length !== k || new Set(d).size !== k || d.some((x) => !Number.isInteger(x) || x < 1 || x > n))
    throw new Error(`esperava ${k} dezenas distintas de 1 a ${n}, veio ${JSON.stringify(lista)}`);
  return d;
}

/* ---------- textos do site ---------- */

// Sempre arredonda para baixo, para nunca anunciar prêmio maior que o estimado.
export function textoPremio(v) {
  if (!(v > 0)) throw new Error(`prêmio estimado inválido: ${v}`);
  const [div, um, varios, casas] =
    v >= 1e9 ? [1e9, "Bilhão", "Bilhões", 2] : v >= 1e6 ? [1e6, "Milhão", "Milhões", 1] : [1e3, "Mil", "Mil", 0];
  const p = 10 ** casas;
  const x = Math.floor((Math.round(v) * p) / div) / p;
  if (!x) throw new Error(`prêmio estimado inválido: ${v}`);
  return `R$ ${String(x).replace(".", ",")} ${x < 2 ? um : varios}`;
}

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

export function textoSorteio(iso, longo = false) {
  const [, m, d] = iso.split("-");
  const dia = DIAS[new Date(`${iso}T00:00:00Z`).getUTCDay()];
  return `Sorteio ${longo ? dia : dia.slice(0, 3)}, ${d}/${m}`;
}

export function textoPeriodo(datas) {
  const o = [...datas].sort();
  const [y1, m1, d1] = o[0].split("-");
  const [y2, m2, d2] = o.at(-1).split("-");
  const fim = `${d2}/${m2}/${y2}`;
  if (o[0] === o.at(-1)) return `concursos de ${fim}`;
  return `concursos de ${y1 !== y2 ? `${d1}/${m1}/${y1}` : m1 !== m2 ? `${d1}/${m1}` : d1} a ${fim}`;
}

/* ---------- resposta da API -> dados do site ---------- */

export function converter(cod, r) {
  const L = LOTERIAS[cod];
  const numero = r?.numero;
  if (!Number.isInteger(numero) || numero < 1) throw new Error(`concurso inválido: ${numero}`);
  const data = lerData(r.dataApuracao);
  const prox = lerData(r.dataProximoConcurso);
  if (prox <= data) throw new Error(`próximo sorteio (${prox}) não é depois do último (${data})`);

  const resultado = { lot: cod, conc: `${numero} · ${r.dataApuracao}`, n: lerDezenas(r.listaDezenas, L.k, L.n) };
  if (cod === "dupla") resultado.n2 = lerDezenas(r.listaDezenasSegundoSorteio, L.k, L.n);
  if (cod === "mais") resultado.extra = `Trevos: ${lerDezenas(r.trevosSorteados, 2, 6).join(" e ")}`;
  if (cod === "time") {
    const time = String(r.nomeTimeCoracaoMesSorte ?? "").replace(/[\0\s]+/g, " ").replace(/ ?\/ ?/, "/").trim();
    if (!time) throw new Error("sem o Time do Coração");
    resultado.extra = `Time do Coração: ${time}`;
  }
  const g = r.listaRateioPremio?.find((f) => f.faixa === 1)?.numeroDeGanhadores;
  if (!r.acumulado && !Number.isInteger(g)) throw new Error("sem o número de ganhadores");
  resultado.msg = r.acumulado || g === 0 ? "Acumulou!" : `${g} ganhador${g === 1 ? "" : "es"} com ${L.topo}`;

  return { numero, data, prox, premio: textoPremio(r.valorEstimadoProximoConcurso), resultado };
}

/* ---------- dados novos -> CONFIG ---------- */

export const hojeBrasilia = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

// novos = { mega: converter(...), ... }; loteria ausente fica como está.
export function combinar(cfg, novos, hoje) {
  const results = cfg.results.map((r) => novos[r.lot]?.resultado ?? r);
  const prizes = cfg.prizes.map((p) => (novos[p[0]] ? [p[0], novos[p[0]].premio, textoSorteio(novos[p[0]].prox)] : p));
  const h = novos[cfg.hero.lot];
  const hero = h ? { lot: cfg.hero.lot, prize: h.premio, date: textoSorteio(h.prox, true) } : cfg.hero;
  // A data "atualizado em" só anda quando todos os prêmios foram conferidos.
  const completo = cfg.prizes.every(([c]) => novos[c]);
  const mudou = JSON.stringify([hero, prizes, results]) !== JSON.stringify([cfg.hero, cfg.prizes, cfg.results]);
  const [a, m, d] = hoje.split("-");
  return {
    hero, prizes, results,
    prizesUpdated: completo && mudou ? `atualizado em ${d}/${m}/${a}` : cfg.prizesUpdated,
    resultsUpdated: textoPeriodo(results.map((r) => lerData(r.conc.split(" · ")[1]))),
  };
}

/* ---------- sorteio que já aconteceu e ainda não está na página ---------- */

// Loterias cujo "próximo sorteio" já passou. A hora é a do calendário: 11h no domingo, 21h nos outros dias.
export function vencidas(cfg, agora) {
  return cfg.prizes.filter(([lot, , texto]) => {
    const ult = cfg.results.find((r) => r.lot === lot);
    const m = /(\d{2})\/(\d{2})/.exec(texto);
    if (!ult || !m) return false;
    const ultimo = lerData(ult.conc.split(" · ")[1]);
    let dia = `${ultimo.slice(0, 4)}-${m[2]}-${m[1]}`;
    if (dia <= ultimo) dia = `${+ultimo.slice(0, 4) + 1}-${m[2]}-${m[1]}`;
    const hora = parseInt(cfg.horarioEspecial?.[dia]) || (new Date(`${dia}T00:00:00Z`).getUTCDay() === 0 ? 11 : 21);
    return agora >= Date.parse(`${dia}T${pad(hora)}:00:00-03:00`);
  }).map(([lot]) => lot);
}

// Busca só as vencidas. Devolve os campos novos do CONFIG, ou null se o site oficial ainda não publicou nada.
export async function buscarVencidas(cfg, agora, buscar) {
  const novos = {};
  await Promise.all(vencidas(cfg, agora).map(async (lot) => {
    try {
      const d = converter(lot, await buscar(LOTERIAS[lot].api));
      // O serviço oficial às vezes ainda devolve o concurso anterior
      if (d.numero > parseInt(cfg.results.find((r) => r.lot === lot).conc)) novos[lot] = d;
    } catch (e) {
      console.warn(`${lot}: resultado novo indisponível`, e);
    }
  }));
  return Object.keys(novos).length ? combinar(cfg, novos, hojeBrasilia(new Date(agora))) : null;
}
