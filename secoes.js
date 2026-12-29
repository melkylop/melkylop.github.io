// As seções novas: menu, sobre, serviços, placas dos sites e contato. Nada aqui depende do 3D do notebook.
const $ = (s, de = document) => de.querySelector(s), $$ = (s, de = document) => [...de.querySelectorAll(s)];
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const preso = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- Menu ---------- */
const menu = $('.menu'), botao = $('.abre-menu');
botao.addEventListener('click', () => menu.showModal());
menu.addEventListener('click', (e) => { if (e.target.closest('a, .fecha-menu')) menu.close(); });
/* ---------- Links da própria página: confere a chegada ---------- */
// Quem clica enquanto as letras ainda chegam pararia no lugar errado, porque os textos mudam de altura no caminho.
const recrutar = $('.recrutar'), direto = $$('.vaga').some((v) => '#' + v.id === location.hash); // direto: o link aberto já aponta para uma vaga
let destino = null, limite = 0, antes = -1, proxima = 0, pronta = false;
Promise.all([window.letras, new Promise((ok) => (document.readyState === 'complete' ? ok() : addEventListener('load', ok, { once: true })))])
  .then(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))).then(() => document.fonts.ready).then(() => { pronta = true; }); // a lista de letras chega antes dos arquivos delas
function confere() {
  if (!destino || performance.now() > limite) { destino = null; return; }
  const falta = Math.min(destino.getBoundingClientRect().top, document.documentElement.scrollHeight - innerHeight - scrollY), quieta = scrollY === antes; antes = scrollY;
  if (quieta && Math.abs(falta) > 2) destino.scrollIntoView(destino === recrutar && direto ? { behavior: 'instant' } : undefined); else if (quieta && pronta) { destino = null; return; }
  proxima = setTimeout(confere, 180);
}
function rumo(ancora) { destino = ancora.length > 1 ? document.getElementById(ancora.slice(1)) : null; limite = performance.now() + 7000; antes = -1; clearTimeout(proxima); if (destino) proxima = setTimeout(confere, 180); }
for (const t of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(t, () => { destino = null; }, { passive: true, capture: true }); // a pessoa assumiu a rolagem
for (const a of $$('a[href^="#"]')) a.addEventListener('click', () => rumo(a.hash));
if (performance.getEntriesByType('navigation')[0]?.type === 'navigate') rumo(location.hash); // clicou antes de este arquivo chegar, ou abriu um link direto

const tons = $$('[data-tom]');
// As posições são medidas uma vez e guardadas: medir a cada quadro deixaria a rolagem pesada.
const lugar = new Map(), onde = (e) => lugar.get(e) || { y: 0, a: 0 };
function mede() { for (const e of [...tons, $('.acende')]) { const r = e.getBoundingClientRect(); lugar.set(e, { y: r.top + scrollY, a: r.height }); } }
let tomAtual = '';
function noTopo() { // o botão troca de cor conforme a seção que está embaixo dele
  const y = scrollY + 42, s = tons.find((e) => { const l = onde(e); return l.y <= y && l.y + l.a > y; }), t = s ? s.dataset.tom : 'abertura';
  if (t === tomAtual) return; tomAtual = t; botao.dataset.tom = t; document.documentElement.classList.toggle('fora', !!s);
}

/* ---------- Inclinação que segue o mouse, com amortecimento ---------- */
const molas = new Set(); let rodando = false;
function anda() {
  for (const m of molas) {
    m.x += (m.ax - m.x) * .12; m.y += (m.ay - m.y) * .12; m.e.style.setProperty('--rx', m.y.toFixed(2)); m.e.style.setProperty('--ry', m.x.toFixed(2));
    if (Math.abs(m.ax - m.x) + Math.abs(m.ay - m.y) < .02) molas.delete(m);
  }
  if (molas.size) requestAnimationFrame(anda); else rodando = false;
}
function inclina(area, e, forcaX, forcaY = forcaX) {
  if (!mouse || calmo) return; const m = { e, x: 0, y: 0, ax: 0, ay: 0 };
  const vai = (x, y) => { m.ax = x; m.ay = y; molas.add(m); if (!rodando) { rodando = true; requestAnimationFrame(anda); } };
  area.addEventListener('pointermove', (ev) => { const r = area.getBoundingClientRect(); vai(((ev.clientX - r.left) / r.width - .5) * 2 * forcaX, -((ev.clientY - r.top) / r.height - .5) * 2 * forcaY); });
  area.addEventListener('pointerleave', () => vai(0, 0));
}

/* ---------- Sobre: o texto acende conforme a leitura desce ---------- */
const acende = $('.acende'), palavras = [];
if (!calmo) { acende.setAttribute('aria-label', acende.textContent); const t = acende.textContent.split(' '); acende.textContent = ''; for (const p of t) { const i = document.createElement('i'); i.textContent = p; i.setAttribute('aria-hidden', 'true'); palavras.push(i); acende.append(i, ' '); } }
let lidas = -1;
function leitura() {
  if (!palavras.length) return; const l = onde(acende), n = Math.round(preso((innerHeight * .82 - l.y + scrollY) / (l.a + innerHeight * .22), 0, 1) * palavras.length);
  if (n === lidas) return; lidas = n; palavras.forEach((e, i) => e.classList.toggle('acesa', i < n));
}
inclina($('.sobre'), $('.folha'), 13, 9);

/* ---------- Recrutadores: a vaga escolhida vira o crachá e troca as provas ---------- */
const vagas = $$('.vaga'), cracha = $('.cracha'), cartao = $('.cartao'), cargo = $('.cargo');
{
  const escolhe = document.createElement('div'), pilhaVagas = document.createElement('div'); let atual = 0, girando = null;
  escolhe.className = 'escolhe'; escolhe.setAttribute('role', 'group'); escolhe.setAttribute('aria-label', 'Escolha a vaga'); pilhaVagas.className = 'vagas'; pilhaVagas.setAttribute('aria-live', 'polite');
  const nome = (k) => $('h3', vagas[k]).textContent, botoes = vagas.map((v, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = $('h3', v).dataset.curto || nome(k); b.addEventListener('click', () => { if (k === atual) return; mostra(k); history.replaceState(null, '', '#' + v.dataset.vaga); }); escolhe.append(b); return b; });
  function mostra(k, vira = !calmo) {
    atual = k; vagas.forEach((v, i) => v.classList.toggle('ativa', i === k)); botoes.forEach((b, i) => b.setAttribute('aria-pressed', i === k));
    if (!vira) { cargo.textContent = nome(k); return; }
    girando?.cancel(); // o cartão gira de lado, troca o cargo quando está de perfil e volta de frente
    girando = cartao.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg)' }], { duration: 150, easing: 'cubic-bezier(.77,0,.175,1)' });
    girando.onfinish = () => { cargo.textContent = nome(atual); girando = cartao.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0)' }], { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' }); };
  }
  // O nome da vaga sai do id e vai para o endereço: assim o link abre a página já na vaga certa
  for (const v of vagas) { v.dataset.vaga = v.id; v.removeAttribute('id'); pilhaVagas.append(v); }
  $('.dossie').append(escolhe, pilhaVagas); recrutar.classList.add('escolheu');
  const pelaVaga = () => { const k = vagas.findIndex((v) => '#' + v.dataset.vaga === location.hash); if (k < 0) return false; mostra(k, false); recrutar.scrollIntoView({ behavior: 'instant' }); rumo('#recrutadores'); return true; };
  if (!pelaVaga()) mostra(0, false);
  addEventListener('hashchange', pelaVaga); inclina(recrutar, cracha, 9, 6);
}

/* ---------- Serviços: cada tecla mostra o que eu faço ---------- */
const fichas = $$('.fichas li'), teclado = $('.teclado');
if (!calmo) {
  const mesa = document.createElement('div'); mesa.className = 'mesa'; mesa.setAttribute('role', 'group'); mesa.setAttribute('aria-label', 'Serviços');
  const teclas = fichas.map((f) => {
    const b = document.createElement('button'), n = f.dataset.tecla; b.type = 'button'; b.className = 'tecla'; b.setAttribute('aria-label', $('h3', f).textContent);
    for (let k = 0; k < 4; k++) { const i = document.createElement('i'); i.style.setProperty('--k', k); b.append(i); }
    const c = document.createElement('b'); c.textContent = n; b.append(c); mesa.append(b); return b;
  });
  const mostra = (k) => { teclas.forEach((b, i) => { b.classList.toggle('ativa', i === k); b.setAttribute('aria-pressed', i === k); }); fichas.forEach((f, i) => f.classList.toggle('ativa', i === k)); };
  teclas.forEach((b, k) => { b.addEventListener('click', () => mostra(k)); b.addEventListener('focus', () => mostra(k)); if (mouse) b.addEventListener('pointerenter', () => mostra(k)); });
  $('.fichas').setAttribute('aria-live', 'polite'); teclado.append(mesa); mostra(0); inclina($('.servicos'), mesa, 9, 7);
}

/* ---------- Placas dos sites: passam sozinhas, em volta sem fim ---------- */
const trilho = $('.trilho'), setas = $('.setas'), originais = [...trilho.children], N = originais.length;
if (!calmo) { // a segunda volta, igual à primeira. Ela nasce num documento à parte, senão o navegador já baixaria todas as fotos
  const fora = document.implementation.createHTMLDocument('');
  for (const li of originais) { const c = fora.importNode(li, true), i = $('img', c); c.setAttribute('aria-hidden', 'true'); $('a', c).tabIndex = -1; for (const n of ['srcset', 'src']) { i.dataset[n] = i.getAttribute(n); i.removeAttribute(n); } trilho.append(c); }
}
const todos = [...trilho.children], blocos = $$('.bloco'), giros = [];
const centro = (i) => todos[i].offsetLeft + todos[i].offsetWidth / 2 - trilho.clientWidth / 2;
const noMeio = () => { let m = 0, d = 1e9; todos.forEach((e, i) => { const v = Math.abs(centro(i) - trilho.scrollLeft); if (v < d) { d = v; m = i; } }); return m; };
function gira() {
  const x = trilho.scrollLeft, L = trilho.clientWidth;
  blocos.forEach((b, i) => { const g = calmo ? 0 : Math.round(preso((x - centro(i)) / L * 74, -46, 46) * 10) / 10; if (giros[i] !== g) { giros[i] = g; b.style.setProperty('--giro', g); } });
}
// As duas voltas são iguais: trocar uma pela outra não aparece, e a fileira nunca chega ao fim
function acerta() {
  if (calmo || trilho.contains(document.activeElement) && document.activeElement !== trilho) return;
  const i = noMeio(), j = i < 2 ? i + N : i > N + 1 ? i - N : i; if (i !== j) { trilho.scrollLeft += centro(j) - centro(i); gira(); }
}
let andando = 0, dedo = false, mexeuEm = 0, parada = false, perto = false;
function solto() { cancelAnimationFrame(andando); andando = 0; trilho.style.scrollSnapType = ''; }
function vai(passo) {
  if (calmo) return trilho.scrollBy({ left: passo * (centro(1) - centro(0)), behavior: 'auto' });
  solto(); acerta(); const de = trilho.scrollLeft, ate = centro(preso(noMeio() + passo, 0, todos.length - 1)); let ini = 0;
  trilho.style.scrollSnapType = 'none';
  const f = (agora) => { ini ||= agora; const p = Math.min(1, (agora - ini) / 950), k = p < .5 ? 8 * p ** 4 : 1 - 8 * (1 - p) ** 4; trilho.scrollLeft = de + (ate - de) * k; if (p < 1) andando = requestAnimationFrame(f); else { solto(); acerta(); } };
  andando = requestAnimationFrame(f);
}
let descanso = 0;
trilho.addEventListener('scroll', () => { gira(); clearTimeout(descanso); if (!andando) descanso = setTimeout(() => { if (!dedo && !andando) acerta(); }, 160); }, { passive: true });
trilho.addEventListener('pointerdown', () => { dedo = true; mexeuEm = performance.now(); if (andando) solto(); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { if (dedo) { dedo = false; mexeuEm = performance.now(); } });
trilho.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { mexeuEm = performance.now(); if (andando) solto(); } }, { passive: true });
trilho.addEventListener('touchmove', () => { mexeuEm = performance.now(); }, { passive: true });
for (const s of $$('[data-vai]', setas)) s.addEventListener('click', () => { mexeuEm = performance.now(); vai(+s.dataset.vai); });
for (const b of blocos) inclina(b.parentNode, b, 12, 10);
if (!calmo) {
  // Sempre dá para parar: quem se incomoda com movimento, ou quer ler com calma, tem o botão
  const p = document.createElement('button'); p.type = 'button'; p.className = 'para'; p.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="pausa" d="M7 5h4v14H7zM13 5h4v14h-4z"/><path class="toca" d="M8 4.5v15l12-7.5z"/></svg>';
  const diz = () => { p.setAttribute('aria-pressed', parada); p.setAttribute('aria-label', parada ? 'Voltar a passar sozinho' : 'Pausar'); };
  p.addEventListener('click', () => { parada = !parada; diz(); if (!parada) vai(1); }); diz(); setas.insertBefore(p, setas.lastElementChild);
  new IntersectionObserver(([e]) => { perto = e.isIntersecting; }, { threshold: .3 }).observe(trilho);
  setInterval(() => { const foco = document.activeElement; if (perto && !parada && !dedo && !andando && !document.hidden && !menu.open && !(trilho.contains(foco) && foco.matches(':focus-visible')) && performance.now() - mexeuEm > 4500) vai(1); }, 3000);
  // começa com um site de cada lado; só acerta quando a fileira chega perto, já com a tela no tamanho certo
  new IntersectionObserver(([e], o) => { if (!e.isIntersecting || !innerWidth) return; o.disconnect(); for (const i of $$('img[data-src]', trilho)) { i.srcset = i.dataset.srcset; i.src = i.dataset.src; } trilho.scrollLeft = centro(N); gira(); }, { rootMargin: '150% 0px' }).observe(trilho);
}

const PEQUENAS = ['barco', 'cupom', 'brothers', 'ieadbam', 'moveis', 'millenna']; // as que têm versão do tamanho do celular
/* ---------- Contato: as prévias dos projetos seguem o mouse, ou a rolagem no celular ---------- */
const contato = $('.contato'), rastro = $('.rastro'), pe = $('footer', contato), folhas = []; let vez = 0, ux = -999, uy = -999, camada = 1, roladaEm = scrollY;
if (!calmo) for (const n of ['barco', 'tela-nota', 'github', 'cupom', 'linkedin', 'brothers', 'tela-barco', 'trust', 'moveis', 'marte', 'tela-cupom', 'ieadbam', 'millenna']) { const i = new Image(); i.dataset.src = `img/${innerWidth <= 760 && PEQUENAS.includes(n) ? 'p/' : ''}${n}.webp`; i.alt = ''; rastro.append(i); folhas.push(i); }
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { for (const f of folhas) f.src = f.dataset.src; o.disconnect(); } }, { rootMargin: '120% 0px' }).observe(contato);
function solta(x, y) {
  const f = folhas[vez++ % folhas.length]; y = Math.min(y, pe.offsetTop - f.offsetHeight * .55); // o rodapé fica livre
  const t = (vez % 2 ? -1 : 1) * (3 + vez % 4), m = `translate(${x}px, ${y}px) translate(-50%, -50%)`; f.style.zIndex = camada++;
  f.getAnimations().forEach((a) => a.cancel());
  f.animate([{ opacity: 0, transform: `${m} scale(.72) rotate(${t * 2}deg)` }, { opacity: 1, transform: `${m} scale(1) rotate(${t}deg)`, offset: .16, easing: 'linear' }, { opacity: 1, transform: `${m} scale(1) rotate(${t}deg)`, offset: .72, easing: 'cubic-bezier(.77,0,.175,1)' }, { opacity: 0, transform: `${m} translateY(46px) scale(.9) rotate(${t}deg)` }], { duration: 1500, easing: 'cubic-bezier(.23,1,.32,1)' });
}
if (!calmo) contato.addEventListener('pointermove', (e) => {
  const r = contato.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (Math.hypot(x - ux, y - uy) > Math.max(90, r.width * .075)) { ux = x; uy = y; solta(x, y); }
});
function rolou() { // sem mouse, é a rolagem que espalha as prévias
  if (calmo || onde(contato).y - scrollY > innerHeight * .8 || Math.abs(scrollY - roladaEm) < innerHeight * .1) return;
  const r = contato.getBoundingClientRect(); roladaEm = scrollY; const k = vez * 0.618 % 1, cedo = vez % 2; solta(r.width * (.12 + .76 * k), preso(-r.top + innerHeight * (cedo ? .3 : .72), r.height * .1, r.height * .84));
}

/* ---------- O que é 3D só é desenhado perto da tela ---------- */
const vigia = new IntersectionObserver((l) => { for (const e of l) e.target.classList.toggle('longe', !e.isIntersecting); }, { rootMargin: '25% 0px' });
for (const e of [teclado, trilho, $('.papel'), $('.pendura')]) vigia.observe(e);

/* ---------- Um só ouvinte de rolagem ---------- */
let pedido = false;
function tudo() { pedido = false; noTopo(); leitura(); rolou(); }
addEventListener('scroll', () => { if (!pedido) { pedido = true; requestAnimationFrame(tudo); } }, { passive: true });
new ResizeObserver(() => { mede(); gira(); tudo(); }).observe(document.body); addEventListener('resize', () => { mede(); gira(); tudo(); });
