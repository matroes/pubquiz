// v11.5: a drawn decor for every theme. Everything is made here in the browser: nothing is downloaded or stored.
// A scene is a list of layers in a field of 1200 x 600. A string is a still drawing; mv() is a part that moves.
// Moving parts are separate small elements that only change transform or opacity, so an old tv or phone can keep up.

const mv = (x, y, w, h, svg, anim, dur, delay = 0, origin = '50% 50%') => ({ x, y, w, h, svg, anim, dur, delay, origin });
const rnd = (i, m) => ((i * 9301 + 49297) % 233280) / 233280 * m;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const sky = (a, b) => `<defs><linearGradient id="~g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1200" height="600" fill="url(#~g)"/>`;
const at = (x, y, s, svg, r = 0, flip = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s * flip} ${s})">${svg}</g>`;

// ---------- parts ----------
const star = (x, y, r, c) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1L.22-.22 1 0 .22.22 0 1-.22.22-1 0-.22-.22Z" fill="${c}"/>`;
const STAR5 = 'M0-1L.24-.31 .95-.31 .38.12 .59.81 0 .38-.59.81-.38.12-.95-.31-.24-.31Z';
const HEART = 'M0 30C-52-4-34-42-12-38-4-37 0-30 0-26 0-30 4-37 12-38 34-42 52-4 0 30Z';
const heart = (x, y, s, c, r = 0) => at(x, y, s, `<path d="${HEART}" fill="${c}"/>`, r);
const tree = (x, y, s, c1, c2) => at(x, y, s, `<rect x="-7" y="-14" width="14" height="22" fill="#5b3a21"/>${[[0, 62, 70], [-34, 50, 62], [-66, 36, 54]].map(([dy, w, h]) => `<path d="M0 ${dy - h - 14}L${w} ${dy - 10}Q0 ${dy + 4} ${-w} ${dy - 10}Z" fill="${c1}"/><path d="M0 ${dy - h - 14}L${w * 0.45} ${dy - h * 0.35}Q0 ${dy - h * 0.25} ${-w * 0.45} ${dy - h * 0.35}Z" fill="${c2}"/>`).join('')}`);
const pump = (x, y, s) => at(x, y, s, '<path d="M-4-64q4-22 20-24l4 8q-12 2-14 18z" fill="#4d7c0f"/><ellipse cx="-34" cy="-30" rx="28" ry="33" fill="#ea580c"/><ellipse cx="34" cy="-30" rx="28" ry="33" fill="#ea580c"/><ellipse cx="0" cy="-30" rx="34" ry="37" fill="#fb7a1e"/><path d="M-30-38l14-12 6 14zM30-38l-14-12-6 14zM-34-22q34 30 68 0l-10 4-8-5-8 8-9-6-9 6-8-8-8 5z" fill="#ffd45e"/>');
const bat = (x, y, s) => at(x, y, s, '<path d="M0 6Q-6-4-10 2-24-16-50-10-38 0-38 12-26 4-18 14-10 8 0 22 10 8 18 14 26 4 38 12 38 0 50-10 24-16 10 2 6-4 0 6Z" fill="#0b0414"/>');
const palm = (x, y, s, f = 1) => at(x, y, s, `<path d="M-8 0Q6-110 40-190L52-186Q26-100 14 0Z" fill="#7c4a21"/>${[-160, -125, -60, -20, 15].map(a => `<path transform="translate(46 -190) rotate(${a})" d="M0 0Q50-34 118 4 58-10 0 10Z" fill="#137547"/>`).join('')}<circle cx="42" cy="-180" r="9" fill="#5b3414"/><circle cx="56" cy="-178" r="9" fill="#6b3f1a"/>`, 0, f);
const dancer = (x, y, s, f = 1) => at(x, y, s, '<g stroke="#0b0030" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" fill="none"><circle cx="0" cy="-140" r="11" fill="#0b0030"/><path d="M0-112L-2-66M0-108L28-132 44-168M0-108L-28-92-20-68M-2-66L-26-34-22 0M-2-66L24-38 34 0"/></g>', 0, f);
const beer = (x, y, s = 1, f = 1) => at(x, y, s, '<path d="M34-78h22q12 0 12 14v24q0 14-12 14H34" fill="none" stroke="#e9eef7" stroke-width="9"/><path d="M-36-100H36L30 0H-30Z" fill="#f5b32d"/><path d="M-42-98q0-22 20-20 8-16 26-8 18-8 26 8 16 2 12 22z" fill="#fff"/><path d="M-16-80l3 66M10-80l-2 66" stroke="#ffd874" stroke-width="6"/>', 0, f);
const balloon = (x, y, s, c) => at(x, y, s, `<path d="M0 44Q-14 80 2 112T0 160" fill="none" stroke="#fff" stroke-width="2.5" opacity=".6"/><ellipse rx="34" ry="42" fill="${c}"/><path d="M-7 50L0 40 7 50Z" fill="${c}"/><ellipse cx="-12" cy="-16" rx="7" ry="12" fill="#fff" opacity=".4" transform="rotate(20 -12 -16)"/>`);
const gift = (x, y, w, h, c, r) => `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" rx="4" fill="${c}"/><rect x="-7" y="${-h}" width="14" height="${h}" fill="${r}"/><rect x="${-w / 2}" y="${-h * 0.6}" width="${w}" height="12" fill="${r}"/><path d="M0 ${-h}q-34-34-34-10 0 12 34 10 34 2 34-10 0-24-34 10z" fill="none" stroke="${r}" stroke-width="8"/></g>`;
const flute = (x, y, s, r = 0) => at(x, y, s, '<path d="M-19-150H19Q22-86 4-74V-10L24 0H-24L-4-10V-74Q-22-86-19-150Z" fill="#fff" opacity=".35"/><path d="M-18-128H18Q18-88 0-80-18-88-18-128Z" fill="#ffd978"/>', r);
const flower = (x, y, r, c, m = '#ffd166') => `<g transform="translate(${x} ${y})">${times(6, i => `<circle cx="${(Math.cos(i * 1.047) * r * 0.62).toFixed(1)}" cy="${(Math.sin(i * 1.047) * r * 0.62).toFixed(1)}" r="${r * 0.48}" fill="${c}"/>`)}<circle r="${r * 0.36}" fill="${m}"/></g>`;
const cloud = (x, y, s, c = '#fff', o = 1) => at(x, y, s, `<path opacity="${o}" d="M-70 20a24 24 0 0 1 6-47 34 34 0 0 1 62-14 28 28 0 0 1 46 14 24 24 0 0 1 22 47z" fill="${c}"/>`);
// A string of little flags along the same line as the lights of the Christmas decor.
const wireY = x => { const t = (x % 300) / 300; return 18 + 144 * t * (1 - t) - 2; };
const wire = c => `<path d="M0 18Q150 90 300 18Q450 90 600 18Q750 90 900 18Q1050 90 1200 18" fill="none" stroke="${c}" stroke-width="4"/>`;
const flags = cols => times(24, i => { const x = 25 + i * 50, y = wireY(x); return `<path d="M${x - 17} ${wireY(Math.max(0, x - 17)).toFixed(1)}L${x + 17} ${wireY(x + 17).toFixed(1)}L${x} ${(y + 42).toFixed(1)}Z" fill="${cols[i % cols.length]}"/>`; });
const bulbs = (cols, pick) => times(17, i => { if (i % 2 !== pick) return ''; const x = 36 + i * 70.5, y = wireY(x), c = cols[i % cols.length]; return `<ellipse cx="${x}" cy="${y + 16}" rx="8" ry="12" fill="${c}"/><circle cx="${x}" cy="${y + 16}" r="22" fill="${c}" opacity=".2"/>`; });
const lights = cols => [mv(0, 0, 1200, 120, bulbs(cols, 0), 'twinkle', 3), mv(0, 0, 1200, 120, bulbs(cols, 1), 'twinkle', 3, 1.5)];
// Small things that fall (or rise): one field that repeats itself every 600, so it never stops or jumps.
const field = (n, seed, dur, f, anim = 'fall') => { const one = times(n, i => f(rnd(i * 7 + seed, 1200), rnd(i * 13 + seed * 3, 600), i)); return mv(0, -600, 1200, 1200, `<g>${one}</g><g transform="translate(0 -600)">${one}</g>`, anim, dur); };
const confettiField = (cols, dur = 26) => field(46, 3, dur, (x, y, i) => `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${7 + i % 4}" height="${11 + i % 5}" rx="2" fill="${cols[i % cols.length]}" transform="rotate(${i * 47 % 180} ${x.toFixed(0)} ${y.toFixed(0)})" opacity=".9"/>`);
const twinkles = (n, maxY, c = '#fff') => [0, 1].map(k => mv(0, 0, 1200, 600, times(n, i => star(rnd(i * 17 + k * 5 + 2, 1200), rnd(i * 23 + k * 9 + 4, maxY), 4 + i % 6, c)), 'twinkle', 4, k * 2));
const windows = (x, y, w, h, c, seed) => times(Math.floor(w / 20) * Math.floor(h / 28), i => { const cols = Math.floor(w / 20); return (i * 7 + seed) % 5 < 2 ? `<rect x="${x + 7 + (i % cols) * 20}" y="${y + 12 + Math.floor(i / cols) * 28}" width="8" height="13" fill="${c}"/>` : ''; });
const skyline = (list, c, win) => list.map(([x, w, h], i) => `<rect x="${x}" y="${600 - h}" width="${w}" height="${h}" fill="${c}"/>${win ? windows(x, 600 - h, w, h - 60, win, i * 3) : ''}`).join('');
const burst = (x, y, r, c, c2, dur, delay) => mv(x - r, y - r, r * 2, r * 2, `<g stroke-linecap="round">${times(14, i => { const a = i * Math.PI / 7, C = Math.cos(a), S = Math.sin(a), k = i % 2 ? 0.72 : 1; return `<path d="M${(x + C * r * 0.35).toFixed(1)} ${(y + S * r * 0.35).toFixed(1)}L${(x + C * r * 0.85 * k).toFixed(1)} ${(y + S * r * 0.85 * k).toFixed(1)}" stroke="${i % 2 ? c2 : c}" stroke-width="5"/><circle cx="${(x + C * r * 0.94 * k).toFixed(1)}" cy="${(y + S * r * 0.94 * k).toFixed(1)}" r="5" fill="${i % 2 ? c2 : c}"/>`; })}</g>`, 'burst', dur, delay);
const wheel = (x, y, r, inner, dur) => mv(x - r, y - r, r * 2, r * 2, inner, 'spin', dur);

// ---------- the scenes ----------
const XMAS = ['#ff5d5d', '#ffd166', '#5ee38b', '#6ec6ff'];
const PARTY = ['#ff5d8f', '#ffd166', '#5ee3c1', '#6ec6ff', '#c79bff'];
const SCENES = {
  standaard: () => [
    sky('#14213d', '#3a2a4d') + '<path d="M0 520H1200V600H0Z" fill="#7a4a24"/><path d="M0 520H1200V534H0Z" fill="#a06a38"/>',
    ...[180, 420, 780, 1020].map((x, i) => { const y = i % 2 * 20; return mv(x - 170, 0, 340, 520, `<path d="M${x} 0V${50 + y}" stroke="#0b1226" stroke-width="5"/><path d="M${x - 42} ${90 + y}L${x - 170} 520H${x + 170}L${x + 42} ${90 + y}Z" fill="#fca311" opacity=".11"/><path d="M${x - 42} ${90 + y}Q${x} ${10 + y} ${x + 42} ${90 + y}Z" fill="#fca311"/><ellipse cx="${x}" cy="${90 + y}" rx="24" ry="8" fill="#fff3d1"/>`, 'sway', 7 + i, i * 1.7, '50% 0'); }),
    [110, 220, 970, 1080].map(x => beer(x, 522)).join(''),
    ...[110, 220, 970, 1080].map((x, i) => mv(x - 26, 430, 52, 90, `<circle cx="${x - 12}" cy="512" r="4" fill="#fff" opacity=".8"/><circle cx="${x + 8}" cy="502" r="3" fill="#fff" opacity=".8"/>`, 'bubble', 3 + i * 0.4, i)),
  ],
  kerst: () => [
    sky('#0b2f3a', '#1c6b52'),
    field(36, 1, 34, (x, y, i) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${1.5 + i % 3}" fill="#fff" opacity=".6"/>`),
    `<path d="M0 470Q260 380 560 460T1200 430V600H0Z" fill="#a9cdd3"/>${tree(110, 500, 1.35, '#14532d', '#f0f9ff')}${tree(235, 520, 0.95, '#166534', '#f0f9ff')}${tree(1080, 500, 1.45, '#14532d', '#f0f9ff')}${tree(955, 520, 0.9, '#166534', '#f0f9ff')}<path d="M0 530Q320 470 640 525T1200 505V600H0Z" fill="#fff"/>${wire('#092b22')}`,
    ...lights(XMAS),
    field(26, 5, 20, (x, y, i) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${3 + i % 3}" fill="#fff" opacity=".85"/>`),
  ],
  oudnieuw: () => [
    sky('#0b0b1e', '#3a2566'), ...twinkles(16, 330),
    burst(190, 190, 120, '#ffd166', '#ff5d8f', 5, 0), burst(1000, 170, 135, '#6ec6ff', '#ffffff', 6, 2.2), burst(830, 90, 75, '#ff5d8f', '#ffd166', 5, 3.6), burst(380, 95, 70, '#5ee38b', '#ffffff', 6.5, 4.4),
    skyline([[0, 90, 190], [100, 70, 250], [180, 110, 160], [300, 80, 210], [390, 110, 130], [510, 90, 170], [610, 120, 120], [740, 80, 200], [830, 110, 150], [950, 70, 240], [1030, 90, 180], [1130, 80, 220]], '#0a0820', '#ffd166'),
    `<path d="M0 560H1200V600H0Z" fill="#05040f"/>${flute(120, 592, 1.15, -9)}${flute(178, 592, 1.15, 9)}${flute(1030, 592, 1.15, -9)}${flute(1088, 592, 1.15, 9)}`,
    ...[[118, 0], [180, 1.2], [1028, 0.6], [1090, 1.8]].map(([x, d]) => mv(x - 14, 440, 28, 60, `<circle cx="${x - 5}" cy="494" r="3" fill="#fff"/><circle cx="${x + 5}" cy="486" r="2.5" fill="#fff"/>`, 'bubble', 2.6, d)),
  ],
  pasen: () => [
    sky('#2b6f86', '#6fb08a'),
    mv(120, 60, 260, 120, cloud(230, 130, 1.3, '#fff', 0.42), 'drift', 26), mv(820, 40, 260, 120, cloud(960, 110, 1.5, '#fff', 0.42), 'drift', 32, 9),
    '<path d="M0 450Q300 360 640 440T1200 410V600H0Z" fill="#4c9a5b"/>',
    mv(870, 380, 120, 140, at(930, 505, 1, '<ellipse cx="-14" cy="-92" rx="10" ry="34" fill="#f3ebe4" transform="rotate(-8 -14 -92)"/><ellipse cx="14" cy="-92" rx="10" ry="34" fill="#f3ebe4" transform="rotate(8 14 -92)"/><ellipse cx="-14" cy="-90" rx="4" ry="22" fill="#f4a9b8" transform="rotate(-8 -14 -90)"/><ellipse cx="14" cy="-90" rx="4" ry="22" fill="#f4a9b8" transform="rotate(8 14 -90)"/><ellipse cy="-18" rx="38" ry="34" fill="#f3ebe4"/><circle cy="-56" r="27" fill="#fbf6f1"/><circle cx="-10" cy="-60" r="3.6" fill="#2b2b2b"/><circle cx="10" cy="-60" r="3.6" fill="#2b2b2b"/><path d="M-4-50h8l-4 5z" fill="#e8798f"/>'), 'hop', 3.6, 0, '50% 100%'),
    `<path d="M0 510Q320 440 660 505T1200 480V600H0Z" fill="#357a45"/>${[[70, 560, -8, '#ff8fab', '#fff'], [150, 575, 6, '#ffd166', '#7c5cff'], [232, 562, 12, '#7cc6fe', '#fff'], [1010, 570, -10, '#c79bff', '#ffe066'], [1090, 558, 4, '#ff9f6b', '#fff'], [1160, 575, 10, '#5ee3c1', '#ff5d8f']].map(([x, y, r, c, d]) => at(x, y, 1, `<path d="M0-88C28-88 40-50 40-34A40 36 0 0 1-40-34C-40-50-28-88 0-88Z" fill="${c}"/><path d="M-39-40l13-10 13 10 13-10 13 10 13-10 13 10v14l-13-10-13 10-13-10-13 10-13-10-13 10z" fill="${d}"/><circle cx="-10" cy="-66" r="5" fill="${d}"/><circle cx="12" cy="-68" r="5" fill="${d}"/>`, r)).join('')}`,
    ...[[30, '#ff5d8f'], [300, '#ffe066'], [345, '#ff8fab'], [840, '#ffe066'], [885, '#ff5d8f'], [955, '#c79bff']].map(([x, c], i) => mv(x - 25, 480, 50, 110, `<path d="M${x} 590V520" stroke="#1f5a30" stroke-width="6"/><path d="M${x} 575q-22-8-22-34 20 6 22 34z" fill="#2f7d43"/><path d="M${x - 17} 494l9 9 8-13 8 13 9-9q6 34-17 36-23-2-17-36z" fill="${c}"/>`, 'sway', 4 + i % 3, i * 0.7, '50% 100%')),
  ],
  sinterklaas: () => [
    sky('#1b1033', '#7a2331'), ...twinkles(14, 260, '#ffe6a8'),
    '<circle cx="250" cy="120" r="100" fill="#ffe9a8" opacity=".13"/><circle cx="250" cy="120" r="62" fill="#ffe9a8"/>',
    `${[[-10, 110, 190, 0], [100, 90, 230, 1], [190, 100, 180, 2], [290, 85, 210, 1], [375, 100, 160, 0]].map(([x, w, h, k]) => `<path d="${k === 0 ? `M${x} ${520 - h}h12v-16h14v-16h14v-14h${w - 80}v14h14v16h14v16h12V520H${x}Z` : k === 1 ? `M${x} ${520 - h}L${x + w / 2} ${470 - h}L${x + w} ${520 - h}V520H${x}Z` : `M${x} ${520 - h}Q${x + w * 0.3} ${510 - h} ${x + w * 0.32} ${480 - h}H${x + w * 0.68}Q${x + w * 0.7} ${510 - h} ${x + w} ${520 - h}V520H${x}Z`}" fill="${['#2a0f1c', '#3a1522', '#220b18'][k]}"/>${windows(x + 8, 526 - h, w - 16, h - 30, '#ffc857', x + 11)}`).join('')}`,
    '<path d="M0 490H1200V600H0Z" fill="#14233f"/>',
    ...[0, 1, 2].map(i => mv(985, 150, 90, 130, '<circle cx="1030" cy="250" r="22" fill="#fff" opacity=".5"/>', 'smoke', 6, i * 2)),
    mv(780, 220, 400, 320, '<path d="M800 440H1165Q1150 530 1100 535H850Q812 520 800 440Z" fill="#b3202f"/><path d="M800 440H1165L1162 456H803Z" fill="#fff"/><rect x="860" y="372" width="240" height="70" fill="#f3e6d0"/><rect x="890" y="328" width="110" height="46" fill="#f3e6d0"/><path d="M880 328H1010V318H880Z" fill="#b3202f"/><rect x="1014" y="268" width="34" height="106" fill="#1d1d2b"/><rect x="1014" y="284" width="34" height="18" fill="#f2c94c"/><g fill="#ffd166"><circle cx="890" cy="406" r="12"/><circle cx="935" cy="406" r="12"/><circle cx="980" cy="406" r="12"/><circle cx="1025" cy="406" r="12"/><circle cx="1070" cy="406" r="12"/><rect x="906" y="338" width="28" height="22"/><rect x="954" y="338" width="28" height="22"/></g><path d="M828 440V300" stroke="#3a1522" stroke-width="6"/><path d="M831 302h52l-14 16 14 16h-52z" fill="#f2c94c"/>', 'rock', 6, 0, '50% 90%'),
    mv(-100, 520, 1400, 80, '<path d="M-100 535q25-14 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0 50 0V600H-100Z" fill="#1d3a63"/>', 'wave', 6),
    `<path d="M0 548H420L400 600H0Z" fill="#4a2a1c"/><path d="M0 548H420L416 560H0Z" fill="#6b3f28"/>${gift(120, 550, 84, 70, '#c62839', '#f2c94c')}${gift(215, 550, 74, 92, '#2f6b4f', '#fff')}${gift(305, 550, 90, 58, '#f2c94c', '#b3202f')}${gift(165, 480, 60, 46, '#6a4fb3', '#ffd166')}`,
  ],
  halloween: () => [
    sky('#160726', '#6b2a5c'),
    mv(780, 0, 300, 300, '<circle cx="930" cy="150" r="140" fill="#ffe9a8" opacity=".17"/>', 'twinkle', 6),
    '<circle cx="930" cy="150" r="95" fill="#ffe9a8"/><circle cx="900" cy="130" r="16" fill="#ecd080"/><circle cx="960" cy="180" r="22" fill="#ecd080"/><path d="M0 480Q300 400 620 480T1200 450V600H0Z" fill="#1d0c2e"/>',
    ...[[860, 110, 1.1, 0], [250, 120, 1.3, 2], [420, 70, 0.8, 4], [1090, 260, 0.8, 1]].map(([x, y, s, d], i) => mv(x - 70, y - 40, 140, 80, bat(x, y, s), 'fly', 9 + i * 2, d)),
    mv(985, 330, 110, 150, '<path d="M1000 470V390a40 44 0 0 1 80 0v80l-14-12-13 12-13-12-13 12-13-12z" fill="#f4efff" opacity=".85"/><circle cx="1026" cy="388" r="6" fill="#1d0c2e"/><circle cx="1054" cy="388" r="6" fill="#1d0c2e"/><ellipse cx="1040" cy="410" rx="7" ry="10" fill="#1d0c2e"/>', 'bob', 5),
    `<path d="M70 500V330l-34-54 34 30-4-66 18 60 44-44-34 66v178z" fill="#0b0414"/><path d="M0 540Q320 490 640 540T1200 520V600H0Z" fill="#0b0414"/>${pump(190, 560, 1.15)}${pump(310, 575, 0.75)}${pump(1050, 560, 1.3)}${pump(925, 578, 0.8)}`,
    ...[[190, 560, 1.15], [1050, 560, 1.3]].map(([x, y, s], i) => mv(x - 90, y - 110, 180, 130, `<ellipse cx="${x}" cy="${y - 34 * s}" rx="${62 * s}" ry="${42 * s}" fill="#ffd45e" opacity=".28"/>`, 'flicker', 3, i)),
  ],
  zomer: () => [
    sky('#0369a1', '#3f9fc4'),
    wheel(960, 130, 130, `<g fill="#ffd60a" opacity=".5">${times(12, i => `<path d="M950 45L960 6 970 45Z" transform="rotate(${i * 30} 960 130)"/>`)}</g>`, 60),
    '<circle cx="960" cy="130" r="78" fill="#ffd60a"/>',
    mv(180, 60, 240, 110, cloud(290, 120, 1.1, '#fff', 0.42), 'drift', 30), mv(1050, 200, 200, 90, cloud(1110, 250, 0.8, '#fff', 0.42), 'drift', 24, 8),
    '<path d="M0 410H1200V600H0Z" fill="#075985"/>',
    mv(300, 310, 120, 120, '<path d="M356 318V400H312Z" fill="#fff"/><path d="M364 330V400H402Z" fill="#ffb4a2"/><path d="M304 406H416L400 426H320Z" fill="#7c2d12"/>', 'rock', 5, 0, '50% 100%'),
    mv(-100, 420, 1400, 180, '<path d="M-100 440q50-18 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0V600H-100Z" fill="#0e78ac"/>', 'wave2', 9),
    `<path d="M0 545Q360 460 700 530T1200 500V600H0Z" fill="#f2d492"/><path d="M830 545l70-60 70 60z" fill="#ef4444"/><path d="M877 545l23-60 23 60z" fill="#fff"/><rect x="897" y="540" width="6" height="45" fill="#8a5a2b"/><g transform="translate(345 566)"><circle r="24" fill="#fff"/><path d="M0 0L0-24A24 24 0 0 1 21-12ZM0 0L21 12A24 24 0 0 1 0 24ZM0 0L-21 12A24 24 0 0 1-21-12Z" fill="#ef4444"/></g>`,
    mv(-40, 250, 340, 320, palm(110, 560, 1.45), 'sway', 8, 0, '44% 97%'), mv(890, 260, 330, 300, palm(1090, 550, 1.3, -1), 'sway', 9, 3, '61% 97%'),
  ],
  oranje: () => [
    sky('#b93a00', '#f07a1a'),
    '<circle cx="600" cy="560" r="300" fill="#ffb35c" opacity=".25"/>',
    `${[[-20, 100, 250, 0], [80, 84, 290, 1], [164, 96, 235, 2], [260, 80, 270, 1], [340, 90, 205, 0], [770, 90, 210, 2], [860, 84, 265, 1], [944, 96, 230, 0], [1040, 84, 285, 1], [1124, 100, 240, 2]].map(([x, w, h, k]) => `<path d="${k === 0 ? `M${x} ${540 - h}h12v-16h13v-16h13v-14h${w - 76}v14h13v16h13v16h12V540H${x}Z` : k === 1 ? `M${x} ${540 - h}L${x + w / 2} ${490 - h}L${x + w} ${540 - h}V540H${x}Z` : `M${x} ${540 - h}Q${x + w * 0.3} ${530 - h} ${x + w * 0.32} ${500 - h}H${x + w * 0.68}Q${x + w * 0.7} ${530 - h} ${x + w} ${540 - h}V540H${x}Z`}" fill="${['#6b1f05', '#7d2807', '#591803'][k]}"/>${windows(x + 8, 548 - h, w - 16, h - 40, '#ffd08a', x + 31)}`).join('')}<path d="M0 535H1200V600H0Z" fill="#3f1002"/>`,
    ...[[122, 300], [986, 340]].map(([x, y], i) => mv(x, y - 14, 120, 90, `<path d="M${x + 3} ${y + 66}V${y - 8}" stroke="#fff" stroke-width="5"/><path d="M${x + 5} ${y}h78v14h-78z" fill="#c8102e"/><path d="M${x + 5} ${y + 14}h78v14h-78z" fill="#fff"/><path d="M${x + 5} ${y + 28}h78v14h-78z" fill="#1e4785"/><path d="M${x + 3} ${y - 12}h96l-10 5 10 5h-96z" fill="#ff9a2e"/>`, 'wind', 3.5, i, '0 50%')),
    wire('#5a1a02'), mv(0, 0, 1200, 110, flags(['#ff8a1f', '#ffffff', '#ffb35c', '#ff8a1f', '#c8102e', '#ffffff', '#1e4785']), 'flutter', 4, 0, '50% 0'),
    ...[[60, 1], [225, 0.8], [420, 0.7], [800, 0.7], [975, 0.9], [1140, 1]].map(([x, s], i) => mv(x - 45, 600, 90, 240, balloon(x, 650, s, i % 2 ? '#ffffff' : '#ff8a1f'), 'rise', 17 + i * 2, i * 4.3)),
  ],
  verjaardag: () => [
    sky('#45206b', '#b32f78'),
    ...[[55, '#ffd166', 1.1], [165, '#5ee3c1', 0.9], [270, '#ff5d8f', 1.05], [905, '#6ec6ff', 1], [1040, '#ffd166', 0.85], [1145, '#ff8fab', 1.15]].map(([x, c, s], i) => mv(x - 45, 120, 90, 260, balloon(x, 185 + (i * 53) % 90, s, c), 'bob', 5 + i % 3, i * 0.9)),
    confettiField(PARTY), wire('#2f1350'), mv(0, 0, 1200, 110, flags(PARTY), 'flutter', 4, 0, '50% 0'),
    `<path d="M0 540Q600 500 1200 540V600H0Z" fill="#2f1350"/>${[[195, 1], [1000, 1.1]].map(([x, s]) => at(x, 570, s, '<ellipse rx="125" ry="14" fill="#fff" opacity=".85"/><rect x="-98" y="-74" width="196" height="74" rx="10" fill="#ffb3c8"/><path d="M-98-64q0-12 12-12H86q12 0 12 12v14q-14 18-28 0-14 18-28 0-14 18-28 0-14 18-28 0-14 18-28 0-14 18-28 0-14 18-28 0z" fill="#fff"/><rect x="-66" y="-132" width="132" height="58" rx="10" fill="#8f5fd6"/><path d="M-66-122q0-10 10-10H56q10 0 10 10v10q-11 16-22 0-11 16-22 0-11 16-22 0-11 16-22 0-11 16-22 0-11 16-22 0z" fill="#ffe08a"/><path d="M-36-132v-34M0-132v-40M36-132v-34" stroke="#6ec6ff" stroke-width="9"/>')).join('')}`,
    ...[[195, 1], [1000, 1.1]].flatMap(([x, s], k) => [[-36, -178], [0, -184], [36, -178]].map(([dx, dy], i) => mv(x + dx * s - 14, 570 + dy * s - 20, 28, 34, `<path d="M${x + dx * s} ${570 + dy * s - 16}q13 18 0 26-13-8 0-26z" fill="#ffd166"/>`, 'flicker', 1.6 + i * 0.3, i * 0.5 + k * 0.3, '50% 90%'))),
  ],
  casino: () => [
    sky('#052414', '#0f5a35'),
    `<g fill="#fff" opacity=".05" font-size="90" font-family="serif">${times(18, i => `<text x="${(i % 6) * 210 + (Math.floor(i / 6) % 2) * 100 - 10}" y="${130 + Math.floor(i / 6) * 150}">${'♠♥♣♦'[i % 4]}</text>`)}</g><path d="M0 500Q600 420 1200 500V600H0Z" fill="#7a4a1c"/><path d="M0 516Q600 436 1200 516V600H0Z" fill="#0b6b3c"/>`,
    ...twinkles(8, 330, '#ffe08a'),
    wheel(1010, 480, 150, `<circle cx="1010" cy="480" r="148" fill="#5a2f0c"/><circle cx="1010" cy="480" r="130" fill="#d4af37"/>${times(18, i => `<path d="M1010 480L${(1010 + 124 * Math.cos(i * 0.34907)).toFixed(1)} ${(480 + 124 * Math.sin(i * 0.34907)).toFixed(1)}A124 124 0 0 1 ${(1010 + 124 * Math.cos((i + 1) * 0.34907)).toFixed(1)} ${(480 + 124 * Math.sin((i + 1) * 0.34907)).toFixed(1)}Z" fill="${i === 0 ? '#1f9d55' : i % 2 ? '#c1121f' : '#15151d'}"/>`)}<circle cx="1010" cy="480" r="74" fill="#6b3a12"/><circle cx="1010" cy="480" r="66" fill="#8a4f1c"/><path d="M1010 424V536M954 480H1066" stroke="#d4af37" stroke-width="10" stroke-linecap="round"/><circle cx="1010" cy="480" r="18" fill="#f0d27a"/><circle cx="1112" cy="480" r="8" fill="#fff"/>`, 24),
    `${[[-26, '♠', '#15151d'], [-6, '♥', '#c1121f'], [14, '♦', '#c1121f']].map(([r, s, c]) => `<g transform="translate(170 560) rotate(${r})"><rect x="-42" y="-190" width="84" height="122" rx="9" fill="#fff" stroke="#b8bfca" stroke-width="2"/><text x="-32" y="-156" font-size="32" font-weight="800" font-family="Georgia,serif" fill="${c}">A</text><text x="0" y="-108" font-size="50" text-anchor="middle" fill="${c}">${s}</text></g>`).join('')}${[[112, 6, '#c1121f'], [198, 4, '#1d4ed8'], [282, 7, '#15151d']].map(([x, n, c]) => times(n, i => `<g transform="translate(${x} ${588 - i * 13})"><ellipse rx="38" ry="13" fill="${c}"/><path d="M-38 0v-9a38 13 0 0 1 76 0v9" fill="${c}"/><ellipse cy="-9" rx="38" ry="13" fill="${c}" stroke="#fff" stroke-width="3" stroke-dasharray="12 9"/></g>`)).join('')}`,
    mv(330, 480, 90, 90, '<g transform="translate(375 532) rotate(12)"><rect x="-29" y="-29" width="58" height="58" rx="11" fill="#fff"/><g fill="#c1121f"><circle cx="-14" cy="-14" r="6"/><circle cx="14" cy="-14" r="6"/><circle r="6"/><circle cx="-14" cy="14" r="6"/><circle cx="14" cy="14" r="6"/></g></g>', 'hop', 4.5, 0, '50% 100%'),
  ],
  carnaval: () => [
    `<rect width="1200" height="600" fill="#7d1414"/>${times(16, i => { const a = i * 0.3927, b = a + 0.19635; return `<path d="M600 640L${(600 + 1300 * Math.cos(a)).toFixed(0)} ${(640 + 1300 * Math.sin(a)).toFixed(0)}L${(600 + 1300 * Math.cos(b)).toFixed(0)} ${(640 + 1300 * Math.sin(b)).toFixed(0)}Z" fill="${i % 2 ? '#155226' : '#9a5b00'}" opacity=".6"/>`; })}`,
    confettiField(['#ffd600', '#ff4d4d', '#35c46a', '#ffffff', '#4db5ff'], 22),
    ...[[40, '#ffd600', 0], [300, '#35c46a', 1.5], [880, '#4db5ff', 0.8], [1140, '#ff7ab8', 2.2]].map(([x, c, d], i) => mv(x - 40, -20, 80, 330, `<path d="M${x} -20q50 24 0 46t0 46 0 46 0 46 0 46 0 46${i % 2 ? ' 0 46' : ''}" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/>`, 'sway', 5 + i % 2, d, '50% 0')),
    ...[[205, 455, 1.1, '#7b2cbf', '#ffd600', 1], [995, 455, 1.15, '#0f7b3f', '#ff4d4d', -1]].map(([x, y, s, c, a, f], k) => mv(x - 180, y - 190, 360, 330, at(x, y, s, `${[[-34, '#35c46a'], [-14, '#ffd600'], [6, '#4db5ff'], [26, '#ff4d4d']].map(([r, q]) => `<g transform="rotate(${r} 0 0)"><path d="M0-30Q-28-100 0-160 28-100 0-30Z" fill="${q}"/><path d="M0-34V-146" stroke="#fff" stroke-width="3" opacity=".6"/></g>`).join('')}<path d="M-120-24Q-64-70 0-34 64-70 120-24 116 52 52 50 16 46 0 18-16 46-52 50-116 52-120-24Z" fill="${c}" stroke="${a}" stroke-width="7"/><path d="M-84-6Q-54-32-24-2-50 26-84-6ZM84-6Q54-32 24-2 50 26 84-6Z" fill="#2a0707"/><circle cy="-22" r="10" fill="${a}"/>`, 0, f), 'swing', 5, k * 1.4, '50% 60%')),
    `<path d="M0 552Q300 520 600 548T1200 540V600H0Z" fill="#3a0808"/>${times(40, i => `<circle cx="${i * 31 + 6}" cy="${572 + (i * 37) % 22}" r="${4 + i % 4}" fill="${['#ffd600', '#ff4d4d', '#35c46a', '#fff', '#4db5ff'][i % 5]}"/>`)}`,
  ],
  valentijn: () => [
    sky('#5c1235', '#c2406f'),
    ...twinkles(10, 300, '#ffd1dc'),
    ...[[150, 0], [1010, 7]].map(([x, d]) => mv(x - 130, 60, 300, 140, cloud(x, 140, 1.4, '#ffd1dc', 0.4), 'drift', 28, d)),
    ...[[70, 1.1, '#ff6b9d'], [190, 0.7, '#ffd1dc'], [300, 0.9, '#ff3d68'], [470, 0.5, '#ffd1dc'], [720, 0.5, '#ff6b9d'], [900, 0.8, '#ffd1dc'], [1030, 1.2, '#ff3d68'], [1150, 0.8, '#ff6b9d']].map(([x, s, c], i) => mv(x - 60, 600, 120, 120, heart(x, 660, s, c, i % 2 ? 10 : -10), 'rise', 13 + i * 1.7, i * 2.9)),
    '<path d="M0 500Q300 410 640 500T1200 470V600H0Z" fill="#7a1a42"/><path d="M0 550Q320 480 660 548T1200 525V600H0Z" fill="#4a0d28"/>',
    ...[[95, 1], [205, 0.8], [1010, 0.85], [1115, 1.05]].map(([x, s], i) => mv(x - 60, 350, 120, 240, at(x, 585, s, '<path d="M0 0V-140" stroke="#1f6b3a" stroke-width="8"/><path d="M0-50q-44-6-48-42 42 2 48 42zM0-74q40-8 44-42-40 4-44 42z" fill="#2a8a4c"/><path d="M-40-190q0 54 40 58 40-4 40-58-14 14-26 2-8 12-14 12-6 0-14-12-12 12-26-2z" fill="#d61f4b"/><path d="M-22-196q8-22 22-22t22 22q-8 28-22 30-14-2-22-30z" fill="#ff4d74"/><path d="M-8-196q8-12 16 0-2 14-8 14t-8-14z" fill="#a8123a"/>'), 'sway', 5 + i % 3, i, '50% 100%')),
  ],
  voetbal: () => [
    sky('#0b2545', '#235c80'),
    `${[110, 1090].map(x => `<rect x="${x - 5}" y="90" width="10" height="330" fill="#0a1a2f"/><rect x="${x - 55}" y="50" width="110" height="52" rx="6" fill="#0a1a2f"/>${[0, 1, 2, 3].map(i => `<circle cx="${x - 39 + i * 26}" cy="76" r="10" fill="#fffbe0"/>`).join('')}`).join('')}`,
    ...[110, 1090].map((x, i) => mv(0, 0, 1200, 430, `<path d="M${x} 90L${x < 600 ? 900 : 300} 420H${x < 600 ? 300 : 900}Z" fill="#fff" opacity=".12"/><circle cx="${x}" cy="76" r="90" fill="#fff" opacity=".1"/>`, 'twinkle', 7, i * 3)),
    '<path d="M0 388H1200V440H0Z" fill="#13304f"/>',
    ...[0, 1, 2].map(k => mv(0, 375, 1200, 50, times(62, i => `<circle cx="${(i * 19.6 + k * 7).toFixed(0)}" cy="${388 + k * 12 + (i * 5) % 6}" r="7" fill="${['#f97316', '#fff', '#3b6ef0', '#dc2626', '#f9c22e'][(i * 3 + k) % 5]}"/>`), 'cheer', 1.4, k * 0.45)),
    `<path d="M0 430H1200V600H0Z" fill="#2e8b3a"/>${times(9, i => `<path d="M${i * 150 - 75} 600L${360 + i * 60 - 30} 430H${360 + i * 60 + 30}L${i * 150 + 75} 600Z" fill="${i % 2 ? '#2e8b3a' : '#379c45'}"/>`)}<g stroke="#fff" fill="none"><path d="M40 565V425H300V535" stroke-width="7"/><path d="M40 425L70 455V545M300 425L280 450V528M70 455H280" stroke-width="3" opacity=".7"/><path d="${times(9, i => `M${66 + i * 25} 427V540`)}${times(4, i => `M44 ${450 + i * 25}H298`)}" stroke-width="1.5" opacity=".45"/></g>`,
    mv(972, 507, 76, 76, '<circle cx="1010" cy="545" r="37" fill="#fff"/><path d="M1010 525l19 14-7 22h-24l-7-22zM1010 510v15M1044 534l-15 5M1031 574l-9-13M989 574l9-13M976 534l15 5" fill="#111" stroke="#111" stroke-width="4"/>', 'bounce', 2.4, 0, '50% 100%'),
  ],
  bruiloft: () => [
    sky('#43324f', '#a5627a'),
    ...twinkles(12, 300, '#f4e1c1'), wire('#2f2238'), ...lights(['#ffe9b8']),
    '<path d="M0 480Q300 420 620 480T1200 455V600H0Z" fill="#5a4a63"/><path d="M0 545Q320 495 660 545T1200 525V600H0Z" fill="#3d3147"/>',
    ...[[70, 1], [1130, -1]].map(([x, f]) => `<path d="M${x} 590V230Q${x} 90 ${x + 190 * f} 86" fill="none" stroke="#f4e1c1" stroke-width="12" stroke-linecap="round"/>${times(15, i => { const t = i / 14, p = t < 0.6 ? [x, 580 - t / 0.6 * 350] : [x + 190 * f * ((t - 0.6) / 0.4) ** 1.5, 230 - 144 * ((t - 0.6) / 0.4) ** 0.6]; return `<ellipse cx="${p[0] + (i % 2 ? 22 : -22)}" cy="${p[1] + 8}" rx="17" ry="9" fill="#6f9a78" transform="rotate(${i * 50} ${p[0] + (i % 2 ? 22 : -22)} ${p[1] + 8})"/>${flower(p[0] + (i % 3 - 1) * 13, p[1], 24 - i % 3 * 4, ['#fff', '#f7b9c4', '#fde2cf'][i % 3], '#e8b04b')}`; })}`),
    at(960, 580, 1, '<ellipse rx="100" ry="12" fill="#f4e1c1"/><rect x="-76" y="-60" width="152" height="60" rx="8" fill="#fff"/><rect x="-54" y="-112" width="108" height="54" rx="8" fill="#fbeef0"/><rect x="-32" y="-158" width="64" height="48" rx="8" fill="#fff"/><path d="M-76-34q19 16 38 0t38 0 38 0 38 0M-54-88q18 14 36 0t36 0 36 0" fill="none" stroke="#e7a1b0" stroke-width="6"/>') + heart(960, 398, 0.62, '#e5536f') + `<g fill="none" stroke-width="9"><circle cx="215" cy="545" r="30" stroke="#f0c75e"/><circle cx="252" cy="545" r="30" stroke="#ffe29a"/></g><path d="M215 498l13 12-13 12-13-12z" fill="#d9f3ff"/>`,
    field(24, 9, 28, (x, y, i) => `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="8" ry="5" fill="${i % 2 ? '#f7b9c4' : '#fff'}" opacity=".85" transform="rotate(${i * 40} ${x.toFixed(0)} ${y.toFixed(0)})"/>`),
  ],
  vrijgezellen: () => [
    sky('#2d0b52', '#c2185b'), ...twinkles(14, 260),
    ...[[150, '#00e5ff', 0], [420, '#ff4fd8', 2], [800, '#ffe45e', 1], [1060, '#00e5ff', 3]].map(([x, c, d], i) => mv(x - 110, 0, 220, 560, `<path d="M${x} 560L${x - 100} 0H${x + 100}Z" fill="${c}" opacity=".17"/>`, 'beam', 8 + i, d, '50% 100%')),
    skyline([[0, 80, 230], [90, 110, 300], [210, 80, 210], [300, 100, 260], [410, 90, 180], [520, 110, 150], [640, 90, 190], [740, 100, 170], [850, 80, 270], [940, 110, 220], [1060, 70, 310], [1140, 70, 230]], '#1d0637', '#ff9de0'),
    mv(100, 312, 90, 84, `<path transform="translate(145 352)" d="${HEART}" fill="none" stroke="#ff4fd8" stroke-width="7"/><path transform="translate(145 352)" d="${HEART}" fill="#ff4fd8" opacity=".25"/>`, 'flicker', 3),
    mv(955, 398, 84, 84, `<path transform="translate(997 442) scale(34)" d="${STAR5}" fill="#00e5ff33" stroke="#00e5ff" stroke-width=".18"/>`, 'flicker', 3.4, 1),
    '<path d="M0 545H1200V600H0Z" fill="#12032a"/><path d="M0 574H1200" stroke="#ffe45e" stroke-width="5" stroke-dasharray="46 34"/>',
    mv(-460, 440, 460, 135, '<path d="M-450 540Q-456 500-420 496L-388 456Q-382 446-366 446H-130Q-112 446-100 458L-66 496Q-14 500-10 520V546H-450Z" fill="#fff"/><path d="M-376 494L-356 462H-312V494ZM-302 462H-246V494H-302ZM-236 462H-180V494H-236ZM-170 462H-128L-98 494H-170Z" fill="#3b1766"/><path d="M-450 520H-10" stroke="#ff4fd8" stroke-width="7"/><circle cx="-24" cy="520" r="8" fill="#ffe45e"/><g fill="#0b0218"><circle cx="-370" cy="546" r="26"/><circle cx="-90" cy="546" r="26"/></g><g fill="#cfd3e6"><circle cx="-370" cy="546" r="12"/><circle cx="-90" cy="546" r="12"/></g>', 'drive', 22, -2),
  ],
  retro: () => [
    '<rect width="1200" height="600" fill="#264653"/>' + ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f'].map((c, i) => `<path d="M-40 ${330 + i * 34}H300Q470 ${330 + i * 34} 560 ${450 + i * 26}T900 ${560 + i * 30}H1240" fill="none" stroke="${c}" stroke-width="34"/>`).join(''),
    wheel(1010, 170, 150, `<g fill="#e9c46a" opacity=".28">${times(12, i => `<path d="M1010 170L984 24H1036Z" transform="rotate(${i * 30} 1010 170)"/>`)}</g>`, 70),
    '<circle cx="1010" cy="170" r="82" fill="#e9c46a"/><circle cx="1010" cy="170" r="62" fill="#f4a261"/><circle cx="1010" cy="170" r="40" fill="#e76f51"/><path d="M0 560H1200V600H0Z" fill="#16303a"/>',
    '<g transform="translate(205 485)"><rect x="-128" y="-82" width="256" height="164" rx="16" fill="#1c1c26"/><rect x="-112" y="-68" width="224" height="104" rx="8" fill="#f4ecd8"/><rect x="-112" y="-68" width="224" height="24" fill="#e76f51"/><path d="M-100-56H60" stroke="#fff" stroke-width="5" stroke-linecap="round"/><rect x="-78" y="-32" width="156" height="54" rx="27" fill="#1c1c26"/><path d="M-80 82L-64 48H64L80 82Z" fill="#31313f"/><circle cx="-30" cy="68" r="5" fill="#f4ecd8"/><circle cx="30" cy="68" r="5" fill="#f4ecd8"/></g>',
    ...[153, 257].map(x => wheel(x, 480, 24, `<circle cx="${x}" cy="480" r="22" fill="#fff"/><circle cx="${x}" cy="480" r="10" fill="#1c1c26"/>${times(6, i => `<rect x="${x - 3}" y="460" width="6" height="9" fill="#1c1c26" transform="rotate(${i * 60} ${x} 480)"/>`)}`, 5)),
    '<g transform="translate(1010 480)"><path d="M70-86L128-168" stroke="#cfd3e6" stroke-width="6" stroke-linecap="round"/><rect x="-140" y="-88" width="280" height="168" rx="18" fill="#8a4a2b"/><rect x="-126" y="-74" width="252" height="140" rx="10" fill="#f4ecd8"/><circle cx="-66" cy="0" r="52" fill="#264653"/><circle cx="-66" cy="0" r="38" fill="#1a323c"/><rect x="10" y="-56" width="104" height="44" rx="6" fill="#1c1c26"/><path d="M20-34H104" stroke="#e9c46a" stroke-width="3" stroke-dasharray="3 8"/><circle cx="36" cy="26" r="18" fill="#e76f51"/><circle cx="88" cy="26" r="18" fill="#2a9d8f"/></g>',
    mv(892, 428, 104, 104, '<circle cx="944" cy="480" r="44" fill="none" stroke="#e9c46a" stroke-width="5" opacity=".8"/><circle cx="944" cy="480" r="16" fill="#e9c46a"/>', 'thump', 1.2), mv(1040, 430, 80, 40, '<path d="M1070 432V464" stroke="#e76f51" stroke-width="5"/>', 'dial', 9),
    ...[[330, 250, 0], [880, 330, 2], [250, 210, 3.5]].map(([x, y, d]) => mv(x - 30, y - 50, 60, 80, `<g fill="#f4ecd8"><ellipse cx="${x - 9}" cy="${y + 16}" rx="12" ry="9"/><path d="M${x - 1} ${y + 16}V${y - 36}q20 6 20 26-8-12-16-10V${y + 16}z"/></g>`, 'note', 6, d)),
  ],
  disco: () => [
    sky('#0d0045', '#5a1688'),
    ...[[-60, '#ff4fd8', 0], [180, '#00e5ff', 2], [1020, '#ffe45e', 1], [1260, '#ff4fd8', 3]].map(([x, c, d], i) => mv(0, 60, 1200, 540, `<path d="M600 60L${x - 90} 600H${x + 90}Z" fill="${c}" opacity=".22"/>`, 'beam2', 7 + i, d, '50% 0')),
    ...twinkles(18, 480),
    ...[0, 1].map(k => mv(0, 500, 1200, 100, times(12, i => i % 2 === k ? `<path d="M${i * 100} 600L${300 + i * 50} 500H${350 + i * 50}L${100 + i * 100} 600Z" fill="${['#ff4fd8', '#00e5ff', '#ffe45e'][i % 3]}" opacity=".85"/>` : ''), 'twinkle', 2, k)),
    '<path d="M600 0V20" stroke="#ddd" stroke-width="4"/>',
    mv(540, 0, 120, 125, `<circle cx="600" cy="62" r="46" fill="#c9d3ff"/>${[-30, -10, 10, 30].map(d => `<path d="M${(600 - Math.sqrt(2116 - d * d)).toFixed(1)} ${62 + d}H${(600 + Math.sqrt(2116 - d * d)).toFixed(1)}" stroke="#7a86c9" stroke-width="2"/><ellipse cx="600" cy="62" rx="${Math.abs(d)}" ry="46" fill="none" stroke="#7a86c9" stroke-width="2"/>`).join('')}${star(582, 44, 16, '#fff')}`, 'sway', 4, 0, '50% 0'),
    mv(556, 18, 88, 88, star(616, 76, 20, '#fff') + star(590, 84, 10, '#ffe45e'), 'twinkle', 1.6),
    ...[[150, 585, 1.3, 1], [270, 590, 1.05, -1], [1050, 585, 1.3, -1], [930, 590, 1.05, 1]].map(([x, y, s, f], i) => mv(x - 70, y - 230, 140, 240, dancer(x, y, s, f), 'dance', 1.2, i * 0.3, '50% 100%')),
  ],
  bruincafe: () => [
    `${sky('#2a1812', '#5b3a29')}${times(20, i => `<path d="M${i * 62} 330V520" stroke="#2a1812" stroke-width="4"/>`)}<path d="M0 322H1200V336H0Z" fill="#8a5a36"/>`,
    `<g transform="translate(150 215)"><circle r="82" fill="#1c1210"/><circle r="70" fill="#e9d8b4"/>${times(20, i => i % 2 ? '' : `<path d="M0 0L${(70 * Math.cos(i * 0.31416 - 0.157)).toFixed(1)} ${(70 * Math.sin(i * 0.31416 - 0.157)).toFixed(1)}A70 70 0 0 1 ${(70 * Math.cos(i * 0.31416 + 0.157)).toFixed(1)} ${(70 * Math.sin(i * 0.31416 + 0.157)).toFixed(1)}Z" fill="#1c1210"/>`)}<circle r="68" fill="none" stroke="#b3202f" stroke-width="6"/><circle r="42" fill="none" stroke="#2f7d43" stroke-width="6"/><circle r="12" fill="#2f7d43"/><circle r="6" fill="#b3202f"/><path d="M8-6L52-40" stroke="#cfd3e6" stroke-width="5"/><path d="M44-44l18-14 6 4-2 8-16 12z" fill="#fca311"/></g>`,
    `<path d="M880 215H1160V229H880Z" fill="#8a5a36"/>${[[905, '#2f6b4f', 78], [945, '#c98a2b', 92], [985, '#7a2331', 70], [1025, '#e0b45a', 88], [1065, '#2f6b4f', 94], [1105, '#8a4a2b', 74], [1140, '#c98a2b', 84]].map(([x, c, h]) => `<path d="M${x - 14} 215V${215 - h * 0.6}Q${x - 14} ${215 - h * 0.74} ${x - 5} ${215 - h * 0.8}V${215 - h}H${x + 5}V${215 - h * 0.8}Q${x + 14} ${215 - h * 0.74} ${x + 14} ${215 - h * 0.6}V215Z" fill="${c}"/><rect x="${x - 14}" y="${215 - h * 0.45}" width="28" height="18" fill="#f4e6c8"/>`).join('')}`,
    ...[330, 870].map((x, i) => mv(x - 190, 0, 380, 520, `<path d="M${x} 0V60" stroke="#120a07" stroke-width="5"/><path d="M${x - 50} 104L${x - 180} 520H${x + 180}L${x + 50} 104Z" fill="#ffc46b" opacity=".11"/><path d="M${x - 54} 106Q${x - 46} 56 ${x} 54 ${x + 46} 56 ${x + 54} 106Z" fill="#2f6b4f"/><ellipse cx="${x}" cy="106" rx="30" ry="9" fill="#ffe9b8"/>`, 'sway', 8, i * 3, '50% 0')),
    `<path d="M0 520H1200V600H0Z" fill="#8a5a36"/><path d="M0 520H1200V534H0Z" fill="#b57c4c"/>${beer(105, 524)}${beer(290, 524, 0.85)}${beer(1090, 524, 1, -1)}<path d="M196 524v-54h30v54z" fill="#f4e6c8"/><ellipse cx="211" cy="524" rx="34" ry="8" fill="#b9962f"/><path d="M930 524l84-46 36 46z" fill="#ffd166"/><path d="M930 524l84-46 5 7-70 39z" fill="#e0a92e"/><g fill="#e0a92e"><circle cx="985" cy="512" r="6"/><circle cx="1014" cy="504" r="8"/></g>`,
    mv(171, 410, 80, 70, '<circle cx="211" cy="445" r="34" fill="#ffc46b" opacity=".28"/><path d="M211 426q14 20 0 38-14-18 0-38z" fill="#ffd166"/>', 'flicker', 2, 0, '50% 90%'),
  ],
};

// A theme of your own: hills in your colours, soft lights and your emoji.
const safe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const col = (c, d) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : d);
function customScene(t) {
  const bg = col(t.bg, '#14213d'), bg2 = col(t.bg2, '#0d1528'), ac = col(t.accent, '#fca311'), e = (t.deco || [])[0];
  const thing = (x, y, s) => (e ? `<text x="${x}" y="${y + s * 0.35}" font-size="${s}" text-anchor="middle">${safe(e)}</text>` : `<path transform="translate(${x} ${y}) scale(${s / 2})" d="${STAR5}" fill="${ac}"/>`);
  return [
    sky(bg2, bg),
    ...[[90, 230, 90, 0], [300, 330, 60, 2], [905, 330, 60, 3], [1110, 220, 100, 1], [420, 110, 46, 4], [770, 110, 46, 2.5]].map(([x, y, r, d], i) => mv(x - r, y - r, r * 2, r * 2, `<circle cx="${x}" cy="${y}" r="${r}" fill="${ac}" opacity=".16"/>`, 'bob', 7 + i, d)),
    wire('#ffffff55'), mv(0, 0, 1200, 110, flags([ac, '#ffffff']), 'flutter', 4, 0, '50% 0'),
    `<path d="M0 490Q300 410 620 490T1200 460V600H0Z" fill="${ac}" opacity=".28"/><path d="M0 550Q320 490 660 548T1200 528V600H0Z" fill="${bg2}"/>`,
    ...[[135, 465, 120, 0], [265, 515, 80, 1.2], [935, 515, 80, 0.6], [1060, 462, 125, 1.8]].map(([x, y, s, d], i) => mv(x - s * 0.7, y - s * 0.7, s * 1.4, s * 1.4, thing(x, y, s), 'swing', 5 + i % 2, d, '50% 80%')),
    ...[[190, 300, 46, 0], [1010, 300, 46, 2]].map(([x, y, s, d]) => mv(x - 35, y - 35, 70, 70, thing(x, y, s), 'bob', 6, d)),
  ];
}

const layersOf = t => (SCENES[t?.key] || (t?.key === 'eigen' ? () => customScene(t) : SCENES.standaard))();
let uid = 0;

// The whole decor as one still picture, for the thumbnails in the editor.
export function decorThumb(theme) {
  const id = `d${++uid}-`;
  const box = document.createElement('span');
  box.className = 'decor-thumb';
  box.setAttribute('aria-hidden', 'true');
  const inner = layersOf(theme).filter(l => typeof l === 'string' || !['rise', 'drive', 'smoke'].includes(l.anim)).map(l => (typeof l === 'string' ? l : l.svg)).join('');
  box.innerHTML = `<svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice">${inner.replace(/~/g, id)}</svg>`;
  return box;
}

// The decor as the text of one svg file, for the images to share. It shows the same part as an upright phone.
export function decorSvg(theme, w, hgt) {
  const u = Math.max(w / 1200, hgt / 600);
  const inner = layersOf(theme).filter(l => typeof l === 'string' || !['drive', 'smoke', 'bubble'].includes(l.anim)).map(l => (typeof l === 'string' ? l : l.svg)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}" viewBox="${hgt > w ? 45 : (1200 - w / u) / 2} ${600 - hgt / u} ${w / u} ${hgt / u}">${inner.replace(/~/g, 'd-')}</svg>`;
}

// The decor itself: fills the element it is put in. mode 'full' moves, 'dim' is darkened and stands still.
export function decorLayer(theme, mode = 'full') {
  const id = `d${++uid}-`;
  const root = document.createElement('div');
  root.className = 'decor';
  root.setAttribute('aria-hidden', 'true');
  const field600 = document.createElement('div');
  field600.className = 'decor-in';
  field600.innerHTML = layersOf(theme).map(l => {
    const s = typeof l === 'string' ? { x: 0, y: 0, w: 1200, h: 600, svg: l } : l;
    const u = v => `calc(var(--u) * ${+v.toFixed(2)})`;
    return `<svg viewBox="${s.x} ${s.y} ${s.w} ${s.h}" ${s.anim ? `class="mv d-${s.anim}"` : ''} style="left:${u(s.x)};top:${u(s.y)};width:${u(s.w)};height:${u(s.h)}${s.anim ? `;animation-duration:${s.dur}s;animation-delay:${-s.delay}s;transform-origin:${s.origin}` : ''}">${s.svg.replace(/~/g, id)}</svg>`;
  }).join('');
  root.append(field600);
  root.style.setProperty('--dim', theme?.bg || '#14213d');
  // Always fill the whole element, bottom against bottom. Upright (a phone) shows the left part, where there is always something to see.
  const fit = () => {
    const w = root.clientWidth, H = root.clientHeight;
    if (!w || !H) return;
    const u = Math.max(w / 1200, H / 600);
    root.style.setProperty('--u', `${u}px`);
    field600.style.left = `${H > w ? -45 * u : (w - 1200 * u) / 2}px`;
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(root); else { window.addEventListener('resize', fit); setTimeout(fit); }
  setDecorMode(root, mode);
  return root;
}
export function setDecorMode(el, mode) { el.classList.toggle('dim', mode === 'dim'); }

// Which decor belongs to this moment of the quiz: a round can have its own, the waiting room and the podium keep that of the quiz.
export function gameDecor(game) {
  const st = game.state || {};
  const inRound = !st.tb && !['lobby', 'final'].includes(st.phase);
  const own = inRound ? (Object.values(game.structure || {})[st.r] || {}).theme : null;
  const dim = !game.pause && ['question', 'locked', 'judge', 'reveal'].includes(st.phase);
  return [own && own.bg ? own : game.theme, dim ? 'dim' : 'full'];
}

// The round screen comes in once. A redraw (a joker, a new player) picks the animation up where it was.
let inKey = '', inAt = 0;
export function enterStyle(key) {
  if (key !== inKey) { inKey = key; inAt = performance.now(); }
  return `--in: -${Math.min(20, (performance.now() - inAt) / 1000).toFixed(2)}s`;
}
// Long names get smaller letters, so they never fall off the screen.
export const titleSize = s => { const n = [...String(s || '')].length; return n > 44 ? ' len-xl' : n > 24 ? ' len-l' : ''; };
