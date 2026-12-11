# Manual Playtest Checklist

Run this list before you merge a new feature or a refactor into `main`
(see `AGENTS.md`). Copy the table into the pull request and tick each row.

Version tested: `vX.Y.Z`  •  Date: `YYYY-MM-DD`  •  Tester: `@name`

| # | Flow | What to check | Result |
|---|------|---------------|--------|
| 1 | Main menu | Profile edit, settings, sound and language switch, mode select work | ☐ |
| 2 | Singleplayer 2P match | Match starts, cards play, bots answer | ☐ |
| 3 | Singleplayer 4P match | Turn order, 4 seats, scoring | ☐ |
| 4 | Deck cut | Cut screen, slider, "Tam Ortadan (+5 Puan)" control | ☐ |
| 5 | Dealing | 3 face-down + 1 face-up card on the table, 4 cards to each player, animation | ☐ |
| 6 | Pişti & double pişti | Match on one card (+10), Jack on Jack (+20), cross pişti pair look | ☐ |
| 7 | Jack sweep | A Jack collects the cards on the table | ☐ |
| 8 | Round end & counting | Collected piles glide into the counting area with no jump, majority (+3) | ☐ |
| 9 | Next hand & match end | `SONRAKİ EL` moves to a new hand, match end screen at the target score | ☐ |
| 10 | Bot chat | Bots speak with their correct names (through `playersRef`) | ☐ |
| 11 | Two-tab room | Create a room, join by code, lobby sync, start the match | ☐ |
| 12 | Disconnect | Guest or host leaves: notice shows and the seat is handed over | ☐ |
| 13 | RENQ (Uno) | Mode switch, card play (+2/+4 penalties, color pick), back to main menu | ☐ |

## Notes

- Note the browser and the screen size for each failure.
- A row passes only if you saw it. Do not tick a row on a guess.
- Write open problems into `ROADMAP.md`; do not mark them as done.
