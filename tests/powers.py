"""Drive the game menus and paddle collisions in Chromium with a controlled clock."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    page = browser.new_page(has_touch=True, viewport={'width': 390, 'height': 844})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script('window.requestAnimationFrame = () => 0')
    page.goto(os.getenv('GAME_URL', 'http://127.0.0.1:3070/'))
    page.set_default_timeout(3000)
    page.tap('#sound')

    def hit(offset=0):
        page.evaluate("""offset=>{
            x=66; y=player+offset; vx=-410; vy=0;
            step(1/120); draw();
        }""", offset)

    def select(name):
        page.tap('#mode')
        page.tap(f'#choices button:has-text("{name}")')

    for mode, power in [('Bottle Wars','Freeze'), ('Bottle Wars','Rocket'),
                        ('Bottle Wars','Curve'), ('Funk','Curve'), ('World Tour','Curve')]:
        if mode == 'Bottle Wars' and page.evaluate('wars()'):
            page.tap('#shot')
        else:
            select(mode)
        if mode == 'Bottle Wars':
            assert page.inner_text('#menuTitle').lower() == 'choose your bottle'
            page.tap(f'#choices button:has-text("{power}")')
        page.keyboard.press('Space')
        for n in range(3):
            hit()
            assert page.evaluate('charge') == n+1
        assert page.is_visible('#powerStatus')
        page.tap('#shot')
        assert page.evaluate('armed')
        page.keyboard.press('x')
        assert not page.evaluate('armed')
        page.keyboard.press('x')
        page.evaluate('()=>{x=817;vx=500;step(1/120)}')
        assert page.evaluate("state==='ready' && armed && charge===3")
        page.keyboard.press('Space')
        hit(-25)
        assert page.evaluate('!armed && charge===0')
        if power == 'Freeze':
            assert page.evaluate("""()=>{
                const start=cpu;
                for(let i=0;i<90;i++)step(1/120);
                if(cpu!==start || frozen<=0)return false;
                for(let i=0;i<12;i++)step(1/120);
                return frozen<=0 && cpu!==start;
            }""")
        elif power == 'Rocket':
            assert page.evaluate('rocket && Math.abs(Math.hypot(vx,vy)-950)<.01')
        else:
            assert page.evaluate("""()=>{
                if(vy!==0 || curve!==-1)return false;
                for(let i=0;i<120&&x<500;i++)step(1/120);
                return x>=500 && vy<0;
            }""")
        page.tap('#reset')
        assert page.evaluate('!armed && !charge && !rocket && !curve && !frozen')

    for name in ['Classic','Jackpot','2 Players']:
        select(name)
        page.keyboard.press('Space')
        for _ in range(4):
            hit()
        page.keyboard.press('x')
        assert page.evaluate('!charge && !armed && !funk')
        page.tap('#reset')
    assert not errors, errors
    print('PASS: bottle picker, powers, arm/cancel, cross-point charge and mode isolation')

    # Selecting a non-bottle game must not carry Rocket or Freeze into it.
    select('Bottle Wars')
    page.tap('#choices button:has-text("Rocket")')
    select('World Tour')
    for stage_index in range(5):
        assert page.evaluate('stage') == stage_index
        page.keyboard.press('Space')
        for _ in range(3):
            hit()
        page.keyboard.press('x')
        hit(20)
        assert page.evaluate('curve===1 && !rocket && !frozen')
        page.evaluate("""()=>{
            rebound(12,-1);
            rebound(20,-1);
            scores=[6,4]; x=816; vx=500; step(1/120);
            draw();
        }""")
        assert page.evaluate("state==='over'")
        page.tap('#action')
    assert page.evaluate("stage===0 && state==='ready'")
    assert not errors, errors
    print('PASS: all five Tour stages, special isolation and championship reset')
