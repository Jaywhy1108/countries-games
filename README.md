# Countries Games

35 mini games for 211 countries. Every match plays by itself and it is all pure luck.

**Play it here:** https://jaywhy1108.github.io/countries-games/

![Countries Games home page](share.png)

## What is inside

- **35 games:** football, marble race, sumo, 400m, territory war, penalties, badminton, ping pong, swimming, car race, basketball, tag, archery, paintball, weightlifting, red light green light, falling floor, ski jump, beach volleyball, snakes and ladders, 4x100m relay, triathlon, javelin, bowling, mini golf, speed climbing, speed skating, track cycling, curling, home run derby, horse jumping, high jump, diving, tug of war and boxing
- **Cups:** qualifying, a draw with pots, group rounds and a final eight in most games
- **Rankings:** every country gets a place from 1 to 211 in every cup, and each game has its own points table that decides the pots of the next draw
- **Countries Olympics:** all 35 games in one tournament, with a medal table and a Super Final
- **Season mode:** 10 random games, one points table and one season champion
- **Continent Battle:** six continents with 8 random countries each. After every 2 games the lowest continent is out, until one is left
- **Predictions:** guess who goes through or who wins, and collect points and streaks
- **Country pages and records:** follow a country, jump to its next match, and see who holds each record
- **Save backup:** copy your save as text and load it on another device

## How it works

Plain HTML, CSS and JavaScript with a canvas. There is no build step and no server.

| File | What it does |
|---|---|
| `index.html` | Pages, drawing, tournament flow, seasons, predictions and Olympics |
| `engine.js` | Football rules, cup format and points |
| `race.js`, `sumo.js`, `ski.js` and the others | Rules of each game, with no drawing inside |
| `duel.js` | One against one games: penalties, badminton, ping pong, volleyball |
| `conts.js` | Which continent every country plays for |
| `keep.js` | Saves a running match, so it goes on after a refresh |
| `records.js` | Records and save backup |
| `teams.js`, `ranking.js` | The countries and the first ranking |

Progress is saved only in the visitor's own browser (`localStorage`).

## Run it on your computer

```
python3 -m http.server 8000
```

Then open http://localhost:8000

## Note

Country strength is not used in the matches. This is a fan project made for fun. It is not connected to FIFA or the Olympic Games.

## Credits

Flag pictures are made from [flag-icons](https://github.com/lipis/flag-icons) (MIT license, see `FLAG-ICONS-LICENSE.txt`). Fonts: Passion One and Archivo from Google Fonts.
