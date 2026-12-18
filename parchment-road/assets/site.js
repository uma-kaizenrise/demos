// Parchment Road. The page is finished without this file. It adds the dates, the choice and the roast.

const root = document.documentElement;
const $ = (css, from = document) => from.querySelector(css);
const $$ = (css, from = document) => [...from.querySelectorAll(css)];


// 1. The roast days
// The drum runs on Tuesdays and Fridays in India, wherever the visitor is.
// ?today=2026-12-20 on the address sets the day for testing.

const wanted = new URLSearchParams(location.search).get('today') || '';
const today = /^\d{4}-\d\d-\d\d$/.test(wanted)
  ? wanted
  : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

const addDays = (date, n) => {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};
const isRoastDay = (date) => [2, 5].includes(date.getUTCDay());

let last = new Date(today + 'T00:00:00Z');
while (!isRoastDay(last)) last = addDays(last, -1);
let next = addDays(last, 1);
while (!isRoastDay(next)) next = addDays(next, 1);

const say = (date, parts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...parts })
  .format(date).replace(',', '').replace(/\bSept\b/, 'Sep');
const long = (date) => say(date, { weekday: 'long', day: 'numeric', month: 'long' });
const words = (date) => ({
  short: say(date, { day: 'numeric', month: 'short' }),
  year: say(date, { year: 'numeric' }),
  yours: ', roasted ' + say(date, { weekday: 'short', day: 'numeric', month: 'short' }),
});

// data-last and data-next in the page say which form of the date each place wants.
for (const e of $$('[data-last]')) e.textContent = words(last)[e.dataset.last];
for (const e of $$('[data-next]')) e.textContent = words(next)[e.dataset.next];
$('#last').setAttribute('aria-label', 'Postmark, roasted in Mysuru on ' + long(last) + ' ' + words(last).year);


// 2. Choosing a bag
// The choice is kept in data-bag on the html element. Nothing is stored and nothing is sent.

const form = $('.set form');
const slip = $('#slip');
const closes = ' Orders close at midnight before each roast day.';
slip.textContent = 'Choose one and it is roasted on ' + long(next) + ', and posted that evening.' + closes;
$('#again').textContent = 'We roast again on ' + long(next) + '.';

function choose() {
  const bag = $('[name=bag]:checked', form);
  if (!bag) return;
  const { price, brewer, roast } = bag.dataset;
  root.dataset.bag = bag.id;

  // The order line
  const name = document.createElement('b');
  name.textContent = bag.value + ', 250 g, ' + price;
  slip.replaceChildren(name, ' Roasted ' + long(next) + ', posted that evening.' + closes);
  $('#grind').textContent = 'Ground for ' + brewer;

  // The post. A light roast rests five days and a medium one three.
  const ready = addDays(next, roast === 'light' ? 5 : 3);
  $('#rest').textContent = ' Your ' + bag.value + ' is a ' + roast + ' roast, so start it around ' + long(ready) + '.';

  // The card opens on the brewer this coffee was chosen for.
  $('[name=brewer][value=' + bag.id + ']').checked = true;

  // The close
  $('#again').textContent = 'Your ' + bag.value + ' is roasted on ' + long(next) + '.';
  $('#back').textContent = 'Change your bag';
}

form.addEventListener('change', (event) => {
  if (event.target.name !== 'bag') return; // whole or ground changes nothing else on the page
  choose();
  clear(event.target.closest('.coffee'));
});
form.addEventListener('submit', (event) => event.preventDefault());
choose(); // a browser can bring back an earlier choice after a reload

// Where the order line stays at the foot of the window, bring the chosen coffee up clear of it.
// Elsewhere the line sits right under the chosen coffee. Show the whole line first, then the top of the
// coffee if there is room, and never lose the button just pressed. The scroll is always set, since it
// replaces the one the browser starts when the radio button under the coffee takes the focus.
function clear(coffee) {
  const line = $('.slip');
  const box = line.getBoundingClientRect();
  if (getComputedStyle(line).position === 'sticky') {
    const under = coffee.getBoundingClientRect().bottom + 16 - box.top;
    if (under > 0) scrollBy({ top: under });
    return;
  }
  const top = coffee.getBoundingClientRect().top, pick = $('.pick', coffee).getBoundingClientRect().top;
  const by = Math.min(Math.max(Math.min(0, top - 16), box.bottom + 16 - innerHeight), pick - 16);
  scrollTo({ top: scrollY + by });
}


// 3. Headings are pressed and dates are struck once, as they come up the window

const arrive = new IntersectionObserver((list) => {
  for (const e of list) {
    if (!e.isIntersecting) continue;
    e.target.classList.add('in');
    arrive.unobserve(e.target);
  }
}, { rootMargin: '0px 0px -22% 0px' });
for (const e of $$('.press, .strike')) arrive.observe(e);


// 4. The roast
// Two engravings of one bean share an outline. The ink goes over from one to the other dot by dot,
// so every frame is still an engraving. The plates are loaded only when the roast comes near.

const stage = $('.stage');
const loadPicture = (src) => new Promise((done, fail) => {
  const picture = new Image();
  picture.onload = () => done(picture);
  picture.onerror = fail;
  picture.src = src;
});

// Runs once, when the element is within one window of being seen
function whenNear(element, run) {
  const watch = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    watch.disconnect();
    run();
  }, { rootMargin: '100% 0px' });
  watch.observe(element);
}

// With scripts on, a browser keeps the inside of noscript as plain text. This turns it back into a picture.
const showStill = (box) => {
  const still = $('noscript', box);
  still.outerHTML = still.textContent;
};

whenNear($('.table'), () => showStill($('.table')));
whenNear(stage, async () => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return showStill(stage); // no WebGL, so the still bean and the six stages are the roast
  const plates = await Promise.all(['bean.png', 'hill.png'].map((file) => loadPicture('assets/' + file)));
  startRoast(canvas, gl, ...plates);
});

// Places one flat picture on the canvas. box is its left, top, width and height in page pixels.
const VERTEX = `#version 300 es
  in vec2 p;
  out vec2 uv;
  uniform vec4 box;
  uniform vec2 room;
  void main() {
    uv = p;
    vec2 q = (box.xy + p * box.zw) / room * 2. - 1.;
    gl_Position = vec4(q.x, -q.y, 0., 1.);
  }`;

// h is a random number for each point and n is the same made smooth.
const SHARED = `#version 300 es
  precision highp float;
  in vec2 uv;
  out vec4 o;
  uniform sampler2D plate;
  float h(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y);
  }`;

// The plate holds the raw bean's ink in red, the roasted bean's ink in green and the outline in blue.
const BEAN = SHARED + `
  uniform sampler2D cracks;
  uniform vec3 ink, body;
  uniform float turn, dark, split, oil, ghost;
  void main() {
    vec3 t = texture(plate, uv, -1.).rgb;
    vec2 px = uv * vec2(720., 1024.);

    // The dotted line of the bean's first size
    if (ghost > 0.) {
      float a = atan(uv.y - .5, (uv.x - .5) * .7);
      float edge = smoothstep(.12, .4, t.b) * (1. - smoothstep(.75, .98, t.b));
      float dots = smoothstep(.35, .5, abs(fract(a * 19.) - .5) * 1.4);
      o = vec4(.99, .985, .965, 1.) * edge * dots * ghost;
      return;
    }

    // First crack starts at the crease and runs outwards along the grain.
    float crease = .5 + .085 * sin((uv.y - .03) * 7.5) * (1. - smoothstep(.82, .9, uv.y));
    float grain = n(vec2(px.x * .022 + px.y * .03, px.y * .11 + px.x * .05));
    float g = min(1., abs(uv.x - crease) * 1.75) * .68 + grain * .32;
    float soft = mix(t.r, t.g, smoothstep(g * .86, g * .86 + .14, turn));

    // Turn the soft plate into a crisp engraved line that thickens as the bean darkens.
    float fine = length(fwidth(px)), band = clamp(.1 + .09 * fine, .12, .42), cut = mix(.5, .3, dark);
    float line = smoothstep(cut - band, cut + band, soft);

    // Second crack opens short splits one after another.
    vec2 c = texture(cracks, uv).rg;
    line *= 1. - .92 * c.r * step(c.g / max(c.r, .001), split);

    // Oil catches the light on the crests of the wrinkles, where the engraver left the paper bare.
    float lit = (1. - smoothstep(.0, .5, distance(uv, vec2(.33, .34)))) * .8
              + (1. - smoothstep(.0, .3, distance(uv, vec2(.6, .5)))) * .5;
    float shine = oil * min(1., lit * 1.45) * (1. - smoothstep(.16, .5, t.g)) * smoothstep(.27, .52, n(px * .014));
    o = vec4(mix(mix(body, ink, line), vec3(.96, .9, .83), shine * .85), 1.) * smoothstep(.35, .65, t.b);
  }`;

// The hills behind the bean are the ones in the first stamp. hold is 1 while they can be tasted and 0 when they are gone.
const HILL = SHARED + `
  uniform float hold;
  uniform vec3 ink;
  void main() {
    vec2 t = texture(plate, uv).rg, q = uv * vec2(1266., 256.);
    float g = n(q * .27) * .55 + n(q.yx * .55 + 9.) * .45;
    float keep = t.g * .55 + g * .6 - (1. - hold) * 1.35 - smoothstep(.42, 1., uv.y) * 1.2 + .12;
    o = vec4(ink, 1.) * t.r * smoothstep(-.1, .14, keep) * .86;
  }`;

// The fine shell splits of second crack. Red is the line and green says when it opens.
function drawSplits() {
  const sheet = document.createElement('canvas');
  sheet.width = 720;
  sheet.height = 1024;
  const pen = sheet.getContext('2d');
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647; // the same splits on every visit
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, 720, 1024);
  pen.lineCap = 'round';
  // They run across the grain on both cheeks, away from the crease and from each other.
  for (let i = 0; i < 18; i++) {
    const left = i % 2, row = (i >> 1) / 8;
    let x = (left ? 205 : 520) + (random() - .5) * 170 * Math.sin(Math.PI * (row * .7 + .15));
    let y = 190 + row * 620 + (random() - .5) * 50;
    let angle = (left ? -.35 : -.5) + (random() - .5) * .9;
    pen.strokeStyle = `rgb(255 ${Math.round((i * 7 % 18) / 18 * 235)} 0)`;
    for (let k = 0, steps = 5 + random() * 5; k < steps; k++) {
      pen.lineWidth = 3.4 * Math.sin(Math.PI * (k + .5) / (steps + .5)) + .6;
      pen.beginPath();
      pen.moveTo(x, y);
      angle += (k % 2 ? 1 : -1) * (.2 + random() * .6);
      x += Math.cos(angle) * 9;
      y += Math.sin(angle) * 9;
      pen.lineTo(x, y);
      pen.stroke();
    }
  }
  return sheet;
}

function startRoast(canvas, gl, beanPlate, hillPlate) {
  stage.prepend(canvas);
  root.classList.add('lit');

  // Setting up WebGL
  function program(fragment) {
    const p = gl.createProgram();
    for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
    }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i);
      at[name] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  }
  function texture(unit, source) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  const bean = program(BEAN), hill = program(HILL);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  texture(0, beanPlate);
  texture(1, hillPlate);
  texture(2, drawSplits());
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  // The colour of the ink and of the bean's body at each heat
  const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const ramp = [
    [100, '43562f', 'c6d2a4'],
    [148, '5d6228', 'd5d396'],
    [170, '80611c', 'eacf7c'],
    [190, '7c4b18', 'dfab5e'],
    [205, '6b3514', 'c9874e'],
    [221, '4a2310', '995b33'],
    [230, '331810', '7d4a30'],
    [240, '1b0e0d', '5a3a30'],
  ].map(([heat, ink, body]) => [heat, rgb(ink), rgb(body)]);

  // A soft step from 0 at a to 1 at b
  const span = (t, a, b) => {
    const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };

  const input = $('input[type=range]', stage);
  const number = $('.heat span', stage);
  const stages = $$('.stages li', stage);
  const ends = [150, 196, 206, 224, 231, 999]; // the first degree after each stage
  const hillBox = $('.hillbox', stage), beanBox = $('.beanbox', stage);
  let heat = +input.value, jolt = 0;

  function draw() {
    const room = stage.getBoundingClientRect();
    const sharp = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(room.width * sharp), h = Math.round(room.height * sharp);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const put = ({ at }, element, grow, dx = 0) => {
      const r = element.getBoundingClientRect(), gw = r.width * grow, gh = r.height * grow;
      gl.uniform4f(at.box, r.left - room.left - (gw - r.width) / 2 + dx, r.top - room.top - (gh - r.height) / 2, gw, gh);
      gl.uniform2f(at.room, room.width, room.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    gl.useProgram(hill.p);
    gl.uniform1i(hill.at.plate, 1);
    gl.uniform3f(hill.at.ink, .29, .11, .25);
    gl.uniform1f(hill.at.hold, 1 - span(heat, 222, 237));
    put(hill, hillBox, 1);

    const i = Math.max(1, ramp.findIndex((step) => step[0] >= heat));
    const [a, b] = [ramp[i - 1], ramp[i]], k = (heat - a[0]) / (b[0] - a[0]);
    const between = (n) => a[n].map((v, j) => v + (b[n][j] - v) * k);
    gl.useProgram(bean.p);
    gl.uniform1i(bean.at.plate, 0);
    gl.uniform1i(bean.at.cracks, 2);
    gl.uniform3fv(bean.at.ink, between(1));
    gl.uniform3fv(bean.at.body, between(2));
    gl.uniform1f(bean.at.turn, span(heat, 190, 207));
    gl.uniform1f(bean.at.dark, span(heat, 216, 240));
    gl.uniform1f(bean.at.split, (heat - 223) / 8);
    gl.uniform1f(bean.at.oil, span(heat, 222, 233));

    // Up to 1.8 times the volume is the cube root of 1.8 in length, which is 1.216.
    const grow = 1 + .216 * Math.pow(span(heat, 190, 246) / span(240, 190, 246), .85);
    gl.uniform1f(bean.at.ghost, 0);
    put(bean, beanBox, grow, jolt);
    if (grow > 1.015) {
      gl.uniform1f(bean.at.ghost, Math.min(1, (grow - 1.015) * 25));
      put(bean, beanBox, 1);
    }
  }

  function tell() {
    const now = ends.findIndex((end) => heat < end);
    number.textContent = heat;
    stages.forEach((li, i) => li.classList.toggle('now', i === now));
    input.setAttribute('aria-valuetext', heat + ' degrees, ' + $('h3', stages[now]).textContent + '. ' + $('p', stages[now]).textContent);
  }

  // The cracks. Each one nudges the bean, and makes a sound only after the visitor asks for it.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const button = $('.hear', stage);
  let sound = null, on = false, until = 0, timer = 0, inView = false;

  function pop(first) {
    if (!calm.matches) {
      jolt = (Math.random() < .5 ? -1 : 1) * (first ? 2 : 1.1);
      draw();
      setTimeout(() => { jolt = 0; draw(); }, 45);
    }
    if (!on) return;
    // A short burst of noise. First crack is low and loud, second crack is high and quick.
    const seconds = first ? .045 : .012;
    const buffer = sound.createBuffer(1, sound.sampleRate * seconds, sound.sampleRate);
    const wave = buffer.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = (Math.random() * 2 - 1) * Math.exp(-i / wave.length * (first ? 7 : 5));
    const source = sound.createBufferSource(), filter = sound.createBiquadFilter();
    const gain = sound.createGain(), side = sound.createStereoPanner();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = (first ? 1100 : 4200) * (.75 + Math.random() * .6);
    filter.Q.value = first ? 1.6 : .9;
    gain.gain.value = (first ? .9 : .28) * (.45 + Math.random() * .55);
    side.pan.value = Math.random() - .5;
    source.connect(filter).connect(gain).connect(side).connect(sound.destination);
    source.start();
  }
  function roll() {
    timer = 0;
    const first = heat >= 196 && heat <= 205, second = heat >= 224 && heat <= 230;
    if (!inView || !(first || second) || performance.now() > until) return;
    pop(first);
    timer = setTimeout(roll, -Math.log(1 - Math.random()) * (first ? 150 : 55) + (first ? 35 : 14));
  }
  // The cracking stops five seconds after the visitor lets go.
  const wake = () => {
    until = performance.now() + 5000;
    if (!timer) roll();
  };

  button.addEventListener('click', async () => {
    sound ||= new AudioContext();
    await sound.resume();
    on = !on;
    button.setAttribute('aria-pressed', on);
    button.textContent = on ? 'Sound is on' : 'Hear the cracks';
    wake();
  });
  input.addEventListener('input', () => {
    heat = +input.value;
    tell();
    draw();
    wake();
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) draw();
  }).observe(stage);
  new ResizeObserver(draw).observe(stage);
  tell();
  draw();
}
