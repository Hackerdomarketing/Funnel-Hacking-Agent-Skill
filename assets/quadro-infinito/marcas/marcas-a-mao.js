/* Marcas à mão — anotações de "bastidor" sobre o painel (círculos, setas, sublinhados, rasuras, notas).
   Tudo é desenhado a partir de DADOS, para o renderizador poder gerar sozinho:
     desenharMarcas(container, [ {tipo, alvo, ...}, ... ], {cores})
   - alvo: data-marca-id de um elemento dentro do container — nunca texto livre.
   - seed: opcional; o mesmo seed desenha sempre o mesmo traço (não "treme" ao recarregar).
   Tipos: circulo, elipse, seta, seta-grossa, setas-lista, sublinhado, rasura, risco, rabisco, asterisco, caixinha, nota.
   Traço grosso = CANETA-PINCEL (borda irregular, ponta que seca em fios). Traço fino = caneta.
   Setas: estilo 'gancho' (PADRÃO, grossas e finas) | 'laco' | 'cheia' | 'rabiscada' | 'riscos'.
   Círculo: nunca fecha. abertura 'passa-por-fora' (PADRÃO) | 'para-dentro' (como um G) | 'curto'.
   Estilo escolhido pelo dono: estilo-escolhido.json + marcas-a-mao.css (letras das notas).
*/
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  let contadorFiltro = 0;

  function sorteio(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const seedDe = (txt) => { let h = 2166136261; for (const c of String(txt)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const tremer = (rnd, amp) => (rnd() - 0.5) * 2 * amp;
  const f = (q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1);

  function suavizar(p, n = 14) {
    const out = [];
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                  0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    out.push(p[p.length - 1]);
    return out;
  }
  function normais(c) {
    return c.map((_, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [-dy / d, dx / d]; });
  }

  // CANETA: polígono que afina nas pontas
  function tracoCaneta(pts, largura, rnd, afinar = 0.35) {
    const c = suavizar(pts), n = normais(c), L = [], R = [];
    c.forEach((p, i) => { const t = i / (c.length - 1), ponta = Math.min(1, Math.min(t, 1 - t) / afinar);
      const w = largura * (0.25 + 0.75 * Math.pow(ponta, 0.6)) * (0.85 + 0.3 * rnd()) / 2;
      L.push([p[0] + n[i][0] * w, p[1] + n[i][1] * w]); R.push([p[0] - n[i][0] * w, p[1] - n[i][1] * w]); });
    return ['M' + L.map(f).join('L') + 'L' + R.reverse().map(f).join('L') + 'Z'];
  }

  // CANETA-PINCEL: entra com pressão (ponta afiada), corpo cheio, e no fim a tinta SECA e o traço se abre em fios
  function tracoPincel(pts, largura, rnd, secar = 0.3) {
    const c = suavizar(pts, 18), n = normais(c), N = c.length - 1, saida = [];
    const larg = (t) => { const entra = Math.min(1, t / 0.12), sai = Math.min(1, (1 - t) / 0.08);
      return largura * (0.35 + 0.65 * Math.pow(entra, 0.5)) * (0.55 + 0.45 * Math.pow(sai, 0.4)) / 2; };
    const fimCorpo = 1 - secar, L = [], R = [];
    c.forEach((p, i) => { const t = i / N; if (t > fimCorpo + 0.04) return;
      const w = larg(t) * (0.92 + 0.16 * rnd());
      L.push([p[0] + n[i][0] * w, p[1] + n[i][1] * w]); R.push([p[0] - n[i][0] * w, p[1] - n[i][1] * w]); });
    saida.push('M' + L.map(f).join('L') + 'L' + R.reverse().map(f).join('L') + 'Z');
    const fios = 6;                                     // fim seco: fios finos, com falhas e comprimentos diferentes
    for (let k = 0; k < fios; k++) {
      const pos = -1 + (2 * (k + 0.5)) / fios, acaba = fimCorpo + (1 - fimCorpo) * (0.45 + 0.55 * rnd());
      let seg = [];
      const fecha = () => { if (seg.length > 2) { const a = [], b = [];
          seg.forEach(([i, w]) => { const p = c[i], o = larg(i / N) * pos;
            a.push([p[0] + n[i][0] * (o + w), p[1] + n[i][1] * (o + w)]); b.push([p[0] + n[i][0] * (o - w), p[1] + n[i][1] * (o - w)]); });
          saida.push('M' + a.map(f).join('L') + 'L' + b.reverse().map(f).join('L') + 'Z'); } seg = []; };
      for (let i = 0; i <= N; i++) { const t = i / N; if (t < fimCorpo - 0.02 || t > acaba) continue;
        if (t > fimCorpo + 0.05 && rnd() < 0.09) { fecha(); continue; }
        seg.push([i, larg(t) / fios * (0.7 + 0.5 * rnd())]); }
      fecha();
    }
    return saida;
  }

  function linhaTorta(x1, y1, x2, y2, rnd, curva = 0, passos = 5) {
    const pts = [], nx = -(y2 - y1), ny = x2 - x1, d = Math.hypot(nx, ny) || 1;
    for (let i = 0; i <= passos; i++) { const t = i / passos, b = Math.sin(t * Math.PI) * curva;
      pts.push([x1 + (x2 - x1) * t + nx / d * b + tremer(rnd, 1.2), y1 + (y2 - y1) * t + ny / d * b + tremer(rnd, 1.2)]); }
    return pts;
  }

  // círculo à mão que NÃO fecha: o fim fica longe do começo
  function laco(cx, cy, rx, ry, rnd, abertura = 'para-dentro') {
    const a0 = -2.35 + tremer(rnd, 0.25), pts = [], n = 26;
    const volta = { 'para-dentro': 0.95, 'passa-por-fora': 1.06, 'curto': 0.84 }[abertura] || 0.95;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = a0 + t * Math.PI * 2 * volta;
      let r = 1 + 0.05 * t;
      if (abertura === 'para-dentro') r = 1.1 - 0.32 * Math.pow(t, 2.5);        // termina por DENTRO, como um G
      if (abertura === 'passa-por-fora') r = 0.9 + 0.26 * Math.pow(t, 2);       // termina por FORA, passando do começo
      pts.push([cx + Math.cos(a) * rx * r + tremer(rnd, rx * 0.02), cy + Math.sin(a) * ry * r + tremer(rnd, ry * 0.03)]);
    }
    if (abertura === 'para-dentro') { const u = pts[pts.length - 1]; pts.push([u[0] + (cx - u[0]) * 0.18, u[1] + (cy - u[1]) * 0.25]); }
    return pts;
  }

  // medidas em unidades do próprio container (funciona dentro de um quadro com zoom: divide pela escala)
  function caixa(el, base, soTexto) {
    let r = el.getBoundingClientRect();
    if (soTexto) { const g = document.createRange(); g.selectNodeContents(el); const t = g.getBoundingClientRect(); if (t.width) r = t; }
    const b = base.getBoundingClientRect(), e = (b.width / (base.offsetWidth || b.width)) || 1;
    return { x: (r.left - b.left) / e, y: (r.top - b.top) / e, w: r.width / e, h: r.height / e };
  }
  const centro = (c) => [c.x + c.w / 2, c.y + c.h / 2];

  function desenharMarcas(container, marcas, opcoes = {}) {
    const cores = Object.assign({ atencao: '#E0312B', caneta: 'var(--caneta, #EDE6DA)', 'caneta-escura': '#1C1C1C' }, opcoes.cores || {});
    container.querySelectorAll(':scope > svg.marcas-a-mao, :scope > .nota-a-mao').forEach((x) => x.remove());
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'marcas-a-mao');
    Object.assign(svg.style, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' });
    const idF = 'borda-de-pincel-' + (++contadorFiltro);
    svg.innerHTML = `<defs><filter id="${idF}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="${contadorFiltro}" result="r"/><feDisplacementMap in="SourceGraphic" in2="r" scale="2.6"/></filter></defs>`;
    container.appendChild(svg);
    const achar = (id) => container.querySelector(`[data-marca-id="${CSS.escape(id)}"]`);
    const pintar = (ds, cor, pincel) => { const g = document.createElementNS(NS, 'g'); if (pincel) g.setAttribute('filter', `url(#${idF})`);
      for (const d of ds) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.style.fill = cor; g.appendChild(p); }
      svg.appendChild(g); };
    const LIB = window.BibliotecasDasMarcas || null;           // Rough.js + Perfect Arrows + Peel.js (bibliotecas-das-marcas.js)
    let _rc = null; const rc = () => (_rc = _rc || LIB.rough.svg(svg));
    const grossa = 8, fina = 3.2;   // seta/caneta fina visivel de longe
    let limpoAgora = false;
    const riscar = (pts, grosso, cor, rnd, afinar, secar) => pintar(grosso ? tracoPincel(pts, grossa, rnd, limpoAgora ? 0 : (secar ?? 0.3)) : tracoCaneta(pts, fina, rnd, afinar), cor, grosso && !limpoAgora);

    /* LUGAR LIVRE: a nota nunca cai em cima de conteudo. Obstaculos = tudo o que tem texto ou imagem no bloco,
       os itens marcados (com folga para o circulo) e as notas ja colocadas. */
    const SELETORES_OCUPADOS = '.titulo-regiao > *, .titulo-regiao .cabeca-titulo > *, .botao-cartao, .tile, wa-card:not(.bloco-mosaico), wa-callout, h3, h4, p, img, video, .marco, .barra-linha, .linha-escalado, .grupo-prints, .subtitulo-legivel, .legenda-escada, .espelho-degrau, .cartao-pagina, .pilha-sorteio, .nome-fase, .valor, .barra-trilho, .quem';
    const ocupados = [...container.querySelectorAll(SELETORES_OCUPADOS)].filter(el => !el.closest('.placa-de-longe') && el.getClientRects().length)
      .map(el => caixa(el, container)).filter(r => r.w > 2 && r.h > 2 && r.w < container.offsetWidth * 0.98);
    const alvosMarcados = marcas.filter(x => x.alvo && x.tipo !== 'nota').map(x => achar(x.alvo)).filter(Boolean).map(el => caixa(el, container, true));
    const colocadas = [];
    const bate = (r, lista, f) => lista.some(o => r.x < o.x + o.w + f && r.x + r.w + f > o.x && r.y < o.y + o.h + f && r.y + r.h + f > o.y);
    const lugarLivre = (c, w, h, lado, folga) => {
      const W = container.offsetWidth, H = container.offsetHeight, pad = 16;
      const dentro = r => r.x >= pad && r.y >= pad && r.x + r.w <= W - pad && r.y + r.h <= H - pad;
      // o caminho da seta (do centro da nota ao centro do item) tambem nao pode cruzar conteudo
      // a seta pode fazer CURVA para contornar cartoes: testa curvaturas e guarda a primeira que passa livre
      const cruza = (x1, y1, x2, y2, curva, o) => { const nx = -(y2 - y1), ny = x2 - x1, d = Math.hypot(nx, ny) || 1;
        for (let t = 0.08; t <= 0.92; t += 0.03) { const b = Math.sin(t * Math.PI) * curva, x = x1 + (x2 - x1) * t + nx / d * b, y = y1 + (y2 - y1) * t + ny / d * b;
          if (x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h) return true; } return false; };
      const [tx, ty] = centro(c);
      const caminhoLivre = r => { if (bate(r, [c], 22)) { r.curva = 10; return true; }
        const no = ocupados.filter(o => !bate(o, [c], 0) && !bate(o, [r], 0));
        const fora = { x: -1e6, y: -1e6, w: 1e6 + 8, h: 3e6 }, W = container.offsetWidth, H = container.offsetHeight;
        const bordas = [fora, { x: -1e6, y: -1e6, w: 3e6, h: 1e6 + 8 }, { x: W - 8, y: -1e6, w: 1e6, h: 3e6 }, { x: -1e6, y: H - 8, w: 3e6, h: 1e6 }];
        const obst = no.concat(bordas);
        for (const curva of [10, -60, 60, -130, 130, -220, 220]) {
          let livreAqui;
          if (window.BibliotecasDasMarcas) {   // exatamente a seta que sera desenhada
            const { sx, sy, ex, ey } = pontasDaSeta(r, c, { recuo: 14 });
            const pts = pontosDaCurva(curvaDaSeta(window.BibliotecasDasMarcas, sx, sy, ex, ey, curva, false));
            livreAqui = !obst.some(o => pts.some(([x, y]) => x > o.x - 6 && x < o.x + o.w + 6 && y > o.y - 6 && y < o.y + o.h + 6));
          } else livreAqui = !obst.some(o => cruza(r.x + r.w / 2, r.y + r.h / 2, tx, ty, curva, o));
          if (livreAqui) { r.curva = curva; return true; }
        }
        return false; };
      const livre = r => dentro(r) && !bate(r, ocupados, 10) && !bate(r, alvosMarcados, 34) && !bate(r, colocadas, 18) && caminhoLivre(r);
      // primeiro o LADO PEDIDO em todas as distancias; depois os outros lados
      const outros = ['direita', 'acima', 'esquerda', 'abaixo'].filter(v => v !== lado);
      const tentativas = [];
      for (const dist of [folga, folga + 50, folga + 140, folga + 300, folga + 500, folga + 750]) tentativas.push([lado, dist]);
      for (const dist of [folga, folga + 50, folga + 140, folga + 300]) for (const l of outros) tentativas.push([l, dist]);
      for (const [l, dist] of tentativas) for (const al of [0, 0.5, 1]) {
        const x = l === 'esquerda' ? c.x - w - dist : l === 'direita' ? c.x + c.w + dist : c.x + (c.w - w) * al;
        const y = l === 'acima' ? c.y - h - dist : l === 'abaixo' ? c.y + c.h + dist : c.y + (c.h - h) * al;
        const r = { x, y, w, h }; if (livre(r)) return r;
      }
      // ultimo recurso: o vao livre mais perto do item, varrendo o bloco (primeiro com seta livre; depois sem seta)
      const [cx, cy] = centro(c);
      for (const exigeCaminho of [true, false]) {
        let melhor = null;
        for (let y = pad; y < H - h - pad; y += 30) for (let x = pad; x < W - w - pad; x += 30) {
          const r = { x, y, w, h }; if (!(exigeCaminho ? livre(r) : (dentro(r) && !bate(r, ocupados, 10) && !bate(r, alvosMarcados, 34) && !bate(r, colocadas, 18)))) continue;
          const d = Math.hypot(x + w / 2 - cx, y + h / 2 - cy); if (!melhor || d < melhor.d) melhor = { ...r, d, semSeta: !exigeCaminho };
        }
        if (melhor) return melhor;
      }
      return null;
    };

    // notas primeiro: setas podem partir delas (de: 'id-da-nota')
    const ordem = [...marcas].sort((a, b) => (a.tipo === 'nota' ? 0 : 1) - (b.tipo === 'nota' ? 0 : 1));
    for (const m of ordem) {
      const alvo = m.alvo && achar(m.alvo);
      if (m.alvo && !alvo) { console.warn('Marca sem alvo:', m.alvo); continue; }
      const grosso = m.grosso ?? ['circulo', 'seta-grossa', 'rabisco', 'risco'].includes(m.tipo);
      /* marcas GROSSAS (vermelhas) sao LISAS: sem tremor, sem borda irregular, sem fios secos (o dono reprovou o "torto").
         So os comentarios finos mantem o jeito de mao. m.limpo = false volta o tremor. */
      const limpo = grosso && m.limpo !== false;
      const rnd = limpo ? () => 0.5 : sorteio(m.seed ?? seedDe(m.tipo + (m.alvo || '') + (m.texto || '') + (m.estilo || '')));
      const cor = cores[m.cor || (grosso ? 'atencao' : 'caneta')] || m.cor;
      limpoAgora = limpo;
      const soTexto = m.soTexto ?? ['sublinhado', 'rasura'].includes(m.tipo);
      const c = alvo ? caixa(alvo, container, soTexto) : { x: m.x || 0, y: m.y || 0, w: 0, h: 0 };
      const dx = m.dx || 0, dy = m.dy || 0;

      if (m.tipo === 'circulo' && alvo && (c.w > 460 || c.h > 300)) {
        // REGRA (REGRAS-DAS-MARCAS.md): item grande nao leva circulo. Nao desenha e avisa.
        console.error(`Circulo recusado em "${m.alvo}": item grande demais (${Math.round(c.w)}x${Math.round(c.h)}; limite 460x300). Use seta ou sublinhado.`);
        document.documentElement.dataset.anotacoesComErro = 'sim';
        continue;
      }
      if (m.tipo === 'circulo' || m.tipo === 'elipse') {
        const folga = m.folga ?? (m.tipo === 'circulo' ? 16 : 10), [cx, cy] = centro(c);
        // a elipse tem que CONTER os cantos do item (regra: nao cortar letras): raio = metade x 1,3 + folga
        const rx = c.w / 2 * 1.3 + folga, ry = Math.max(c.h / 2 * 1.3 + (m.folgaY ?? folga * 0.7), m.tipo === 'circulo' ? rx * 0.3 : 0);
        const pts = laco(cx + dx, cy + dy, rx, ry, rnd, m.abertura || (m.tipo === 'circulo' ? 'passa-por-fora' : 'curto'));
        if (LIB) { svg.appendChild(corPorEstilo(rc().curve(pts, { stroke: cor, strokeWidth: grosso ? 6 : 2.6, roughness: grosso ? 0.7 : 0.9, bowing: 0.6, disableMultiStroke: true, seed: (seedDe(m.alvo || '') % 1000) + 1 }), cor)); }
        else riscar(pts, grosso, cor, rnd, 0.12);
      } else if (m.tipo === 'sublinhado') {
        const y = c.y + c.h + 4 + dy;
        for (let k = 0; k < (m.vezes || 1); k++) {
          if (LIB) svg.appendChild(corPorEstilo(rc().line(c.x - 4, y + k * 7, c.x + c.w + 6, y + k * 7 - 3, { stroke: cor, strokeWidth: grosso ? 5 : 2.6, roughness: 0.8, bowing: 0.8, disableMultiStroke: true, seed: k + 3 }), cor));
          else riscar(linhaTorta(c.x - 4, y + k * 7 + tremer(rnd, 1), c.x + c.w + 6, y + k * 7 - 2 + tremer(rnd, 1.5), rnd, tremer(rnd, 2), 4), grosso, cor, rnd);
        }
      } else if (m.tipo === 'rasura') {
        const y = c.y + c.h * 0.55;
        riscar(linhaTorta(c.x - 3, y + 1, c.x + c.w + 3, y - 2, rnd, 1, 3), false, cores.atencao, rnd);
        if (m.texto) nota(container, m.texto, c.x + c.w * 0.05 + dx, c.y - (m.tamanho || 22) * 1.25 + dy, m, rnd, cores);
      } else if (m.tipo === 'risco') {
        riscar(linhaTorta(c.x - 6, c.y - 4, c.x + c.w + 6, c.y + c.h + 4, rnd, 3, 4), true, cor, rnd);
        riscar(linhaTorta(c.x + c.w + 6, c.y - 4, c.x - 6, c.y + c.h + 4, rnd, -3, 4), true, cor, rnd);
      } else if (m.tipo === 'rabisco') {
        const larg = m.largura || 90, alt = m.altura || 34, cb = container.getBoundingClientRect();
        const x0 = alvo ? c.x + dx : (m.x ?? (cb.width - larg) / 2), y0 = alvo ? c.y + dy : (m.y ?? (cb.height - alt) / 2), pts = [];
        for (let i = 0; i <= 7; i++) pts.push([x0 + (larg * i) / 7 + tremer(rnd, 4), y0 + (i % 2 ? alt : 0) + tremer(rnd, 6) - i * 2]);
        pintar(tracoPincel(pts, grossa * 1.2, rnd, limpo ? 0 : 0.25), cor, !limpo);
      } else if (m.tipo === 'asterisco') {
        const cx = c.x + dx, cy = c.y + dy, r = m.tamanho || 11;
        for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + tremer(rnd, 0.15);
          riscar(linhaTorta(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r, rnd, 0, 2), false, cor, rnd); }
      } else if (m.tipo === 'caixinha') {
        const x = c.x - 26 + dx, y = c.y + c.h / 2 - 8 + dy, s = 15;
        riscar([[x, y], [x + s, y + tremer(rnd, 1)], [x + s + tremer(rnd, 1), y + s], [x, y + s + tremer(rnd, 1)], [x + tremer(rnd, 1), y - 1]], false, cor, rnd, 0.05);
        if (m.marcada) riscar([[x + 3, y + 8], [x + 7, y + 13], [x + s + 5, y - 6]], false, cores.atencao, rnd, 0.2);
      } else if (m.tipo === 'seta' || m.tipo === 'seta-grossa' || m.tipo === 'setas-lista') {
        const ids = m.tipo === 'setas-lista' ? m.alvos : [m.alvo];
        const deEl = typeof m.de === 'string' ? achar(m.de) : null, de = deEl ? caixa(deEl, container) : null;
        ids.forEach((id, i) => {
          const t = caixa(achar(id), container);
          const origem = de || { x: m.de.x, y: m.de.y + i * (m.de.passo || 0), w: 0, h: 0 };
          const { sx, sy, ex, ey } = pontasDaSeta(origem, t, m, i, ids.length);
          if (LIB) setaDaBiblioteca(svg, LIB, sx, sy, ex, ey, m, m.tipo === 'seta-grossa', cor);
          else seta(sx, sy, ex, ey, m, m.tipo === 'seta-grossa', cor, rnd, riscar, pintar);
        });
      } else if (m.tipo === 'nota') {
        // lado: 'direita' (padrão) | 'esquerda' | 'acima' | 'abaixo' — mede a própria nota para não cair em cima do item
        if (!m.id) m.id = 'nota-auto-' + (m.alvo || '') + '-' + colocadas.length;
        const d = nota(container, m.texto, 0, 0, m, rnd, cores), w = d.offsetWidth, h = d.offsetHeight, folga = m.folga ?? 100, lado = m.lado || 'direita';   // longe o bastante para a seta ter corpo
        d.dataset.marcaId = m.id;
        // nao repetir o painel: se todos os numeros da nota ja estao num quadro (callout) ou no cabecalho do bloco, avisa
        const nums = (String(m.texto).match(/\d[\d.,]*/g) || []);
        if (nums.length && [...container.querySelectorAll('wa-callout')].some(q => nums.every(n => q.textContent.includes(n)))) {
          console.warn('Nota repete um quadro do bloco (tire ou acrescente algo novo):', m.id); document.documentElement.dataset.anotacoesComErro = 'sim'; }
        let r = (m.x != null && m.y != null) ? { x: m.x, y: m.y, w, h } : (alvo ? lugarLivre(c, w, h, lado, folga) : null);
        if (!r) { console.warn('Nota sem lugar livre:', m.id); document.documentElement.dataset.anotacoesComErro = 'sim';
          r = { x: c.x + c.w + folga, y: c.y, w, h }; }
        d.style.left = r.x + 'px'; d.style.top = r.y + 'px'; colocadas.push(r);
        // longe do item -> setinha da nota ate ele (a nao ser que o roteiro ja tenha uma seta saindo desta nota)
        if (r.semSeta) console.info('Nota sem caminho livre para seta (fica sem seta; o texto tem que nomear o item):', m.id);
        if (alvo && !r.semSeta && !bate(r, [c], 22) && m.seta !== false && !marcas.some(x => /^seta/.test(x.tipo) && x.de === m.id))
          ordem.push({ tipo: 'seta', de: m.id, alvo: m.alvo, curva: r.curva ?? 10, recuo: 14, automatica: true });
      }
    }
  }

  // cor por ESTILO (nao por atributo): aceita var(--caneta), que muda no modo claro
  function corPorEstilo(no, cor) { no.querySelectorAll('path').forEach(p => { if (p.getAttribute('stroke') && p.getAttribute('stroke') !== 'none') p.style.stroke = cor; if (p.getAttribute('fill') && p.getAttribute('fill') !== 'none') p.style.fill = cor; }); return no; }

  // PONTAS DA SETA: de onde sai (lado da nota virado para o item) e onde chega (borda do item). Usada no desenho E na conferencia.
  function pontasDaSeta(de, t, m, i = 0, n = 1) {
    const [tx, ty] = centro(t), [ox, oy] = centro(de);
    const lado = m.sai || (Math.abs(ox - tx) > Math.abs(oy - ty) ? (ox < tx ? 'direita' : 'esquerda') : (oy < ty ? 'baixo' : 'cima'));
    const sx = lado === 'direita' ? de.x + de.w + 6 : lado === 'esquerda' ? de.x - 6 : ox;
    const sy = lado === 'baixo' ? de.y + de.h + 6 : lado === 'cima' ? de.y - 6 : oy + (i - (n - 1) / 2) * 8;
    const recuo = m.recuo ?? 10;
    const chega = m.chega || (Math.abs(sx - tx) > Math.abs(sy - ty) ? (sx < tx ? 'esquerda' : 'direita') : (sy < ty ? 'cima' : 'baixo'));
    const ex = chega === 'esquerda' ? t.x - recuo : chega === 'direita' ? t.x + t.w + recuo : tx;
    const ey = chega === 'cima' ? t.y - recuo : chega === 'baixo' ? t.y + t.h + recuo : ty;
    return { sx, sy, ex, ey };
  }
  // CURVA DA SETA (Perfect Arrows): devolve [x0,y0,cx,cy,x1,y1,angulo]; comprimento minimo para parecer seta
  function curvaDaSeta(LIB, sx, sy, ex, ey, curva, grosso) {
    const dist = Math.hypot(ex - sx, ey - sy), MIN = grosso ? 130 : 95;
    if (dist < MIN && dist > 0) { const k = MIN / dist; sx = ex - (ex - sx) * k; sy = ey - (ey - sy) * k; }
    return LIB.getArrow(sx, sy, ex, ey, { bow: Math.max(0.18, Math.min(0.6, Math.abs(curva) / 220 + 0.12)), flip: curva < 0, stretch: 0.35, padStart: 0, padEnd: grosso ? 6 : 4 });
  }
  // pontos ao longo da curva (para conferir se a seta passa por cima de algo)
  const pontosDaCurva = ([x0, y0, cx, cy, x1, y1]) => { const out = []; for (let t = 0.04; t <= 0.98; t += 0.02) { const u = 1 - t; out.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]); } return out; };

  // SETA do Perfect Arrows (Steve Ruiz): curva limpa, ponta cheia
  function setaDaBiblioteca(svg, LIB, sx, sy, ex, ey, m, grosso, cor) {
    const curva = m.curva ?? (grosso ? 36 : 10);
    const [x0, y0, cx, cy, x1, y1, ang] = curvaDaSeta(LIB, sx, sy, ex, ey, curva, grosso);
    const larg = grosso ? 7 : 4, tam = grosso ? 24 : 19;
    const corpo = document.createElementNS(NS, 'path');
    corpo.setAttribute('d', `M${x0},${y0} Q${cx},${cy} ${x1 - Math.cos(ang) * tam * 0.6},${y1 - Math.sin(ang) * tam * 0.6}`);
    corpo.setAttribute('fill', 'none'); corpo.style.stroke = cor; corpo.setAttribute('stroke-width', larg); corpo.setAttribute('stroke-linecap', 'round');
    const ponta = document.createElementNS(NS, 'polygon');
    const p1 = [x1, y1], p2 = [x1 - Math.cos(ang - 0.45) * tam, y1 - Math.sin(ang - 0.45) * tam], p3 = [x1 - Math.cos(ang + 0.45) * tam, y1 - Math.sin(ang + 0.45) * tam];
    ponta.setAttribute('points', [p1, p2, p3].map(q => q.join(',')).join(' ')); ponta.style.fill = cor;
    svg.appendChild(corpo); svg.appendChild(ponta);
  }

  function seta(sx, sy, ex, ey, m, grosso, cor, rnd, riscar, pintar) {
    const estilo = m.estilo || 'gancho';                 // escolha do dono do projeto (2026-12-02): gancho nas grossas e nas finas
    const curva = m.curva ?? (grosso ? 36 : 6);
    let pts = linhaTorta(sx, sy, ex, ey, rnd, curva, grosso ? 6 : 3);
    if (estilo === 'laco') {                               // um lacinho no meio do caminho
      const c = suavizar(pts, 8), meio = Math.floor(c.length * 0.45), p = c[meio], q = c[meio + 2], ang = Math.atan2(q[1] - p[1], q[0] - p[0]), r = grosso ? 17 : 9;
      const nrm = ang - Math.PI / 2, cx = p[0] + Math.cos(nrm) * r, cy = p[1] + Math.sin(nrm) * r, a0 = nrm + Math.PI, volta = [];
      for (let k = 1; k <= 12; k++) { const t = k / 12, a = a0 - t * Math.PI * 2, avanca = t * r * 0.9;
        volta.push([cx + Math.cos(a) * r + Math.cos(ang) * avanca, cy + Math.sin(a) * r + Math.sin(ang) * avanca]); }
      const resto = c.slice(meio + 1).map((s) => [s[0] + Math.cos(ang) * r * 0.9 * 0, s[1]]);
      pts = [...c.slice(0, meio + 1).filter((_, i) => i % 3 === 0), p, ...volta, ...resto.filter((_, i) => i % 3 === 0), c[c.length - 1]];
    }
    if (estilo === 'rabiscada') {                          // corpo ondulado, como quem desenha rápido
      const c = suavizar(pts, 6), a = Math.atan2(ey - sy, ex - sx) + Math.PI / 2;
      pts = c.filter((_, i) => i % 3 === 0).map((p, i, arr) => { const t = i / (arr.length - 1), o = Math.sin(t * Math.PI * 5) * (grosso ? 7 : 4) * Math.sin(t * Math.PI);
        return [p[0] + Math.cos(a) * o, p[1] + Math.sin(a) * o]; });
      pts.push([ex, ey]);
    }
    const fim = pts[pts.length - 1], pen = pts[pts.length - 3] || pts[0], ang = Math.atan2(fim[1] - pen[1], fim[0] - pen[0]);
    const tam = grosso ? 30 : 17, abre = 0.5 + tremer(rnd, 0.06);
    const pontaE = [fim[0] - Math.cos(ang - abre) * tam, fim[1] - Math.sin(ang - abre) * tam];
    const pontaD = [fim[0] - Math.cos(ang + abre) * tam, fim[1] - Math.sin(ang + abre) * tam];
    if (estilo === 'gancho') {                             // chega e volta no mesmo traço; o outro lado é um risco curto
      riscar(pts, grosso, cor, rnd, 0.35, 0.06);
      riscar([pontaD, fim, pontaE], grosso, cor, rnd, 0.3, 0.12);
    } else if (estilo === 'cheia') {                       // ponta triangular cheia, como a seta grande da referência
      riscar(pts.slice(0, -1).concat([[fim[0] - Math.cos(ang) * tam * 0.6, fim[1] - Math.sin(ang) * tam * 0.6]]), grosso, cor, rnd, 0.35, 0.05);
      const b = 0.62, cE = [fim[0] - Math.cos(ang - b) * tam * 1.15, fim[1] - Math.sin(ang - b) * tam * 1.15],
        cD = [fim[0] - Math.cos(ang + b) * tam * 1.15, fim[1] - Math.sin(ang + b) * tam * 1.15], meio = [fim[0] - Math.cos(ang) * tam * 0.55, fim[1] - Math.sin(ang) * tam * 0.55];
      pintar([`M${f(fim)} L${f(cE)} Q${f(meio)} ${f(cD)} Z`], cor, false);
    } else {                                               // 'riscos' / 'laco' / 'rabiscada': corpo + dois riscos curtos
      riscar(pts, grosso, cor, rnd, 0.35, 0.06);
      riscar([pontaE, fim, pontaD], grosso, cor, rnd, 0.3, 0.12);
    }
  }

  function nota(container, texto, x, y, m, rnd, cores) {
    const d = document.createElement('div');
    d.className = 'nota-a-mao' + (m.estilo === 'cursiva' ? ' cursiva' : '') + (m.estilo === 'postit' ? ' postit' : '');
    if (m.id) d.dataset.marcaId = m.id;
    const postit = m.estilo === 'postit';
    // nota comum: RETA (o dono reprovou texto descendo). Post-it: sobe a direita, de -2,5 a -6 graus, cada um diferente
    const giro = postit ? -(2.5 + (seedDe(m.id || m.texto) % 350) / 100) : Math.min(0, m.giro ?? 0);
    d.style.cssText = `position:absolute;left:${x}px;top:${y}px;transform:rotate(${giro}deg);transform-origin:left top;` +
      `font-size:${m.tamanho || 22}px;max-width:${m.largura || 260}px;color:${postit ? '#1C1C1C' : m.corTexto ? (cores[m.corTexto] || m.corTexto) : 'var(--caneta, #EDE6DA)'};pointer-events:none` + (postit ? `;width:${m.largura || 260}px` : '');
    if (m.papel === 'conclusao') { const r = document.createElement('div'); r.className = 'rotulo-conclusao'; r.textContent = 'Conclusão do caso'; d.appendChild(r); }
    String(texto).split(/(\*[^*]+\*)/).forEach((p) => { if (/^\*.*\*$/.test(p)) { const s = document.createElement('span'); s.className = 'aperta'; s.textContent = p.slice(1, -1); d.appendChild(s); } else d.appendChild(document.createTextNode(p)); });
    /* nenhuma linha de "copie": o painel so aponta o fato (decisao do dono do projeto, 2026-12-02: nao sugerir copiar nada) */
    if (m.fonte) { const fo = document.createElement('div'); fo.className = 'fonte-da-nota'; fo.textContent = m.fonte; d.appendChild(fo); }
    container.appendChild(d);
    if (postit && window.BibliotecasDasMarcas) virarPostit(d);
    return d;
  }

  // POST-IT: Peel.js (Andrew Plummer / eytienne) faz a ponta de baixo a direita enrolar; sombra so embaixo
  function virarPostit(d) {
    const { Peel, PeelCorners } = window.BibliotecasDasMarcas;
    const w = d.offsetWidth, h = d.offsetHeight, conteudo = [...d.childNodes];
    d.classList.add('postit-pronto'); d.style.width = w + 'px'; d.style.height = h + 'px'; d.style.padding = '0';
    const sombra = document.createElement('div'); sombra.className = 'postit-sombra'; d.appendChild(sombra);
    const papel = document.createElement('div'); papel.className = 'postit-papel'; papel.style.cssText = `position:absolute;inset:0;width:${w}px;height:${h}px`;
    const topo = document.createElement('div'); topo.className = 'peel-top postit-frente'; conteudo.forEach(n => topo.appendChild(n));
    const verso = document.createElement('div'); verso.className = 'peel-back postit-verso';
    const fundo = document.createElement('div'); fundo.className = 'peel-bottom postit-fundo';
    papel.append(topo, verso, fundo); d.appendChild(papel);
    try {
      const peel = new Peel(papel, { corner: PeelCorners.BOTTOM_RIGHT, topShadowBlur: 4, topShadowAlpha: 0.35, backShadowSize: 0.06, bottomShadow: false });
      const k = Math.min(w, h) * 0.2; peel.setPeelPosition(w - k, h - k * 0.55);
    } catch (e) { console.warn('Peel.js nao montou o post-it:', e); }
  }

  window.desenharMarcas = desenharMarcas;
})();
