import { notebook } from './notebook.js';

const $ = (s) => document.querySelector(s);
let calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const preso = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v) => v * v * (3 - 2 * v);

/* ---------- Os aplicativos abertos em camadas ---------- */
const obra = $('.obra'), pilha = $('.pilha'), fichas = [...document.querySelectorAll('.app-ficha')], placas = [...document.querySelectorAll('.placa')].reverse();
const secao = $('.abertura'), lona = $('#palco');
let app = 0, quer = 0, dobra = 1, dobrando = false, aberto = 0, aberta = -1; // app: o que está no celular; quer: o que foi pedido; dobra: 0 fechado, 1 aberto
let t = 0, visivel = true; // t: quantas telas já rolaram dentro da abertura
function rola() {
  const vh = innerHeight, a = secao.getBoundingClientRect(), o = obra.getBoundingClientRect();
  t = Math.max(0, -a.top / vh); visivel = a.bottom > 0;
  if (calmo) return;
  const p = preso(-o.top / Math.max(1, o.height - vh)); aberto = suave(preso(p / .32));
  const abre = aberto * suave(dobra); if (abre !== aberta) {
    aberta = abre; pilha.style.setProperty('--abre', abre.toFixed(4)); pilha.classList.toggle('mexendo', abre > 0 && abre < 1);
    pilha.style.setProperty('--grossura', abre.toFixed(1)); // a borda grossa muda em degraus: repintar as cinco placas a cada quadro pesa
  }
  const ativo = p < .2 ? 0 : Math.min(4, Math.floor((p - .2) / .16));
  for (const f of fichas) f.querySelectorAll('.camadas li').forEach((e, i) => e.classList.toggle('ativo', i === ativo));
  placas.forEach((e, i) => e.classList.toggle('ativa', i === ativo && p > .2));
}
// Botões: o celular se fecha, troca de aplicativo e abre de novo no mesmo ponto da rolagem
const veste = () => { app = quer; obra.dataset.app = fichas[app].dataset.app; };
const botoes = fichas.map((f, k) => {
  const b = document.createElement('button'); b.type = 'button';
  b.append(Object.assign(new Image(40, 40), { src: `img/icone-${f.dataset.app}.webp`, alt: '' }), f.querySelector('h3').textContent); b.setAttribute('aria-label', f.querySelector('h3').textContent);
  b.addEventListener('click', () => {
    quer = k; mostra(); if (calmo || (aberto < .04 && !dobrando)) return veste();
    if (!dobrando) { dobrando = true; antes = performance.now(); requestAnimationFrame(fecha); }
  });
  return b;
});
let antes = 0;
function fecha(agora) {
  const s = Math.max(0, Math.min(40, agora - antes)); antes = agora;
  if (quer !== app) { dobra -= s / 260; if (dobra <= 0) { dobra = 0; veste(); } } else dobra = Math.min(1, dobra + s / 460);
  rola(); if (quer !== app || dobra < 1) requestAnimationFrame(fecha); else dobrando = false;
}
function mostra() { fichas.forEach((f, i) => f.classList.toggle('atual', i === quer)); botoes.forEach((b, i) => b.setAttribute('aria-pressed', i === quer)); }
{ const g = document.createElement('div'); g.className = 'apps'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Escolha o aplicativo'); g.append(...botoes); $('.fala').prepend(g); mostra(); }
addEventListener('scroll', rola, { passive: true });
rola();

/* ---------- O notebook ---------- */
letras.finally(() => document.documentElement.classList.add('assina'));
const telas = [['barco', '#ffb52e'], ['cupom', '#ffcf1a'], ['brothers', '#f27ab8'], ['millenna', '#9a6bd8']].map(([n, cor]) => ({ src: `img/${innerWidth <= 760 ? 'p/' : ''}${n}.webp`, cor }));
// Celular e tablet recebem uma versão mais leve do 3D. (O tamanho da tela não serve de pista: alguns navegadores o escondem.)
const leve = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600, cheia = Math.min(devicePixelRatio || 1, leve ? 1.5 : 2);
if (leve) document.documentElement.classList.add('leve');
const nb = await letras.then(() => notebook(lona, { leve, densidade: cheia, telas })).catch((e) => { // sem 3D: a página parada, com a foto do notebook no lugar
  calmo = true; pilha.style.removeProperty('--abre'); document.documentElement.classList.add('sem-3d');
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'parado.css' })); throw e;
});

// Roteiro da rolagem, em telas: desmonta, mostra uma peça de cada vez, monta de novo e entrega para a próxima seção
const PECAS = [...document.querySelectorAll('.pecas li')], ORDEM = { tampa: 0, teclas: 1, memoria: 3, cpu: 4, ventoinhas: 5, placa: 6, bateria: 7 };
const INICIO = 1.5, CADA = .7, FIM = INICIO + PECAS.length * CADA;
// De onde a câmera olha cada peça: giro, altura, distância, centro e o ponto de onde sai a linha
const VISTA = {
  tampa: { az: -.34, el: .52, d: 10.4, y: .42, z: -.3, ponto: [-1.5, 1.2, .01] },
  teclas: { az: .42, el: .74, d: 8.4, y: 0, z: -.3, ponto: [-1.4, .19, -.3] },
  memoria: { az: -.3, el: .8, d: 3.5, y: .08, z: -.27, ponto: [-.36, .1, -.27] },
  cpu: { az: .34, el: .82, d: 2.75, y: .08, z: -.66, ponto: [-.25, .09, -.66] },
  ventoinhas: { az: -.46, el: .72, d: 8, y: .06, z: -.6, ponto: [-1.38, .1, -.7] },
  placa: { az: .3, el: .88, d: 8.8, y: .05, z: -.55, ponto: [-1.46, .06, -.57] },
  bateria: { az: -.22, el: .84, d: 8.2, y: .05, z: .5, ponto: [-1.44, .1, .25] },
};
const lua = document.querySelector('.lua'), gigante = document.querySelector('.gigante'), postos = {};
function poe(nome, v) { if (postos[nome] === v) return; postos[nome] = v; (nome === '--nome' ? gigante : secao).style.setProperty(nome, v); if (nome === '--nome') gigante.style.visibility = +v ? 'visible' : 'hidden'; }
let retrato = false, baixo = false, vao = { meio: .7, d: 20 }; // vao: em pé, o espaço livre embaixo do texto
const abertura = () => retrato ? { az: .32, el: .42, d: vao.d, x: 0, y: .6, z: 0, tx: .5, ty: vao.meio } : baixo ? { az: .34, el: .36, d: 12.4, x: 0, y: .6, z: 0, tx: .76, ty: .6 } : { az: .36, el: .36, d: 10.3 * Math.max(1, 1.62 * innerHeight / innerWidth), x: 0, y: .72, z: 0, tx: .715, ty: .56 };
const espalhado = () => ({ az: .62, el: .4, d: retrato ? 17 : 13, x: 0, y: .3, z: 0, tx: .5, ty: retrato ? .44 : .5 });
function enquadra() {
  const L = innerWidth, A = lona.clientHeight; retrato = L < A; baixo = !retrato && A < 520; nb.tamanho();
  if (retrato) { const cima = $('.intro').getBoundingClientRect().bottom - lona.getBoundingClientRect().top + 6, livre = Math.max(170, A - cima - 18), d = Math.max(9.6 * A / L, 8 * A / livre); vao = { meio: (cima + livre / 2) / A + .95 / d, d }; }
}
enquadra(); letras.then(() => document.fonts.ready).then(() => { enquadra(); if (calmo) parado(); });

const linha = $('.linha'), risco = linha.querySelector('path'), ponta = linha.querySelector('circle');
let ativa = -2;
function roteiro() {
  const solta = suave(preso((t - .12) / .8)) * (1 - suave(preso((t - FIM - .05) / .55))), fim = preso((t - FIM - .3) / .5);
  const bruto = (t - INICIO) / CADA, dentro = t > INICIO - .12 && t < FIM + .02, i = preso(Math.floor(bruto), 0, PECAS.length - 1);
  // entre uma peça e outra a passagem é curta; em cada peça a cena descansa
  const onde = (k) => ORDEM[PECAS[k].dataset.peca], f = preso(bruto - i), prox = Math.min(PECAS.length - 1, i + 1), indice = onde(i) + (onde(prox) - onde(i)) * suave(preso((f - .74) / .26));
  const entra = suave(preso((t - INICIO + .3) / .3)); // antes da primeira peça, tudo aberto e aceso
  nb.desmonta(solta, t < INICIO - .3 ? -1 : -1 + (indice + 1) * entra, retrato ? 1.95 : 1.55);
  nb.fecha(fim); nb.abre(t > FIM + .1 ? 0 : 1);
  poe('--sai', preso((t - .06) / .4).toFixed(3)); poe('--fim', suave(fim).toFixed(3)); document.documentElement.classList.toggle('chao-claro', fim > .5); secao.classList.toggle('foi', t > .46);
  poe('--nome', (suave(preso((t - .34) / .4)) * (1 - suave(preso((t - INICIO + .42) / .3)))).toFixed(3));
  const agora = dentro ? (f > .86 && i < PECAS.length - 1 ? i + 1 : i) : -1;
  if (agora !== ativa) { ativa = agora; PECAS.forEach((e, k) => e.classList.toggle('ativa', k === ativa)); }
  if (ativa >= 0) {
    const nome = PECAS[ativa].dataset.peca, c = VISTA[nome], alt = nb.altura(nome);
    nb.camera({ az: c.az, el: c.el, d: c.d * (retrato ? Math.max(1, .86 / (innerWidth / lona.clientHeight)) * 1.02 : baixo ? 1.1 : Math.max(1, 1.6 / (innerWidth / lona.clientHeight))), x: 0, y: alt + c.y, z: c.z, tx: retrato ? .5 : .7, ty: retrato ? .36 : .5 });
  } else if (t > FIM) nb.camera({ ...abertura(), az: 0, el: .5, y: .2 + fim * (retrato ? 3.2 : 1.1), tx: .5, ty: .5 });
  else if (t > .14) nb.camera(espalhado()); else nb.camera(abertura());
  // a linha liga o texto à peça, como em desenho técnico
  let mostra = ativa >= 0 && !retrato && f > .12 && f < .8;
  if (ativa >= 0 && !retrato) {
    const nome = PECAS[ativa].dataset.peca, [x, y] = nb.naTela(nome, ...VISTA[nome].ponto), h = PECAS[ativa].querySelector('h2'), r = h.getBoundingClientRect(), c = lona.getBoundingClientRect();
    const x0 = r.left - c.left + larguraDoTexto(h) + 18, y0 = r.top - c.top + r.height / 2;
    risco.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)}H${Math.max(x0 + 10, x - Math.abs(y - y0) * .6).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`); ponta.setAttribute('cx', x.toFixed(1)); ponta.setAttribute('cy', y.toFixed(1)); mostra &&= x > x0 + 40;
  }
  linha.classList.toggle('ativa', mostra);
}
const larguras = new WeakMap();
function larguraDoTexto(h) { if (!larguras.has(h)) { const r = document.createRange(); r.selectNodeContents(h); larguras.set(h, r.getBoundingClientRect().width); } return larguras.get(h); }
addEventListener('resize', () => { enquadra(); PECAS.forEach((e) => larguras.delete(e.querySelector('h2'))); if (calmo) parado(); });

/* ---------- Raio-x: o ponteiro abre a carcaça ---------- */
let mexeu = false, tempo = 0, anterior = 0, lentos = 0, contados = 0, nivel = 0; const espera = leve ? 30 : 60;
const DEGRAUS = leve ? [() => nb.metade(), () => nb.densidade(cheia * .8), () => nb.densidade(cheia * .66)] : [() => nb.densidade(cheia * .8), () => nb.densidade(cheia * .62)];
const raio = () => Math.min(lona.clientWidth, lona.clientHeight) * (retrato ? .17 : .14);
function ponteiro(e) {
  const c = lona.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top; mexeu = true;
  lua.style.setProperty('--mx', (x / c.width * 2 - 1).toFixed(3)); lua.style.setProperty('--my', (y / c.height * 2 - 1).toFixed(3));
  nb.olha(x / c.width * 2 - 1, y / c.height * 2 - 1);
  if (e.target === lona && t < .3) nb.raioX(x, y, raio()); else nb.semRaio();
}
if (!calmo) {
  secao.addEventListener('pointermove', ponteiro); secao.addEventListener('pointerdown', ponteiro);
  for (const s of ['pointerleave', 'pointercancel']) secao.addEventListener(s, () => nb.semRaio());
  secao.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') nb.semRaio(); });
  addEventListener('keydown', (e) => { if (t < 3) nb.aperta(e.key === ' ' ? ' ' : e.key === 'Control' ? 'ctrl' : e.key.replace('Arrow', '').replace('Escape', 'esc')); });
}

// Chegada: abre a tampa, digita o nome, assina a tela, mostra o raio-x uma vez e deixa os sites passando
const DIGITA = [...'melky sandes'];
let letra = 0;
function chegada() {
  if (tempo > .25) nb.abre(1);
  nb.escreve(suave(preso((tempo - 1.35) / 1.7)));
  if (letra < DIGITA.length && tempo > 1.3 + letra * .13) nb.aperta(DIGITA[letra++]);
  if (tempo > 3.7) nb.mostraFotos();
  if (!mexeu && t < .1 && tempo > 4.4 && tempo < 7.6) {
    const v = suave(preso((tempo - 4.4) / 3)), a = nb.naTela('placa', -1.25, .1, -.6), b = nb.naTela('placa', 1.2, .1, -.45);
    nb.raioX(a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v, tempo < 7.2 ? raio() : 0, tempo < 4.46);
  } else if (!mexeu && tempo > 7.6 && tempo < 7.8) nb.semRaio();
}
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min(.1, (agora - anterior) / 1000 || 0); anterior = agora;
  if (!visivel || document.hidden) return;
  tempo += dt; chegada(); roteiro(); const pintou = nb.passo(dt);
  if ((pintou || leve && nivel) && dt < .1 && ++contados > 40) { // aparelho lento: alivia um degrau por vez, sem mudar o desenho
    if (dt > .026) lentos++;
    if (contados > 40 + espera) { if (lentos > espera * (leve && !nivel ? .2 : .5)) DEGRAUS[nivel++]?.(); contados = 41; lentos = 0; }
  }
}
function parado() { nb.pronto(); nb.camera(abertura(), true); let n = 0; const f = () => { nb.passo(.03); if (++n < 80) requestAnimationFrame(f); }; f(); }
if (calmo) parado(); else { nb.camera({ ...abertura(), az: -.25, el: .5, d: abertura().d * 1.12 }, true); requestAnimationFrame(quadro); }
