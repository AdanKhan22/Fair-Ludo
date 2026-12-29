# Fair Ludo

**Play Ludo with friends by sending a link, with dice every player can check.** Free, with no ads, no account and nothing to install. It also works on one phone, or against the computer without internet.

**[Play Fair Ludo](https://fair-ludo.opensprint.workers.dev)**

![A team game: the dice, quick reactions, chat, your tasks, and the board](docs/fair-ludo.jpg)

![The kill cam: the flat board stands up, a piece shatters on its own square, and the board lies flat again](docs/kill-cam.gif)

## What it does

- **Send a link and play.** Two to four players, on any phone or computer. Empty seats can go to the computer.
- **Dice nobody can fix.** Every phone helps decide the rolls and checks each one as it lands. Tap the tick to see every number, and who got how many sixes.
- **Kill cam.** Capture a piece within 15 steps of home and the board itself stands up in 3D, and everyone watches it happen on that square. You can turn it off.
- **Meme sounds.** Fah on a kill cam, a vine boom on a capture, bruh on three sixes, and more. One switch turns them off.
- **Teams, 2 vs 2.** Partners sit opposite each other, and once your pieces are home you roll for your partner.
- **The Blood Moon.** Once a game, at a random time, a red moon rises. After one turn of warning, stars aren't safe for two rounds, every capture gets a kill cam and gems count double. It never touches the dice, and a house rule turns it off.
- **House rules.** Blocks, no way home without a capture, coming out on a 1, and more.
- **Chat and quick reactions,** with a mute for each player.
- **Gems, with nothing to pay for.** Earn them from small tasks and by landing on them. They only buy looks: kill cams, dice, pieces and victory dances.
- **One phone is enough.** Pass it around, or play the computer. Both work offline after the first visit.
- **Quick games.** Two pieces each instead of four.
- **Nobody gets stuck.** If someone's connection drops, the computer moves for them until they're back.
- **Shapes as well as colours,** for people who can't tell some colours apart.

## How the dice work

Many players feel that Ludo apps favour someone. Here you don't have to trust us:

1. Before the game, each phone picks a random secret and shows only its fingerprint (SHA-256).
2. The server makes a chain of 3,000 links, where each link is the fingerprint of the next, and shows the last one: the tip.
3. Only then do the phones show their secrets. Nothing can change any more, because it wouldn't fit the fingerprints.
4. Roll *n* is `SHA-256(link n | fingerprint of all secrets | n)`: the first byte below 252, divided by 6, remainder plus one. The link is shown with the roll, so every phone can check both the chain and the number.

After or during a game, choose **Save the record** and check it yourself with separate code:

```sh
npm run check fair-ludo-abc123.json
```

**What this does and doesn't prove.** It proves that the rolls were fixed before anyone could know them, and that nobody changed them. It doesn't hide them from the server: whoever runs the server could look ahead, though not change anything. If your phone was too slow to add its secret, the game says so. Games on one phone use that phone's own secure random numbers, with nothing to check them against.

## The rules

A six brings a piece out and gives another roll. Landing on someone sends all their pieces on that square back, and gives another roll. So does getting home, which needs the exact number. Stars and the coloured starting squares are safe. Three sixes in a row lose the turn. Each move has 30 seconds. The host can change some of this with house rules.

## Gems

Gems are kept only in your browser, so clearing its data loses them. The shop has a code that moves them to another device. Because there are no accounts, someone could give themselves gems. All they'd get is looks. The server chooses where gems land on the board, and that isn't part of the dice check.

## Your privacy

The server keeps the names you type, the game and the last 40 chat messages, and deletes a room about a day after the last person leaves. There are no accounts, cookies, ads or trackers. Anyone with the link can join or watch.

## Run it

You need [Node.js](https://nodejs.org) 22.19 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:8792. Run the tests with `npm test`. To put your own copy online, run `npx wrangler login` and then `npm run deploy`. It's made for Cloudflare Workers.

| File | What it does |
| --- | --- |
| `public/game.js` | The rules, shared by the server and the page |
| `public/fair.js` | The dice, and checking them |
| `src/worker.js` | The rooms |
| `public/board.js` | The board and the pieces |
| `public/cam.js` | The kill cam and the victory dance |
| `public/shop.js` | What gems can buy |
| `public/memes.js`, `public/sounds/` | Meme sounds, and where they come from |
| `public/three.js` | The parts of three.js the kill cam uses, packed by `npm run build:3d` |
| `public/app.js` | The pages |
| `public/line.js` | The connection, with a way around networks that block WebSockets |

## Credit

3D: [three.js](https://threejs.org), [MIT](https://github.com/mrdoob/three.js/blob/dev/LICENSE). Font: [Geist](https://vercel.com/font), [SIL Open Font License](public/fonts/OFL.txt). Ludo is a traditional game. This isn't connected to any other Ludo app. Code: [MIT](LICENSE).
