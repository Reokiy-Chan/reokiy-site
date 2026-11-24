# Mascot role · she runs the sections and travels with you

Status: draft for owner approval · 2026-11-24 · builds on `2026-11-22-mascot-integration-design.md` and `2026-11-23-mascot-intro-design.md`.

## Why

The owner: "I want her interaction to be more complex, and not look like the mascot just appears on every page and that's it."

Today in `#commissions`, `#raffles` and `#links` she is a bust or full body standing next to the content. Everything she "does" lives in captions that only render with `?mockup`. To a real visitor she is a sticker repeated per section.

## Goals

1. **She is the mechanism (A).** In each section, the main interaction passes through her hands. With her there, you watch her do the job.
2. **One girl, one trip (B).** She leaves a section and arrives late to the next. She remembers what you did this visit and sometimes is not there, with a reason.
3. **Variations.** Every section has 3 versions, picked per visit and never the same as last visit. This uses the existing `pickVariant`.
4. **She speaks for real.** Short, visible speech bubbles replace mockup-only captions in these three sections.

## Non-goals

- Collabs and journey. Those are the next two redesigns, with their own docs.
- Any new 3D model, paid asset or animation library.
- Mobile mascot. Below 768 px there is still no mascot.

## Anti-goals

These count as failure even if they work:

- A section that only works if you wait for her. Her act is never in the way of the action you came for.
- Talking so much it reads as a chatbot. One bubble at a time, about 6 words, then it fades.
- The same joke every visit. That is what the variants are for.

## Constraints

- **Reduced motion and mobile.** With `prefers-reduced-motion`, or under 768 px, every section works exactly as today without her:
  - links open directly;
  - the machine cranks itself;
  - tags open the popup.
- **Links open instantly.** `window.open` stays synchronous in the click handler, so pop-up blockers stay happy and there is no added delay. Her throw plays at the same moment in this page. When you come back (`visibilitychange` → visible) she reacts. *Owner confirmed: no wait before leaving.*
- **Animation.** Procedural poses in `life.ts` and `director.ts` until mocap takes exist. Every new pose has a card in `docs/mocap/mocap-guide.md`, under "Section roles".
- **Cancelation.** Gags keep the cancel-token rule: if you scroll away, the act aborts cleanly.
- **Bubble copy.** Lowercase, English, ♡ sparingly, no em dashes (brand rules).

## Approaches considered

- **A · She is the mechanism.** Richest. Needs many poses and a no-mascot fallback.
- **B · Travelling mascot with memory.** Kills the "pasted everywhere" feeling. Less mechanics per section.
- **C · Reactive companion** (looks at the cursor, comments on hover). Cheapest, but still "she is there and reacts".
- **Picked: A with B's continuity.** Owner's choice.

## The trip (B)

### Memory

Kept in `sessionStorage`, key `rk-trip`, so it is forgotten when the tab closes:

```ts
{ commissioned?: string /* tag kind */, rafflEntered?: boolean, won?: boolean, redeemed?: boolean,
  linksOpened: string[], musicPlayed?: boolean, last?: string /* last section id she was in */ }
```

### Leaving and arriving

- **Leaving.** Each section has an exit beat. She walks, hops or is flung off the edge in the direction of the next section.
- **Arriving.** She enters the next section about 0.6–1.2 s after it is half on screen, so the section starts empty for a moment.
- **Arrival variants** (3, picked per section entry):
  - run in from the side, skid stop;
  - drop from the top, squash;
  - slide in sitting on something, for example a capsule or a paper plane.
- **Skipping.** If you jump with the nav (glide over 2+ sections), she arrives out of breath and says something like "wait up ♡".

### Remembered lines

These are examples of the system: one condition, one line. The final copy is left to the builder.

| Where | Condition | Line |
|---|---|---|
| raffles | `commissioned` | "a commission AND luck? greedy ♡" |
| links | `won` | arrives holding your capsule: "told you" |
| links | `musicPlayed` | arrives yawning: "that song put me to sleep" |
| links | `rafflEntered && !won` | "next time ♡" |
| any | nothing done | no remark; normal arrival |

At most one remembered line per section.

### Absent on purpose

1 time in 4, she stays behind in `#music` (asleep on the turntable). `#links` then starts without her, and she arrives late in `#links` with the yawning line. The section works without her meanwhile.

## Per section (A) with 3 variants each

Variant picker keys: `links`, `comm`, `raffle`. The `?var=links:2,comm:1,raffle:0` override works as for the intro.

### `#commissions` · she is the shopkeeper

**Core (all variants):**
- Click a price tag: she takes it off its hook, reads it with a bubble that reacts to the kind (photo / edit / video), and lays it on the counter.
- The receipt reprints for that kind.
- "request a slot": the popup comes out of her hands, scaling from her slot instead of the button.
- Submit: she staples it (exists), and `commissioned` is set.
- Closed shop: she flips the sign herself, then dozes on the counter.
- The bell gag stays.

| # | Variant | What changes |
|---|---|---|
| 0 | **Behind the counter** | Today's spot, but active: leaning on the counter, follows the tag you hover |
| 1 | **On the ladder** | Up a ladder restocking tags when you arrive. On first click she climbs down with the tag in her mouth |
| 2 | **Counting cash** | At the register counting coins. On click she slams the drawer (ka-ching) and turns to you |

**Exit:** walks off right, ticket in hand.

### `#raffles` · she runs the machine

**Core (all variants):**
- "enter the raffle": after the Discord check succeeds, she cranks the machine.
- A capsule drops, she catches it, opens it and shows your number. This replaces the plain confetti step visually; the popup still confirms.
- "got a code?": she inspects it with a magnifier while it is checked. Then a happy or sad reaction.
- Past winners: she points at the capsule you hover.
- The shake gag stays.

| # | Variant | What changes |
|---|---|---|
| 0 | **Hugging the machine** | Today's spot; cranks with both hands |
| 1 | **Inside the dome** | Sitting among the capsules. On enter she digs and pops out of the chute with yours |
| 2 | **On top** | Sitting on the dome; kicks the crank with her heel and the capsule rolls to her |

**Exit:** rolls away inside a capsule, or hops after it.

### `#links` · she delivers you

**Core (all variants):**
- Hover a row: she reaches for it and the row leans toward her a little.
- Click: the tab opens instantly; she plays the throw (see the variants).
- Coming back to the tab: "back already?" or a row-specific line.
- Row reactions:
  - **fansly:** cheeky, covers half her face;
  - **lovense:** blushes; the inline confirm stays;
  - **discord:** headset wave;
  - **ko-fi:** holds out a cup;
  - **throne:** points at the wishlist.

| # | Variant | Click act |
|---|---|---|
| 0 | **Switchboard** | Sitting at the list like an operator; plugs a cord into the row, it lights up |
| 1 | **Paper plane** | Standing; folds the link into a paper plane and throws it toward the top corner |
| 2 | **Lazy** | Lying on top of the profile card; flicks the row with her foot |

The end of the page has no next section: she sits on the last row and waves.

## Bubbles

- One shared bubble component, anchored above her slot and inside the viewport.
- 6 words or so, shown about 2.2 s, then it fades.
- Lives in an `aria-live="polite"` region.
- Never covers the control you are using.
- The `?mockup` captions stay for design review only.

## Left to the builder

- Final bubble copy (tone rules above).
- Exact timings, slot sizes and positions per variant, as long as no variant covers a control.
- How the trip memory is wired: a small module next to `variant.ts` is the expected shape.
- Procedural pose shapes until mocap arrives.

## Mocap cards needed

All are listed in `docs/mocap/mocap-guide.md` › Section roles:

- **Trip:** `runSkid`, `dropSquash`, `rideIn`, `outOfBreath`, `walkOff`, `sleepTurntable`, `yawnArrive`
- **Commissions:** `takeTag`, `readTag`, `ladderDown`, `countCash`, `slamDrawer`, `staple`, `dozeCounter`
- **Raffles:** `crank`, `catchCapsule`, `openCapsule`, `magnifier`, `digDome`, `kickCrank`, `rollAway`
- **Links:** `reachRow`, `plugCord`, `paperPlane`, `footFlick`, `cheekyCover`, `blush`, `holdCup`, `backAlready`, `sitWave`
