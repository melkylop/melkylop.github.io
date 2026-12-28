import * as THREE from './vendor/three.module.min.js';

// Um notebook inteiro feito por código. Cada peça carrega um pedaço do currículo, impresso nela como etiqueta de verdade.
// O ponteiro funciona como raio-x: abre um furo na carcaça e mostra a placa por dentro. A rolagem desmonta tudo.
const LARG = 3.3, PROF = 2.25, FOV = 26;
const preso = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v) => v * v * (3 - 2 * v);
const mistura = (a, b, t) => a + (b - a) * t;
let semente = 7;
const acaso = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
const LETRA = '"Host Grotesk", system-ui, sans-serif';

/* ---------- geometria ---------- */
function contorno(w, d, r, cx = 0, cz = 0, F = THREE.Shape) { // visto de cima; o y do desenho é o fundo do notebook
  const x = w / 2, y = d / 2, s = new F(), X = cx, Y = -cz;
  s.moveTo(X - x + r, Y - y); s.lineTo(X + x - r, Y - y); s.quadraticCurveTo(X + x, Y - y, X + x, Y - y + r); s.lineTo(X + x, Y + y - r); s.quadraticCurveTo(X + x, Y + y, X + x - r, Y + y);
  s.lineTo(X - x + r, Y + y); s.quadraticCurveTo(X - x, Y + y, X - x, Y + y - r); s.lineTo(X - x, Y - y + r); s.quadraticCurveTo(X - x, Y - y, X - x + r, Y - y);
  return s;
}
function chapa(forma, h, b = .008, y = 0, curvas = 8) {
  const g = new THREE.ExtrudeGeometry(forma, { depth: h - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: curvas });
  g.translate(0, 0, b); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return g;
}
function plana(g, w, d, cx = 0, cz = 0) { // etiqueta aplicada de cima
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - cx) / w + .5; uv[i * 2 + 1] = .5 - (p.getZ(i) - cz) / d; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function funde(lista) {
  const partes = lista.map((g) => g.index ? g.toNonIndexed() : g), total = partes.reduce((s, g) => s + g.attributes.position.count, 0), saida = new THREE.BufferGeometry();
  for (const [nome, n] of [['position', 3], ['normal', 3], ['uv', 2], ['tecla', 1]]) {
    if (!partes[0].attributes[nome]) continue;
    const a = new Float32Array(total * n); let o = 0; for (const g of partes) { a.set(g.attributes[nome].array, o); o += g.attributes[nome].array.length; }
    saida.setAttribute(nome, new THREE.BufferAttribute(a, n));
  }
  return saida;
}
const caixa = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const rolo = (r, h, x, y, z, n = 28) => new THREE.CylinderGeometry(r, r, h, n).translate(x, y + h / 2, z);

/* ---------- desenhos ---------- */
function folha(l, a) { const c = document.createElement('canvas'); c.width = l; c.height = a; return [c, c.getContext('2d')]; }
function escreve(x, t, px, py, tam, cor = '#fff', peso = 500, alinha = 'left', esp = 0) { x.font = `${peso} ${tam}px ${LETRA}`; x.fillStyle = cor; x.textAlign = alinha; x.letterSpacing = esp + 'px'; x.fillText(t, px, py); x.letterSpacing = '0px'; }

const FILAS = [
  [['esc', 15 / 14], ...['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'del'].map((t) => [t, 15 / 14])],
  [...'\'1234567890-='].map((t) => [t, 1]).concat([['⌫', 2]]),
  [['tab', 1.5], ...[...'QWERTYUIOP´['].map((t) => [t, 1]), ['enter', 1.5, 'enter']],
  [['caps', 1.75], ...[...'ASDFGHJKLÇ~]'].map((t) => [t, 1]), ['', 1.25, 'nada']],
  [['shift', 1.25], ...[...'\\ZXCVBNM,.;/'].map((t) => [t, 1]), ['shift', 1.75]],
  [['ctrl', 1.25], ['fn', 1], ['⌘', 1], ['alt', 1.25], ['', 5.5, 'espaco'], ['alt', 1], ['ctrl', 1], ['←', 1], ['↑', 1, 'seta'], ['→', 1]],
];
const TEC = { x0: -1.4, z0: -.8, u: 2.8 / 15, alto: [.115, .17, .17, .17, .17, .17], w: 2.8, d: .965 };
function teclado() {
  const e = 2048 / TEC.w, [c, x] = folha(2048, Math.round(TEC.d * e)), pecas = [], nomes = {}, moldes = new Map();
  // quase todas as teclas têm o mesmo tamanho: um molde por medida, em vez de esculpir as 78
  const tecla = (w, d, cx, cz) => { const k = w.toFixed(4) + d.toFixed(4); if (!moldes.has(k)) moldes.set(k, chapa(contorno(w, d, .02), .05, .009, 0, 3)); return new THREE.BufferGeometry().copy(moldes.get(k)).translate(cx, 0, cz); };
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.textBaseline = 'middle';
  let z = TEC.z0, n = 0;
  const poe = (nome, px, pz, w, d, forma) => {
    const g = forma ? chapa(forma, .05, .009, 0, 3) : tecla(w - .024, d - .024, px + w / 2, pz + d / 2), t = new Float32Array(g.attributes.position.count).fill(n);
    g.setAttribute('tecla', new THREE.BufferAttribute(t, 1)); plana(g, TEC.w, TEC.d, 0, TEC.z0 + TEC.d / 2); pecas.push(g); if (nome) nomes[nome.toLowerCase()] ??= n; n++;
    if (nome) { x.fillStyle = '#fff'; const curto = nome.length === 1; escreve(x, nome, (px + w / 2 + 1.4) * e, (pz + d / 2 - TEC.z0) * e + 2, curto ? 46 : 27, '#fff', 500, 'center'); }
  };
  FILAS.forEach((fila, i) => {
    let px = TEC.x0; const d = TEC.alto[i];
    fila.forEach(([nome, u, tipo]) => {
      const w = u * TEC.u;
      if (tipo === 'enter') { // o Enter em pé, do teclado brasileiro
        const g = .012, a = px + g, b = px + w - g, m = px + .25 * TEC.u + g, z1 = z + g, z2 = z + d - g, z3 = z + d * 2 - g, s = new THREE.Shape();
        s.moveTo(a, -z1); s.lineTo(a, -z2); s.lineTo(m, -z2); s.lineTo(m, -z3); s.lineTo(b, -z3); s.lineTo(b, -z1); s.closePath(); poe('enter', px, z, w, d, s);
      } else if (tipo === 'seta') { poe('↑', px, z, w, d / 2); poe('↓', px, z + d / 2, w, d / 2); } else if (tipo !== 'nada') poe(tipo === 'espaco' ? ' ' : nome, px, z, w, d);
      px += w;
    }); z += d;
  });
  return { geo: funde(pecas), tinta: c, nomes };
}

// Trilhas da placa: saem do processador em feixes, com curvas de 45 graus, e terminam em ilhas de solda
const PLACA = { w: 2.92, d: .96, cx: 0, cz: -.57 };
function trilhas() {
  const e = 2048 / PLACA.w, [c, x] = folha(2048, Math.round(PLACA.d * e)), [c2, y] = folha(c.width, c.height);
  x.fillStyle = '#10262a'; x.fillRect(0, 0, c.width, c.height); y.fillStyle = '#000'; y.fillRect(0, 0, c.width, c.height);
  const meio = [c.width / 2, c.height * .42];
  for (const [cor, k, esp] of [['#2f5a5e', x, 3], ['#ff7a2e', y, 3]]) {
    semente = 31; k.strokeStyle = k.fillStyle = cor; k.lineWidth = esp; k.lineJoin = 'round';
    for (let f = 0; f < 34; f++) {
      const a = f / 34 * Math.PI * 2, dir = Math.round(a / (Math.PI / 4)) * Math.PI / 4, n = 3 + (acaso() * 5 | 0), passo = 11;
      const l1 = 120 + acaso() * 190, l2 = 90 + acaso() * 330, l3 = 60 + acaso() * 300, vira = (acaso() < .5 ? 1 : -1) * Math.PI / 4;
      for (let j = 0; j < n; j++) {
        const o = (j - n / 2) * passo, nx = -Math.sin(dir), ny = Math.cos(dir); let px = meio[0] + Math.cos(a) * 60 + nx * o, py = meio[1] + Math.sin(a) * 50 + ny * o;
        k.beginPath(); k.moveTo(px, py); px += Math.cos(dir) * l1; py += Math.sin(dir) * l1; k.lineTo(px, py);
        px += Math.cos(dir + vira) * (l2 + o); py += Math.sin(dir + vira) * (l2 + o); k.lineTo(px, py); px += Math.cos(dir) * (l3 + j * 14); py += Math.sin(dir) * (l3 + j * 14); k.lineTo(px, py); k.stroke();
        k.beginPath(); k.arc(px, py, 6, 0, 7); k.fill();
      }
    }
  }
  for (let i = 0; i < 260; i++) { x.fillStyle = i % 4 ? '#c9a15a' : '#dfe3ea'; x.fillRect(acaso() * c.width, acaso() * c.height, 9, 5); }
  escreve(x, 'GESTOR DE TIMES DE TI', c.width / 2, c.height - 24, 44, '#eef1f4', 800, 'center', 1);
  return [c, c2];
}
function etiquetaBateria(w, d) {
  const e = 700, [c, x] = folha(w * e, d * e); x.fillStyle = '#17181c'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#ff6a2b'; x.fillRect(64, 70, 150, 150); escreve(x, 'MBA', 139, 164, 60, '#14161c', 800, 'center');
  escreve(x, 'Inovação e', 250, 128, 78, '#fff', 800, 'left', -2); escreve(x, 'Empreendedorismo', 250, 208, 78, '#fff', 800, 'left', -2);
  escreve(x, 'Modelos de negócio, transformação', 66, 330, 42, '#c7ccd6');
  escreve(x, 'digital, métodos ágeis e liderança.', 66, 388, 42, '#c7ccd6');
  x.strokeStyle = '#c7ccd6'; x.lineWidth = 4; x.strokeRect(c.width - 380, 70, 310, 130); x.strokeRect(c.width - 66, 112, 14, 46); x.fillStyle = '#ffc93c'; for (let i = 0; i < 5; i++) x.fillRect(c.width - 366 + i * 58, 84, 48, 102);
  escreve(x, '100%', c.width - 70, 262, 48, '#fff', 800, 'right');
  return c;
}
function etiquetaChip() {
  const [c, x] = folha(768, 640); x.fillStyle = '#0d3a35'; x.fillRect(0, 0, 768, 640); x.strokeStyle = '#d8ae62'; x.lineWidth = 6; x.strokeRect(18, 18, 732, 604);
  x.fillStyle = '#d8ae62'; for (let i = 0; i < 22; i++) { x.fillRect(48 + i * 31, 34, 14, 26); x.fillRect(48 + i * 31, 580, 14, 26); }
  escreve(x, 'Machine Learning e IA', 384, 128, 56, '#fff', 800, 'center', -1); escreve(x, 'Pós-graduação concluída', 384, 546, 42, '#d9e4e2', 500, 'center');
  return c;
}
// O desenho de um chip visto de perto: blocos de memória, núcleos e barramentos
function silicio() {
  const [c, x] = folha(810, 570), cores = ['#16323d', '#1d4850', '#5f4228', '#9a6936', '#1a3049', '#28506a', '#3a2a21']; semente = 77; x.fillStyle = '#12222a'; x.fillRect(0, 0, 810, 570);
  const corta = (a, b, w, h, n) => {
    if (n && (w > 60 || h > 60)) { const k = .3 + acaso() * .4; if (w > h) { corta(a, b, w * k, h, n - 1); corta(a + w * k, b, w * (1 - k), h, n - 1); } else { corta(a, b, w, h * k, n - 1); corta(a, b + h * k, w, h * (1 - k), n - 1); } return; }
    x.fillStyle = cores[acaso() * cores.length | 0]; x.fillRect(a + 2, b + 2, w - 4, h - 4); x.fillStyle = 'rgb(255 255 255 / .16)'; const p = 5 + (acaso() * 3 | 0) * 3; if (acaso() < .5) for (let i = 6; i < w - 6; i += p) x.fillRect(a + i, b + 5, 2, h - 10); else for (let i = 6; i < h - 6; i += p) x.fillRect(a + 5, b + i, w - 10, 2);
  };
  corta(10, 10, 790, 550, 7); return c;
}
function etiquetaMemoria() {
  const [c, x] = folha(900, 400); x.fillStyle = '#0f2a2f'; x.fillRect(0, 0, 900, 400); x.fillStyle = '#d8ae62'; for (let i = 0; i < 60; i++) if (i < 24 || i > 27) x.fillRect(16 + i * 14.6, 356, 9, 44);
  x.fillStyle = '#f3f4f6'; x.fillRect(210, 40, 480, 270); x.fillStyle = '#1a56c4'; x.fillRect(210, 40, 480, 54);
  escreve(x, 'Memória para ensinar', 450, 79, 32, '#fff', 500, 'center'); escreve(x, 'Professor', 450, 176, 76, '#14161c', 800, 'center', -2); escreve(x, 'universitário', 450, 250, 76, '#14161c', 800, 'center', -2);
  return c;
}
function etiquetaDeck() { // furos do alto-falante dos dois lados do teclado
  const [c, x] = folha(2048, Math.round(2048 * PROF / LARG)), e = 2048 / LARG; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#15161a';
  for (const lado of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 40; j++) { x.beginPath(); x.arc((LARG / 2 + lado * (1.46 + i * .022)) * e, (PROF / 2 - .76 + j * .0225) * e, 3.6, 0, 7); x.fill(); }
  return c;
}
function assinatura() {
  const [c, x] = folha(1280, 800); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
  x.setTransform(1.52, 0, 0, 1.52, 192, 531); // o mesmo desenho da assinatura do topo
  x.fill(new Path2D(document.getElementById('m-sandes').getAttribute('d')));
  return c;
}

/* ---------- luz ---------- */
function estudio(render) {
  const cena = new THREE.Scene(); cena.background = new THREE.Color('#0b0c0f');
  const p = (cor, f, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(f), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); cena.add(m); };
  p('#ffffff', 5.5, 8, 2.6, -1, 7, -2.5); p('#f3f6ff', 1.5, 16, 5, -1.5, 4.4, -8); p('#ffffff', 1.6, 5, 3, -5, 4, -6.5); p('#dfe8ff', 5, 1.3, 7, -8, 2, 1); p('#ff8a4c', 7, 1.6, 6, 8, 2.4, -3); p('#ffffff', .9, 10, 3, 0, 3, 9); p('#2b2e36', 1, 20, 20, 0, -7, 0);
  const pm = new THREE.PMREMGenerator(render), t = pm.fromScene(cena, .025).texture; pm.dispose(); return t;
}

// devolve a página por um instante entre uma peça e outra: montar tudo de uma vez a deixaria presa
const respira = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; setTimeout(() => c.port2.postMessage(0)); });

export async function notebook(lona, { densidade = Math.min(devicePixelRatio || 1, 2), leve = false, telas = [] } = {}) {
  await respira();
  await Promise.race([Promise.all([`800 20px ${LETRA}`, `500 20px ${LETRA}`].map((f) => document.fonts.load(f, 'Aãç'))).catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]);
  const render = new THREE.WebGLRenderer({ canvas: lona, antialias: true, alpha: true, powerPreference: 'high-performance' });
  render.toneMapping = THREE.NeutralToneMapping; render.toneMappingExposure = 1.05; render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap; render.shadowMap.autoUpdate = false; render.setClearColor(0, 0); render.debug.checkShaderErrors = false; // conferir os efeitos faria a página esperar a placa de vídeo
  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .1, 60), tudo = new THREE.Group(); cena.add(tudo); await respira(); cena.environment = estudio(render); await respira();
  const aniso = Math.min(leve ? 4 : 8, render.capabilities.getMaxAnisotropy());
  const cabe = (c) => { // no celular a cena inteira tem uns 600 pontos de largura: etiqueta maior do que 1024 só gasta memória
    const k = leve ? Math.min(1, 1024 / Math.max(c.width, c.height)) : 1; if (k === 1) return c;
    const [m, x] = folha(Math.round(c.width * k), Math.round(c.height * k)); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, m.width, m.height); return m;
  };
  const novas = [], sobe = async () => { while (novas.length) { render.initTexture(novas.shift()); await respira(); } };
  const textura = (d, cor = true) => { const c = cabe(d), t = new THREE.CanvasTexture(c); if (cor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; novas.push(t); return t; };

  /* ---------- materiais, todos com o mesmo raio-x ---------- */
  const uRaio = { value: new THREE.Vector3(0, 0, 0) }, uTempo = { value: 0 }, uTecla = { value: new Float32Array(90) }, uTelaCor = { value: new THREE.Color(0, 0, 0) };
  function material(op, { raio = false, tecla = false, pulso = false, tela = null, parte } = {}) {
    const m = new THREE.MeshPhysicalMaterial({ envMapIntensity: op.metalness > .5 ? 1 : .34, specularIntensity: op.metalness > .5 ? 1 : .28, ...op }), u = { uRaio, uTempo, uTecla, uTelaCor, uApaga: parte.uApaga, ...(tela || {}) };
    m.customProgramCacheKey = () => [raio, tecla, pulso, !!tela].join();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      if (tecla) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tecla; uniform float uTecla[90];').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y -= uTecla[int(tecla + .5)] * .032;');
      if (raio) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vPerto;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPerto = vec4(position, normal.y);');
      if (pulso) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOnde;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOnde = position;');
      if (tela) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTela;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTela = uv;');
      let f = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uRaio, uTelaCor; uniform float uTempo, uApaga; ${raio ? 'varying vec4 vPerto;' : ''} ${pulso ? 'varying vec3 vOnde;' : ''}
${tela ? 'varying vec2 vTela; uniform sampler2D tNome, tA, tB; uniform float uTroca, uEscreve, uFoto, uLuz; uniform vec3 uFundo;' : ''}
float borda = 0.;`);
      if (raio) f = f.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uRaio.z > 2.) { vec2 d = gl_FragCoord.xy - uRaio.xy; float a = atan(d.y, d.x), r = uRaio.z * (1. + .07 * sin(a * 3. + uTempo * 1.3) + .045 * sin(a * 5. - uTempo * 2.1)), q = length(d) - r; if (q < 0.) discard; borda = exp(-q / (uRaio.z * .045 + .8)); }`);
      f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${pulso ? 'totalEmissiveRadiance *= .35 + 1.5 * pow(.5 + .5 * sin(length(vOnde.xz - vec2(0., -.65)) * 11. - uTempo * 3.4), 6.);' : ''}
${tela ? `{ vec2 p = vTela; vec3 c = mix(uFundo * .35, uFundo, smoothstep(1.1, .1, distance(p, vec2(.5, .45))));
  float pena = smoothstep(0., .05, uEscreve * 1.5 - (p.x + (p.y - .5) * .28)); c = mix(c, vec3(1.), texture2D(tNome, p).r * pena);
  vec3 foto = mix(texture2D(tA, p).rgb, texture2D(tB, p).rgb, smoothstep(0., .02, uTroca * 1.25 - p.x - (1. - p.y) * .2));
  c = mix(c, foto, smoothstep(0., .02, uFoto * 1.25 - p.x - (1. - p.y) * .2)); totalEmissiveRadiance = c * uLuz; }` : ''}
${raio ? 'float claro = pow(smoothstep(1.25, -1.05, vPerto.z), 1.7) * (1. - .35 * abs(vPerto.x) / 1.65) * (.35 + .65 * max(vPerto.w, 0.)); totalEmissiveRadiance += uTelaCor * claro * (diffuseColor.rgb * .55 + .035);' : ''}
totalEmissiveRadiance += vec3(1., .3, .07) * borda * 2.6;`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= uApaga;');
      s.fragmentShader = f;
    };
    return m;
  }

  /* ---------- peças, de cima para baixo ---------- */
  // sobe: altura com tudo aberto
  const nomesPartes = [['tampa', 2.0], ['teclas', 1.42], ['deck', .98], ['memoria', .5], ['cpu', .12], ['ventoinhas', -.24], ['placa', -.62], ['bateria', -1.06], ['fundo', -1.5]];
  const P = {}; nomesPartes.forEach(([n, sobe], i) => { const g = new THREE.Group(); g.name = n; tudo.add(g); P[n] = { g, sobe, i, uApaga: { value: 1 }, y: 0, vira: 0 }; });
  await respira();
  const malha = (parte, geo, mat, sombra = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sombra; m.receiveShadow = true; m.renderOrder = nomesPartes.findIndex(([n]) => n === parte); m.matrixAutoUpdate = false; P[parte].g.add(m); return m; };
  const ALU = { color: '#c3c7ce', metalness: 1, roughness: .42, envMapIntensity: 1 };

  // carcaça de baixo
  { const anel = contorno(LARG, PROF, .17); anel.holes.push(contorno(LARG - .08, PROF - .08, .13, 0, 0, THREE.Path));
    const parte = P.fundo; malha('fundo', funde([chapa(contorno(LARG, PROF, .17), .035, .012), chapa(anel, .1, .004, .03)]), material(ALU, { parte }));
    malha('fundo', plana(chapa(contorno(LARG - .09, PROF - .09, .12), .004, 0, .034), 1, 1), material({ color: '#23262d', metalness: .6, roughness: .55 }, { parte }), false);
    const paraf = []; for (const x of [-1.48, 0, 1.48]) for (const z of [-.98, .98]) paraf.push(rolo(.045, .07, x, .035, z, 18)); malha('fundo', funde(paraf), material({ color: '#c9ced6', metalness: 1, roughness: .3 }, { parte })); }
  // O miolo só aparece quando o notebook se abre em peças. Ele é montado depois, com o notebook já na tela, uma peça por vez.
  const helices = [], CPU = [0, -.66], MIOLO = {
    // bateria
    bateria() {
      { const parte = P.bateria, bw = 2.9, bd = .84, cz = .56, cel = []; for (const [meio, larg] of [[-.25, .5], [.125, .25], [.375, .25]]) cel.push(chapa(contorno(bw * larg - .03, bd, .05, meio * bw, cz), .062, .012, .04));
      malha('bateria', plana(funde(cel), bw, bd, 0, cz), material({ map: textura(etiquetaBateria(bw, bd)), roughness: .5, metalness: 0}, { parte }));
      malha('bateria', funde([caixa(.36, .02, .05, 0, .05, .12), caixa(.03, .012, .1, -.1, .055, .08), caixa(.03, .012, .1, .1, .055, .08), caixa(.03, .012, .1, 0, .055, .08)]), material({ color: '#ff6a2b', roughness: .5 }, { parte })); }
    },
    // placa-mãe
    placa() {
      { const parte = P.placa, forma = contorno(PLACA.w, PLACA.d, .05, 0, PLACA.cz); for (const l of [-1, 1]) { const f = new THREE.Path(); f.absarc(l * 1.0, .56, .415, 0, Math.PI * 2, false); forma.holes.push(f); }
      const [cor, luz] = trilhas();
      malha('placa', plana(chapa(forma, .022, .003, .045, 40), PLACA.w, PLACA.d, 0, PLACA.cz), material({ map: textura(cor), emissiveMap: textura(luz), emissive: '#ffffff', emissiveIntensity: 1.2, roughness: .55, metalness: .1 }, { parte, pulso: true }));
      const chips = [], prata = [], ouro = []; semente = 5;
      for (const [w, d, x, z] of [[.17, .17, -.42, -.9], [.13, .13, .43, -.88], [.12, .2, -.45, -.34], [.12, .2, .45, -.34], [.1, .1, -.42, -.62], [.09, .14, .44, -.62], [.16, .07, -.2, -.98], [.14, .06, .18, -.99], [.08, .08, -1.38, -.18], [.1, .06, 1.36, -.17], [.12, .05, -.66, -.13], [.12, .05, .66, -.13]]) chips.push(chapa(contorno(w, d, .01, x, z), .034, .005, .066, 2));
      for (let i = 0; i < 150; i++) { const x = (acaso() - .5) * 1.12, z = -1.02 + acaso() * .9; if (Math.abs(x) < .3 && z > -.9 && z < -.12) continue; (i % 3 ? prata : ouro).push(caixa(.022, .016, .012, x, .066, z)); }
      for (let i = 0; i < 16; i++) prata.push(rolo(.022, .04, (i % 8 - 3.5) * .065, .066, i < 8 ? -.945 : -.9, 12));
      malha('placa', funde(chips), material({ color: '#0c0d10', roughness: .42, clearcoat: .3 }, { parte })); malha('placa', funde(prata), material({ color: '#cfd4db', metalness: 1, roughness: .28 }, { parte })); malha('placa', funde(ouro), material({ color: '#b98240', metalness: .7, roughness: .4 }, { parte }));
      malha('placa', funde([[-1.56, -.86], [-1.56, -.62], [1.56, -.86], [1.56, -.62], [1.56, -.34]].map(([x, z]) => chapa(contorno(.14, .17, .02, x, z), .06, .008, .045, 3))), material({ color: '#d5dae1', metalness: 1, roughness: .25 }, { parte })); }
    },
    // processador
    cpu() {
      { const parte = P.cpu; malha('cpu', plana(chapa(contorno(.5, .42, .015, ...CPU), .022, .003, .068), .5, .42, ...CPU), material({ map: textura(etiquetaChip()), roughness: .5 }, { parte }));
      malha('cpu', plana(chapa(contorno(.27, .19, .006, ...CPU), .02, .003, .09), .27, .19, ...CPU), material({ map: textura(silicio()), metalness: .55, roughness: .3, iridescence: .55, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 380, envMapIntensity: .8 }, { parte })); }
    },
    // memória
    memoria() {
      { const parte = P.memoria, cz = -.27; malha('memoria', plana(chapa(contorno(.72, .32, .01, 0, cz), .016, .002, .085), .72, .32, 0, cz), material({ map: textura(etiquetaMemoria()), roughness: .5 }, { parte }));
      malha('memoria', funde([-.275, .275].map((x) => chapa(contorno(.11, .2, .008, x, cz - .02), .026, .004, .1, 2))), material({ color: '#0c0d10', roughness: .4 }, { parte })); }
    },
    // ventoinhas e tubos de cobre
    ventoinhas() {
      { const parte = P.ventoinhas, preto = material({ color: '#1b1d22', roughness: .5, metalness: .3 }, { parte }), cobre = material({ color: '#d98a5a', metalness: 1, roughness: .24 }, { parte });
      for (const l of [-1, 1]) {
        const aro = new THREE.Shape(); aro.absarc(l * 1.0, .56, .405, 0, Math.PI * 2, false); const f = new THREE.Path(); f.absarc(l * 1.0, .56, .345, 0, Math.PI * 2, false); aro.holes.push(f); malha('ventoinhas', chapa(aro, .072, .006, .042, 40), preto);
        const h = new THREE.Group(); h.position.set(l * 1.0, 0, -.56); const pas = [];
        for (let i = 0; i < 29; i++) { const p = new THREE.BoxGeometry(.2, .05, .009, 4, 1, 1), q = p.attributes.position; for (let k = 0; k < q.count; k++) { const u = (q.getX(k) + .1) / .2; q.setZ(k, q.getZ(k) + u * u * .075); } p.computeVertexNormals(); p.translate(.225, .078, 0); p.rotateY(i / 29 * Math.PI * 2); pas.push(p); }
        const m = new THREE.Mesh(funde(pas), material({ color: '#3a3e47', roughness: .42, metalness: .35 }, { parte })), cubo = new THREE.Mesh(funde([rolo(.13, .06, 0, .048, 0, 40)]), preto), laranja = new THREE.Mesh(rolo(.075, .004, 0, .108, 0, 36), material({ color: '#ff6a2b', roughness: .4 }, { parte }));
        for (const k of [m, cubo, laranja]) { k.castShadow = k.receiveShadow = true; k.matrixAutoUpdate = false; h.add(k); } P.ventoinhas.g.add(h); helices.push(h);
      }
      for (const dz of [-.035, .035]) { const curva = new THREE.CatmullRomCurve3([[-1.32, .125, -.98 + dz], [-.8, .125, -.985 + dz], [-.4, .125, -.86 + dz], [-.12, .125, -.68 + dz], [.12, .125, -.68 + dz], [.4, .125, -.86 + dz], [.8, .125, -.985 + dz], [1.32, .125, -.98 + dz]].map((p) => new THREE.Vector3(...p))); const t = new THREE.TubeGeometry(curva, 90, .031, 12); t.scale(1, .55, 1); t.translate(0, .062, 0); malha('ventoinhas', t, cobre); }
      malha('ventoinhas', funde([chapa(contorno(.4, .3, .02, ...CPU), .016, .004, .112)]), cobre);
      const aletas = []; for (const l of [-1, 1]) for (let i = 0; i < 26; i++) aletas.push(caixa(.006, .075, .1, l * (.72 + i * .024), .04, -1.045)); malha('ventoinhas', funde(aletas), cobre); }
    },
  };
  await respira();
  // tampo com o teclado
  { const parte = P.deck, forma = contorno(LARG, PROF, .17); forma.holes.push(contorno(TEC.w + .05, TEC.d + .05, .035, 0, TEC.z0 + TEC.d / 2, THREE.Path), contorno(1.2, .7, .05, 0, .68, THREE.Path));
    malha('deck', plana(chapa(forma, .034, .01, .13, 12), LARG, PROF), material({ ...ALU, map: textura(etiquetaDeck()) }, { parte, raio: true }), false);
    malha('deck', chapa(contorno(1.185, .685, .045, 0, .68), .028, .006, .132), material({ ...ALU, roughness: .3, color: '#9ea2ab' }, { parte, raio: true }), false);
    malha('deck', chapa(contorno(TEC.w + .06, TEC.d + .06, .035, 0, TEC.z0 + TEC.d / 2), .008, 0, .126), material({ color: '#0a0b0d', roughness: .8, emissive: '#ffb27a', emissiveIntensity: .012 }, { parte, raio: true }), false); }
  await respira();
  const kb = teclado(); await respira();
  malha('teclas', kb.geo.translate(0, .138, 0), material({ color: '#1c1e24', roughness: .55, metalness: .05, emissive: '#ffffff', emissiveMap: textura(kb.tinta), emissiveIntensity: .95 }, { parte: P.teclas, raio: true, tecla: true }), false);

  await respira();
  // tampa com a tela
  const tela = { tNome: { value: null }, tA: { value: null }, tB: { value: null }, uTroca: { value: 0 }, uEscreve: { value: 0 }, uFoto: { value: 0 }, uLuz: { value: 0 }, uFundo: { value: new THREE.Color('#ff6a2b') } };
  { const parte = P.tampa, h = 2.13, pinta = (g, z) => g.rotateX(Math.PI / 2).translate(0, h / 2, z);
    malha('tampa', pinta(chapa(contorno(LARG, h, .15), .046, .012), -.046), material(ALU, { parte }));
    malha('tampa', pinta(chapa(contorno(LARG - .05, h - .05, .13), .006, .002), 0), material({ color: '#050506', roughness: .14, clearcoat: 1, clearcoatRoughness: .05 }, { parte }), false);
    const vidro = new THREE.PlaneGeometry(3.1, 1.9375); vidro.translate(0, h / 2 + .02, .0075); tela.tNome.value = textura(assinatura(), false); tela.tA.value = tela.tB.value = tela.tNome.value;
    malha('tampa', vidro, material({ color: '#000000', roughness: .13, metalness: 0, envMapIntensity: .3 }, { parte, tela }), false);
    malha('tampa', new THREE.CylinderGeometry(.045, .045, 2.5, 20).rotateZ(Math.PI / 2).translate(0, .01, -.02), material({ color: '#2a2d34', roughness: .4, metalness: .8 }, { parte })); }

  /* ---------- luzes ---------- */
  const chave = new THREE.SpotLight('#fff4ea', 330, 0, .42, .8); chave.position.set(-2.6, 11, 4.2); chave.castShadow = true; chave.shadow.mapSize.setScalar(leve ? 1024 : 2048); chave.shadow.bias = -.0004; chave.shadow.normalBias = .02; chave.shadow.radius = 5; chave.shadow.camera.near = 4; chave.shadow.camera.far = 18; cena.add(chave, chave.target);
  const contra = new THREE.DirectionalLight('#ff8848', 1.2); contra.position.set(6, 3.5, -6); cena.add(contra);
  const daTela = uTelaCor.value;
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.ShadowMaterial({ color: '#000000', opacity: .3 })); chao.rotation.x = -Math.PI / 2; chao.position.y = -.004; chao.receiveShadow = true; chao.renderOrder = 20; cena.add(chao);

  /* ---------- telas dos projetos ---------- */
  const fotos = []; const corDaLuz = new THREE.Color('#ff6a2b');
  async function carregaTelas() {
    for (const t of telas) { const i = new Image(); i.src = t.src; try { await i.decode(); } catch { continue; } const x = new THREE.Texture(i); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = aniso; x.needsUpdate = true; render.initTexture(x); fotos.push({ x, cor: new THREE.Color(t.cor) }); if (fotos.length === 1) { tela.tA.value = tela.tB.value = x; } await new Promise((ok) => setTimeout(ok, 120)); }
  }

  /* ---------- estado ---------- */
  let abre = 0, abreAlvo = 0, solta = 0, passoAtual = 0, foto = 0, vezFoto = 0, tFoto = 0, trocando = -1, raioAlvo = 0, raio = 0, fecha = 0, tempo = 0, vao = 1;
  const olho = { az: .3, el: .36, d: 9, x: 0, y: .6, z: 0, tx: .5, ty: .5 }, alvo = { ...olho }, mouse = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0, qx: 0, qy: 0 };
  const v = new THREE.Vector3(), DENTRO = ['memoria', 'cpu', 'ventoinhas', 'placa', 'bateria'], prontas = new Set(); let aquece = '';
  let medida = '', ultimo = '', sombraDe = '', vistaDe = '';
  function tamanho() { // mudar o tamanho apaga a tela: só quando mudou mesmo, e desenhando de novo na hora
    const m = [lona.clientWidth, lona.clientHeight, densidade].join(); if (m === medida) return; const primeira = !medida; medida = m;
    render.setPixelRatio(densidade); render.setSize(lona.clientWidth, lona.clientHeight, false); camera.aspect = lona.clientWidth / lona.clientHeight;
    if (!primeira) { uRaio.value.z = 0; camerar(-1e-9); render.render(cena, camera); }
  }

  function arruma() {
    const e = suave(solta);
    for (const [n, p] of Object.entries(P)) {
      const d = p.i - passoAtual, ativa = Math.max(0, 1 - Math.abs(d)), longe = d < 0 ? Math.min(1, -d) * 1.7 * vao : -Math.min(1, d) * 1.05 * vao;
      p.g.position.y = (p.sobe + longe * (passoAtual >= 0 ? 1 : 0)) * e;
      p.g.rotation.x = n === 'tampa' ? 0 : ativa * e * .16;
      p.uApaga.value = mistura(1, mistura(.2, 1, ativa), e * suave(preso(solta * 2 - 1)) * preso(passoAtual + 1));
    }
    // a tampa abre como tampa e, na hora de desmontar, deita para ficar paralela às outras peças
    const aberta = mistura(Math.PI / 2, -.3, suave(preso(abre))), t = P.tampa.g;
    t.rotation.x = mistura(aberta, -Math.PI / 2 + .62 * Math.max(0, 1 - Math.abs(passoAtual)), e);
    t.position.z = mistura(-1.1, 1.06 - .5 * Math.max(0, 1 - Math.abs(passoAtual)), e); t.position.y += .165;
    chao.material.opacity = .3 * (1 - preso(solta * 3)); chao.visible = solta < .33;
    // fechado e sem raio-x, o miolo não aparece: não gasta a placa de vídeo com ele
    const miolo = solta > .002 || raio > 1; for (const n of DENTRO) P[n].g.visible = prontas.has(n) && (miolo || n === aquece);
  }
  function camerar(dt) { // -1 vai direto ao destino; quase zero só refaz o quadro
    const f = dt === -1 ? 1 : 1 - Math.exp(-dt * 5.5); for (const k in olho) olho[k] += (alvo[k] - olho[k]) * f;
    mouse.sx += (mouse.x - mouse.sx) * (dt === -1 ? 1 : 1 - Math.exp(-dt * 4)); mouse.sy += (mouse.y - mouse.sy) * (dt === -1 ? 1 : 1 - Math.exp(-dt * 4));
    const az = olho.az + mouse.sx * .16, el = olho.el - mouse.sy * .07, L = lona.clientWidth, A = lona.clientHeight;
    camera.position.set(olho.x + Math.sin(az) * Math.cos(el) * olho.d, olho.y + Math.sin(el) * olho.d, olho.z + Math.cos(az) * Math.cos(el) * olho.d); camera.lookAt(olho.x, olho.y, olho.z);
    camera.setViewOffset(L, A, -(olho.tx - .5) * L, -(olho.ty - .5) * A, L, A);
  }
  const teclaDesce = new Float32Array(90); let digita = 0, par = 0, meia = false;
  function aperta(nome) { const i = kb.nomes[nome.toLowerCase()]; if (i !== undefined) { teclaDesce[i] = 1; digita = 2; } }

  function passo(dt) {
    tempo += dt; uTempo.value = tempo;
    abre += (abreAlvo - abre) * (1 - Math.exp(-dt * 3.2));
    const vai = tela.uLuz; vai.value += ((abre > .25 && fecha < .5 ? 1 : 0) - vai.value) * (1 - Math.exp(-dt * 5));
    helices.forEach((h, i) => { h.rotation.y += dt * (i ? -7 : 7); });
    if (digita > 0) { // só faz a conta das teclas enquanto alguma se mexe
      digita -= dt; const cai = Math.exp(-dt * 7), segue = Math.min(1, dt * 26);
      for (let i = 0; i < 90; i++) { teclaDesce[i] *= cai; uTecla.value[i] = digita > 0 ? uTecla.value[i] + (Math.min(1, teclaDesce[i] * 1.4) - uTecla.value[i]) * segue : 0; }
    }
    // a tela troca sozinha entre os sites
    if (foto > 0 && fotos.length > 1) {
      if (trocando >= 0) { trocando = Math.min(1, trocando + dt / .9); tela.uTroca.value = mistura(0, 1, suave(trocando)); if (trocando === 1) { tela.tA.value = tela.tB.value; tela.uTroca.value = 0; trocando = -1; } }
      else if ((tFoto += dt) > 2.8 && tela.uFoto.value > .98) { tFoto = 0; vezFoto = (vezFoto + 1) % fotos.length; tela.tB.value = fotos[vezFoto].x; trocando = 0; }
    }
    if (foto > 0 && fotos.length) tela.uFoto.value += (1 - tela.uFoto.value) * Math.min(1, dt * 1.6), corDaLuz.lerp(fotos[vezFoto].cor, Math.min(1, dt * 2.5));
    if (tela.uFoto.value > .985) tela.uFoto.value = 1;
    daTela.copy(corDaLuz).multiplyScalar(vai.value * (1 - preso(solta * 2)) * preso(abre * 1.6 - .6));
    mouse.qx += (mouse.px - mouse.qx) * (1 - Math.exp(-dt * 11)); mouse.qy += (mouse.py - mouse.qy) * (1 - Math.exp(-dt * 11));
    raio += (raioAlvo * (1 - preso(solta * 4)) - raio) * (1 - Math.exp(-dt * 7)); uRaio.value.set(mouse.qx * densidade, (lona.clientHeight - mouse.qy) * densidade, raio * densidade);
    arruma(); camerar(dt);
    // a sombra só é refeita quando alguma peça se mexe, e o quadro só é refeito quando algo mudou
    const peca = [solta, passoAtual, vao, abre].map((n) => n.toFixed(4)).join(), miolo = DENTRO.map((n) => +P[n].g.visible).join(''), solto = solta > .002 || raio > .5;
    const vista = peca + Object.values(olho).map((n) => n.toFixed(4)).join() + mouse.sx.toFixed(4) + mouse.sy.toFixed(4), sinal = solto ? '' : [vista, vai.value.toFixed(3), tela.uFoto.value.toFixed(4), tela.uTroca.value.toFixed(4), tela.uEscreve.value.toFixed(4), vezFoto, corDaLuz.getHex(), digita > 0 ? tempo : 0, medida].join();
    if (peca + miolo !== sombraDe) { sombraDe = peca + miolo; render.shadowMap.needsUpdate = true; }
    if (sinal && sinal === ultimo) return false;
    // metade dos quadros: sempre, no aparelho que não dá conta; ou enquanto a pessoa lê e só as ventoinhas giram (esquenta menos e poupa bateria)
    if (leve && (meia || solto && vista === vistaDe) && (par ^= 1)) return false; vistaDe = vista;
    ultimo = sinal; render.render(cena, camera); return true;
  }

  // primeira pintura: a placa de vídeo prepara os efeitos por conta própria, e a página segue livre enquanto isso
  await sobe(); tamanho(); arruma(); camerar(-1); await render.compileAsync(cena, camera);
  render.shadowMap.needsUpdate = true; render.render(cena, camera);
  (async () => {
    for (const n of ['placa', 'cpu', 'ventoinhas', 'bateria', 'memoria']) {
      P[n].g.visible = false; MIOLO[n](); await respira(); await sobe(); await render.compileAsync(P[n].g, camera, cena);
      prontas.add(n); aquece = n; ultimo = ''; await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); // desenhada uma vez já dentro do notebook fechado, a peça não engasga ao sair
    }
    aquece = ''; await carregaTelas();
  })().catch(() => {});
  return {
    passo, aperta, tamanho,
    abre(a) { abreAlvo = a; }, escreve(e) { tela.uEscreve.value = e; }, mostraFotos() { foto = 1; },
    desmonta(s, i, v = 1) { solta = s; passoAtual = i; vao = v; }, fecha(f) { fecha = f; },
    camera(c, ja) { Object.assign(alvo, c); if (ja) camerar(-1); },
    olha(x, y) { mouse.x = x; mouse.y = y; },
    raioX(x, y, r, ja) { mouse.px = x; mouse.py = y; if (ja || raio < 3) { mouse.qx = x; mouse.qy = y; } raioAlvo = r; }, semRaio() { raioAlvo = 0; },
    densidade(d) { densidade = d; tamanho(); }, metade() { meia = true; },
    naTela(nome, x, y, z) { P[nome].g.updateWorldMatrix(true, false); v.set(x, y, z).applyMatrix4(P[nome].g.matrixWorld).project(camera); return [(v.x + 1) / 2 * lona.clientWidth, (1 - v.y) / 2 * lona.clientHeight]; },
    altura: (n) => P[n].g.position.y, pronto(s) { abre = abreAlvo = 1; tela.uEscreve.value = 1; tela.uLuz.value = 1; },
    P,
  };
}
