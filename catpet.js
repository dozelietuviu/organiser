// Black cat pet: wide LCD stage (64x24 px). Art in CAT_ART, engine in createCatPet(svg, opt).
const CAT_ART = {"sit":[["..#.....#..","..##...##..","..#######..",".#########.",".#########.",".##a###a##.",".##a###a##.","..#######..","...#####...","..#######..",".#########.","##########.","##########.",".##.##.##.."]],"walk":[[".........#.....#.",".........##...##.",".........#######.","........#########","........#########","........###a###a#",".##########a###a#","#################","############.###.","###########......",".##......##......",".#........##....."],[".........#.....#.",".........##...##.",".........#######.","........#########","........#########","........###a###a#",".##########a###a#","#################","############.###.","###########......","..##.....##......","..##.....##......"],[".........#.....#.",".........##...##.",".........#######.","........#########","........#########","........###a###a#",".##########a###a#","#################","############.###.","###########......","..##.....##......","...#....##......."],[".........#.....#.",".........##...##.",".........#######.","........#########","........#########","........###a###a#",".##########a###a#","#################","############.###.","###########......","..##.....##......","..##.....##......"]],"tail":{"walk":{"up":{"off":[-3,-1],"f":[["###.","#...","#...","#...","#...","#...","#...",".#..","..##"],[".###",".#..","#...","#...","#...","#...","#...",".#..","..##"]]},"swish":{"off":[-6,3],"f":[["#.....","#.....",".#....","..####"],["......","##....","..#...","...###"]]},"lash":{"off":[-5,-1],"f":[["#.#...",".###..","#####.",".####.","..###.","...###","....##"],["..#.#.",".####.",".####.","#####.","..###.","...###","....##"]]},"flat":{"off":[-7,8],"f":[["#######"]]},"wavy":{"off":[-6,2],"f":[[".#....","#.....",".#....","..#...","...###"],["#.....",".#....","#.....",".#....","..####"]]},"limp":{"off":[-3,7],"f":[["..#",".#.",".#.","#.."],["..#","..#",".#.",".#."]]}},"sit":{"up":{"off":[-3,3],"f":[["###","#..","#..","#..","#..","#..","#..","#..",".#.","..#"],[".##","#..","#..","#..","#..","#..","#..","#..",".#.","..#"]]},"swish":{"off":[-4,8],"f":[["#...","#...",".#..","..#.","...#"],["....","##..","..#.","..#.","...#"]]},"lash":{"off":[-5,1],"f":[["#.#..",".###.","#####",".####","..###","...##","....#","....#","...#.","..#.."],["..#.#",".###.","#####","####.","..###","...##","....#","....#","...#.","..#.."]]},"limp":{"off":[-6,9],"f":[["#.....","#.....",".#....","..####"],[".#....","#.....",".#....","..####"]]}},"hunch":{"limp":{"off":[-5,6],"f":[["#....","#....",".#...","..###"],[".#...","#....",".#...","..###"]]}},"sulk":{"limp":{"off":[-6,9],"f":[["#.....","#.....",".#....","..####"],[".#....","#.....",".#....","..####"]]}}},"loaf":[[".........#.....#.",".........##...##.",".........#######.","........#########","........#########","........###a###a#",".##########a###a#","#################","############.###.","############.....",".###########....."]],"curl":[["..........#..#.","....######.###.","..############.",".##############","###############","###############",".#############."],["...............","..........#..#.","....######.###.","..############.",".##############","###############",".#############."]],"hunch":[["##.......##",".#########.",".#########.",".##a###a##.","..#######..","...#####...",".#########.","###########","###########","###########",".##.###.##."]],"sulk":[["..#.....#..","..##...##..","..#######..",".#########.",".#########.",".#########.","..#######..","...#####...","..#######..",".#########.","##########.","##########.","##########.",".##.##.##.."]],"beg":[["..#.....#..","..##...##..","..#######..",".#########.",".#########.",".##a###a##.",".##a###a##.","..#######..","...#####...",".#.#####.#.",".#########.","..#######..","..#######..","..#######..","..##...##..",".###...###."]],"crouch":[["..#.....#..","..##...##..","..#######..",".#########.",".#########.",".##a###a##.",".##a###a##.","..#######..","..#######..",".#########.","##########.","##########.",".##.##.##.."]],"sit_sk":[["..#.....#..","..##...##..","..#######..",".##WWWWW##.",".#WWWWWWW#.",".#W##W##W#.",".#W##W##W#.","..#WW#WW#..","...W#W#W...","..#######..",".##w#w#w##.","##########.","###w#w#w##.",".##.##.##.."]],"walk_sk":[[".........#.....#.",".........##...##.",".........#######.","........##WWWWW##","........#WWWWWWW#","........#W##W##W#",".########W##W##W#","##########WW#WW##","##w#w#w#w##W#W#W.","###########......",".##......##......",".#........##....."],[".........#.....#.",".........##...##.",".........#######.","........##WWWWW##","........#WWWWWWW#","........#W##W##W#",".########W##W##W#","##########WW#WW##","##w#w#w#w##W#W#W.","###########......","..##.....##......","..##.....##......"],[".........#.....#.",".........##...##.",".........#######.","........##WWWWW##","........#WWWWWWW#","........#W##W##W#",".########W##W##W#","##########WW#WW##","##w#w#w#w##W#W#W.","###########......","..##.....##......","...#....##......."],[".........#.....#.",".........##...##.",".........#######.","........##WWWWW##","........#WWWWWWW#","........#W##W##W#",".########W##W##W#","##########WW#WW##","##w#w#w#w##W#W#W.","###########......","..##.....##......","..##.....##......"]],"ghost":[["..l.....l..","..ll...ll..","..l.lll.l..",".l.......l.",".l.......l.",".l.a...a.l.",".l.a...a.l.","..l.....l..","...l...l...","..l.....l..",".l.......l.","llllllllll.","l.l.l.l.l.."],["..l.....l..","..ll...ll..","..l.lll.l..",".l.......l.",".l.......l.",".l.a...a.l.",".l.a...a.l.","..l.....l..","...l...l...","..l.....l..",".l.......l.","llllllllll.",".l.l.l.l.l."]],"grave":[["..#####..",".#lllll#.","#lllllll#","#ll#.#ll#","#l#####l#","#ll###ll#","#lllllll#","#lllllll#","#########"]],"suitcase":[["..#.....#...","..##...##...","..#######...",".##a###a##..",".#########..","############","#mmmmmmmmmm#","#mmmmlmmmmm#","#mmmmmmmmmm#","############"]],"G":{"heart":[".#.#.","#####","#####",".###.","..#.."],"note":[".##",".#.",".#.","##.","##."],"z":["###",".#.","###"],"Z":["####","..#.",".#..","####"],"cross":[".#.#.","##.##",".....","##.##",".#.#."],"sweat":[".#","##","##"],"sparkle":[".#.","###",".#."],"star":["..#..",".###.","#####",".###.",".#.#."],"cloud":[".###...","#####..","#######"],"bolt":[".#","#.",".#"],"gloom":["#.#.#",".....","#.#.#",".....","#.#.#"],"q":["##.","..#",".#.","...",".#."],"ex":["#","#","#",".","#"],"halo":[".###.","#...#",".###."],"bandage":[".#.","###",".#."],"hic":[".#.","#.#",".#."],"skull":[".###.","#.#.#","#####",".#.#."],"bubble":["#############","#...........#","#...........#","#...........#","#...........#","#...........#","#...........#","#...........#","#############",".##..........","##..........."],"fish":["..####...",".######.#","#.#######",".######.#","..####..."],"drop":["..#..",".###.","#####","#####",".###."],"pill":[".#######.","#aaaa####","#aaaa####",".#######."],"dots":["#.#.#"],"puff":[".##.","####",".##."],"knife":["....######....","..##oWWWWW#...",".#WWWWWWWW####","##########a##a"],"glass":["#.#","###",".#.","###"],"bottle":[".#.","###","#a#","###"],"vits":["###","#a#","#a#","###"],"thermo":["oooor"],"fishgift":[".##.#","#####",".##.#"],"bowl":["#....#","######",".####."],"bowlfood":[".mmmm.","#mmmm#","######",".####."],"water":["#...#","#####",".###."],"waterfull":[".lll.","#lll#","#####",".###."],"litter":["#......#","########"],"clump":["mm","mm"],"stink":["#.",".#","#."],"laundry":["..ll..",".lrrl.","lmmllr"],"bin":["l.l.","####","#..#","#..#","####"],"mouse":[".##..","#####",".#.#."],"butterfly":["#.#",".#.","#.#"],"sun":[".aa.","aaaa","aaaa",".aa."],"moon":[".ll.","l...","l...",".ll."],"mug":["###.","#.##","###."]}};
/* Black cat pet: a 64x24 LCD stage. One setTimeout tick (100 ms), whole-pixel motion, SVG paths per colour. */
// paper by day, dusk by night; the eyes are the only strong colour
const CAT_PAL = { day: { bg: '#e8e0d2', W: '#f7f3ea', B2: '#4a433b', B: '#2f2a25', grid: '#ddd3c2', '#': '#2f2a25', m: '#8f8475', l: '#b9ac99', a: '#d39a3f', w: '#e8e0d2', r: '#a14b38', o: '#fbfaf6', shadow: '#d3c7b4' },
  night: { bg: '#3b352f', W: '#5c5349', B2: '#26221e', B: '#a89b89', grid: '#352f2a', '#': '#14110f', m: '#786d60', l: '#8f8475', a: '#e3b05c', w: '#3b352f', r: '#c97a64', o: '#ebe5da', shadow: '#322d28' } };
const CAT_HEAD = { sit: 5, walk: 12, loaf: 12, curl: 12, hunch: 5, sulk: 5, beg: 5, crouch: 5, sit_sk: 5, walk_sk: 12 };
const CAT_MOUTH = { walk: [16, 8], walk_sk: [16, 8] };
const CAT_TAILFAM = { sit: 'sit', crouch: 'sit', beg: 'sit', sit_sk: 'sit', hunch: 'hunch', sulk: 'sulk', walk: 'walk', walk_sk: 'walk', loaf: 'walk' };
const CAT_FLOOR = 21;

function createCatPet(svg, opt = {}) {
  const A = CAT_ART, G = A.G;
  const P = { x: 30, face: 1, pose: 'sit', frame: 0, tail: 'swish', eyes: 'open', q: [], t: 0, glyphs: [], held: null, props: [], blinkAt: 20, mood: 'ok', ctx: {} };
  let timer = null, paths = {};
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const OY = 0, H = 24;
  const put = (c, x, y) => { y += OY; if (x < 0 || x > 63 || y < 0 || y >= H) return; (paths[c] ||= []).push(`M${x} ${y}h1v1h-1z`); };
  const draw = (art, x, y, flip = false, map = null) => {
    const w = Math.max(...art.map(r => r.length));
    art.forEach((row, yy) => [...row].forEach((c, xx) => { if (c === '.') return; const px = flip ? x + (w - 1 - xx) : x + xx; put(map ? map(c, xx, yy, art) : c, px, y + yy); }));
    return w;
  };
  const W = art => Math.max(...art.map(r => r.length));
  // eyes: 'a' pixels; top pixel of a 1x2 eye vs bottom
  const eyeMap = (mode, blink) => (c, xx, yy, art) => {
    if (c !== 'a') return c;
    const top = art[yy + 1] && art[yy + 1][xx] === 'a', left = xx < W(art) / 2;
    const m = blink ? 'closed' : mode;
    switch (m) {
      case 'closed': return top ? '#' : 'm';
      case 'half': return top ? '#' : 'a';
      case 'happy': return top ? 'a' : '#';
      case 'x': return 'm';
      case 'hollow': return 'w';
      case 'tipsy': return left ? 'a' : (top ? '#' : 'm');
      case 'none': return '#';
      default: return 'a';
    }
  };
  function drawCat() {
    const pose = P.skeleton && A[P.pose + '_sk'] ? P.pose + '_sk' : P.pose, frames = A[pose], art = frames[P.frame % frames.length];
    const h = art.length, w = W(art), y = CAT_FLOOR - h + (P.hop || 0), flip = P.face < 0, x = P.x;
    // tail behind
    const fam = CAT_TAILFAM[P.pose], tl = fam && P.tail && A.tail[fam] && A.tail[fam][P.tail];
    if (tl) { const tf = tl.f[Math.floor(P.t / (P.tail === 'lash' ? 1 : P.tail === 'up' ? 2 : 5)) % tl.f.length], tw = W(tf);
      const tx = flip ? x + w - (tl.off[0] + tw) : x + tl.off[0]; draw(tf, tx, y + tl.off[1], flip); }
    const blink = P.eyes !== 'closed' && P.t >= P.blinkAt && P.t < P.blinkAt + 2;
    if (P.t >= P.blinkAt + 2) P.blinkAt = P.t + rnd(30, 60);
    draw(art, x, y, flip, eyeMap(P.eyes, blink && !['none', 'hollow', 'x'].includes(P.eyes)));
    P.box = { x, y, w, h, head: flip ? x + w - 1 - (CAT_HEAD[P.pose] || 5) : x + (CAT_HEAD[P.pose] || 5) };
    if (P.held) { const m = CAT_MOUTH[P.pose] || [w - 1, 9]; const g = m[0] - 2, kx = flip ? x + w - 1 - g - W(G[P.held]) + 1 : x + g; draw(G[P.held], kx, y + m[1] - 4 + (P.frame & 1), !flip, c => c === 'o' && P.t % 30 > 2 ? 'l' : c); }
  }
  // glyph helpers
  const above = (g, dx = 0, dy = 0, col) => { const b = P.box, art = G[g]; draw(art, Math.round(b.head - W(art) / 2) + dx, b.y - art.length - 1 + dy, false, col ? (c => c === '#' ? col : c) : null); };
  const bubble = icon => { const b = P.box, art = G[icon], right = b.x + b.w + 14 <= 64, bx = right ? b.x + b.w : b.x - 13, by = Math.max(0, b.y - 6), bcol = c => c === '#' ? 'B' : c;
    draw(right ? G.bubble : G.bubble.map(r => [...r].reverse().join('')), bx, by, false, bcol);
    for (let yy = 1; yy < 8; yy++) for (let xx = 1; xx < 12; xx++) put('W', bx + xx, by + yy); draw(art, bx + 1 + Math.floor((11 - W(art)) / 2), by + 1 + Math.floor((7 - art.length) / 2), false, bcol); };

  function scene() {
    const c = P.ctx, night = !!c.night;
    // floor line + window
    for (let x = 0; x < 64; x++) put('l', x, CAT_FLOOR + 1);
    // window: arched, open sky (no bars), a little sill
    draw(['...mmmmmm...', '..mWWWWWWm..', '.mWWWWWWWWm.', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mWWWWWWWWWWm', 'mmmmmmmmmmmm'], 1, 1, false, c => c === 'W' ? (night ? 'B2' : 'W') : c);
    if (c.weather === 'rain') for (let i = 0; i < 5; i++) { const y = 3 + ((P.t + i * 3) % 12); put('m', 3 + i * 2, y); }
    else if (c.weather === 'snow') for (let i = 0; i < 5; i++) { const y = 3 + ((Math.floor(P.t / 2) + i * 3) % 12); put('o', 4 + ((i * 2) % 6), y); }
    else draw(night ? G.moon : G.sun, 5, 4, false, night ? (() => 'a') : null);
    if (night) [[20, 3], [33, 1], [45, 4], [58, 2]].forEach(([x, y], i) => { if ((P.t + i * 7) % 20 > 4) put('l', x, y); });
    // bowls
    draw(c.fed < .35 ? G.bowl : G.bowlfood, 51, CAT_FLOOR - (c.fed < .35 ? 2 : 3));
    draw(c.thirsty < .35 ? G.water : G.waterfull, 58, CAT_FLOOR - (c.thirsty < .35 ? 2 : 3));
    // litter box + mess from Home
    draw(G.litter, 1, CAT_FLOOR - 1);
    if (c.nodrink) { draw(G.glass, 55, CAT_FLOOR - 9); for (let k = 0; k < 5; k++) put('r', 54 + k, CAT_FLOOR - 10 + k); }
    const home = c.home ?? 1;
    if (home < .6) draw(G.clump, 3, CAT_FLOOR - 2);
    if (home < .4) { draw(G.clump, 6, CAT_FLOOR - 2); draw(G.stink, 4 + (P.t % 10 < 5 ? 0 : 1), CAT_FLOOR - 6, false, () => 'm'); draw(G.laundry, 15, CAT_FLOOR - 2); }
    if (home < .2) { draw(G.bin, 22, CAT_FLOOR - 4); [[0, 0], [1, 1]].forEach((_, i) => { const a = (P.t / 3 + i * 3) % 6.28; put('#', 5 + Math.round(Math.cos(a) * 3), CAT_FLOOR - 7 + Math.round(Math.sin(a) * 2)); }); }
    // corner status
    if (P.mood === 'sick' || P.skeleton) { draw(G.skull, 58, 0); }
    if (P.skeleton) { const beat = Math.floor(P.t / (P.mood === 'dead' ? 99 : 6)) % 6; for (let x = 0; x < 9; x++) put('m', 48 + x, (x === 4 && beat < 2) ? 0 : (x === 5 && beat < 2) ? 2 : 1); }
  }

  // ---- behaviours ----
  const Q = (...a) => P.q.push(...a);
  const walkTo = (x, spd = 2, gait = 'walk') => ({ k: 'walk', x: Math.max(0, Math.min(63 - 17, x)), spd, gait });
  const stay = (pose, ticks, extra = {}) => ({ k: 'stay', pose, ticks, ...extra });
  const fx = f => ({ k: 'fx', f });
  const MOODS = {
    ok: { tail: 'swish', eyes: 'open', plan() { Q(walkTo(rnd(14, 40)), stay('sit', rnd(20, 40)), walkTo(rnd(14, 40)), stay('loaf', rnd(20, 40))); } },
    happy: { tail: 'up', eyes: 'happy', glyph(t) { if (t % 40 < 14) above('heart', 0, -Math.floor((t % 40) / 5), 'r'); },
      plan() { Q(walkTo(rnd(14, 44), 1), stay('crouch', 2), { k: 'hop' }, stay('sit', 20), walkTo(rnd(14, 44), 1), stay('sit', 15)); } },
    glow: { tail: 'up', eyes: 'happy', glyph(t) { [[-8, 2], [7, 0], [0, -3]].forEach(([dx, dy], i) => { if ((t + i * 4) % 12 < 6) above('sparkle', dx, dy, 'a'); }); },
      plan() { Q(walkTo(28), stay('sit', 60, { eyes: t => (t % 40 < 10 ? 'closed' : t % 40 < 14 ? 'half' : 'happy') })); } },
    proud: { tail: 'up', eyes: 'happy', glyph(t) { above('star', 0, t % 10 < 5 ? 0 : -1, 'a'); }, props: () => [['fishgift', 'm', P.face > 0 ? P.box.x + P.box.w + 1 : P.box.x - 6, CAT_FLOOR - 2]],
      plan() { Q(stay('crouch', 3), stay('beg', 50)); } },
    asleep: { night: true, tail: null, eyes: 'closed', glyph(t) { const k = Math.floor(t / 6) % 4; ['z', 'z', 'Z'].slice(0, k).forEach((g, i) => above(g, 4 + i * 3, -i * 2 - 1, 'l')); },
      plan() { Q(stay('curl', 100, { frames: t => Math.floor(t / 10) % 2 })); } },
    sleepy: { tail: 'flat', eyes: 'half', glyph(t) { if (t % 30 < 18) above('z', 5, -Math.floor((t % 30) / 6)); },
      props: () => [], plan() { Q(walkTo(26, 3), stay('loaf', 70, { eyes: t => (t % 35 < 12 ? 'closed' : 'half') })); } },
    hungry: { tail: 'up', eyes: 'open', glyph(t) { if (t % 30 < 22) bubble('fish'); },
      plan() { Q(walkTo(36, 1), { k: 'face', d: 1 }, stay('sit', 15), stay('beg', 8), stay('sit', 6), stay('beg', 8), stay('sit', 15)); } },
    thirsty: { tail: 'up', eyes: 'open', glyph(t) { if (t % 30 < 22) bubble('drop'); },
      plan() { Q(walkTo(44, 1), { k: 'face', d: 1 }, stay('sit', 40)); } },
    sad: { tail: 'limp', eyes: 'none', glyph(t) { above('cloud', 0, -2, 'm'); const k = t % 8; put('l', P.box.head - 2, P.box.y - 4 + Math.floor(k / 2)); put('l', P.box.head + 2, P.box.y - 4 + Math.floor(((k + 4) % 8) / 2)); },
      plan() { Q(walkTo(14, 3), stay('sulk', 80)); } },
    stormy: { tail: 'lash', eyes: 'half', glyph(t) { if (t % 6 < 3) above('cross', 5, 0, 'r'); else above('cross', 5, 0, 'r'); if (t % 12 < 2) above('bolt', -4, -1, 'a'); above('cloud', -4, -4, 'm'); },
      plan() {  // carry the knife, drop it, stomp away, sulk, come back, pick it up
        Q(fx(() => { if (!P.knifeX) P.held = 'knife'; }), walkTo(rnd(25, 28), 2), stay('crouch', 2), fx(() => { P.held = null; P.knifeX = P.face > 0 ? P.box.x + P.box.w : P.box.x - 15; }),
          walkTo(rnd(36, 38), 1), stay('sit', rnd(30, 50)), fx(() => {}), { k: 'walk', toKnife: true, spd: 2, gait: 'walk' }, stay('crouch', 2), fx(() => { P.held = 'knife'; P.knifeX = null; })); },
      props: () => P.knifeX != null ? [['knife', null, P.knifeX, CAT_FLOOR - 3]] : [] },
    tipsy: { tail: 'wavy', eyes: 'tipsy', glyph(t) { [0, 1, 2].forEach(i => { const k = (t + i * 7) % 21; if (k < 14) put('l', P.box.head + 3 + (i % 2), P.box.y - 1 - Math.floor(k / 3)); }); },
      props: () => [['glass', null, 44, CAT_FLOOR - 4]], plan() { Q(walkTo(rnd(14, 38), 2), { k: 'sway', ticks: 20 }, walkTo(rnd(14, 38), 3), { k: 'sway', ticks: 20 }); } },
    vits: { tail: 'swish', eyes: 'open', glyph(t) { if (t % 30 < 22) bubble('pill'); if (t % 30 >= 22) above('q', 0, 0); },
      props: () => [['vits', null, 32 + (P.bat ? 1 : 0), CAT_FLOOR - 4]], plan() { Q(walkTo(22, 2), { k: 'face', d: 1 }, stay('sit', 20), fx(() => { P.bat = 1; }), stay('beg', 4), fx(() => { P.bat = 0; }), stay('sit', 20)); } },
    sick: { tail: 'limp', eyes: 'half', glyph(t) { bubble('dots'); }, plan() { Q(walkTo(32, 4), stay('hunch', 80, { wobble: true })); } },
    dead: { dead: true, plan() { Q(stay('none', 100)); } },
    holiday: { tail: null, holiday: true, glyph(t) { if (t % 40 < 20) draw(G.note, 36, 6 - Math.floor((t % 40) / 7), false, () => 'm'); }, plan() { Q(stay('none', 100)); } },
  };

  function step() {
    const M = MOODS[P.mood] || MOODS.ok; let a = P.q[0];
    if (!a) { M.plan(); a = P.q[0]; }
    P.tail = M.tail; P.eyes = (a && typeof a.eyes === 'function') ? a.eyes(P.t) : (P.skeleton ? 'hollow' : M.eyes);
    if (a.k === 'walk') {
      const tx = a.toKnife ? (P.knifeX != null ? P.knifeX - (P.knifeX > P.x ? 14 : -2) : P.x) : a.x;
      P.pose = a.gait; if (tx === P.x) { P.q.shift(); P.pose = 'sit'; return; }
      P.face = tx > P.x ? 1 : -1; a.n = (a.n || 0) + 1;
      const spd = (P.skeleton ? 2 : 1) * a.spd;
      if (a.n % spd === 0) { P.x += P.face; P.frame = (P.frame + 1) % 4; }
    } else if (a.k === 'stay') {
      P.pose = a.pose; P.frame = a.frames ? a.frames(P.t) : 0; a.n = (a.n || 0) + 1;
      if (a.wobble) P.x += (P.t % 8 === 0 ? 1 : P.t % 8 === 4 ? -1 : 0);
      if (a.n >= a.ticks) P.q.shift();
    } else if (a.k === 'hop') { a.n = (a.n || 0) + 1; P.pose = 'sit'; P.hop = [-1, -3, -3, -2, -1, 0][a.n - 1] || 0; if (a.n >= 6) { P.hop = 0; P.q.shift(); } }
    else if (a.k === 'sway') { a.n = (a.n || 0) + 1; P.pose = 'sit'; P.x += (a.n % 6 === 0 ? 1 : a.n % 6 === 3 ? -1 : 0); if (a.n >= a.ticks) P.q.shift(); }
    else if (a.k === 'face') { P.face = a.d; P.q.shift(); }
    else if (a.k === 'fx') { a.f(); P.q.shift(); }
  }

  function render() {
    paths = {}; const M = MOODS[P.mood] || MOODS.ok, night = !!(M.night || P.ctx.night), pal = CAT_PAL[night || document.documentElement.dataset.look === 'night' ? 'night' : 'day'];
    P.ctx.night = night; scene();
    for (const [g, col, x, y] of (M.props ? M.props() : [])) draw(G[g], x, y, false, col ? (c => c === '#' ? col : c) : null);
    if (M.dead) { draw(A.grave[0], 40, CAT_FLOOR - 9); draw(A.ghost[Math.floor(P.t / 6) % 2], 26, 4 + (Math.floor(P.t / 6) % 2)); draw(G.halo, 29, 1 + (Math.floor(P.t / 6) % 2), false, () => 'a'); P.box = { x: 26, y: 4, w: 11, h: 13, head: 31 }; }
    else if (M.holiday) { draw(A.suitcase[0], 24, CAT_FLOOR - 10, false, eyeMap('happy', P.t % 50 < 2)); P.box = { x: 24, y: 11, w: 12, h: 10, head: 29 }; }
    else drawCat();
    if (M.glyph && P.box) M.glyph(P.t);
    // svg
    const order = ['B2', 'W', 'l', 'm', 'B', '#', 'w', 'a', 'r', 'o'];
    const shadow = (paths['#'] || []).join('');
    svg.innerHTML = `<rect width="64" height="${H}" fill="${pal.bg}"/><path d="${shadow}" fill="${pal.shadow}" transform="translate(.35 .35)"/>` +
      order.filter(c => paths[c]).map(c => `<path fill="${pal[c]}" d="${paths[c].join('')}"/>`).join('') +
      `<rect width="64" height="${H}" fill="url(#lcdgrid)" opacity=".5"/>`;
  }
  function tick() { if (!svg.isConnected) { timer = null; return; } if (document.hidden) { timer = setTimeout(tick, 500); return; } P.t++; step(); render(); timer = setTimeout(tick, opt.reduced ? 250 : 100); }
  return {
    setMood(m, ctx = {}) { P.mood = m; P.q = []; P.held = null; P.knifeX = null; P.hop = 0; P.ctx = Object.assign({ fed: 1, thirsty: 1, home: 1 }, ctx); P.skeleton = !!ctx.skeleton; if (m === 'stormy') { P.held = 'knife'; P.x = Math.max(P.x, 38); } },
    start() { if (!timer) tick(); }, stop() { clearTimeout(timer); timer = null; }, state: P,
  };
}
