// Gerador de fechamentos. No site roda em segundo plano (Web Worker), para não travar a página; os testes usam globalThis.Fechamento.
//
// Problema: dado um grupo de v dezenas, achar poucas apostas de k dezenas tais que,
// para QUALQUER m dezenas sorteadas dentro do grupo, alguma aposta acerte pelo menos t delas.
// Construção gulosa seguida de busca local (recozimento simulado) que tenta reduzir o número
// de apostas; no fim, uma verificação por força bruta confere a garantia em todos os casos.

function tabelaBinom(n) {
  const C = [];
  for (let i = 0; i <= n; i++) {
    C[i] = new Array(n + 1).fill(0);
    C[i][0] = 1;
    for (let j = 1; j <= i; j++) C[i][j] = C[i - 1][j - 1] + C[i - 1][j];
  }
  return C;
}

function popcount(x) {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function bits(mask) {
  const r = [];
  for (let i = 0; mask; i++, mask >>>= 1) if (mask & 1) r.push(i);
  return r;
}

// Todas as combinações de r elementos de arr, como máscaras de bits.
function mascarasComb(arr, r) {
  const out = [];
  const rec = (ini, faltam, m) => {
    if (!faltam) { out.push(m); return; }
    for (let i = ini; i <= arr.length - faltam; i++) rec(i + 1, faltam - 1, m | (1 << arr[i]));
  };
  rec(0, r, 0);
  return out;
}

function criarProblema(v, k, m, t) {
  const C = tabelaBinom(v);
  const N = C[v][m];
  const alvos = new Int32Array(N);
  // posto colex de uma m-combinação
  const posto = mask => {
    let r = 0, i = 1;
    while (mask) {
      const b = 31 - Math.clz32(mask & -mask);
      r += C[b][i++];
      mask &= mask - 1;
    }
    return r;
  };
  for (const a of mascarasComb([...Array(v).keys()], m)) alvos[posto(a)] = a;

  // Alvos (m-combinações) com pelo menos t dezenas em comum com a aposta.
  const cobertos = aposta => {
    const dentro = bits(aposta);
    const fora = [];
    for (let i = 0; i < v; i++) if (!(aposta >>> i & 1)) fora.push(i);
    const res = [];
    for (let i = t; i <= Math.min(k, m); i++) {
      if (m - i > fora.length) continue;
      const A = mascarasComb(dentro, i), B = mascarasComb(fora, m - i);
      for (const a of A) for (const b of B) res.push(posto(a | b));
    }
    return Int32Array.from(res);
  };
  // A busca volta muitas vezes às mesmas apostas: guarda o que já calculou, até um limite de memória.
  const guardados = new Map();
  let espaco = 2e7;
  const cobertosGuardados = aposta => {
    let c = guardados.get(aposta);
    if (!c) {
      c = cobertos(aposta);
      if ((espaco -= c.length) > 0) guardados.set(aposta, c);
    }
    return c;
  };
  return { v, k, m, t, N, alvos, cobertos: cobertosGuardados };
}

function aleatorioDe(arr) { return arr[(Math.random() * arr.length) | 0]; }

function otimizar(P, opcoes = {}) {
  const { v, k, m, t, N, alvos } = P;
  const limiteMs = opcoes.limiteMs ?? 8000;
  const progresso = opcoes.progresso ?? (() => {});
  const inicio = Date.now();
  const tempo = () => Date.now() - inicio;

  const cnt = new Int32Array(N);
  const descobertos = new Int32Array(N), pos = new Int32Array(N);
  let nDesc = N;
  for (let i = 0; i < N; i++) { descobertos[i] = i; pos[i] = i; }
  const tirar = r => { const p = pos[r], ult = descobertos[--nDesc]; descobertos[p] = ult; pos[ult] = p; pos[r] = -1; };
  const por = r => { descobertos[nDesc] = r; pos[r] = nDesc++; };
  const adicionar = cov => { for (const r of cov) if (cnt[r]++ === 0) tirar(r); };
  const remover = cov => { for (const r of cov) if (--cnt[r] === 0) por(r); };
  const ganho = cov => { let g = 0; for (const r of cov) if (cnt[r] === 0) g++; return g; };

  const todos = (1 << v) - 1;
  const completar = (base, falta) => {
    const livres = bits(todos & ~base);
    for (let i = 0; i < falta; i++) {
      const j = i + ((Math.random() * (livres.length - i)) | 0);
      [livres[i], livres[j]] = [livres[j], livres[i]];
      base |= 1 << livres[i];
    }
    return base;
  };

  // 1) Construção gulosa (ou parte de uma solução anterior, para continuar otimizando)
  let apostas = [], covs = [];
  for (const a of opcoes.inicial || []) { const cov = P.cobertos(a); apostas.push(a); covs.push(cov); adicionar(cov); }
  let aviso = 0;
  while (nDesc > 0) {
    if (tempo() - aviso > 400) { aviso = tempo(); progresso({ fase: "montando", feito: Math.floor(100 * (1 - nDesc / N)) }); }
    // passou do tempo (celular lento, grupo grande): termina com menos tentativas por aposta
    const tentativas = tempo() < limiteMs ? 24 : 3;
    const U = alvos[descobertos[(Math.random() * nDesc) | 0]];
    let melhor = null, melhorG = -1, melhorCov = null;
    for (let tent = 0; tent < tentativas; tent++) {
      let a = completar(U, k - m);
      // troca algumas dezenas do alvo sem perder a cobertura dele
      const trocas = tent === 0 ? 0 : (Math.random() * (m - t + 1)) | 0;
      for (let s = 0; s < trocas; s++) {
        const sai = aleatorioDe(bits(a & U)), entra = aleatorioDe(bits(todos & ~a));
        if (entra === undefined) break;
        a = (a & ~(1 << sai)) | (1 << entra);
      }
      const cov = P.cobertos(a), g = ganho(cov);
      if (g > melhorG) { melhor = a; melhorG = g; melhorCov = cov; }
    }
    apostas.push(melhor); covs.push(melhorCov); adicionar(melhorCov);
  }
  let melhorSolucao = apostas.slice();
  progresso({ fase: "construcao", apostas: apostas.length, ms: tempo() });

  // 2) Redução: tira a aposta menos útil e tenta reparar com busca local
  while (tempo() < limiteMs && apostas.length > 1) {
    let pior = 0, menor = Infinity;
    for (let j = 0; j < apostas.length; j++) {
      let unicos = 0;
      for (const r of covs[j]) if (cnt[r] === 1) unicos++;
      if (unicos < menor) { menor = unicos; pior = j; }
    }
    remover(covs[pior]);
    apostas.splice(pior, 1); covs.splice(pior, 1);

    let temp = 0.6;
    while (nDesc > 0 && tempo() < limiteMs) {
      const U = alvos[descobertos[(Math.random() * nDesc) | 0]];
      const j = (Math.random() * apostas.length) | 0, a = apostas[j];
      const sai = aleatorioDe(bits(a & ~U)), entra = aleatorioDe(bits(U & ~a));
      const nova = (a & ~(1 << sai)) | (1 << entra);
      const covNovo = P.cobertos(nova);
      const antes = nDesc;
      remover(covs[j]);
      const delta = (nDesc - antes) - ganho(covNovo);
      if (delta <= 0 || Math.random() < Math.exp(-delta / temp)) {
        adicionar(covNovo); apostas[j] = nova; covs[j] = covNovo;
      } else {
        adicionar(covs[j]);
      }
      temp *= 0.9997;
      if (temp < 0.05) temp = 0.6; // esfriou sem resolver: reaquece para sair do lugar
    }
    if (nDesc > 0) break;
    melhorSolucao = apostas.slice();
    progresso({ fase: "reducao", apostas: apostas.length, ms: tempo() });
  }
  return melhorSolucao;
}

// Confere a garantia em todos os casos possíveis e conta o melhor acerto em cada caso.
function verificar(P, apostas) {
  const { N, alvos, m, t } = P;
  const hist = new Array(m + 1).fill(0);
  const lista = Int32Array.from(apostas), A = lista.length;
  let falhas = 0;
  for (let i = 0; i < N; i++) {
    const alvo = alvos[i];
    let melhor = 0;
    for (let j = 0; j < A; j++) { const c = popcount(lista[j] & alvo); if (c > melhor) { melhor = c; if (c === m) break; } }
    hist[melhor]++;
    if (melhor < t) falhas++;
  }
  return { casos: N, falhas, hist };
}

function gerarFechamento({ dezenas, k, m, t, limiteMs, inicial }, progresso) {
  const v = dezenas.length;
  const P = criarProblema(v, k, m, t);
  // "inicial" vem como listas de dezenas; converte para máscaras sobre o grupo
  const idx = new Map(dezenas.map((d, i) => [d, i]));
  const ini = (inicial || []).map(j => j.reduce((mk, d) => mk | (1 << idx.get(d)), 0));
  const sol = otimizar(P, { limiteMs, progresso, inicial: ini });
  progresso?.({ fase: "conferindo", casos: P.N });
  const ver = verificar(P, sol);
  const jogos = sol.map(a => bits(a).map(i => dezenas[i])).sort((x, y) => {
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  });
  return { jogos, verificacao: ver };
}

globalThis.Fechamento = { gerarFechamento, criarProblema, verificar };

if (typeof WorkerGlobalScope !== "undefined") {
  self.onmessage = e => {
    try {
      self.postMessage({ tipo: "fim", ...gerarFechamento(e.data, p => self.postMessage({ tipo: "progresso", ...p })) });
    } catch (err) {
      self.postMessage({ tipo: "erro", mensagem: String(err?.message ?? err) });
    }
  };
}
