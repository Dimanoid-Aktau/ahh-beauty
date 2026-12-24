const $ = s => document.querySelector(s);

/* Шапка темнеет, как только страницу прокрутили, а под текущим разделом в меню появляется линия */
const links = [...document.querySelectorAll('#menu a[href^="#"]')];
/* Формы записи в меню нет, на ней линия гаснет */
const blocks = [...document.querySelectorAll('#services, #price, #book, #guests, #contacts')];
const onScroll = () => {
  $('.top').classList.toggle('solid', scrollY > 40);
  const now = blocks.filter(b => b.getBoundingClientRect().top < innerHeight * .45).pop();
  links.forEach(a => a.hash === `#${now?.id}` ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* Меню на телефоне закрывается после выбора раздела */
$('#menu').addEventListener('click', e => { if (e.target.closest('a') && e.currentTarget.matches(':popover-open')) e.currentTarget.hidePopover(); });

/* Стрелки листают отзывы по карточке, после последней — снова первая */
const reviews = $('.reviews');
document.querySelectorAll('.guests button').forEach(b => b.addEventListener('click', () => {
  const max = reviews.scrollWidth - reviews.clientWidth, x = reviews.scrollLeft, dir = +b.dataset.dir;
  if (dir > 0 && x > max - 4) reviews.scrollTo({ left: 0 });
  else if (dir < 0 && x < 4) reviews.scrollTo({ left: max });
  else reviews.scrollBy({ left: dir * reviews.firstElementChild.offsetWidth });
}));

/* Плитка услуги раскрывает свою часть прайса */
const openPrice = () => { const d = location.hash.startsWith('#price-') && $(location.hash); if (d) { d.open = true; d.scrollIntoView(); } };
addEventListener('hashchange', openPrice);
document.querySelectorAll('.tile').forEach(t => t.addEventListener('click', e => {
  e.preventDefault();
  if (location.hash === t.hash) openPrice(); else location.hash = t.hash;
}));
openPrice();

/* Язык: переводы лежат в i18n.js, русский текст берётся со страницы.
   shortcut: поисковики видят только русский, для продвижения на казахском и английском нужны отдельные страницы */
const plain = s => s.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();
const tr = (ru, lang) => {
  if (lang === 'ru') return ru;
  const key = plain(ru), i = lang === 'kk' ? 0 : 1, from = key.match(/^от ([\d –]+ ₸)$/);
  if (from) return i ? `from ${from[1]}` : `${from[1]}-\u2060ден`;
  return T[key]?.[i] ?? ru;
};
console.assert(tr('от\u00a020\u00a0000\u00a0₸', 'en') === 'from 20 000 ₸' && tr('Услуги', 'kk') === 'Қызметтер', 'tr() переводит неверно');

const texts = [];
for (let n, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); (n = w.nextNode());)
  if (/[А-Яа-яЁё]/.test(n.data) && !n.parentElement.closest('.lang, h2')) texts.push([n, n.data]);
const labels = ['aria-label', 'placeholder', 'title'].flatMap(a => [...document.querySelectorAll(`[${a}]:not([data-lang])`)].map(e => [e, a, e.getAttribute(a)]));
const title = document.title;

/* Заголовки блоков: половины фразы съезжаются с двух сторон, одиночные слова выходят по очереди слева и справа */
const halves = s => {
  const comma = s.indexOf(', ');
  if (comma > 0) return [s.slice(0, comma + 1), s.slice(comma + 2)];
  const w = s.split(' '), mid = Math.ceil(w.length / 2);
  return w.length > 1 ? [w.slice(0, mid).join(' '), w.slice(mid).join(' ')] : w;
};
console.assert(halves('Были Pudra, стали Ahh').join('|') === 'Были Pudra,|стали Ahh' && halves('Наши гости').length === 2 && halves('Прайс').length === 1, 'halves() делит неверно');
let singles = 0;
const heads = [...document.querySelectorAll('h2')].map(e => [e, e.textContent, halves(e.textContent).length === 1 && singles++ % 2]);
const setHead = ([e, ru, right], lang) => e.replaceChildren(...halves(tr(ru, lang)).flatMap((part, k, all) => {
  const span = document.createElement('span');
  span.textContent = part;
  span.className = (all.length > 1 ? k : right) ? 'from-right' : 'from-left';
  return k ? [' ', span] : [span];
}));
const seen = new IntersectionObserver(list => list.forEach(({ target, intersectionRatio: r }) => {
  if (r > .6) target.classList.add('in'); else if (!r) target.classList.remove('in');
}), { rootMargin: '0px 0px -12%', threshold: [0, .61] });
heads.forEach(([e]) => seen.observe(e));

function setLang(lang) {
  document.documentElement.lang = lang;
  document.title = tr(title, lang);
  texts.forEach(([n, ru]) => { n.data = lang === 'ru' ? ru : ru.match(/^\s*/)[0] + tr(ru, lang).trim() + ru.match(/\s*$/)[0]; });
  heads.forEach(h => setHead(h, lang));
  labels.forEach(([e, a, ru]) => e.setAttribute(a, tr(ru, lang)));
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  try { localStorage.lang = lang; } catch { /* приватный режим: язык просто не запомнится */ }
  updateCart();
}
$('.lang').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });

/* Выбранные услуги: сумма и готовое сообщение в WhatsApp */
const total = items => ({ sum: items.reduce((s, i) => s + i.price, 0), from: items.some(i => i.from) });
console.assert(total([{ price: 3000 }, { price: 14000, from: true }]).sum === 17000 && total([{ price: 3000 }]).from === false, 'total() считает неверно');

const plural = new Intl.PluralRules('ru');
const word = (n, lang) => lang === 'kk' ? 'қызмет' : lang === 'en' ? (n === 1 ? 'service' : 'services')
  : ({ one: 'услуга', few: 'услуги' })[plural.select(n)] || 'услуг';

function updateCart() {
  const boxes = [...document.querySelectorAll('.rows input:checked')];
  const { sum, from } = total(boxes.map(b => ({ price: +b.value, from: 'from' in b.dataset })));
  const price = `${from ? 'от ' : ''}${sum.toLocaleString('ru-RU')} ₸`;
  $('#cart').hidden = !boxes.length;
  const { lang } = document.documentElement;
  $('#cart-sum').textContent = tr(price, lang);
  $('#cart-count').textContent = `${boxes.length} ${word(boxes.length, lang)}`;
  /* Сообщение всегда на русском: так названия совпадают с прайсом салона */
  $('#cart-link').href = 'https://wa.me/77003912304?text=' + encodeURIComponent(
    `Здравствуйте! Хочу записаться в Ahh beauty:\n${boxes.map(b => '• ' + b.dataset.name).join('\n')}\nПо прайсу ${price}`);
}
$('.cats').addEventListener('change', updateCart);
$('#cart-clear').addEventListener('click', () => { document.querySelectorAll('.rows input:checked').forEach(b => b.checked = false); updateCart(); });

/* Форма записи: собирает сообщение на русском и открывает WhatsApp, на сайте ничего не хранится */
const bookText = ({ name, phone, service, date, time, note }) => [
  'Здравствуйте! Хочу записаться в Ahh beauty.', `Имя: ${name.trim()}`, `Телефон: ${phone.trim()}`, `Услуга: ${service}`,
  date && `Дата: ${date.split('-').reverse().join('.')}`, time && `Время: ${time}`, note.trim() && `Комментарий: ${note.trim()}`,
].filter(Boolean).join('\n');
console.assert(bookText({ name: ' Аня ', phone: '+7 700', service: 'Брови', date: '2027-01-05', time: '', note: ' ' })
  === 'Здравствуйте! Хочу записаться в Ahh beauty.\nИмя: Аня\nТелефон: +7 700\nУслуга: Брови\nДата: 05.01.2027', 'bookText() собирает неверно');
$('#book-form').elements.date.min = new Date().toLocaleDateString('sv');
$('#book-form').addEventListener('submit', e => {
  e.preventDefault();
  location.href = `${e.target.action}?text=${encodeURIComponent(bookText(Object.fromEntries(new FormData(e.target))))}`;
});

let saved; try { saved = localStorage.lang; } catch { /* см. setLang */ }
setLang(['kk', 'en'].includes(saved) ? saved : 'ru');

const program = (gl, vert, frag) => {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  return gl.getProgramParameter(prog, gl.LINK_STATUS) && prog;
};
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* Живой шёлк на первом экране. Без WebGL остаётся картинка из CSS */
(() => {
  const canvas = $('#silk'), gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) return canvas.remove();
  const frag = `precision highp float;uniform vec2 R,P;uniform float T;
const vec3 CH=vec3(.937,.882,.808),RG=vec3(.725,.522,.486),BC=vec3(.447,.114,.208),BD=vec3(.259,.071,.122),NB=vec3(.110,.043,.071);
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec3 ramp(float x){x=clamp(x,0.,1.2);vec3 c=mix(NB*.55,BD,smoothstep(0.,.22,x));c=mix(c,BC,smoothstep(.18,.48,x));c=mix(c,RG,smoothstep(.48,.8,x));return mix(c,CH,smoothstep(.8,1.1,x));}
float H(vec2 p){float t=T*.09;vec2 d=p-P;p+=d*.28*exp(-dot(d,d)*3.);
vec2 q=p+.45*vec2(ns(p*.9+t),ns(p*.9+7.-t));
return (.5+.05*sin(T*.7))*sin(q.x*2.2+q.y*1.3+3.4*ns(q*.8+t*.8))+.2*sin(q.x*4.7-q.y*1.9+4.*ns(q*1.3+3.-t)+1.3)+.05*sin(q.x*10.+q.y*4.+5.*ns(q*1.9+2.+t));}
void main(){vec2 p=(gl_FragCoord.xy*2.-R)/min(R.x,R.y)*.8;float e=.004,h=H(p);
vec3 n=normalize(vec3(h-H(p+vec2(e,0)),h-H(p+vec2(0,e)),e*1.1)),L=normalize(vec3(-.5,.6,.55));
float d=max(dot(n,L),0.),s=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),26.);
gl_FragColor=vec4(ramp(.05+.42*d*d+.5*s+.12*h)+(h2(gl_FragCoord.xy)-.5)*.02,1);}`;
  const prog = program(gl, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}', frag);
  if (!prog) return canvas.remove();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(prog, n), uR = u('R'), uP = u('P'), uT = u('T');

  let to = [9, 9], at = [9, 9], visible = true, raf = 0;
  const draw = ms => {
    raf = 0;
    at = at.map((v, i) => v + (to[i] - v) * .05);
    gl.uniform2f(uR, canvas.width, canvas.height); gl.uniform2f(uP, ...at); gl.uniform1f(uT, 20 + (still.matches ? 0 : ms / 1000));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (visible && !still.matches) raf = requestAnimationFrame(draw);
  };
  const wake = () => { raf ||= requestAnimationFrame(draw); };
  /* Ткань мягкая, поэтому считаем её в трети размера: телефон не греется */
  new ResizeObserver(() => { canvas.width = Math.max(1, canvas.clientWidth / 3); canvas.height = Math.max(1, canvas.clientHeight / 3); gl.viewport(0, 0, canvas.width, canvas.height); wake(); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(canvas);
  $('#hero').addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(), m = Math.min(r.width, r.height), first = to[0] === 9;
    to = [((e.clientX - r.left) * 2 - r.width) / m * .8, (r.height - (e.clientY - r.top) * 2) / m * .8];
    if (first) at = [...to];
  });
})();

/* Восемь шёлковых нитей сплетаются в восьмёрку. Без WebGL остаётся готовый кадр */
(() => {
  const canvas = $('#eight'), gl = canvas.getContext('webgl');
  const fallback = () => { canvas.style.background = 'url(img/eight.webp) center / contain no-repeat'; };
  if (!gl) return fallback();
  /* a = место на кривой, номер нити, край нити; S = 1 рисует мягкую тень под лентой */
  const prog = program(gl, `attribute vec3 a;uniform float T,S;varying vec3 n,g;varying vec2 q;varying float s,t;
vec3 C(float t){float y=cos(t);return vec3(sin(2.*t)*(.375-.05*y)+.02*y,y*.75+.055*cos(3.*t),.2*sin(t));}
void main(){t=a.x;s=a.z;vec3 p=C(t);g=normalize(C(t+.01)-C(t-.01));
vec3 N=normalize(vec3(-g.y,g.x,0));float f=.25+1.05*sin(t*2.-.5+.12*sin(T*.4))+.1*sin(t*3.+T*.5);
vec3 d=N*cos(f)+cross(g,N)*sin(f);n=cross(g,d);
p+=d*mix((a.y-3.5)/4.+s*.112,s*1.6,S)*.15*(1.+.25*cos(2.*t))+S*vec3(.03,-.05,0);
q=p.xy;gl_Position=vec4(p.x*1.252,p.y*.89+.03,mix(-p.z*.5,.9,S),1);}`,
  `precision highp float;uniform float T,S;varying vec3 n,g;varying vec2 q;varying float s,t;
void main(){if(S>0.){float e=1.-abs(s);gl_FragColor=vec4(.06,.01,.03,1)*.5*e*e*(3.-2.*e);return;}
vec3 G=normalize(g),N=normalize(n);if(N.z<0.)N=-N;N=normalize(N+cross(G,N)*s*.75);
vec3 L=normalize(vec3(-.45+.3*sin(T*.45),.65,.75)),H=normalize(L+vec3(0,0,1));
float h=max(dot(N,H),0.),k=dot(G,H),x=.16+.66*max(dot(N,L),0.)+.42*pow(max(1.-k*k,0.),22.)*h+.25*pow(h,40.);
float d=(q.x-q.y-.05)/1.414;x*=1.-.8*step(3.1416,t)*exp(-d*d*32.)*smoothstep(.5,.25,abs(q.y));x*=1.-.28*s*s;
vec3 c=mix(vec3(.110,.043,.071),vec3(.447,.114,.208),smoothstep(0.,.25,x));c=mix(c,vec3(.725,.522,.486),smoothstep(.2,.55,x));
gl_FragColor=vec4(mix(c,vec3(.937,.882,.808),smoothstep(.5,.9,x))+.1*smoothstep(1.,1.35,x),1);}`);
  if (!prog) return fallback();
  const pts = [], steps = 300, turn = i => i / steps * 2 * Math.PI;
  for (let k = 0; k < 8; k++) for (let i = 0; i < steps; i++) {
    const a = turn(i), b = turn(i + 1);
    pts.push(a, k, -1, b, k, -1, a, k, 1, a, k, 1, b, k, -1, b, k, 1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 0, 0);
  const uT = gl.getUniformLocation(prog, 'T'), uS = gl.getUniformLocation(prog, 'S');
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let visible = false, raf = 0;
  const draw = ms => {
    raf = 0;
    gl.uniform1f(uT, still.matches ? 0 : ms / 1000);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.depthMask(false); gl.uniform1f(uS, 1); gl.drawArrays(gl.TRIANGLES, 0, steps * 6);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.uniform1f(uS, 0); gl.drawArrays(gl.TRIANGLES, 0, pts.length / 3);
    if (visible && !still.matches) raf = requestAnimationFrame(draw);
  };
  const wake = () => { raf ||= requestAnimationFrame(draw); };
  /* Двойная плотность держит нити гладкими, предел 1800 px бережёт слабые видеокарты */
  new ResizeObserver(() => { const z = Math.min(2, 1800 / canvas.clientHeight); canvas.width = canvas.clientWidth * z; canvas.height = canvas.clientHeight * z; gl.viewport(0, 0, canvas.width, canvas.height); wake(); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(canvas);
})();

/* Карта: Leaflet грузится после страницы, без него остаются адрес и кнопка маршрута.
   shortcut: плитки openstreetmap.org бесплатны для небольшого сайта, при тысячах посетителей в день нужен платный поставщик */
addEventListener('load', () => {
  if (!window.L) return;
  const salon = [43.6605931, 51.1404777];
  const map = L.map('map', { center: salon, zoom: 16, scrollWheelZoom: false, zoomControl: false });
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const zoom = L.control.zoom({ zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить' }).addTo(map).getContainer();
  L.marker(salon, { interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [76, 76], iconAnchor: [38, 92], html: '<div class="pin" style="width:76px;height:76px"><img src="logo_ahh.svg" alt=""></div>' }) }).addTo(map);
  /* Колесо мыши листает страницу, а масштаб меняет только после клика по карте */
  map.on('focus', () => map.scrollWheelZoom.enable()).on('blur', () => map.scrollWheelZoom.disable());
  zoom.querySelectorAll('a').forEach(e => ['title', 'aria-label'].forEach(a => {
    const ru = e.getAttribute(a);
    labels.push([e, a, ru]);
    e.setAttribute(a, tr(ru, document.documentElement.lang));
  }));
});
