// Runs in a disposable Chromium page with the shipped physics and scoring.
// Delays are in 120 Hz simulation ticks. Controllers only see old ball positions.
({profile, game, difficulty, matches, seed}) => {
  const profiles = {
    learner: {delay:36, interval:14, pace:390, lead:0, error:30, edge:0},
    keys:    {delay:24, interval:10, keyboard:true, lead:.12, error:18, edge:0},
    drag:    {delay:24, interval:10, pace:625, lead:.12, error:18, edge:0},
    striker: {delay:18, interval:8, pace:720, lead:.16, error:12, edge:30},
  };
  const bot = profiles[profile];
  const random = n => () => (n = n*16807 % 2147483647)/2147483647;
  const [kind, ability] = game.split('-');
  if (!(kind in modes) || kind==='duel') throw Error('Requires a solo mode');
  mode.value = kind;
  difficultyIndex = difficulty;
  funk = wars() || tour() || kind==='funk';
  power = Number(ability || 0);
  sound.ariaPressed='false';
  const stats = {game, difficulty, profile, matches, wins:0, rallies:0, won:0,
                 missedServes:0, returns:0, shots:0, winners:0, longest:0, seconds:0};
  for(let m=0;m<matches;m++){
    const trial = seed + 104729*m;
    Math.random = random(trial);
    const noise = random(trial+4001);
    resetGame();
    while(state!=='over'){
      const oldScore = scores[0];
      stats.rallies++;
      keys.clear();
      toggle();
      let goal=250, hits=0, special=false;
      const history = [];
      let tick=0;
      while(state==='playing'){
        if(tick>=120*180) throw Error('Rally timeout '+JSON.stringify(stats));
        history.push([y,vy,vx]);
        if(tick>=bot.delay && (tick-bot.delay)%bot.interval===0){
          const [pos, velocity, dx] = history[tick-bot.delay];
          const bias = Math.sign(velocity)*bot.edge;
          goal = dx<0 ? pos + velocity*bot.lead - bias + (noise()*2-1)*bot.error : 250;
          if(funk && !armed && charge===3 && profile!=='learner') armShot();
        }
        const gap=goal-player;
        if(bot.keyboard){
          keys.clear();
          if(Math.abs(gap)>10) keys.add(gap>0?'s':'w');
        } else {
          pointer=player+clamp(gap,-bot.pace/120,bot.pace/120);
        }
        const before=rally, firing=armed;
        step(1/120);
        if(rally>before){
          hits++;
          special=firing && vx>0;
          if(vx>0){
            stats.returns++;
            if(firing) stats.shots++;
          }
        }
        tick++;
      }
      stats.seconds+=tick/120;
      stats.longest=Math.max(stats.longest,hits);
      if(!hits) stats.missedServes++;
      if(scores[0]>oldScore){
        stats.won++;
        if(special) stats.winners++;
      }
    }
    if(scores[0]===7) stats.wins++;
  }
  return stats;
}
