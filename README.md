# Fair Ludo

**Play Ludo with friends by sending a link, with dice every player can check.** Free, with no ads, no account and nothing to install. It also works on one phone, or against the computer without internet.

**[Play Fair Ludo](https://fair-ludo.opensprint.workers.dev)**

![A Fair Ludo game: a see-through green dice, whose turn it is, and the board](docs/fair-ludo.jpg)

## What it does

- **Send a link and play.** Two to four players, on any phone or computer. Empty seats can go to the computer.
- **Dice nobody can fix.** Every phone helps decide the rolls and checks each one as it lands. Tap the tick to see every number, and who got how many sixes.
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

A six brings a piece out and gives another roll. Landing on someone sends all their pieces on that square back, and gives another roll. So does getting home, which needs the exact number. Stars and the coloured starting squares are safe. Three sixes in a row lose the turn. Each move has 30 seconds.

## Your privacy

The server keeps the names you type and the game, and deletes a room about a day after the last person leaves. There are no accounts, cookies, ads or trackers. Anyone with the link can join or watch.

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
| `public/app.js` | The pages |
| `public/line.js` | The connection, with a way around networks that block WebSockets |

## Credit

Font: [Geist](https://vercel.com/font), [SIL Open Font License](public/fonts/OFL.txt). Ludo is a traditional game. This isn't connected to any other Ludo app. Code: [MIT](LICENSE).
