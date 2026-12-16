const byId = id => document.getElementById(id);
const canvas = byId('game');
const ctx = canvas.getContext('2d');
const orientation = matchMedia('(orientation: portrait)');
let portrait = orientation.matches;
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
let funk = false, charge = 0, armed = false, curve = 0;

const bosses = [
  {city:'Miami', name:'Coral', move:'Banks off the rails', hue:325},
  {city:'Vegas', name:'Ace', move:'Alternates fast and slow', hue:36},
  {city:'Tokyo', name:'Echo', move:'Aims away from you', hue:190},
  {city:'Dubai', name:'Midas', move:'Predicts your shots', hue:48},
  {city:'Ibiza', name:'Nova', move:'Fires a bend every second return', hue:270}
];
let stage = 0;
try {
  const savedStage = Number(localStorage.getItem('midnight-tour'));
  if (bosses[savedStage]) stage = savedStage;
} catch {}
let nextStage = null;
let bossHits = 0, bossCurve = 0;
const tour = () => mode.value === 'tour';
const duel = () => mode.value === 'duel';
const jackpot = () => mode.value === 'jackpot';
const wars = () => mode.value === 'wars';
const opponent = () => duel() ? 'P2' : tour() ? bosses[stage].name : 'CPU';
const powers = ['Curve','Freeze','Rocket'];
const bottleNames = ['VIP','Ice','24K'];
const effects = [
  'Bend the ball after midfield. Hit with either tip to aim.',
  'Stop the CPU for 0.8 seconds. Aim away from its bottle.',
  'Launch a fiery return at maximum speed. Use the tips for a sharp angle.'
];
const canPick = () => wars() && state==='ready' && !scores.some(Boolean);
const shotName = () => powers[wars() ? power : 0];
let rocket = false;
let power = 0, frozen = 0, shield = false;
let secondPointer = null;
const fingers = new Map();
const tables = [
  {name:'Jackpot', rule:'First to 7 · One continue', pins:[[295,105],[505,395],[505,105],[295,395]]},
  {name:'Sidewinder', rule:'Watch the sliding rails', pins:[[234,124],[566,376],[400,78],[400,422]]},
  {name:'Switchback', rule:'Lit stars swap on each return', pins:[[230,110],[400,390],[570,110],[230,390],[400,110],[570,390]]},
  {name:'Overdrive', rule:'Gold stars boost speed by 25%', pins:[[220,170],[580,330],[340,70],[460,430],[220,390],[580,110]]},
  {name:'Last Orbit', rule:'Two spinning pairs · Faster CPU', pins:[[246,250],[246,250],[554,250],[554,250]]}
];
let tableIndex=0, continues=1, tableTime=0;
const bumpers=[];
const table=()=>tables[tableIndex];
const powered=i=>tableIndex!==2 || Math.floor(i/3)===rally%2;

// Simulation and renderer share positions. Only the fixed step advances time.
function positionPins(dt) {
  tableTime+=dt;
  bumpers.length=table().pins.length;
  table().pins.forEach(([px,py],i)=>{
    if(tableIndex===1) {
      const wave=Math.sin(tableTime*1.7);
      if(i<2) py+=(i===0?1:-1)*wave*72;
      else px+=(i===2?1:-1)*wave*62;
    }
    if(tableIndex===4) {
      const angle=(i<2?1:-1)*tableTime*1.35+Math.PI*(i%2+.5);
      px+=Math.cos(angle)*65;
      py+=Math.sin(angle)*128;
    }
    const pin=bumpers[i] ??= [0,0];
    pin[0]=px;
    pin[1]=py;
  });
}

function finishTable(won) {
  const champion=won && tableIndex===tables.length-1;
  const title=won ? (champion?'Jackpot champion':'Level '+(tableIndex+1)+' clear')
    : continues ? 'Continue?' : 'Game over';
  const hint=won ? (champion?'All five tables cleared':'Next · '+tables[tableIndex+1].name)
    : continues ? 'Use your only retry on level '+(tableIndex+1) : 'Out of continues · Back to level 1';
  show('over',title,hint);
  byId('action').textContent=won && !champion ? 'Next level' : !won && continues ? 'Continue' : 'New run';
  if(won) [523,659,784,1047].forEach((hz,i)=>tone(hz,.25,.34+i*.1,.09,1));
}

function advanceTable() {
  if(scores[0]===7 && tableIndex<tables.length-1) tableIndex++;
  else if(scores[1]===7 && continues) continues--;
  else return resetGame();
  startMatch();
}

let pops = 0;
let multiplier = 1, lit = -1, glow = 0, prize = '';
const help = byId('help');
const soloHelp = help.textContent;

function updatePanel() {
  document.body.classList.toggle('faceoff', portrait && duel());
  byId('home').textContent = duel() ? 'P1' : 'You';
  byId('away').textContent = opponent();
  byId('goal').textContent = tour() ? bosses[stage].city : jackpot() ? 'Lv '+(tableIndex+1)+'/5' : 'First to 7';
  help.textContent = duel() ? 'P1 W/S · P2 ↑/↓ · Drag your half · Space to serve'
    : funk ? 'Return 3 shots · Tap the meter or press X · Hit to fire'
    : jackpot() ? 'Hit bumpers for up to 3× points · W/S or drag · Space to serve'
    : soloHelp;
  if (portrait) {
    help.textContent = duel() ? 'P1 bottom · A/D · P2 top · ←/→ · Drag your half'
      : funk ? 'Drag sideways · Return 3 shots · Tap the meter to arm'
      : 'Drag sideways or use ← → · Space to serve';
  }
  canvas.setAttribute('aria-label',help.textContent);
}

function bossReturn(speed) {
  bossHits++;
  if (stage === 0) vy = (y > 250 ? -1 : 1)*speed*.78;
  if (stage === 1) {
    const pace = bossHits % 2 ? 1.24 : .76;
    vx *= pace;
    vy *= pace;
  }
  if (stage === 2) vy = (player > 250 ? -1 : 1)*speed*.55;
  if (stage === 4 && bossHits % 2 === 0) {
    bossCurve = player > 250 ? -1 : 1;
    vy = 0;
  }
  if (stage !== 1) vx = -Math.sqrt(speed*speed-vy*vy);
  const limit = Math.min(1,950/Math.hypot(vx,vy));
  vx *= limit;
  vy *= limit;
}

// Reflect about the bumper normal, then enforce a minimum horizontal speed
// so the ball can't stay trapped on a vertical line.
function pinball(dt) {
  positionPins(dt);
  glow -= dt;
  // Open the table after four consecutive pops until a bottle returns it.
  if (pops >= 4) return;
  for (const [i,[cx,cy]] of bumpers.entries()) {
    if(!powered(i)) continue;
    const dx=x-cx, dy=y-cy, distance=Math.hypot(dx,dy);
    if (distance >= 28+radius || !distance) continue;
    const nx=dx/distance, ny=dy/distance;
    const dot=vx*nx+vy*ny;
    // A moving star can catch up to an outgoing ball. Separate without a second hit.
    x=cx+nx*(28+radius);
    y=cy+ny*(28+radius);
    if (dot >= 0) continue;
    vx-=2*dot*nx;
    vy-=2*dot*ny;
    const speed=Math.min(950,Math.hypot(vx,vy)*(tableIndex===3?1.25:1.05));
    // Vary the kick slightly on long rallies to break repeated bank paths.
    if (rally >= 8) vy += speed*.06*Math.sin(rally*2.4 + i + pops);
    vy=clamp(vy,-speed*.9,speed*.9);
    vx=(vx<0?-1:1)*Math.sqrt(speed*speed-vy*vy);
    multiplier=Math.min(3,multiplier+1);
    pops++;
    lit=i;
    glow=.65;
    const roll=Math.random();
    if (roll<.33) { shield=true; prize='SAVE'; }
    else if (roll<.66) { frozen=.55; prize='ICE'; }
    else { multiplier=3; prize='MAX'; }
    updateGroove();
    [784,988,1175].forEach((hz,j)=>tone(hz,.18,j*.055,.085,1));
  }
}

// Convert upright labels back from the rotated simulation coordinates.
function label(text,x,y) {
  ctx.save();
  ctx.translate(x,y);
  if (portrait) ctx.rotate(Math.PI/2);
  ctx.fillText(text,0,0);
  ctx.restore();
}

function drawTable(){
  ctx.save();
  ctx.textAlign='center';
  ctx.font='bold 23px monospace';
  if (pops>=4) ctx.globalAlpha=.21;
  for(const [i,[cx,cy]] of bumpers.entries()){
    if(!powered(i)) {
      ctx.strokeStyle='#ffffff55';
      ctx.setLineDash([4,6]);
      circle(cx,cy,26);
      ctx.setLineDash([]);
      continue;
    }
    const color = tableIndex===3 ? '#ffce56' : i<2 ? '#ff538d' : '#43efff';
    const active = i===lit && glow>0;
    ctx.shadowColor=color;
    ctx.shadowBlur=active ? 36 : 14;
    circle(cx,cy,28,color);
    ctx.shadowBlur=0;
    circle(cx,cy,25,'#1d092b');
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6+phase;
      circle(cx+21*Math.cos(a),cy+21*Math.sin(a),1.6,'#fff0ae');
    }
    circle(cx,cy,17,active ? '#fff7ce' : color);
    ctx.fillStyle='#280c2a';
    label('★',cx+(portrait?-8:0),cy+(portrait?0:8));
    if(active){
      ctx.fillStyle='#fff5ac';
      label(prize,cx,cy+(cy<250?65:-65));
    }
  }
  ctx.globalAlpha=1;
  if(shield){
    ctx.fillStyle='#84ffb6';
    ctx.fillRect(5,0,4,500);
  }
  ctx.restore();
}

// Each stop has a different silhouette behind the playing surface.
function cityLights() {
  const layer=document.createElement('canvas');
  layer.width=1600;
  layer.height=1000;
  const g=layer.getContext('2d');
  g.scale(2,2);
  const sky=g.createLinearGradient(0,0,0,260);
  sky.addColorStop(0,'#090624');
  sky.addColorStop(1,['#ff6196','#612372','#2169a4','#f8a443','#8051d8'][stage]);
  g.fillStyle=sky;
  g.fillRect(0,0,800,260);
  for(let i=0;i<130;i++){
    g.fillStyle='#ffefcc';
    g.fillRect(Math.random()*800,Math.random()*192,1.5,1.5);
  }
  g.fillStyle=['#ffaa65','#ff7dde','#ff426b','#fff3be','#affaff'][stage];
  g.beginPath();
  g.arc(400,121,58,0,Math.PI*2);
  g.fill();
  if(stage===0 || stage===4){
    g.fillStyle='#171340';
    g.fillRect(0,183,800,77);
    for(let i=0;i<120;i++){
      g.fillStyle=i%2?'#e597d577':'#41e1ff77';
      g.fillRect(Math.random()*800,184+Math.random()*74,Math.random()*40,2);
    }
  }
  for(const side of [0,1]){
    g.save();
    if(side){ g.translate(800,0); g.scale(-1,1); }
    g.fillStyle='#110928';
    if(stage===0){
      for(const x of [124,221]){
        g.save();
        g.translate(x,260);
        g.scale(x===124?1:.67,x===124?1:.67);
        g.fill(new Path2D('M-11 0 Q25 -92 1 -175 Q40 -105 10 0Z'));
        g.translate(3,-170);
        for(let j=0;j<8;j++){
          g.rotate(.78);
          g.fill(new Path2D('M0 0 Q50 -50 86 4 Q53 -15 0 0Z'));
        }
        g.restore();
      }
    } else if(stage===4){
      g.fill(new Path2D('M0 260V183L130 113L170 158L238 140L327 226L400 260Z'));
      for(let i=0;i<13;i++){
        const y=167+Math.random()*53;
        g.fillStyle='#b5c5fd';
        g.fillRect(60+i*15,y,21,31);
        g.fillStyle='#353778';
        g.fillRect(64+i*15,y+6,6,8);
      }
    } else {
      for(let i=0;i<16;i++){
        const h=32+Math.random()*88;
        g.fillStyle='#120f31';
        g.fillRect(i*25,260-h,24,h);
        g.fillStyle='#ffb476';
        for(let j=0;j<h-10;j+=8)g.fillRect(i*25+4,266-h+j,4+Math.random()*14,2);
      }
      if(stage===1){
        g.strokeStyle='#ffdd80';
        g.lineWidth=3;
        g.beginPath();
        g.arc(170,126,76,0,Math.PI*2);
        g.stroke();
        for(let i=0;i<16;i++){
          const a=i*Math.PI/8;
          const x=170+76*Math.cos(a),y=126+76*Math.sin(a);
          g.beginPath();g.moveTo(170,126);g.lineTo(x,y);g.stroke();
          g.fillStyle=i%2?'#ff629c':'#fff7ba';
          g.fillRect(x-5,y-5,10,10);
        }
      } else if(stage===2){
        g.fillStyle='#0a0b24';
        for(let i=0;i<4;i++){
          g.save();
          g.translate(165,212-i*40);
          g.scale(1-i*.14,1);
          g.fillRect(-40,-16,80,64);
          g.fill(new Path2D('M-84 0 Q-30 -5 0 -50 Q30 -5 84 0 L55 8 H-55Z'));
          g.fillStyle='#ff6278';g.fillRect(-58,4,116,3);
          g.restore();
        }
      } else {
        for(let i=0;i<9;i++){
          g.fillStyle='#160e28';
          g.fillRect(124+i*5,235-i*25,87-i*10,27);
          g.fillStyle='#ffc276';
          g.fillRect(127+i*5,235-i*25,81-i*10,2);
        }
      }
    }
    g.restore();
  }
  return layer;
}

let skyline;
function drawTour(){
  const boss=bosses[stage];
  ctx.save();
  ctx.globalCompositeOperation='color';
  ctx.fillStyle='hsl('+boss.hue+' 90% 57%)';
  ctx.fillRect(0,0,800,500);
  ctx.globalCompositeOperation='source-over';
  ctx.textAlign='center';
  ctx.fillStyle='#fff6d8';
  ctx.font='bold 15px monospace';
  label('★ '+ (stage+1) +' / 5   '+boss.city.toUpperCase()+'   •   '+boss.name.toUpperCase()+' ★',portrait?710:400,portrait?250:37);
  ctx.restore();
}

function updateGroove() {
  shot.style.setProperty('--charge', charge * 100 / 3 + '%');
  shot.style.visibility = funk || jackpot() ? 'visible' : 'hidden';
  const full = funk && charge===3 && state!=='over';
  shot.disabled = !full && !canPick();
  shot.classList.toggle('primed',full && armed);
  shot.setAttribute('aria-pressed', String(full && armed));
  if (jackpot()) {
    shot.textContent = multiplier+'× '+(shield?'Save':frozen>0?'Ice':'Pot')+' · ♥'+continues;
  } else if (funk) {
    const action = canPick() ? 'Bottle ▾' : full ? (armed ? 'Armed ✓' : 'Tap / X') : charge+'/3';
    shot.textContent = shotName() + (full || canPick() ? '\n' : ' ') + action;
  }
  shot.setAttribute('aria-label',shot.textContent);
  const status = byId('powerStatus');
  status.hidden = !full || state!=='playing';
  status.setAttribute('aria-pressed',String(armed));
  status.textContent = armed ? 'Armed ✓\nHit to fire' : 'Ready!\nArm '+shotName();
}

function armShot() {
  if (!funk || charge!==3 || state==='over') return;
  armed = !armed;
  if (armed) tone(880);
  updateGroove();
  if (state==='ready') byId('banner').querySelector('small').textContent =
    shotName()+(armed?' armed · Hit to fire':' ready · Tap meter or X');
}

function pickBottle() {
  byId('menuTitle').textContent='Choose your bottle';
  byId('menuNote').textContent='Make 3 returns to charge. Tap the meter or press X, then hit the ball to fire.';
  byId('choices').replaceChildren();
  powers.forEach((name,i)=>addChoice(bottleNames[i]+' · '+name,effects[i],i===power,()=>{
    power=i;
    settings.close();
    prepare('Your serve');
  }));
  const other=byId('otherMenu');
  other.textContent='Game mode';
  other.onclick=()=>openSettings(mode);
  byId('closeMenu').textContent='Keep '+shotName();
  if (!settings.open) settings.showModal();
  byId('choices').children[power].focus();
}
// A second touch while dragging does not normally generate a click.
// Handle this pointer separately; keep ordinary clicks for keyboard and mouse.
for (const button of [shot, byId('powerStatus')]) {
  button.onpointerdown = e => {
    if (e.pointerType==='touch' && !e.isPrimary && fingers.size) {
      e.preventDefault();
      armShot();
    }
  };
  button.onclick = e => {
    if (e.pointerType==='touch' && !e.isPrimary && fingers.size) return;
    if (canPick()) pickBottle();
    else armShot();
  };
}
const difficulty = byId('level');
const settings = byId('settings');
const modes = {
  jackpot: ['Jackpot','Five pinball tables. Hit stars for bonus points. One continue.'],
  tour: ['World Tour','Beat five city champions, each with a signature move.'],
  wars: ['Bottle Wars','Choose Curve, Freeze or Rocket. Charge it with three returns.'],
  duel: ['2 Players','Share this screen. Drag on your own half of the court.'],
  funk: ['Funk','Charge a curve shot with three returns. Tap the meter to arm it.'],
  classic: ['Classic','First to seven. No bumpers or special shots.']
};
const difficulties = [
  ['Casual','Gentler serves, a dotted aim guide and a slower opponent.'],
  ['Club','Medium speed and balanced CPU reactions.'],
  ['Pro','Fast serves and the quickest CPU reactions.']
];
let difficultyIndex = 1;

function refreshPickers() {
  mode.querySelector('b').textContent = modes[mode.value][0];
  difficulty.querySelector('b').textContent = duel() ? 'Local' : tour() ? 'Boss' : difficulties[difficultyIndex][0];
}

function addChoice(name, description, selected, choose) {
  const button = document.createElement('button');
  button.textContent = name;
  const detail = document.createElement('span');
  detail.textContent = description;
  button.append(detail);
  button.setAttribute('aria-pressed', String(selected));
  button.onclick = choose;
  byId('choices').append(button);
}

function openSettings(picker) {
  if (state === 'playing') toggle();
  releaseControls();
  const pickingMode = picker === mode;
  const title = byId('menuTitle');
  const note = byId('menuNote');
  const choices = byId('choices');
  const other = byId('otherMenu');
  choices.replaceChildren();
  title.textContent = pickingMode ? 'Game mode' : 'CPU difficulty';
  note.textContent = pickingMode ? 'Choose a game, then tap Serve.' : 'Changes apply without resetting your score.';
  other.textContent = pickingMode ? 'Difficulty' : 'Game mode';
  other.onclick = () => openSettings(pickingMode ? difficulty : mode);
  byId('closeMenu').textContent = state === 'paused' ? 'Keep paused' : 'Close';

  if (pickingMode) {
    for (const [key,[name,description]] of Object.entries(modes)) {
      const change = () => {
        mode.value = key;
        funk = tour() || wars() || key === 'funk';
        refreshPickers();
        resetGame();
        if (wars()) pickBottle();
        else settings.close();
      };
      addChoice(name,description,key===mode.value,()=>{
        if (key===mode.value) return settings.close();
        const ongoing = state==='paused' || (state==='ready' && scores.some(Boolean))
          || (jackpot() && (tableIndex>0 || !continues || state==='over'));
        if (!ongoing) return change();
        title.textContent = 'Switch to '+name+'?';
        note.textContent = jackpot() ? 'This ends your Jackpot run and clears the score.' : 'This ends your current match and clears the score.';
        choices.replaceChildren();
        addChoice('Switch mode',description,false,change);
        other.textContent='Go back';
        other.onclick=()=>openSettings(mode);
        other.focus();
      });
    }
  } else if (duel() || tour()) {
    note.textContent = duel() ? 'Two people control the bottles. There is no CPU in this mode.'
      : 'Each World Tour boss sets the difficulty. Choose another mode to play against Casual, Club or Pro.';
  } else {
    difficulties.forEach(([name,description],i)=>addChoice(name,description,i===difficultyIndex,()=>{
      difficultyIndex=i;
      reaction=0;
      refreshPickers();
      settings.close();
    }));
  }
  if (!settings.open) settings.showModal();
  (choices.querySelector('[aria-pressed=true]') || other).focus();
}
mode.onclick=()=>openSettings(mode);
difficulty.onclick=()=>openSettings(difficulty);
byId('closeMenu').onclick=()=>settings.close();

function show(next, title = '', hint = '') {
  state = next;
  byId('reverseScore').textContent = 'P2 ' + scores[1] + '  ·  ' + scores[0] + ' P1';
  byId('bottomScore').textContent = 'P1 ' + scores[0] + ' · ' + scores[1] + ' P2';
  byId('reversePrompt').textContent = title;
  updateGroove();
  venue.disabled = !unlocked || next === 'playing';
  byId('banner').classList.toggle('table-title',jackpot() && !!title);
  byId('banner').innerHTML = title ? title + '<small>' + hint + '</small>' : '';
  byId('action').textContent = {ready:'Serve', playing:'Pause', paused:'Resume', over:'Rematch'}[next];
}

function prepare(message) {
  secondPointer = null;
  fingers.clear();
  frozen = glow = bossCurve = bossHits = 0;
  shield = false;
  pops = 0;
  multiplier = 1;
  if (jackpot()) {
    tableTime=0;
    positionPins(0);
  }
  player = cpu = target = y = 250;
  rocket = false;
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
    if (won && !duel() && unlocked < rooms.length - 1) {
      chooseRoom(++unlocked);
      try { localStorage.setItem('bottle-service-tier', unlocked); } catch {}
      hint = rooms[room] + ' + ' + (room === 1 ? 'platinum' : 'gold') + ' bottle unlocked';
    }
    if (jackpot()) return finishTable(won);
    let title = won ? (duel() ? 'P1 wins' : 'Victory') : opponent() + ' wins';
    if(tour() && won){
      const final = stage===bosses.length-1;
      nextStage = final ? 0 : stage+1;
      title = final ? 'Tour champion' : bosses[stage].city+' cleared';
      hint = final ? 'All five crowns · Play again' : 'Next stop · '+bosses[nextStage].city;
      try { localStorage.setItem('midnight-tour',nextStage); } catch {}
    }
    show('over',title,hint);
    if(nextStage!==null) byId('action').textContent = nextStage ? 'Next city' : 'New tour';
  } else {
    const intro = !scores.some(Boolean);
    if (wars() && intro) show('ready',bottleNames[power]+' · '+shotName(),'3 returns · Tap meter or X · Hit to fire');
    else if (mode.value==='funk' && intro) show('ready','Funk','3 returns charge Curve · Tap meter or X to arm');
    else if (funk && charge===3) show('ready',message,shotName()+(armed?' armed · Hit to fire':' ready · Tap meter or X'));
    else if(tour() && intro) show('ready',bosses[stage].name,bosses[stage].move);
    else if(jackpot() && intro) show('ready',message,table().rule);
    else show('ready', message, 'Space or tap to serve');
  }
}

function resetGame() {
  tableIndex=0;
  continues=1;
  startMatch();
}

function startMatch() {
  if(nextStage!==null) stage=nextStage;
  nextStage=null;
  if (tour()) skyline=cityLights();
  updatePanel();
  armed = false;
  charge = 0;
  scores = [0, 0];
  prepare(jackpot() ? table().name : duel() ? 'P1 serves' : 'Your serve');
}

function toggle() {
  if (state === 'playing') return show('paused', 'Paused', 'Space or tap to resume');
  if (state === 'over') {
    if (jackpot()) return advanceTable();
    const advancing = nextStage !== null;
    resetGame();
    if (advancing) return;
    if (wars()) return pickBottle();
  }
  if (state === 'ready') {
    tone(520);
    vx = -[345,410,470][difficultyIndex];
    if (jackpot()) vx -= tableIndex*17;
    if (tour()) vx = -355-stage*25;
    if (duel()) vx = (scores[0]+scores[1])%2 ? 410 : -410;
    // A slower forward serve also needs less lateral drift for new players.
    const casualServe = !duel() && !tour() && difficultyIndex===0;
    vy = (Math.random() < .5 ? -1 : 1) *
      (casualServe ? 80 + Math.random()*50 : 90 + Math.random()*90);
  }
  show('playing');
}

function rebound(offset, direction) {
  pops = 0;
  // Contact near either tip sends the ball up or down by up to 57 degrees.
  const angle = clamp(offset / half, -1, 1);
  const speed = Math.min(950, Math.hypot(vx, vy) * 1.1);
  vx = direction * speed * Math.cos(angle);
  vy = speed * Math.sin(angle);
  rocket = false;
  curve = 0;
  bossCurve = 0;
  if (tour() && direction < 0) bossReturn(speed);
  if (funk && direction > 0) {
    if (armed) {
      if (wars() && power===1) {
        frozen=.8;
      } else if (wars() && power===2) {
        rocket = true;
        vx *= 950/speed;
        vy *= 950/speed;
      } else {
        curve = Math.sign(offset) || (cpu >= 250 ? -1 : 1);
        vx = Math.max(640, speed);
        vy = 0;
      }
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

function axis(negative,positive) {
  return Number(keys.has(positive))-Number(keys.has(negative));
}

function step(dt) {
  if (state !== 'playing') return;
  const arrows = axis('arrowup','arrowdown') || (portrait && axis('arrowleft','arrowright')) || 0;
  const direction = axis('w','s') || (portrait && axis('a','d')) || (!duel() && arrows) || 0;
  player = clamp(pointer ?? player + direction * 625 * dt, half, 500 - half);
  if (duel()) {
    const dir = arrows;
    cpu = clamp(secondPointer ?? cpu + dir*625*dt,half,500-half);
  } else if (frozen>0) {
    frozen -= dt;
    if (frozen<=0) {
      reaction=0;
      updateGroove();
    }
  } else {
    const level = difficultyIndex;
    reaction -= dt;
    if (reaction <= 0) {
      reaction = tour() ? .19-stage*.028 : [.21,.125,.075][level];
      const lookAhead = tour() && stage===3 ? .21 : reaction*.65;
      target = vx > 0 ? y + vy*lookAhead + aim : 250;
    }
    const stride = (tour() ? 240+stage*50 : [235,350,475][level]+(jackpot()?tableIndex*19:0))*dt;
    cpu = clamp(cpu+clamp(target-cpu,-stride,stride),half,500-half);
  }

  flash -= dt;
  trail.unshift([x,y]);
  if (trail.length > 20) trail.pop();
  const previous = x;
  if(!reduced.matches) spin += vx*dt/58;
  // A curve can miss the bottle. Keep it moving toward the goal even
  // after it passes the paddle face, including after a wall bounce.
  const bend = curve || bossCurve;
  const forward = curve ? 1 : -1;
  if (bend && (x-400)*forward >= 0) {
    const speed = Math.hypot(vx, vy);
    const turn = bend * speed * dt * (curve ? .0026 : .0024);
    const heading = clamp(Math.atan2(vy, forward*vx) + turn, -1.18, 1.18);
    vx = forward*speed*Math.cos(heading);
    vy = speed*Math.sin(heading);
  }
  x += vx * dt;
  y += vy * dt;
  if (y < radius || y > 500 - radius) {
    y = clamp(y, radius, 500 - radius);
    vy *= -1;
    curve *= -1;
    bossCurve *= -1;
    tone(800,.045);
  }
  if (jackpot()) {
    pinball(dt);
    if (shield && x<=radius && vx<0) {
      shield=false;
      vx=-vx;
      tone(1200);
      updateGroove();
    }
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
    const scorer = x<0 ? 1 : 0;
    scores[scorer] = Math.min(7,scores[scorer]+multiplier);
    const notes = x < 0 ? [330,220,165] : [440,554,660,880];
    notes.forEach((hz,i)=>tone(hz,.16,i*.075));
    prepare((scorer ? opponent() : duel() ? 'P1' : 'You') + ' +' + multiplier);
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
  const skin = wars() ? power : room;
  ctx.save();
  ctx.translate(px,center);
  const glass = ctx.createLinearGradient(-16,0,16,0);
  ['#080518',color,'#172037','#050516',color].forEach((c,i)=>glass.addColorStop([0,.18,.34,.85,1][i],c));
  const shape = new Path2D('M-6 -55H6 V-29 Q6 -23 12 -17 Q16 -12 16 -5 V49 Q16 55 10 55 H-10 Q-16 55 -16 49 V-5 Q-16 -12 -12 -17 Q-6 -23 -6 -29Z');
  ctx.shadowColor=color;
  ctx.shadowBlur=25;
  if (skin && px < 400) {
    glass.addColorStop(.45, skin === 1 ? '#ffffff' : '#fff1ac');
    glass.addColorStop(.72, skin === 1 ? '#808dbc' : '#cb7210');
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
  ctx.fillText(px < 400 ? ['VIP','ICE','24K'][skin] : 'VIP',0,30);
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
  ctx.rotate(-spin-Math.PI+(portrait?Math.PI/2:0));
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

// Show the opening trajectory only. Skip tables with moving obstacles
// and hide the line if a live bumper could redirect the serve.
function drawServeGuide() {
  if (difficultyIndex!==0 || duel() || tour() || rally || pops || vx>=0 || x<=85) return;
  if (jackpot() && (tableIndex===1 || tableIndex===4)) return;
  const face=48+radius;
  const slope=vy/vx;
  for (let px=face; jackpot() && px<x; px+=8) {
    const py=y+(px-x)*slope;
    if (bumpers.some(([cx,cy],i)=>powered(i) &&
      Math.hypot(px-cx,py-cy)<radius+32)) return;
  }
  ctx.save();
  ctx.strokeStyle='#89f6ffc0';
  ctx.lineWidth=2;
  ctx.setLineDash([3,9]);
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(face,y+(face-x)*slope);
  ctx.stroke();
  ctx.setLineDash([]);
  circle(face,y+(face-x)*slope,8);
  ctx.restore();
}

function draw(){
  // Keep the horizon upright. Crop the wings of the club in tall view.
  ctx.setTransform(2,0,0,2,0,0);
  if (portrait) {
    ctx.translate(-250,0);
    ctx.scale(1.25,1.25);
  }
  if (portrait) {
    // Extend just the floor to preserve the disco ball's circular silhouette.
    ctx.drawImage(scenery,0,0,1600,520,0,0,800,260);
    ctx.drawImage(scenery,0,520,1600,480,0,260,800,380);
  } else ctx.drawImage(scenery,0,0,800,500);
  if (tour()) ctx.drawImage(skyline,0,0,800,500);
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
  // World (x,y) becomes screen (y,800-x). Physics stays in one coordinate system.
  if (portrait) ctx.setTransform(0,-2,2,0,0,1600);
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
  }
  if (jackpot()) drawTable();
  if (!idle) drawServeGuide();
  if (tour()) drawTour();
  // Feedback follows the silhouette instead of obscuring the collision area.
  const ready = funk && charge===3 && state!=='over';
  bottle(32,player,ready ? (armed?'#ff80db':'#ffda74') : cyan);
  bottle(768,cpu,frozen>0?'#e1fbff':pink);
  if (frozen>0) {
    ctx.save();
    ctx.fillStyle='#d3faff';
    ctx.textAlign='center';
    ctx.font='bold 18px sans-serif';
    for (const offset of [-32,0,32]) label('❄',738,cpu+offset);
    ctx.restore();
  }
  if(idle){
    if (portrait) money(452,250,1.4);
    else money(400,222,1.65);
    if(state==='over' && scores[0]===7 && !reduced.matches){
      for(let i=0;i<60;i++){
        ctx.save();
        if (portrait) {
          ctx.translate(800-(i*83+phase*110)%800,(i*173)%500);
          ctx.rotate(Math.PI/2);
        } else ctx.translate((i*173)%800,(i*83+phase*110)%500);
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
    circle(tx,ty,radius*(1-i/trail.length),curve || bossCurve ? "hsl("+i*16+" 100% 65%)" : rocket ? (i<7?"#ffe378":"#ff5226") : vx>0?cyan:pink);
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
window.addEventListener('keydown', e => {
  if (settings.open) return;
  const k = e.key.toLowerCase();
  if (k === 'x' && !e.repeat) armShot();
  const sideways = portrait && ['a','d','arrowleft','arrowright'].includes(k);
  if (!sideways && !['w','s','arrowup','arrowdown',' '].includes(k)) return;
  e.preventDefault();
  if (k === ' ') {
    if (!e.repeat) toggle();
  } else {
    if (duel() && k.startsWith('arrow')) secondPointer=null;
    else pointer=null;
    keys.add(k);
  }
});
window.addEventListener('keyup', e => {
  // A focused button can also generate a click on Space release.
  if (!settings.open && e.key === ' ') e.preventDefault();
  keys.delete(e.key.toLowerCase());
});
function releaseControls() {
  keys.clear();
  fingers.clear();
  pointer = secondPointer = null;
}
window.addEventListener('blur', () => {
  releaseControls();
  if (state === 'playing') toggle();
});
function move(e) {
  const rect = canvas.getBoundingClientRect();
  const pos = 500 * (portrait ? (e.clientX-rect.left)/rect.width : (e.clientY-rect.top)/rect.height);
  if(fingers.get(e.pointerId)) secondPointer=pos;
  else pointer=pos;
}
canvas.onpointerdown = e => {
  const rect=canvas.getBoundingClientRect();
  const second=duel() && (portrait ? e.clientY<rect.top+rect.height/2 : e.clientX>rect.left+rect.width/2);
  if ([...fingers.values()].includes(second)) return;
  canvas.setPointerCapture(e.pointerId);
  if (state !== 'playing') toggle();
  fingers.set(e.pointerId,second);
  move(e);
};
canvas.onpointermove = e => {
  if (fingers.has(e.pointerId) && canvas.hasPointerCapture(e.pointerId)) move(e);
};
canvas.onlostpointercapture = e => {
  if (!fingers.has(e.pointerId)) return;
  if(fingers.get(e.pointerId)) secondPointer=null;
  else pointer=null;
  fingers.delete(e.pointerId);
};

function layoutCourt() {
  portrait=orientation.matches;
  canvas.width=portrait ? 1000 : 1600;
  canvas.height=portrait ? 1600 : 1000;
  releaseControls();
  updatePanel();
  draw();
}
orientation.addEventListener('change',layoutCourt);

const expand=byId('expand');
function focusCourt(active) {
  document.body.classList.toggle('expanded',active);
  expand.setAttribute('aria-pressed',String(active));
  expand.setAttribute('aria-label',active?'Exit full screen':'Full screen');
  expand.textContent=active?'×':'⛶';
}
document.addEventListener('fullscreenchange',()=>focusCourt(!!document.fullscreenElement));
expand.onclick=async()=>{
  expand.blur();
  if (document.fullscreenElement) return document.exitFullscreen();
  if (document.body.classList.contains('expanded')) return focusCourt(false);
  try {
    await document.documentElement.requestFullscreen();
  } catch {
    // Browsers without element fullscreen still get the compact layout.
    focusCourt(true);
  }
};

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
layoutCourt();
requestAnimationFrame(frame);
