/*
 * NAD · Ondas animadas
 *
 * Desenha e anima:
 *  - .onda[data-cor]          faixas de onda entre seções (3 camadas: fundo, meio, frente),
 *                             na cor da seção de baixo
 *  - [data-onda-foto]         seção cuja própria foto forma a onda (#clip-foto-1..3)
 *  - [data-borda-onda]        borda esquerda em onda, bem sutil (#clip-borda)
 *  - .onda[data-grade]        a grade da seção de baixo também aparece na onda da frente
 *  - .prancheta               as linhas do desenho se traçam quando ela aparece
 *  - .bolha                   bolhas de texto da oficina aparecem conforme a página desce
 *
 * Cada onda é a soma de duas senoides cujas amplitudes "respiram" com o tempo,
 * então a altura muda enquanto a onda corre. Só anima o que está visível e
 * respeita "reduzir movimento" do sistema (desenha uma vez, parada).
 */
(function () {
  "use strict";

  var SVGNS = "http://www.w3.org/2000/svg";
  var reduzir = window.matchMedia("(prefers-reduced-motion: reduce)");
  var TAU = Math.PI * 2;

  // Camadas: base = altura média (0..1 da faixa), amp = amplitude (0..1),
  // l1/l2 = comprimentos de onda (em larguras de tela), v1/v2 = velocidades, fase.
  var CAMADAS = [
    { base: 0.40, amp: 0.17, l1: 0.95, l2: 0.55, v1: 0.16, v2: -0.11, fase: 0.0, alfa: 0.3 },
    { base: 0.55, amp: 0.15, l1: 0.75, l2: 0.45, v1: -0.20, v2: 0.14, fase: 2.1, alfa: 0.55 },
    { base: 0.70, amp: 0.13, l1: 0.60, l2: 0.38, v1: 0.26, v2: -0.18, fase: 4.2, alfa: 1 }
  ];

  // Altura da onda (0..1) no ponto x (0..1) e no tempo t (s).
  function altura(c, x, t) {
    var resp1 = 0.65 + 0.35 * Math.sin(t * 0.42 + c.fase);          // amplitude que respira
    var resp2 = 0.6 + 0.4 * Math.sin(t * 0.29 + c.fase * 1.7 + 1);
    var a = Math.sin(TAU * (x / c.l1 + t * c.v1) + c.fase) * resp1;
    var b = Math.sin(TAU * (x / c.l2 + t * c.v2) + c.fase * 0.6) * resp2 * 0.55;
    return c.base + c.amp * (a + b) / 1.55;
  }

  // Curva suave (Catmull-Rom -> Bézier) passando pelos pontos.
  function curva(pts) {
    var d = "M" + f(pts[0][0]) + " " + f(pts[0][1]);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += " C" + f(p1[0] + (p2[0] - p0[0]) / 6) + " " + f(p1[1] + (p2[1] - p0[1]) / 6) +
           " " + f(p2[0] - (p3[0] - p1[0]) / 6) + " " + f(p2[1] - (p3[1] - p1[1]) / 6) +
           " " + f(p2[0]) + " " + f(p2[1]);
    }
    return d;
  }
  function f(n) { return Math.round(n * 10000) / 10000; }

  var N = 24; // pontos por onda

  // Onda horizontal: preenche de y(x) até a base (1). Coordenadas 0..1 x 0..1.
  function caminhoHorizontal(c, t, escalaY, deslocY) {
    var pts = [];
    for (var i = 0; i <= N; i++) {
      var x = i / N;
      pts.push([x, deslocY + altura(c, x, t) * escalaY]);
    }
    return curva(pts) + " V1 H0Z";
  }

  // Borda da foto da oficina: à esquerda, uma onda vertical bem sutil (x(y) pequeno).
  // Se topo for dado (lista de pontos [u, y]), o topo da foto segue essa curva:
  // é a crista da onda de cima, então a foto vira parte da onda.
  var ONDA_VERTICAL = { base: 0.5, amp: 0.5, l1: 0.9, l2: 0.5, v1: 0.05, v2: -0.035, fase: 1.3 };
  function caminhoBorda(t, larguraRel, topo) {
    var y0 = topo ? topo[0][1] : 0;
    var esq = []; // de baixo para cima
    for (var i = 0; i <= N; i++) {
      var y = 1 - (1 - y0) * i / N;
      esq.push([altura(ONDA_VERTICAL, y, t) * larguraRel, y]);
    }
    var lados = ' L1 1 L' + f(esq[0][0]) + ' 1' + curva(esq).replace(/^M[^C]*/, '') + 'Z';
    if (!topo) return 'M1 0' + lados;
    topo[0][0] = esq[N][0];
    return curva(topo) + lados;
  }

  var itens = [];

  // 1) Faixas de onda entre seções
  document.querySelectorAll(".onda[data-cor]").forEach(function (el) {
    var svg = document.createElementNS(SVGNS, "svg");
    svg.setAttribute("viewBox", "0 0 1 1");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    var n = parseInt(el.getAttribute("data-camadas") || "3", 10);
    var cor = el.getAttribute("data-cor");
    var caminhos = CAMADAS.slice(0, n).map(function (c) {
      var p = document.createElementNS(SVGNS, "path");
      p.setAttribute("fill", cor);
      if (n > 1 && c.alfa < 1) p.setAttribute("fill-opacity", c.alfa);
      svg.appendChild(p);
      return p;
    });
    el.appendChild(svg);

    // data-grade: a textura da seção de baixo (a grade da prancheta) aparece também
    // na camada da frente da onda, recortada pelo mesmo caminho.
    var recorteGrade = null;
    var defs = document.querySelector("svg.defs");
    if (el.hasAttribute("data-grade") && defs) {
      var id = "clip-grade-" + itens.length;
      var cp = document.createElementNS(SVGNS, "clipPath");
      cp.setAttribute("id", id);
      cp.setAttribute("clipPathUnits", "objectBoundingBox");
      recorteGrade = document.createElementNS(SVGNS, "path");
      cp.appendChild(recorteGrade);
      defs.appendChild(cp);
      var grade = document.createElement("div");
      grade.className = "onda__grade";
      grade.style.clipPath = "url(#" + id + ")";
      el.appendChild(grade);
    }

    itens.push({
      alvo: el,
      desenhar: function (t) {
        var d;
        caminhos.forEach(function (p, i) { d = caminhoHorizontal(CAMADAS[i], t, 1, 0); p.setAttribute("d", d); });
        if (recorteGrade) recorteGrade.setAttribute("d", d);
      }
    });
  });

  // 2) Seção em que a foto forma a onda: 3 recortes, um por camada da foto
  document.querySelectorAll("[data-onda-foto]").forEach(function (sec) {
    var clips = [1, 2, 3].map(function (i) { return document.querySelector("#clip-foto-" + i + " path"); });
    var faixaPx = 150; // altura da faixa de onda no topo da seção
    itens.push({
      alvo: sec,
      desenhar: function (t) {
        var h = sec.offsetHeight || 800;
        var escala = faixaPx / h;
        clips.forEach(function (p, i) { if (p) p.setAttribute("d", caminhoHorizontal(CAMADAS[i], t, escala, 0)); });
      }
    });
  });

  // 3) Foto da oficina. No desktop o topo entra na faixa de onda da seção de cima
  //    e segue a camada da frente dela (a foto vira a crista), e a borda esquerda
  //    ondula bem pouco (~25 px). No celular o topo tem uma crista própria.
  var bordaClip = document.querySelector('#clip-borda path');
  document.querySelectorAll('[data-borda-onda]').forEach(function (fig) {
    var seletor = fig.getAttribute('data-borda-onda');
    var faixa = seletor ? document.querySelector(seletor) : null;
    var frente = CAMADAS[CAMADAS.length - 1];
    itens.push({
      alvo: fig,
      desenhar: function (t) {
        if (!bordaClip) return;
        var fr = fig.getBoundingClientRect();
        if (!fr.width || !fr.height) return;
        var colada = faixa && parseFloat(getComputedStyle(fig).marginTop) < 0;
        // No celular a foto fica abaixo do texto: ganha uma crista própria de ~70 px.
        var br = colada ? faixa.getBoundingClientRect()
                        : { left: fr.left, top: fr.top, width: fr.width, height: 70 };
        var topo = [];
        for (var i = 0; i <= N; i++) {
          var u = i / N;
          var gx = (fr.left - br.left + u * fr.width) / br.width; // mesma x da onda de cima
          topo.push([u, (br.top - fr.top + altura(frente, gx, t) * br.height) / fr.height]);
        }
        bordaClip.setAttribute('d', caminhoBorda(t, colada ? Math.min(26 / fr.width, 0.06) : 0, topo));
      }
    });
  });

  // Prancheta do shaper: as linhas do desenho se traçam quando ela aparece na tela
  document.documentElement.classList.add("js");
  var pranchetas = document.querySelectorAll(".prancheta");
  if ("IntersectionObserver" in window) {
    var ioPrancheta = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("visivel"); ioPrancheta.unobserve(e.target); }
      });
    }, { threshold: 0.3 });
    pranchetas.forEach(function (p) { ioPrancheta.observe(p); });
  } else {
    pranchetas.forEach(function (p) { p.classList.add("visivel"); });
  }

  // Bolhas de texto da oficina: cada uma aparece quando entra na tela, conforme a
  // página desce. Se várias entram juntas, aparecem em sequência.
  var bolhas = document.querySelectorAll(".bolha");
  var fila = [], soltando = false;
  function soltarFila() {
    if (!fila.length) { soltando = false; return; }
    soltando = true;
    fila.shift().classList.add("visivel");
    setTimeout(soltarFila, 160);
  }
  if ("IntersectionObserver" in window) {
    var ioBolhas = new IntersectionObserver(function (entradas) {
      entradas
        .filter(function (e) { return e.isIntersecting; })
        .sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; })
        .forEach(function (e) { ioBolhas.unobserve(e.target); fila.push(e.target); });
      if (!soltando) soltarFila();
    }, { rootMargin: "0px 0px -12% 0px" });
    bolhas.forEach(function (b) { ioBolhas.observe(b); });
  } else {
    bolhas.forEach(function (b) { b.classList.add("visivel"); });
  }

  // Animação: só o que está na tela
  var visiveis = new Set();
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        var item = itens.find(function (it) { return it.alvo === e.target; });
        if (!item) return;
        if (e.isIntersecting) visiveis.add(item); else visiveis.delete(item);
      });
    }, { rootMargin: "120px 0px" });
    itens.forEach(function (it) { io.observe(it.alvo); });
  } else {
    itens.forEach(function (it) { visiveis.add(it); });
  }

  var inicio = performance.now();
  var rodando = false;

  function quadro(agora) {
    var t = (agora - inicio) / 1000;
    visiveis.forEach(function (it) { it.desenhar(t); });
    if (!reduzir.matches) requestAnimationFrame(quadro);
    else rodando = false;
  }

  function iniciar() {
    itens.forEach(function (it) { it.desenhar(0); }); // primeiro desenho de tudo
    if (!reduzir.matches && !rodando) { rodando = true; requestAnimationFrame(quadro); }
  }

  if (reduzir.addEventListener) reduzir.addEventListener("change", iniciar);
  window.addEventListener("resize", function () { itens.forEach(function (it) { it.desenhar((performance.now() - inicio) / 1000); }); });
  iniciar();
})();
