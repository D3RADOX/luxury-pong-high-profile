"""Seeded playstyle simulations. Results describe bots, not human players."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', default='http://127.0.0.1:3070/')
parser.add_argument('--matches', type=int, default=10)
parser.add_argument('--seed', type=int, default=1972)
parser.add_argument('--games', nargs='+', default=['classic', 'jackpot'],
                    choices=['classic', 'jackpot', 'funk', 'wars-0', 'wars-1', 'wars-2'])
profiles = ['learner', 'keys', 'drag', 'striker']
parser.add_argument('--profiles', nargs='+', choices=profiles, default=profiles)
parser.add_argument('--levels', nargs='+', type=int, choices=[0, 1, 2], default=[0, 1, 2])
args = parser.parse_args()
if args.matches < 1 or args.seed < 1:
    parser.error('Use positive matches and seed values')
controller = Path(__file__).with_suffix('.js').read_text()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    for game in args.games:
        for difficulty in args.levels:
            for profile in args.profiles:
                page = browser.new_page()
                page.add_init_script('window.requestAnimationFrame=()=>0')
                page.goto(args.url)
                result = page.evaluate(controller, dict(game=game, difficulty=difficulty,
                    profile=profile, matches=args.matches, seed=args.seed))
                print(json.dumps(result), flush=True)
                page.close()
