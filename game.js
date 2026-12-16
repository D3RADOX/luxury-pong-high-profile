const byId = id => document.getElementById(id);
const canvas = byId('game');
const ctx = canvas.getContext('2d');
ctx.scale(2, 2);
const cyan = '#55fbff', pink = '#ff539c';
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const keys = new Set();
const trail = [];
const half = 55, radius = 17;
let player, cpu, x, y, vx, vy, state, scores, rally, best = 0;
let aim = 0, target, reaction, pointer, flash, impact;

const rooms = ['VIP Club', 'Sky Lounge', 'Gold Palace'];
let unlocked = 0;
try {
  const saved = Number(localStorage.getItem('bottle-service-tier'));
  if (rooms[saved]) unlocked = saved;
} catch { /* Private browsing can disable storage. */ }
let room = unlocked;
const venue = byId('venue');
function chooseRoom(index) {
  room = index;
  scenery = nightclub();
  venue.textContent = rooms[room] + (unlocked ? ' ↻' : ' · Win to unlock');
}
venue.onclick = () => {
  chooseRoom((room + 1) % (unlocked + 1));
  venue.blur();
};

const shot = byId('shot');
const mode = byId('mode');
let funk = true, charge = 0, armed = false, curve = 0;

function updateGroove() {
  shot.style.setProperty('--charge', charge * 100 / 3 + '%');
  shot.style.visibility = funk ? 'visible' : 'hidden';
  shot.disabled = charge < 3 || state === 'over';
  shot.textContent = armed ? 'Armed ✓' : charge === 3 ? 'Curve · X' : 'Funk ' + charge + '/3';
  shot.setAttribute('aria-pressed', String(armed));
  mode.disabled = state === 'playing' || state === 'paused' || (state === 'ready' && scores.some(Boolean));
}

function armShot() {
  if (!funk || shot.disabled) return;
  armed = !armed;
  if (armed) tone(880);
  updateGroove();
}
shot.onclick = armShot;
mode.onclick = () => {
  funk = !funk;
  mode.textContent = funk ? 'Funk ♪' : 'Classic';
  mode.setAttribute('aria-pressed', String(funk));
  resetGame();
};

function show(next, title = '', hint = '') {
  state = next;
  updateGroove();
  venue.disabled = !unlocked || next === 'playing';
  byId('banner').innerHTML = title ? title + '<small>' + hint + '</small>' : '';
  byId('action').textContent = {ready:'Serve', playing:'Pause', paused:'Resume', over:'Rematch'}[next];
  byId('level').disabled = next !== 'ready' || scores.some(Boolean);
}

function prepare(message) {
  player = cpu = target = y = 250;
  curve = 0;
  x = 400;
  pointer = null;
  reaction = flash = rally = trail.length = 0;
  byId('hits').textContent = rally;
  byId('left').textContent = scores[0];
  byId('right').textContent = scores[1];
  if (scores.includes(7)) {
    const won = scores[0] === 7;
    let hint = 'Space for a rematch';
    if (won && unlocked < rooms.length - 1) {
      chooseRoom(++unlocked);
      try { localStorage.setItem('bottle-service-tier', unlocked); } catch {}
      hint = rooms[room] + ' + ' + (room === 1 ? 'platinum' : 'gold') + ' bottle unlocked';
    }
    show('over', won ? 'Victory' : 'CPU wins', hint);
  } else {
    show('ready', message, 'Space or tap to serve');
  }
}

function resetGame() {
  armed = false;
  charge = 0;
  scores = [0, 0];
  prepare('Your serve');
}

function toggle() {
  if (state === 'playing') return show('paused', 'Paused', 'Space or tap to resume');
  if (state === 'over') resetGame();
  if (state === 'ready') {
    tone(520);
    vx = -[345,410,470][byId('level').selectedIndex];
    vy = (Math.random() < .5 ? -1 : 1) * (90 + Math.random() * 90);
  }
  show('playing');
}

function rebound(offset, direction) {
  // Contact near either tip sends the ball up or down by up to 57 degrees.
  const angle = clamp(offset / half, -1, 1);
  const speed = Math.min(950, Math.hypot(vx, vy) * 1.1);
  vx = direction * speed * Math.cos(angle);
  vy = speed * Math.sin(angle);
  curve = 0;
  if (funk && direction > 0) {
    if (armed) {
      // Start flat, then bend toward the chosen corner after midfield.
      curve = Math.sign(offset) || (cpu >= 250 ? -1 : 1);
      vx = Math.max(640, speed);
      vy = 0;
      charge = 0;
      armed = false;
      [330, 495, 660, 990].forEach((hz,i) => tone(hz,.13,i*.055,.08));
    } else if (charge < 3) {
      if (++charge === 3) tone(990,.2,.1);
    }
    updateGroove();
  }
  impact = [x, y];
  if (direction > 0) aim = (Math.random() - .5) * 46;
  flash = .4;
  tone((direction > 0 ? 450 : 330) + rally * 8);
  rally++;
  best = Math.max(best, rally);
  byId('hits').textContent = rally;
  byId('best').textContent = best;
}

function step(dt) {
  if (state !== 'playing') return;
  const direction = Number(keys.has('s') || keys.has('arrowdown')) -
                    Number(keys.has('w') || keys.has('arrowup'));
  player = clamp(pointer ?? player + direction * 625 * dt, half, 500 - half);
  const level = byId('level').selectedIndex;
  reaction -= dt;
  if (reaction <= 0) {
    reaction = [.21, .125, .075][level];
    target = vx > 0 ? y + vy * reaction * .65 + aim : 250;
  }
  const stride = [235, 350, 475][level] * dt;
  cpu = clamp(cpu + clamp(target - cpu, -stride, stride), half, 500 - half);

  flash -= dt;
  trail.unshift([x,y]);
  if (trail.length > 20) trail.pop();
  const previous = x;
  if(!reduced.matches) spin += vx*dt/58;
  if (curve && x >= 400) {
    const speed = Math.hypot(vx, vy);
    const heading = Math.atan2(vy, vx) + curve * speed * dt * .0026;
    vx = speed * Math.cos(heading);
    vy = speed * Math.sin(heading);
  }
  x += vx * dt;
  y += vy * dt;
  if (y < radius || y > 500 - radius) {
    y = clamp(y, radius, 500 - radius);
    vy *= -1;
    curve *= -1;
    tone(800,.045);
  }
  // Only the incoming crossing counts. A missed shot stays missed.
  const left = vx < 0;
  const face = left ? 48 + radius : 752 - radius;
  const offset = y - (left ? player : cpu);
  if ((left ? previous > face && x <= face : previous < face && x >= face)
      && Math.abs(offset) <= half + radius) {
    x = face;
    rebound(offset, left ? 1 : -1);
  }
  if (x < -radius || x > 800 + radius) {
    scores[x < 0 ? 1 : 0]++;
    const notes = x < 0 ? [330,220,165] : [440,554,660,880];
    notes.forEach((hz,i)=>tone(hz,.16,i*.075));
    prepare(x < 0 ? 'CPU scores' : 'Your point');
  }
}

function circle(cx, cy, r, fill) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  } else ctx.stroke();
}

function bottle(px, center, color) {
  ctx.save();
  ctx.translate(px,center);
  const glass = ctx.createLinearGradient(-16,0,16,0);
  ['#080518',color,'#172037','#050516',color].forEach((c,i)=>glass.addColorStop([0,.18,.34,.85,1][i],c));
  const shape = new Path2D('M-6 -55H6 V-29 Q6 -23 12 -17 Q16 -12 16 -5 V49 Q16 55 10 55 H-10 Q-16 55 -16 49 V-5 Q-16 -12 -12 -17 Q-6 -23 -6 -29Z');
  ctx.shadowColor=color;
  ctx.shadowBlur=25;
  if (room && px < 400) {
    glass.addColorStop(.45, room === 1 ? '#ffffff' : '#fff1ac');
    glass.addColorStop(.72, room === 1 ? '#808dbc' : '#cb7210');
  }
  ctx.fillStyle=glass;
  ctx.fill(shape);
  ctx.strokeStyle=color;
  ctx.lineWidth=2;
  ctx.stroke(shape);
  ctx.shadowBlur=0;
  const foil=ctx.createLinearGradient(-12,0,12,0);
  ['#ad6228','#fffbc0','#f8ab40','#fff3a4'].forEach((c,i)=>foil.addColorStop(i/3,c));
  ctx.fillStyle=foil;
  ctx.fill(new Path2D('M-6 -55 H6 V-30 L9 -23 L0 -15 L-9 -23 L-6 -30Z'));
  ctx.fillRect(-8,-54,16,6);
  ctx.fillRect(-15,3,30,31);
  ctx.fillStyle='#210d23';
  ctx.fillRect(-14,5,28,27);
  ctx.fillRect(-6,-44,12,2);
  ctx.fillStyle=foil;
  ctx.textAlign='center';
  ctx.font='bold 19px serif';
  ctx.fillText('♛',0,22);
  ctx.font='bold 8px serif';
  ctx.fillText(px < 400 ? ['VIP','ICE','24K'][room] : 'VIP',0,30);
  ctx.restore();
}

function money(cx,cy,scale=1) {
  ctx.save();
  ctx.translate(cx,cy);
  ctx.scale(scale,scale);
  ctx.shadowBlur=28;
  ctx.shadowColor='#85ff98';
  circle(0,0,radius,'#d0ffab');
  ctx.shadowBlur=0;
  ctx.rotate(spin);
  for(let i=0;i<4;i++){
    ctx.rotate(Math.PI/4);
    ctx.fillStyle='#a3f395';
    ctx.fillRect(-15,-8,30,16);
    ctx.strokeStyle='#095234';
    ctx.strokeRect(-14,-7,28,14);
    for(const side of [-11,11]) circle(side,0,1.8,'#137343');
  }
  circle(0,0,10,'#043b30');
  ctx.rotate(-spin-Math.PI);
  ctx.fillStyle='#fff9a2';
  ctx.font='bold 17px Arial';
  ctx.textAlign='center';
  ctx.fillText('$',0,6);
  ctx.restore();
}

// Cache the bar, mirror tiles and illuminated dance floor.
function nightclub(){
  const layer=document.createElement('canvas');
  layer.width=1600;
  layer.height=1000;
  const g=layer.getContext('2d');
  g.scale(2,2);
  const haze=g.createRadialGradient(400,135,10,400,135,390);
  haze.addColorStop(0,'#ac3575');
  haze.addColorStop(.55,'#361255');
  haze.addColorStop(1,'#08051b');
  g.fillStyle=haze;
  g.fillRect(0,0,800,500);
  for(let i=0;i<350;i++){
    g.fillStyle=i%3?'#ffa6ff88':'#ffdfaa';
    g.fillRect(Math.random()*800,Math.random()*255,2,2);
  }
  for(const side of [0,1]){
    g.save();
    if(side){g.translate(800,0);g.scale(-1,1)}
    for(let i=0;i<5;i++){
      g.strokeStyle=i%2?'#ffc473':'#ff5ba9';
      g.beginPath();
      g.moveTo(68+i*27,250);
      g.lineTo(68+i*27,80+i*16);
      g.lineTo(150+i*27,0);
      g.stroke();
    }
    for(let row=0;row<3;row++){
      const base=250-row*35;
      g.fillStyle='#100722';
      g.fillRect(0,base-33,180,33);
      for(let j=0;j<16;j++){
        const h=8+Math.random()*11;
        g.fillStyle=['#90579b','#d37086','#699eb9','#c89149'][Math.floor(Math.random()*4)];
        g.fillRect(j*11,base-h,7,h);
        g.fillRect(j*11+2,base-h-7,3,7);
        g.fillStyle='#ffefd699';
        g.fillRect(j*11,base-8,7,4);
      }
      g.fillStyle='#ffba75';
      g.fillRect(0,base,182,2);
    }
    g.restore();
  }
  g.fillStyle='#ffd688';
  g.fillRect(399,0,2,76);
  g.save();
  g.translate(400,111);
  g.beginPath();
  g.arc(0,0,65,0,Math.PI*2);
  g.clip();
  for(let i=-65;i<65;i+=7){
    const w=Math.sqrt(65**2-i*i);
    for(let j=-12;j<12;j++){
      const l=w*Math.sin(j*.131);
      const r=w*Math.sin((j+1)*.131);
      const light=25+Math.random()*48+30*Math.exp(-((l+25)**2+(i+24)**2)/510);
      g.fillStyle='hsl('+(195+Math.random()*135)+' 86% '+light+'%)';
      g.fillRect(l,i,r-l-.7,6);
    }
  }
  g.restore();
  g.fillStyle='#09051c';
  g.fillRect(0,255,800,245);
  for(let row=0;row<10;row++){
    const near=1.24**row, far=near*1.24;
    for(let i=-15;i<15;i++){
      g.fillStyle=['#301041','#161433','#441347','#241338','#15122e'][Math.floor(Math.random()*5)];
      g.beginPath();
      for(const [n,d] of [[i,near],[i+1,near],[i+1,far],[i,far]]){
        g.lineTo(400+n*d*30,222+d*33);
      }
      g.closePath();
      g.fill();
      g.strokeStyle='#a7479b88';
      g.stroke();
    }
  }
  if (room === 1) {
    // Rooftop skyline and lit windows behind the dance floor.
    g.fillStyle='#0b163a';
    g.fillRect(0,0,800,255);
    g.fillStyle='#d5faff';
    g.beginPath();
    g.arc(530,68,36,0,Math.PI*2);
    g.fill();
    for(let i=0;i<800;i+=24){
      const h=30+Math.random()*150;
      g.fillStyle='#040820';
      g.fillRect(i,255-h,23,h);
      for(let j=0;j<h-9;j+=9){
        g.fillStyle=Math.random()<.5?'#5297da':'#213960';
        g.fillRect(i+4,260-h+j,14,3);
      }
    }
  } else if (room === 2) {
    g.globalCompositeOperation='color';
    g.fillStyle='#ffa415';
    g.fillRect(0,0,800,500);
    g.globalCompositeOperation='source-over';
    for(const col of [100,210,590,700]){
      for(let i=-4;i<=4;i++){
        const len=140-20*Math.abs(i);
        g.fillStyle='#ffe391';
        g.fillRect(col+i*9,0,1,len);
        g.fillRect(col+i*9-2,len,5,12);
      }
    }
  }
  return layer;
}
let scenery;
chooseRoom(room);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let phase=0, spin=0;

function draw(){
  ctx.drawImage(scenery,0,0,800,500);
  for(const side of [-1,1]){
    const origin=400+side*312;
    const beam=ctx.createLinearGradient(0,0,0,300);
    beam.addColorStop(0,side<0?'#85faffcc':'#ff89cecc');
    beam.addColorStop(1,'#db71ff00');
    ctx.fillStyle=beam;
    const end=400-side*(100+Math.sin(phase)*230);
    ctx.beginPath();
    ctx.moveTo(origin-6,0);
    ctx.lineTo(origin+6,0);
    ctx.lineTo(end+110,300);
    ctx.lineTo(end-110,300);
    ctx.fill();
  }
  const idle=state==='ready'||state==='over';
  if(!idle){
    ctx.fillStyle='#09021e99';
    ctx.fillRect(0,0,800,500);
    ctx.fillStyle='#ffffff44';
    for(let i=6;i<500;i+=18) ctx.fillRect(399,i,2,9);
  }
  if (funk) {
    // Equalizer rails rise with charge and ripple on the beat.
    for (let i=0; i<64; i++) {
      const wave = reduced.matches ? .5 : .5 + .5*Math.sin(i*.52 + phase*5);
      const height = 2 + wave*(4 + charge*4 + (curve ? 16 : 0));
      ctx.fillStyle = curve || armed ? '#ffdf77' : i < 32 ? '#45ecff99' : '#ff4eab99';
      ctx.fillRect(i*12.5+2,500-height,8,height);
      ctx.fillRect(i*12.5+2,0,8,height);
    }
    if (armed || charge === 3) {
      ctx.strokeStyle='#ffdc71';
      ctx.lineWidth=2;
      ctx.strokeRect(10,player-57,44,114);
      ctx.lineWidth=1;
    }
  }
  bottle(32,player,cyan);
  bottle(768,cpu,pink);
  if(idle){
    money(400,222,1.65);
    if(state==='over' && scores[0]===7 && !reduced.matches){
      for(let i=0;i<60;i++){
        ctx.save();
        ctx.translate((i*173)%800,(i*83+phase*110)%500);
        ctx.rotate(.65*Math.sin(i+phase*3));
        ctx.fillStyle='#b5fbb3';
        ctx.fillRect(-17,-8,34,16);
        ctx.strokeStyle=ctx.fillStyle='#125b3e';
        ctx.strokeRect(-15,-6,30,12);
        ctx.font='bold 10px monospace';
        ctx.textAlign='center';
        ctx.fillText('$100',0,4);
        ctx.restore();
      }
    }
    return;
  }
  if(flash>0 && !reduced.matches){
    const age=1-flash/.4;
    ctx.globalAlpha=1-age;
    ctx.strokeStyle=ctx.fillStyle=impact[0]<400?cyan:pink;
    circle(...impact,12+age*45);
    const side=impact[0]<400?1:-1;
    for(let i=0;i<36;i++){
      const dx=side*age*(28+(i*47)%118);
      const dy=age*(i*31%100-144)+age*age*114;
      circle(impact[0]+dx,impact[1]+dy,1+i%4*.55,i%3?'#ffdc88':'#fffbea');
    }
  }
  trail.forEach(([tx,ty],i)=>{
    ctx.globalAlpha=.4*(1-i/trail.length);
    circle(tx,ty,radius*(1-i/trail.length),curve ? "hsl("+i*16+" 100% 65%)" : vx>0?cyan:pink);
  });
  ctx.globalAlpha=1;
  money(x,y);
}

// Eight-step bass loop. Add offbeat notes as the rally builds.
let nextBeat = 0, beat = 0;
function soundtrack() {
  if (!audio || state !== 'playing' || sound.ariaPressed === 'false') return;
  if (audio.currentTime < nextBeat) return;
  if (funk) {
    const line = [110, 0, 165, 220, 0, 98, 147, 0, 87, 175, 0, 131, 98, 0, 147, 196];
    if (line[beat]) tone(line[beat], .18, 0, .09);
    if (beat % 4 === 0) tone(75, .16, 0, .13);
    if (charge >= 1 && beat % 4 === 2) tone(3200, .04, 0, .022);
    if (charge >= 2 && [3,6,11,14].includes(beat)) {
      const root = beat < 8 ? 220 : 196;
      for (const ratio of [1,1.2,1.5]) tone(root*ratio,.1,0,.034,1);
    }
    if (charge === 3 && beat % 2) tone(beat < 8 ? 660 : 587,.07,.04,.03,1);
    beat = (beat + 1) % 16;
    nextBeat = audio.currentTime + 15 / (110 + Math.min(10,rally)*2);
    return;
  }
  beat %= 8;
  const bass = [110,165,110,131,87,131,98,147];
  if (beat % 2 === 0 || rally >= 3) tone(bass[beat], .22, 0, .07);
  if (rally >= 5 && beat % 2) tone(bass[beat]*4, .09, .1, .035);
  beat = (beat + 1) % bass.length;
  nextBeat = audio.currentTime + 30 / (116 + Math.min(10,rally)*2);
}
let audio;
const sound = byId('sound');
function tone(hz, duration=.08, delay=0, volume=.15, slide=.66) {
  if(!window.AudioContext || sound.ariaPressed==='false') return;
  audio ??= new AudioContext();
  if(audio.state==='suspended') audio.resume();
  const start=audio.currentTime+delay;
  const osc=audio.createOscillator(), gain=audio.createGain();
  osc.type='triangle';
  osc.frequency.setValueAtTime(hz,start);
  osc.frequency.exponentialRampToValueAtTime(hz*slide,start+duration);
  gain.gain.setValueAtTime(volume,start);
  gain.gain.exponentialRampToValueAtTime(.001,start+duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start+duration);
}
sound.onclick=()=>{
  const on=sound.ariaPressed==='false';
  sound.ariaPressed=String(on);
  sound.textContent=on?'Sound on':'Sound off';
  if(on) tone(660);
};

byId('action').onclick = toggle;
byId('reset').onclick = resetGame;
byId('level').onchange = e => e.target.blur();
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'x' && !e.repeat) armShot();
  if (e.target.tagName === 'SELECT' && !['w','s'].includes(k)) return;
  if (!['w','s','arrowup','arrowdown',' '].includes(k)) return;
  e.preventDefault();
  if (k === ' ') {
    if (!e.repeat) toggle();
  } else {
    pointer = null;
    keys.add(k);
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => {
  keys.clear();
  pointer = null;
  if (state === 'playing') toggle();
});
function move(e) {
  const rect = canvas.getBoundingClientRect();
  pointer = (e.clientY - rect.top) * 500 / rect.height;
}
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId);
  if (state !== 'playing') toggle();
  move(e);
};
canvas.onpointermove = e => {
  if (canvas.hasPointerCapture(e.pointerId)) move(e);
};
canvas.onlostpointercapture = () => pointer = null;

// Fixed simulation steps keep speed consistent across display refresh rates.
let last = performance.now(), pending = 0;
function frame(now) {
  if(!reduced.matches && state!=='paused'){
    phase += Math.min(50,now-last)*.0012*(1+Math.min(8,rally)*.12);
  }
  pending += Math.min(.05, (now - last) / 1000);
  last = now;
  while (pending >= 1/120) {
    step(1/120);
    pending -= 1/120;
  }
  soundtrack();
  draw();
  requestAnimationFrame(frame);
}
resetGame();
requestAnimationFrame(frame);
