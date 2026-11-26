const select = (selector) => document.querySelector(selector);
const audio = select('audio');
const play = select('#play');
const loop = select('#loop');
const seek = select('#seek');
const canvas = select('canvas');
const paint = canvas.getContext('2d');
const soundBytes = Uint8Array.from(atob(window.hookAudio), char => char.charCodeAt(0));
audio.src = URL.createObjectURL(new Blob([soundBytes], {type: 'audio/mp4'}));
delete window.hookAudio;

let context;
let analyser;
let spectrum;
let width;
let height;
let bass = 0;
let treble = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const formatTime = seconds => {
  const time = Math.floor(seconds || 0);
  return Math.floor(time / 60) + ':' + (time % 60).toString().padStart(2, '0');
};

play.addEventListener('click', async () => {
  if (!audio.paused) {
    audio.pause();
    return;
  }
  try {
    if (!context) {
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = .74;
      spectrum = new Uint8Array(analyser.frequencyBinCount);
      context.createMediaElementSource(audio).connect(analyser);
      analyser.connect(context.destination);
    }
    await context.resume();
    await audio.play();
    select('#status').textContent = '';
  } catch {
    select('#status').textContent = '오디오를 재생할 수 없습니다. 페이지를 새로 열고 다시 시도해 주세요.';
  }
});
for (const event of ['play', 'pause', 'ended']) {
  audio.addEventListener(event, () => {
    play.textContent = audio.paused ? '▶ 재생' : 'Ⅱ 일시정지';
  });
}
audio.addEventListener('loadedmetadata', () => {
  seek.max = audio.duration;
  select('#total').textContent = formatTime(audio.duration);
});
seek.addEventListener('input', () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value);
});
loop.addEventListener('click', () => {
  audio.loop = !audio.loop;
  loop.setAttribute('aria-pressed', audio.loop);
});

new ResizeObserver(() => {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  paint.setTransform(dpr, 0, 0, dpr, 0, 0);
}).observe(canvas);

function band(low, high) {
  const bin = context.sampleRate / analyser.fftSize;
  let sum = 0;
  const first = Math.max(1, Math.floor(low / bin));
  const last = Math.ceil(high / bin);
  for (let i = first; i <= last; i++) sum += spectrum[i];
  return sum / ((last - first + 1) * 255);
}

const ink = '#4c325e';
const characters = [
  {type:'bun', color:'#fff5e5', accent:'#ed9bc5', at:.23, size:.89},
  {type:'berry', color:'#ff91bb', accent:'#96d978', at:.50, size:1.13},
  {type:'bear', color:'#c4adff', accent:'#f4c1ed', at:.77, size:.94}
];

function oval(x, y, a, b, color, outline = false) {
  paint.beginPath();
  paint.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
  paint.fillStyle = color;
  paint.fill();
  if (outline) {
    paint.strokeStyle = ink;
    paint.lineWidth = 3;
    paint.stroke();
  }
}

function star(x, y, size, rotation, color) {
  paint.save();
  paint.translate(x,y);
  paint.rotate(rotation);
  paint.beginPath();
  for (let i=0; i<8; i++) {
    const angle = i * Math.PI / 4;
    const r = i % 2 ? size * .29 : size;
    paint.lineTo(Math.cos(angle)*r,Math.sin(angle)*r);
  }
  paint.closePath();
  paint.fillStyle=color;
  paint.fill();
  paint.restore();
}

function mascot(c, time, index, active, scene, beat) {
  const size = Math.min(width / 375, height / 360, 1.75) * c.size;
  const pulse = Math.pow(Math.max(0, Math.sin(Math.PI * (beat + index * .21))), 2);
  const step = scene.dance === 'unison' ? Math.floor(beat) : Math.floor(beat + index * .25);
  const accent = scene.dance === 'sway' ? .52 : scene.dance === 'party' ? 1.28 : 1;
  const hop = active ? (7 + 29 * bass) * pulse * accent : 0;
  const x = width * c.at + (active ? Math.sin(beat * Math.PI / 2 + index) * scene.sway * size : 0);
  const y = height * (.73 + (index === 1 ? .04 : 0));
  oval(x, y + 39*size, (43-hop*.24)*size, 9*size, '#b580ad46');
  paint.save();
  paint.translate(x, y-hop*size);
  paint.rotate(active ? Math.sin(beat*Math.PI+index)*scene.tilt : (index-1)*.06);
  paint.scale(size*(1-hop*.002),size*(1+hop*.003));
  if (c.type === 'bun') {
    oval(-19,-65,12,29,c.color,true); oval(17,-68,12,30,c.color,true);
    oval(-19,-67,5,18,c.accent); oval(17,-70,5,18,c.accent);
  } else if (c.type === 'bear') {
    oval(-34,-49,15,16,c.color,true); oval(34,-49,15,16,c.color,true);
    oval(-34,-49,7,8,c.accent); oval(34,-49,7,8,c.accent);
  }
  oval(-27,29,17,10,c.color,true); oval(27,29,17,10,c.color,true);
  const wave = active && (scene.dance === 'party' || scene.dance === 'unison');
  const leftUp = wave && (step + index) % 2 === 0;
  oval(-45,leftUp?-17:8,10,15,c.color,true);
  oval(44,wave&&!leftUp?-17:7,10,15,c.color,true);
  oval(0,-8,49,42,c.color,true);
  if (c.type==='berry') {
    paint.save(); paint.translate(1,-49); paint.rotate(-.38);
    oval(-10,0,16,7,c.accent,true); oval(12,2,17,7,c.accent,true);
    paint.restore();
    [[-28,-25],[29,-25],[0,-35],[-16,23],[19,22]].forEach(([a,b])=>oval(a,b,2,3,'#fff5da'));
  }
  const blink = active && (time + index*.7)%3.7 > 3.55;
  oval(-15,-8,4,blink?1:5,ink); oval(15,-8,4,blink?1:5,ink);
  oval(-27,3,7,4,'#ed719c'); oval(27,3,7,4,'#ed719c');
  oval(0,4,active && treble>.29?7:4,active && treble>.29?8:3,ink);
  oval(-16,-11,1.15,blink?.5:1.15,'#fff'); oval(14,-11,1.15,blink?.5:1.15,'#fff');
  if (scene.dance === 'party') {
    star(-38,-32,9,.35,'#fff48e');
    star(38,-32,8,-.35,'#fff48e');
  }
  paint.restore();
}

const scenes = [
  {bar:17, sky:['#eadbff','#ffd7e8','#ffecdc'], hills:['#e3beef','#f8c8e2'], dance:'unison', sway:7, tilt:.10, prop:'stars'},
  {bar:21, sky:['#cbecff','#c2f6ef','#f3ffcf'], hills:['#adede5','#cff3be'], dance:'relay', sway:13, tilt:.15, prop:'bubbles'},
  {bar:25, sky:['#aeaaee','#d9b1f3','#ffc7e8'], hills:['#c4a4e6','#f2b8e2'], dance:'unison', sway:10, tilt:.10, prop:'disco'},
  {bar:29, sky:['#f4bde1','#ffd2b8','#fff2ce'], hills:['#efaacb','#ffdbb5'], dance:'sway', sway:19, tilt:.17, prop:'hearts'},
  {bar:33, sky:['#d0cefc','#e6d1fd','#f6e9ff'], hills:['#c6b2ef','#ead0f6'], dance:'relay', sway:9, tilt:.09, prop:'bubbles'},
  {bar:37, sky:['#ffb5d5','#e6bdfb','#ffe3cc'], hills:['#e6a9d7','#ffc4dc'], dance:'party', sway:15, tilt:.18, prop:'confetti'},
  {bar:41, sky:['#9aceff','#c6dcff','#ffe5f3'], hills:['#afaaf4','#ebbcf0'], dance:'party', sway:13, tilt:.16, prop:'disco'},
  {bar:47, sky:['#deb8ea','#fed2d8','#fff1c8'], hills:['#dfb8e3','#f9c9cf'], dance:'sway', sway:8, tilt:.10, prop:'hearts'}
];
const beatSeconds = 60 / 112;

function blendColor(from, to, progress) {
  const a = Number.parseInt(from.slice(1),16);
  const b = Number.parseInt(to.slice(1),16);
  const mix = shift => Math.round(((a >> shift)&255)*(1-progress)+((b >> shift)&255)*progress);
  return 'rgb('+[mix(16),mix(8),mix(0)].join(',')+')';
}

function scenery(scene, time, active) {
  for (let i=0; i<28; i++) {
    const x = width*((i*.618+.14)%1);
    const baseY = height*(.11+((i*.328)%1)*.48);
    const y = baseY + (active ? Math.sin(time*2+i)*9 : 0);
    const size = 3+i%5+(active?treble*12:0);
    const color = ['#fff8d7','#996cd0','#fff','#f284ba'][i%4];
    if (scene.prop === 'bubbles') {
      oval(x,y,size*1.35,size*1.35,'#ffffff7d');
      oval(x-size*.32,y-size*.39,size*.3,size*.3,'#fff');
    } else if (scene.prop === 'hearts') {
      const w = size*.8;
      paint.beginPath();
      paint.moveTo(x,y+w);
      paint.bezierCurveTo(x-3*w,y-w,x-w,y-2*w,x,y-w*.5);
      paint.bezierCurveTo(x+w,y-2*w,x+3*w,y-w,x,y+w);
      paint.fillStyle=color; paint.fill();
    } else {
      const fall = scene.prop==='confetti' && active ? (baseY+time*(15+i%4*6))%(height*.70) : y;
      star(x,fall,size,i*.47+(active?time*.22:0),color);
    }
  }
  if (scene.prop==='disco') {
    const cx=width*.79, cy=height*.23, radius=Math.min(width*.095,59);
    paint.strokeStyle=ink; paint.lineWidth=2;
    paint.beginPath(); paint.moveTo(cx,0); paint.lineTo(cx,cy); paint.stroke();
    oval(cx,cy,radius,radius,'#fff6cc',true);
    paint.strokeStyle='#b486d1'; paint.lineWidth=1;
    for (const factor of [.35,.72]) {
      paint.beginPath(); paint.ellipse(cx,cy,radius*factor,radius,0,0,Math.PI*2); paint.stroke();
    }
    for (const dy of [-.45,.02,.46]) {
      paint.beginPath();
      paint.ellipse(cx,cy+radius*dy,radius*Math.sqrt(1-dy*dy),radius*.18,0,0,Math.PI);
      paint.stroke();
    }
    star(cx+radius*.7,cy-radius*.6,12+(active?bass*15:0),.14,'#fff');
  } else {
    oval(width*.83,height*.26,Math.min(width*.092,57),Math.min(width*.092,57),'#fff5cd');
    oval(width*.78,height*.34,width*.20,height*.045,'#fffbf7a9');
    oval(width*.25,height*.46,width*.20,height*.036,'#fff8f4a9');
  }
}

function draw() {
  requestAnimationFrame(draw);
  if (!width || !height) return;
  const time = audio.currentTime;
  seek.value = time;
  select('#elapsed').textContent = formatTime(time);
  const active = analyser && !audio.paused && !reduced.matches;
  if (active) analyser.getByteFrequencyData(spectrum);
  bass += ((active ? band(42,160) : 0)-bass)*.22;
  treble += ((active ? band(2200,7300) : 0)-treble)*.20;
  const beat = time / beatSeconds;
  const bar = 17 + beat/4;
  const index = scenes.findLastIndex(scene => scene.bar <= bar);
  const scene = scenes[index];
  const previous = scenes[Math.max(0,index-1)];
  const progress = reduced.matches ? 1 : Math.min(1,(bar-scene.bar)*3);
  const sky = paint.createLinearGradient(0,0,0,height);
  [.0,.6,1].forEach((position,i)=>sky.addColorStop(position,blendColor(previous.sky[i],scene.sky[i],progress)));
  paint.fillStyle=sky; paint.fillRect(0,0,width,height);
  scenery(scene,time,active);
  oval(width*.51,height*1.05,width*.68,height*.31,blendColor(previous.hills[0],scene.hills[0],progress));
  oval(width*.53,height*1.08,width*.70,height*.28,blendColor(previous.hills[1],scene.hills[1],progress));
  characters.forEach((c,i)=>mascot(c,time,i,active,scene,beat));
  if (active && treble>.29) {
    for (let i=0;i<6;i++) {
      const lift=(time*1.3+i*.173)%1;
      star(width*(.1+i*.16),height*(.66-lift*.32),4+(1-lift)*9,lift*2,
        ['#fff','#fa729e','#ab77db'][i%3]);
    }
  }
}
requestAnimationFrame(draw);
