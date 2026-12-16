"""Run with Python Playwright against the static game server."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(os.getenv('GAME_URL', 'http://127.0.0.1:3070/'))
    page.click('#sound')

    def finish(won):
        page.keyboard.press('Space')
        page.evaluate("""won => {
            scores = [6,6];
            x = won ? 816 : -16;
            vx = won ? 500 : -500;
            step(1/120);
        }""", won)
        assert page.evaluate("state==='over'")

    for level in range(5):
        assert page.evaluate('tableIndex') == level
        assert page.evaluate('continues') == (1 if level <= 2 else 0)
        if level == 2:
            finish(False)
            assert page.inner_text('#action').lower() == 'continue'
            page.click('#action')
            assert page.evaluate('tableIndex===2 && !continues && scores.join()==="0,0"')
        finish(True)
        if level == 4:
            assert 'champion' in page.inner_text('#banner').lower()
        page.click('#action')
    assert page.evaluate('tableIndex===0 && continues===1')
    for _ in range(2):
        finish(False)
        page.click('#action')
    assert page.evaluate('tableIndex===0 && continues===1')

    for level in range(5):
        result = page.evaluate("""level => {
            // Seed 43 reproduces a repeating bank path on Switchback.
            let seed=43;
            Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
            tableIndex=level;
            startMatch();
            const before=JSON.stringify(bumpers);
            toggle();
            for(let i=0;i<30;i++) step(1/120);
            const moved=before!==JSON.stringify(bumpers);
            toggle();
            const paused=JSON.stringify(bumpers);
            step(1/120);
            if(paused!==JSON.stringify(bumpers)) throw Error('Paused motion');
            for(let run=0;run<100;run++){
                startMatch();
                toggle();
                for(let i=0;i<14400 && state==='playing';i++){
                    pointer=y+(vy>0?-38:38);
                    step(1/120);
                    if(!Number.isFinite(x+y+vx+vy)||Math.hypot(vx,vy)>950.01)
                        throw Error('Invalid velocity');
                }
                if(state==='playing') throw Error(JSON.stringify({level,run,rally,x,y,vx,vy,pops,shield,bumper:bumpers}));
            }
            return moved;
        }""", level)
        assert result == (level in (1, 4))
    assert not errors, errors
    print('PASS: 500 rallies, level transitions, continues, motion and pause')
