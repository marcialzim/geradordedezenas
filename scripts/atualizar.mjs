#!/usr/bin/env node
// Atualiza prêmios, resultados, site/megasena.json e site/lotofacil.json com os dados da API da CAIXA.
// Uso: node scripts/atualizar.mjs [--dry-run]
// Saída: 0 = tudo certo; 1 = alguma loteria falhou (o que foi validado é gravado assim mesmo).
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { BASES, LOTERIAS } from "./api-caixa.mjs";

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

// Loterias com histórico completo no site
export const HISTORICOS = {
  mega: { arquivo: "megasena.json", nome: "Mega-Sena" },
  lf: { arquivo: "lotofacil.json", nome: "Lotofácil" },
};

export function validarHistorico(h, cod = "mega") {
  const { arquivo } = HISTORICOS[cod];
  const { k, n } = LOTERIAS[cod];
  if (!Array.isArray(h) || !h.length) throw new Error(`${arquivo} vazio`);
  h.forEach(([c, data, dez], i) => {
    if (c !== i + 1) throw new Error(`${arquivo}: lacuna no concurso ${i + 1}`);
    if (lerData(data.split("-").reverse().join("/")) < (h[i - 1]?.[1] ?? "")) throw new Error(`${arquivo}: data fora de ordem no concurso ${c}`);
    if (lerDezenas(dez, k, n).some((x, j) => x !== dez[j])) throw new Error(`${arquivo}: dezenas fora de ordem no concurso ${c}`);
  });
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

/* ---------- leitura e escrita do bloco CONFIG ---------- */

const INICIO = "const CONFIG={";
const FIM = "/* ===== fim da configuração ===== */";

function bloco(html) {
  const i = html.indexOf(INICIO);
  const f = html.indexOf(FIM);
  if (i < 0 || f < i) throw new Error("bloco CONFIG não encontrado no index.html");
  return [i, f];
}

// Lê o literal do CONFIG do nosso próprio index.html.
export function lerConfig(html) {
  const [i, f] = bloco(html);
  return new Function(`${html.slice(i, f)};return CONFIG`)();
}

const js = (v) =>
  Array.isArray(v) ? `[${v.map(js).join(",")}]`
  : v && typeof v === "object" ? `{${Object.entries(v).map(([k, x]) => `${k}:${js(x)}`).join(",")}}`
  : JSON.stringify(v).replace(/</g, "\\u003c");

// Troca só os cinco campos de dados; comentários e o resto do CONFIG ficam como estão.
export function gravarConfig(html, { hero, prizes, prizesUpdated, results, resultsUpdated }) {
  const [i, f] = bloco(html);
  let c = html.slice(i, f);
  const troca = (re, novo) => {
    if (c.match(new RegExp(re, "gm"))?.length !== 1) throw new Error(`campo do CONFIG não encontrado: ${re.source}`);
    c = c.replace(new RegExp(re, "m"), () => novo);
  };
  troca(/^  hero:\{.*\},$/, `  hero:${js(hero)},`);
  troca(/^  prizesUpdated:".*",$/, `  prizesUpdated:${js(prizesUpdated)},`);
  troca(/^  prizes:\[.*\],$/, `  prizes:${js(prizes)},`);
  troca(/^  resultsUpdated:".*",$/, `  resultsUpdated:${js(resultsUpdated)},`);
  troca(/^  results:\[\n(?:    \{.*\n)+/, `  results:[\n${results.map((r) => `    ${js(r)}`).join(",\n")}],\n`);
  return html.slice(0, i) + c + html.slice(f);
}

/* ---------- atualização ---------- */

export function clienteApi(bases = BASES, { fetch: f = fetch, espera = 2000 } = {}) {
  return async (caminho) => {
    const erros = [];
    for (let t = 0; t < 2; t++) {
      if (t) await new Promise((ok) => setTimeout(ok, espera));
      for (const base of bases) {
        try {
          const r = await f(`${base}/${caminho}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return await r.json();
        } catch (e) {
          erros.push(`${new URL(base).host}: ${e.cause?.code ?? e.message}`);
        }
      }
    }
    throw new Error(`${caminho}: ${[...new Set(erros)].join("; ")}`);
  };
}

// historicos = { mega: [...], lf: [...] }
export async function atualizar({ html, historicos, buscar, hoje }) {
  for (const cod in historicos) validarHistorico(historicos[cod], cod);
  const cfg = lerConfig(html);
  const erros = [];
  const novos = {};
  const numeroAtual = (cod) => parseInt(cfg.results.find((r) => r.lot === cod)?.conc ?? "0");

  for (const cod of Object.keys(LOTERIAS)) {
    try {
      const d = converter(cod, await buscar(LOTERIAS[cod].api));
      if (d.numero < numeroAtual(cod)) throw new Error(`a API devolveu o concurso ${d.numero}, mais antigo que o do site`);
      novos[cod] = d;
    } catch (e) {
      erros.push(`${cod}: ${e.message}`);
    }
  }

  // Históricos: entram em ordem e param no primeiro erro, para nunca criar lacuna.
  const novosHist = {};
  const acrescentados = {};
  for (const cod in historicos) {
    const hist = (novosHist[cod] = [...historicos[cod]]);
    acrescentados[cod] = [];
    if (!novos[cod]) continue;
    const { k, n, api } = LOTERIAS[cod];
    try {
      const { numero, data, resultado } = novos[cod];
      if (hist.length >= numero) {
        const [, dt, dz] = hist[numero - 1];
        if (hist.length > numero || dt !== data || String(dz) !== String(resultado.n)) throw new Error(`${HISTORICOS[cod].arquivo} não confere com o concurso ${numero} da API`);
      }
      for (let c = hist.length + 1; c <= numero; c++) {
        const r = c === numero ? null : await buscar(`${api}/${c}`);
        if (r && r.numero !== c) throw new Error(`pedi o concurso ${c} e veio ${r.numero}`);
        const linha = r ? [c, lerData(r.dataApuracao), lerDezenas(r.listaDezenas, k, n)] : [c, data, resultado.n];
        validarHistorico([...hist, linha], cod);
        hist.push(linha);
        acrescentados[cod].push(c);
      }
    } catch (e) {
      erros.push(`histórico da ${HISTORICOS[cod].nome}: ${e.message}`);
    }
  }

  const results = cfg.results.map((r) => novos[r.lot]?.resultado ?? r);
  const prizes = cfg.prizes.map((p) => (novos[p[0]] ? [p[0], novos[p[0]].premio, textoSorteio(novos[p[0]].prox)] : p));
  const h = novos[cfg.hero.lot];
  const hero = h ? { lot: cfg.hero.lot, prize: h.premio, date: textoSorteio(h.prox, true) } : cfg.hero;
  // A data "atualizado em" só anda quando todos os prêmios foram conferidos.
  const completo = cfg.prizes.every(([c]) => novos[c]);
  const mudou = JSON.stringify([hero, prizes, results]) !== JSON.stringify([cfg.hero, cfg.prizes, cfg.results]);
  const [a, m, d] = hoje.split("-");
  const novoHtml = gravarConfig(html, {
    hero, prizes, results,
    prizesUpdated: completo && mudou ? `atualizado em ${d}/${m}/${a}` : cfg.prizesUpdated,
    resultsUpdated: textoPeriodo(results.map((r) => lerData(r.conc.split(" · ")[1]))),
  });
  return { html: novoHtml, historicos: novosHist, acrescentados, erros };
}

export const hojeBrasilia = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

async function principal() {
  const dry = process.argv.includes("--dry-run");
  const arq = (n) => new URL(`../site/${n}`, import.meta.url);
  const html = await readFile(arq("index.html"), "utf8");
  const historicos = {};
  for (const cod in HISTORICOS) historicos[cod] = JSON.parse(await readFile(arq(HISTORICOS[cod].arquivo), "utf8"));
  const extras = (process.env.CAIXA_API_BASE ?? "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  const r = await atualizar({ html, historicos, buscar: clienteApi([...extras, ...BASES]), hoje: hojeBrasilia() });
  if (!dry) {
    if (r.html !== html) await writeFile(arq("index.html"), r.html);
    for (const cod in HISTORICOS) if (r.acrescentados[cod].length) await writeFile(arq(HISTORICOS[cod].arquivo), JSON.stringify(r.historicos[cod]));
  }
  for (const cod in HISTORICOS) console.log(`${HISTORICOS[cod].nome}, histórico: ${r.acrescentados[cod].join(", ") || "nenhum concurso novo"}`);
  console.log(`index.html: ${r.html === html ? "sem mudança" : dry ? "mudaria (dry-run)" : "atualizado"}`);
  for (const e of r.erros) console.error(`ERRO ${e}`);
  if (r.erros.length) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await principal();
