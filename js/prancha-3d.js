/*
 * Prancheta do shaper em 3D: a prancha é desenhada em arame (SVG) e gira em torno do eixo vertical.
 * - arrastar na horizontal gira (com inércia); setas do teclado giram 10°
 * - parada, ela gira sozinha bem devagar enquanto estiver na tela
 * - com "reduzir movimento" no sistema não há giro automático nem inércia
 * Medidas do exemplo: 6'0" × 19 ¼" × 2 ⅜" (polegadas; 1 pol = 10 unidades do desenho).
 */
(function () {
  "use strict";
  var palco = document.querySelector(".p3d-palco");
  if (!palco) return;
  var svg = palco.querySelector(".p3d");
  var cena = svg.querySelector(".p3d-cena");
  var logo = svg.querySelector(".p3d-logo");
  var leitura = document.querySelector(".p3d-giro");
  var NS = "http://www.w3.org/2000/svg";
  var reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var L = 72, W = 19.25, T = 2.375, K = 10;
  var PHI = 28 * Math.PI / 180, sinF = Math.sin(PHI), cosF = Math.cos(PHI);

  // ---------- forma da prancha (t: 0 = rabeta, 1 = bico) ----------
  function meiaLargura(t) {
    var f;
    if (t < 0.46) { var u = (0.46 - t) / 0.46; f = Math.sqrt(1 - 0.72 * u * u); }      // rabeta squash: ainda larga no fim
    else { var v = (t - 0.46) / 0.54; f = Math.pow(1 - v * v, 0.72); }                 // bico afinando até a ponta
    return W / 2 * f;
  }
  function rocker(t) {
    var n = Math.max(0, (t - 0.55) / 0.45), r = Math.max(0, (0.55 - t) / 0.55);
    return 5 * Math.pow(n, 2.1) + 2 * Math.pow(r, 2);
  }
  function espessura(t) { return 0.35 + (T - 0.35) * Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * t)), 0.75); }
  // ponto da seção transversal: a = 0 borda direita, π/2 deck, π borda esquerda, 3π/2 fundo
  function secao(t, a) {
    var h = meiaLargura(t), d = espessura(t), borda = 0.3 * d;
    var c = Math.cos(a), s = Math.sin(a);
    var z = h * (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 0.42);
    var y = s >= 0 ? borda + (d - borda) * Math.pow(s, 0.55) : borda - borda * Math.pow(-s, 0.35);
    return [(t - 0.5) * L, rocker(t) + y, z];
  }

  // ---------- linhas em 3D ----------
  var costelas = [], longas = [], corpo = [], quilhas = [];
  var estacoes = [0, 0.08, 0.17, 0.27, 0.37, 0.47, 0.57, 0.67, 0.77, 0.86, 0.94];
  estacoes.forEach(function (t) {
    var pts = [];
    for (var i = 0; i <= 32; i++) pts.push(secao(t, i / 32 * Math.PI * 2));
    costelas.push(pts);
  });
  [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, Math.PI, 3 * Math.PI / 2].forEach(function (a) {
    var pts = [];
    for (var i = 0; i <= 72; i++) pts.push(secao(i / 72, a));
    longas.push({ pts: pts, deck: a === Math.PI / 2, fundo: a === 3 * Math.PI / 2 });
  });
  for (var i = 0; i <= 72; i++) corpo.push(secao(i / 72, 0));
  for (i = 72; i >= 0; i--) corpo.push(secao(i / 72, Math.PI));
  // três quilhas (thruster): base no fundo, ponta varrida para trás
  function quilha(t0, z, tam) {
    var x0 = (t0 - 0.5) * L, y0 = rocker(t0) + 0.05, pts = [];
    var forma = [[0, 0], [0.25, -0.55], [0.1, -0.95], [-0.25, -1], [-0.55, -0.8], [-0.75, -0.3], [-0.8, 0]];
    forma.forEach(function (p) { pts.push([x0 + p[0] * tam + tam * 0.4, y0 + p[1] * tam, z]); });
    pts.push(pts[0]);
    return pts;
  }
  var zq = meiaLargura(0.13) - 1.4;
  quilhas.push(quilha(0.13, zq, 4.4), quilha(0.13, -zq, 4.4), quilha(0.04, 0, 4.2));

  // ---------- projeção (ortográfica, câmera inclinada para baixo) ----------
  var ang = -24 * Math.PI / 180, cosA, sinA;
  function proj(p) {
    var x = p[0] * cosA - p[2] * sinA;
    var zr = p[0] * sinA + p[2] * cosA;
    var cima = p[1] * cosF - zr * sinF;
    var prof = zr * cosF + p[1] * sinF;              // positivo = mais perto de quem olha
    return [x * K, -cima * K + 6, prof];
  }
  function caminho(pts, fechar) {
    var d = "";
    for (var i = 0; i < pts.length; i++) { var q = proj(pts[i]); d += (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }
    return fechar ? d + "Z" : d;
  }
  function opacidade(prof) { var n = Math.max(0, Math.min(1, (prof / (L / 2) + 1) / 2)); return (0.28 + 0.72 * n).toFixed(2); }
  function novo(tag, cls) { var el = document.createElementNS(NS, tag); if (cls) el.setAttribute("class", cls); cena.insertBefore(el, logo); return el; }

  var elCorpo = novo("path", "p3d-corpo");
  var elCostelas = costelas.map(function () { return novo("path", "p3d-costela"); });
  var PEDACOS = 8;
  var elLongas = longas.map(function (l) {
    var arr = [];
    for (var k = 0; k < PEDACOS; k++) arr.push(novo("path", "p3d-longa" + (l.deck ? " p3d-longa--deck" : "") + (l.fundo ? " p3d-longa--fundo" : "")));
    return arr;
  });
  var elQuilhas = quilhas.map(function () { return novo("path", "p3d-quilha"); });

  // chamadas presas a pontos da prancha
  var chamadas = [
    { txt: "BICO", p: function () { return secao(1, Math.PI / 2); }, sobe: 1 },
    { txt: "RABETA SQUASH", p: function () { return secao(0, Math.PI / 2); }, sobe: 1 },
    { txt: "LONGARINA", p: function () { return secao(0.8, Math.PI / 2); }, sobe: 1 },
    { txt: "QUILHAS", p: function () { var q = quilhas[2][3]; return q; }, sobe: -1 }
  ].map(function (c) {
    var g = document.createElementNS(NS, "g"); g.setAttribute("class", "p3d-chamada"); svg.appendChild(g);
    var linha = document.createElementNS(NS, "line"); g.appendChild(linha);
    var bola = document.createElementNS(NS, "circle"); bola.setAttribute("r", "4"); g.appendChild(bola);
    var txt = document.createElementNS(NS, "text"); txt.textContent = c.txt; g.appendChild(txt);
    c.ponto = c.p(); c.linha = linha; c.bola = bola; c.texto = txt;
    return c;
  });

  // letreiro NAD deitado no deck (no desenho original ele mede 1290 × 320)
  var LX = 0.02 * L, LS = 13 / 1290, LY = rocker(0.52) + espessura(0.52) + 0.02;

  function desenhar() {
    cosA = Math.cos(ang); sinA = Math.sin(ang);
    elCorpo.setAttribute("d", caminho(corpo, true));
    costelas.forEach(function (pts, i) {
      elCostelas[i].setAttribute("d", caminho(pts, true));
      elCostelas[i].setAttribute("stroke-opacity", opacidade(proj([pts[0][0], 0, 0])[2]));
    });
    longas.forEach(function (l, j) {
      var n = l.pts.length - 1;
      for (var k = 0; k < PEDACOS; k++) {
        var a = Math.floor(k * n / PEDACOS), b = Math.floor((k + 1) * n / PEDACOS);
        var parte = l.pts.slice(a, b + 1);
        elLongas[j][k].setAttribute("d", caminho(parte));
        elLongas[j][k].setAttribute("stroke-opacity", opacidade(proj(parte[Math.floor(parte.length / 2)])[2]));
      }
    });
    quilhas.forEach(function (q, i) {
      elQuilhas[i].setAttribute("d", caminho(q, true));
      elQuilhas[i].setAttribute("stroke-opacity", opacidade(proj(q[0])[2]));
    });
    // letreiro: no plano do deck a projeção é afim, então uma matriz basta
    var o = proj([LX - 645 * LS, LY, -160 * LS]);
    var a = LS * cosA * K, b = LS * sinA * sinF * K, c = -LS * sinA * K, d = LS * cosA * sinF * K;
    logo.setAttribute("transform", "matrix(" + [a, b, c, d, o[0], o[1]].map(function (v) { return v.toFixed(4); }).join(" ") + ")");
    chamadas.forEach(function (c) {
      var q = proj(c.ponto), y2 = q[1] - c.sobe * 46;
      c.linha.setAttribute("x1", q[0].toFixed(1)); c.linha.setAttribute("y1", q[1].toFixed(1));
      c.linha.setAttribute("x2", q[0].toFixed(1)); c.linha.setAttribute("y2", y2.toFixed(1));
      c.bola.setAttribute("cx", q[0].toFixed(1)); c.bola.setAttribute("cy", q[1].toFixed(1));
      c.texto.setAttribute("x", q[0].toFixed(1)); c.texto.setAttribute("y", (y2 - (c.sobe > 0 ? 8 : -18)).toFixed(1));
      // com a prancha de frente (bico ou rabeta para quem olha) as chamadas se amontoam: somem nesse trecho do giro
      var fator = Math.max(0, Math.min(1, 1 - (Math.abs(sinA) - 0.45) / 0.25));
      c.texto.parentNode.style.opacity = (opacidade(q[2]) * fator).toFixed(2);
    });
    var graus = Math.round(((ang * 180 / Math.PI) % 360 + 360) % 360);
    if (leitura) leitura.textContent = "GIRO " + ("00" + graus).slice(-3) + "°";
    palco.setAttribute("aria-valuenow", graus);
    palco.setAttribute("aria-valuetext", graus + " graus");
  }

  // ---------- interação ----------
  var visivel = false, arrastando = false, ultimoX = 0, vel = 0, ultimoToque = -1e9, antes = 0;
  var AUTO = 10 * Math.PI / 180;                     // giro automático: 10° por segundo

  // dica de arraste: na primeira vez que a prancheta aparece, um "dedo" desliza para os lados e a prancha gira junto
  var mao = document.createElement("div");
  mao.className = "p3d-mao";
  mao.setAttribute("aria-hidden", "true");
  mao.innerHTML = '<svg class="p3d-mao__seta" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>' +
    '<span class="p3d-mao__dedo"></span>' +
    '<svg class="p3d-mao__seta" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
  palco.appendChild(mao);
  var dica = null, dicaFeita = false, DICA_MS = 2800, DICA_PX = 70;
  function suave(u) { return u * u * (3 - 2 * u); }
  function passoDica(agora) {
    var p = (agora - dica.inicio) / DICA_MS, x = 0, op = 1;
    if (p >= 1) { pararDica(); ultimoToque = agora - 1500; return; }
    if (p < 0.12) op = p / 0.12;
    else if (p < 0.4) x = DICA_PX * suave((p - 0.12) / 0.28);
    else if (p < 0.72) x = DICA_PX - 2 * DICA_PX * suave((p - 0.4) / 0.32);
    else if (p < 0.9) x = -DICA_PX + DICA_PX * suave((p - 0.72) / 0.18);
    else op = 1 - (p - 0.9) / 0.1;
    ang = dica.ang0 - x * 0.6 * Math.PI / 180;       // mesma conta do arraste de verdade
    mao.style.setProperty("--x", x.toFixed(1) + "px");
    mao.style.opacity = op.toFixed(2);
  }
  function pararDica() { dica = null; mao.style.opacity = "0"; palco.classList.remove("p3d-palco--dica"); }
  function comecarDica() {
    if (dicaFeita || reduzir || arrastando) return;
    dicaFeita = true;
    dica = { inicio: performance.now(), ang0: ang };
    palco.classList.add("p3d-palco--dica");
  }

  function quadro(agora) {
    var dt = Math.min(0.05, (agora - (antes || agora)) / 1000); antes = agora;
    if (dica) passoDica(agora);
    else if (!arrastando) {
      if (Math.abs(vel) > 0.01) { ang += vel * dt; vel *= Math.pow(0.04, dt); }
      else if (!reduzir && agora - ultimoToque > 2500) ang += AUTO * dt;
    }
    desenhar();
    if (visivel) requestAnimationFrame(quadro);
  }
  var ultimoT = 0, VMAX = 540 * Math.PI / 180;      // inércia limitada a 540° por segundo
  palco.addEventListener("pointerdown", function (e) {
    if (dica) pararDica();
    dicaFeita = true;
    arrastando = true; ultimoX = e.clientX; ultimoT = performance.now(); vel = 0;
    palco.setPointerCapture(e.pointerId); palco.classList.add("p3d-palco--arrastando");
  });
  palco.addEventListener("pointermove", function (e) {
    if (!arrastando) return;
    var agora = performance.now(), dx = e.clientX - ultimoX;
    ultimoX = e.clientX;
    // arrastar para a direita leva o lado de perto da prancha junto para a direita
    var passo = -dx * 0.6 * Math.PI / 180;
    ang += passo;
    var dt = Math.max(0.008, (agora - ultimoT) / 1000); ultimoT = agora;
    vel = reduzir ? 0 : Math.max(-VMAX, Math.min(VMAX, passo / dt));
    ultimoToque = agora;
    if (!visivel) desenhar();
  });
  function soltar() {
    arrastando = false; ultimoToque = performance.now(); palco.classList.remove("p3d-palco--arrastando");
    if (performance.now() - ultimoT > 80) vel = 0;   // soltou parado: sem inércia
  }
  palco.addEventListener("pointerup", soltar);
  palco.addEventListener("pointercancel", soltar);
  palco.addEventListener("keydown", function (e) {
    var passo = { ArrowLeft: -10, ArrowRight: 10, Home: null }[e.key];
    if (passo === undefined) return;
    if (dica) pararDica();
    dicaFeita = true;
    e.preventDefault(); vel = 0; ultimoToque = performance.now();
    ang = passo === null ? -24 * Math.PI / 180 : ang + passo * Math.PI / 180;
    desenhar();
  });

  desenhar();
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v && !visivel) { visivel = true; antes = 0; requestAnimationFrame(quadro); }
      visivel = v;
    }).observe(palco);
    // a dica toca quando a prancheta está bem à vista (60%), uma vez só
    var obsDica = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      obsDica.disconnect();
      setTimeout(comecarDica, 400);
    }, { threshold: 0.6 });
    obsDica.observe(palco);
  }
})();
