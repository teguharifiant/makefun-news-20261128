# The World Today

[![make.fun · news-image-20261128](https://make.fun/badge/news-image-20261128.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![rank](https://make.fun/badge/news-image-20261128/teguharifiant/makefun-news-20261128/rank.svg)](https://make.fun/bounty/news-image-20261128/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)
[![reward](https://make.fun/badge/news-image-20261128/teguharifiant/makefun-news-20261128/reward.svg)](https://make.fun/bounty/news-image-20261128?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261128)

[news-image-20261128 on make.fun](https://make.fun/bounty/news-image-20261128)

## What this is

A program that draws one newspaper page summing up the world's news of
Saturday 28 November 2026 — "The World Today" — and writes it as
`entry.png` (1024x1024, PNG).

Run it with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It is deterministic: every run writes the same bytes. Node 22, standard
library only, no network.

## The day's news in the image

**Lead — Myanmar:** a military airstrike hit a school in a rebel-held
village in Magway Region, killing at least 30 people, including
schoolchildren and an infant, witnesses and the opposition said on
Saturday. (Reuters)

**Around the world:**

- **Albania** — student-led protests turned violent in Tirana on
  Independence Day; police used tear gas and water cannon as crowds
  demanded the prime minister resign. (Reuters)
- **United States** — regulators shut Indiana-based United Fidelity Bank
  ($5.9bn in assets), the biggest US bank failure in over two years;
  First Citizens takes over its deposits and 22 branches. (FDIC, CNN)
- **Israel** — Netanyahu offered rival Gadi Eisenkot the first turn as
  prime minister in a rotation unity deal, after an inconclusive
  election left neither side with a path to power. (Reuters)
- **Russia** — a magnitude 6.7 earthquake struck the Kamchatka Peninsula
  near Yelizovo; no immediate damage was reported. (Reuters)
- **Taiwan** — the ruling party gained in local elections, winning 10 of
  22 mayor and county races counted on Saturday. (Reuters, AP)
- **Spain** — fourteen people were found dead on a migrant boat off the
  Canary Islands, as Spain heads to a snap election on Sunday. (Reuters)

**Also today:** Greece rescued about 1,000 migrants off Crete; an
international court rejected Argentina's bid to halt British-authorised
oil drilling near the Falkland Islands; Spain's conservatives lead the
polls before Sunday's vote.

## How the image is made

`main.ts` draws the whole page itself: a 5x7 bitmap font written from
scratch, a small PNG encoder (zlib from the Node standard library),
and simple vector shapes for the masthead, the schoolhouse scene, and
the six story icons. No image files are shipped; the program is the
entry.

## License

MIT — see `LICENSE`.
