# Mascot Animation Recording Guide (mocap) - English Edition

Complete English translation of the Spanish mocap documentation, merged into a single file.

## Table of contents

1. [Recording the mascot animations (mocap)](#readme)
2. [01 · Preparation (one time only, ~30 min)](#preparation)
3. [02 · Recording a take (5 min per take)](#recording)
4. [03 · How to act for the website camera](#acting)
5. Cards (one per animation, grouped by place)
   - [Card 01 · 18+ alert (the glass door)](#card-01)
   - [Card 02 · Loading screen (the mascot looks, probes and gets the boop)](#card-02)
   - [Card 03 · Hero (falls from the sky, rubs the bump and waves)](#card-03)
   - [Card 04 · Between sections (arrivals, exits, swing and «are you still there?»)](#card-04)
   - [Card 05 · Commissions (counter) and Raffles (capsule machine)](#card-05)
   - [Card 06 · Links and page gags](#card-06)
   - [Card 07 · Countdown room (her shadow)](#card-07)
   - [Card 08 · 404, profile menu and admin](#card-08)
   - [Card 09 · Commissions website (/c) and redeem minigames](#card-09)
6. [90 · Animation status](#status)

---

<a id="readme"></a>

# Recording the mascot animations (mocap)

Valve Index + Vive Trackers 3.0, free. You record, I plug the clips into the website.

### Reading order

| # | File | What it is for |
|---|---|---|
| 1 | `01-preparacion.md` | Tools, VRChat log, Unity. One time only. (Section: [01 · Preparation](#preparation)) |
| 2 | `02-grabar-una-toma.md` | The process for each take, from VRChat to `.anim`. (Section: [02 · Recording a take](#recording)) |
| 3 | `03-como-actuar.md` | Where the imaginary screen is, what framing the website sees, rules for all takes. (Section: [03 · How to act](#acting)) |
| 4 | `cartas/` | **One card per animation**, grouped by place. Start with `01-puerta-18.md` (the most detailed). (Section: [Card 01](#card-01)) |
| 5 | `90-estado-de-las-animaciones.md` | Which pose already has a clip, which is procedural and which to record first. (Section: [90 · Animation status](#status)) |
| — | `edicion-tutorial.md` | Afterwards: retouching clips in Unity → Blender. (Not included in this document.) |

### Symbols

⭐ record it first · ▶ once · 🔁 loop

### Each card tells

When it appears and what the visitor sees · framing · **how to position yourself** (starting pose, 1 s) · step by step with timings · final pose (1 s) · where the screen and the objects are · typical mistakes · file name · current status.

### Names

The file is named like the pose in the code, in camelCase (`leanIn.json`, `tapGlass_2.json`). `boopFallBack` from the old guide is `boopBack`.

---

<a id="preparation"></a>

# 01 · Preparation (one time only, ~30 min)

Everything is free. It is assumed that the Index and the Vive Trackers already work in VRChat with full-body.

```
You move in VRChat ──► the world «AnimRecStudio» writes your movement to the VRChat log
                   ──► Json2Anim (a Windows program) reads the log and saves a .json
                   ──► JsonAnimImporter (in Unity) converts the .json into a .anim clip
                   ──► you send me the .anim and I plug it into the website
```

### 1. Download the tools (10 min)

1. Create `Documentos\mocap\` with two subfolders: `Json2Anim\` and `takes\`.
2. **Json2Anim:** [Json2Anim_release_v1.1.zip](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/Json2Anim_release_v1.1.zip). Right click → *Extract all…* → `Documentos\mocap\Json2Anim\`. Inside is `Json2Anim.exe`. If Windows warns you («Windows protected your PC»): *More info → Run anyway* (unsigned community tool; [code](https://github.com/taa829/AnimRec_Utilities)).
3. **JsonAnimImporter:** [JsonAnimImporter_v1.1.unitypackage](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/JsonAnimImporter_v1.1.unitypackage). Save it in `Documentos\mocap\`.

### 2. Enable the VRChat log (5 min)

1. Open VRChat → **Settings** → **Debug** / logging section → enable the **debug log** output (the tool's [README](https://github.com/taa829/AnimRec_Utilities) has a screenshot).
2. The log lives in `%USERPROFILE%\AppData\LocalLow\VRChat\VRChat` (`output_log_….txt`); Json2Anim reads the most recent one by itself.

> Can't find the switch? Do a test take (see [02 · Recording a take](#recording)). If Json2Anim never shows a preview, the cause is the log.

### 3. Set up Unity (15 min)

Use the Unity project of your avatar only to **look at** the clips; nothing gets uploaded.

1. Open the project from VRChat Creator Companion (or Unity Hub).
2. **Assets → Import Package → Custom Package…** → `JsonAnimImporter_v1.1.unitypackage` → **Import**.
3. The **TaaDev** menu must appear. **Do not move or rename** the `JsonAnimImporter` folder.
4. Create `Assets/Mocap` (right click → *Create → Folder*).
5. Duplicate your avatar in the Hierarchy, call it `Avatar_MocapPreview` and hide the original. **Never upload `Avatar_MocapPreview` to VRChat.**

### 4. Avatar and space

- Always record with **the mascot's avatar** (Airi, Serene outfit). With a different build, hands and feet will not land where they should (see [03 · How to act](#acting)).
- Clear ~2 × 2 m with nothing to trip over. For falls, a mattress or sofa behind you.

Next: [02 · Recording a take](#recording).

---

<a id="recording"></a>

# 02 · Recording a take (5 min per take)

First time: try with `idle` ([Card 01](#card-01)): it is easy and checks that everything works.

### 1. Record

1. **Open Json2Anim first** and wait for «Monitoring client log file...». Leave it open.
2. Start VRChat in VR with the trackers.
3. Switch to the **mascot's avatar** (Airi / Serene).
4. Enter the world [AnimRecStudio](https://vrchat.com/home/world/wrld_210c3cfe-3fc9-48e4-9a9f-f5ff31cb4ea5/info) → **Invite Me** → accept. Preferably alone (Invite or Private).
5. **Calibrate:** straight, feet at hip width, arms relaxed; check knees and feet in a mirror. If a tracker shakes, re-pair it.
6. **Read the world's panels**: their record/stop/export buttons are in charge.
7. **Take:**
   - Starting pose of the card, **1 s still**.
   - Press record in the world.
   - Act out the card (rules in [03 · How to act](#acting)).
   - Final pose, **1 s still**.
   - Stop.
8. **Export** from the world: it writes the take to the log and Json2Anim picks it up.
9. In Json2Anim a **preview** with *Play* appears. If you don't like it (odd tracker, bad pose, laughter), repeat: nothing is saved until you export.

### 2. Save the file

Json2Anim → **Export** → wait → save in `Documentos\mocap\takes\` with the **name of the card** (`leanIn.json`; if you repeat, `leanIn_2.json`).

### 3. Convert to a clip in Unity (2 min)

1. **TaaDev → Anim Importer** → *Select file & Import clip* → your `.json`.
2. Save it in `Assets/Mocap/` with the same name.
3. **Keyframe reduction: DISABLED** (otherwise the movement comes out robotic).

### 4. Check on your avatar (2 min)

1. Drag the `.anim` onto `Avatar_MocapPreview` → *Play*.
2. Look for: sliding feet, hands going through the body, jumps at the start or the end, fingers (in cards with hands). If something fails, **repeat the take**: it is faster than fixing it.
3. Stop the *Play* (nothing done in Play is saved).

### 5. Send

Put the `.anim` files (or the `.json` files) in a folder, compress it into a zip and send it to me: I convert the clips to the website's model and plug them into their moment.

### Checklist before sending

- [ ] Starts and ends in the card's pose, 1 s still.
- [ ] Loops (🔁) close: the end = the beginning.
- [ ] In place, without walking.
- [ ] Fingers right in the hand cards (`tapGlass`, `pressGlass`, `stareTry`, `knockScreen`).
- [ ] File named after the card.

### If something fails

| Problem | Fix |
|---|---|
| Json2Anim shows no preview | Check the log ([01 · Preparation](#preparation), step 2). Json2Anim had to be open **before** exporting. Restart it and export again. |
| There is no **TaaDev** menu | The package was not imported: repeat step 3 of [01 · Preparation](#preparation) and press **Import**. |
| The clip shakes or the legs twist | A tracker lost signal: re-pair, recalibrate, repeat. Do not turn your back on the base stations. |
| Feet that slide or float | Recalibrate straight; check the avatar's height and scale in VRChat. |
| The take is extremely long | Only the card, plus 1 s before and 1 s after. |

---

<a id="acting"></a>

# 03 · How to act for the website camera

Before recording any card, read this once. It explains **where the screen is**, **what part of your body the website sees** in each framing and the rules that apply to all the animations. Each card in `cartas/` takes them for granted.

### 1. The idea: you act towards an imaginary screen

Almost all animations are of her **behind or inside the visitor's screen**: she looks at it, touches it, peeks out. You record in VRChat, with no screen in front of you, so you must always imagine it in the same place:

```
        view from above

           the screen (an imaginary vertical plane)
   ────────────────┬────────────────
                   │  ← 40–50 cm: the length of your arm, slightly bent
                   │
                  (you)  looking straight ahead, shoulders parallel to the plane
```

- **The plane is at arm's length**, in front of your chest, perpendicular to the floor and parallel to your shoulders. Keep it in the same place in all takes.
- **Its bottom edge** is at the height of your **chest** (roughly the sternum) when you stand. It is the edge she peeks over in the +18 alert: see [Card 01](#card-01).
- **Touching the glass** = your palms or knuckles reach the plane. Do not go through it: if the hand passes that point it will look as if it sinks into the screen.
- **Always look at the camera** (the camera is «you seeing yourself from the other side of the glass»). Looking to the side only when the card asks for it.
- If you use a mirror or a reference wall in the recording world, stand **facing it** and treat it as the screen.

### 2. What part of your body the website sees (framings)

The website focuses with five cameras (`data-shot`). The framing decides **what matters in each take**: whatever is out of frame is not seen, so don't bother about it.

| Framing | Seen (from the crown) | Cut off | Cards where it is used |
|---|---|---|---|
| `glass` | Head, neck, shoulders and upper chest (down to ~27 % of your height below the crown) | Everything lower | +18 alert (`leanIn`, `tapGlass`, `pressGlass`, `waveGlass`) |
| `face` | Head and neck (~22 % of your height) | Shoulders downward | Face details |
| `bust` | From the head to the waist (~42 % of your height) | Hips and legs | Cards, hand cards, banners |
| `legs` | From the feet to the hips (~55 %) | The top half | Poses with legs (kicks, swing) |
| `full` | Whole body with a little air (104 % of your height) | Nothing | Almost everything else |

**Practical consequence:** in `glass` and `face` the face, neck, shoulders and hands at shoulder height do all the work. The legs don't matter: you can bend them or lean back if that helps you, as long as the head and arms do the right thing. In `full` and `legs` the feet and balance do count.

Heights are measured relative to the avatar's: always use **the same avatar** as the mascot (Airi, Serene outfit) or the proportion of your hands and feet will not land where it should.

### 3. Rules for all takes

1. **Start and end position.** Start in the starting pose and **hold it for 1 s**, then act, and finish in the final pose and **hold it for another second**. With that the website can join this animation to the previous and the next without jumps.
2. **In place.** Do not take long steps. The website moves the mascot across the screen; you only act. The only exceptions are the cards that ask for it (`runSkid`, `walkOff`, `rideIn`…), and even then you end up more or less where you started.
3. **Exaggerate by 20–30 %.** It is a cartoon character, not realistic video. Small gestures get lost when the camera is far or the mascot is shrunk.
4. **Loops (🔁).** A looping animation must **end as it begins**: same posture, same arms and same head. Record 1–2 more cycles than needed and trim the excess; the end should resemble the beginning with a difference < 3 cm in the hands.
5. **Once (▶).** The animation stays in the **last posture**, so finish in a natural posture, not halfway through a movement.
6. **Right side.** Unless the card says otherwise, the main hand is the **right** one (the one you see on the left of the visitor's screen). The «sign» and «knock on the glass» gestures go with it. If you are left-handed, record with the right anyway: the website already knows which one it is.
7. **Hands and fingers.** In cards with visible hands (`tapGlass`, `pressGlass`, `stareTry`, `knockScreen`) keep the fingers **relaxed or flat**: half-closed fists or crossed fingers read badly at that distance. Check the fingers in the Unity preview before accepting the take.
8. **Duration.** Nothing should be left over: only the card, plus 1 s before and 1 s after.
9. **Do not talk or laugh** during the take: lips are not recorded, but the head moves.

### 4. Props: you mime them, never carry them

Sign, rope, camera, fishing rod, ball, cup, cart… are objects that **the code draws**. You mime them with empty hands and must **respect their size and weight**:

- Something heavy (the machine, the box): both hands, shoulders sunk, knees bent.
- Something light (a label, a paper ball): two fingers, loose wrist, no tension in the shoulders.
- Something hanging (the bar, the menu): arms stretched upward, **do not** bend the elbows.
- A **surface** (glass, table, wall): decide its height at the start and do not move it; hands «resting» do not slide.

### 5. Mistakes that ruin a take

| Mistake | How it looks | Fix |
|---|---|---|
| A tracker loses signal | Legs or elbows that twist | Re-pair, recalibrate, repeat |
| You come closer to or move away from the «screen» | Hands go through the glass or float in front | Set a reference in the world and don't lose it |
| Head not looking at the camera | It looks as if she looks elsewhere | Chin forward; turn only the eyes if needed |
| Loop with a jump | A «jerk» every time it repeats | Trim so the end = the beginning |
| Arms stuck to the body | The gesture is not seen in `glass` and `bust` | Move the elbows 15–20 cm away from the torso |
| Starting to move before the second of rest has run | The website cannot link | Mentally count «one» when starting |

### 6. How to name each file

- The file is named **like the pose in the code**, in `camelCase`: `leanIn.json`, `tapGlass.json`. If you make several versions: `tapGlass_2.json`.
- `boopFallBack` (name from the old guide) is **`boopBack`** in the code.
- Which poses exist and which already have a clip: [90 · Animation status](#status).

---

<a id="card-01"></a>

# Card 01 · 18+ alert (the glass door)

**How it looks on the site (reference):**

![sign (hold)](img/intro-gate.jpg) ![sign (lean)](img/intro-gate-lean.jpg) ![knock](img/intro-glass.jpg) ![press](img/intro-glass-press.jpg) ![wave](img/intro-glass-wave.jpg)


It is the first thing any visitor sees. First read [03 · How to act](#acting) (where the imaginary «screen» is and what framing is seen).

### How the scene works (so you know what you are acting)

1. **Age question.** The mascot is next to the «+18» sign. The website picks at random `holdSign` (presents the sign) or `leanSign` (leans on it).
2. **Press «yes».** The sign flies away and she **peeks up from the bottom edge of the screen**: the box where she is drawn starts almost entirely below the edge and rises in ~0.9 s until centered. At first only the **head and hands are seen above the edge**. That rise is done by the website: **your head does not have to rise**.
3. **Glass act** (one of three versions at random):
   - **Taps:** `leanIn` → `tapGlass` in a loop until she is thrown.
   - **Pressing:** `leanIn` → `pressGlass`.
   - **Wave:** enters from the right with `waveGlass`, goes back to the center and continues with `leanIn` → `tapGlass`.
4. **She is thrown** (click or drag upward): `flail` in the foreground while she rises and shrinks until she exits.

**Framing:** `glass` throughout the act → you see **head, neck, shoulders and upper chest**. The legs don't matter. The hands are only seen at shoulder height or above.

**Imaginary screen:** vertical plane at arm's length; **its bottom edge** (the one she grabs) is at the height of your sternum.

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

### ⭐ `leanIn` · grabbing the edge and reaching the glass · ▶ 1.5 s + 🔁 2 s

![leanIn](ideal/leanIn.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** after pressing «yes», she appears **holding onto the bottom edge of the screen**, pushes herself up and ends up leaning toward the glass looking them in the eyes. It is the first animation of the three versions of the act.

**How to position yourself (starting pose, hold 1 s)**
- Standing, at arm's length from the plane, feet at hip width.
- **Imagine a horizontal ledge (the edge of the screen) in front of your sternum.**
- **Both hands grab that ledge from above**, like someone hoisting themselves onto a wall: elbows out and bent ~90°, wrists bent, fingers **curved** (soft claw, not fists). The knuckles end up at ear height or somewhat lower.
- **Head down**, chin toward the chest, **eyes up, at the camera**. Shoulders somewhat raised (effort).
- Your head **does not go up or down** during the whole take.

**Step by step**
1. **0–0.4 s · peeking.** Still holding on. Tilt the head ~10° to the right and back, without letting go of the ledge.
2. **0.4–1.0 s · «I pull myself up».** Straighten both elbows at once: shoulders rise ~5 cm and the chest moves forward toward the plane. The hands **slide down and forward** along the ledge until they end up **flat, at shoulder height**, palms toward the plane, without touching it.
3. **1.0–1.5 s · reaching the glass.** Lean the back ~10° forward and the face to ~30 cm from the plane. **The chin rises**: look into the visitor's eyes, not at the plane.
4. **Rest (2 s):** hold the posture and breathe (shoulders and head very slightly). The website leaves it looping while it waits.

**Final pose (hold 1 s):** back ~10° forward, elbows ~90°, hands open at shoulder height, head tilted ~5° to the right, looking at the camera over the hands. `tapGlass` and `pressGlass` start from here: **do not move more than 3 cm** when finishing.

**Typical mistakes**
- Raising or lowering the head instead of letting the website do it: it looks like it bounces.
- Letting go of the ledge too soon: the grabbing gesture is lost.
- Ending with the hands at the waist: they are out of frame.

**File:** `leanIn.json` (`leanIn_2.json` for a second version).
**Today on the website:** clip `Idle|Lean` assigned in `/lab/anim`; the procedural pose `lean` is the reference (back ~10°, head up ~28°, forearms ~−95°).

---

### ⭐ `tapGlass` · taps on the glass · 🔁 2–3 s

![tapGlass](ideal/tapGlass.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she knocks on the glass with her knuckles, tilting the head between knocks. It lasts until she is thrown, so it must hold up without getting tiring.

**Starting pose (1 s):** the final pose of `leanIn`. Left hand open and resting on the plane at shoulder height.

**Step by step**
1. Right hand: **loose fist at shoulder height**, forearm almost vertical.
2. **Three knocks in a row** with the knuckles (~0.2 s each), moving **only wrist and forearm**; elbow and shoulder still.
3. Between bursts, **tilt the head ~8°** toward the hand, as if listening, and back.
4. **Pause 0.6–0.8 s** with the hand in the air and repeat 2–3 bursts.

**Final pose (1 s):** same as the starting one; the right hand returns to the starting point (loop).
**Typical mistakes:** whole arm swinging (looks like a wave); knocking with the index finger; moving the head to the rhythm of the knock; going through the plane.
**File:** `tapGlass.json`. **Today:** clip `knockglass` in a loop (the ankle tic comes from this clip).

---

### `pressGlass` · squashed against the glass · 🔁 3 s

![pressGlass](ideal/pressGlass.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she squashes herself against the glass with both palms and the cheek sticks slowly.

**Starting pose (1 s):** final pose of `leanIn`.

**Step by step**
1. **Two flat palms against the plane** at shoulder height, fingers open upward, elbows out ~20°. They touch the plane, they do not go through it.
2. **Lean in** (back 12–18° forward) until the **right cheek** almost brushes the plane; tilt the head ~10°.
3. **Squash yourself slowly (2 s)** moving shoulders and back, not the hands: the palms **do not slide**.
4. Eyes on the camera over the arm.

**Final pose (1 s):** palms stuck, maximum pressure; the loop returns to that point.
**Typical mistakes:** hands that slide; shoulders up to the ears; looking at the plane.
**File:** `pressGlass.json`. **Today:** procedural.

---

### `waveGlass` · peeking from the side and waving · ▶ 2 s

![waveGlass](ideal/waveGlass.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she enters from the right side (the box is twice as wide and slides in from that edge), waves big and the website brings her to the center.

**Starting pose (1 s):** standing, **turned slightly to your left** (right shoulder forward, looking at the camera over the shoulder), as if behind a wall on your right. Inner arm (toward the center of the screen) against the body.

**Step by step**
1. **0–0.5 s:** peek the head out, curious, tilted ~9° toward the center.
2. **0.5–1.7 s:** raise the inner arm **above the head** and wave in wide waves (±25°, 4–5 swings), smiling.
3. **1.7–2 s:** lower the arm slowly, **half a step toward the center** and turn the shoulders to face the plane.

**Final pose (1 s):** facing the plane, centered, hands at shoulder height (start of `leanIn`/`tapGlass`).
**Typical mistakes:** waving with the arm against the body; forgetting the final half step.
**File:** `waveGlass.json`. **Today:** procedural.

---

### ⭐ `idle` · rest · 🔁 4–6 s

![idle](ideal/idle.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**Where it appears:** all over the website when she is not doing anything else.

**What to do:** standing and relaxed, feet at hip width, arms hanging with **elbows slightly bent**. Weight shifts every ~2 s, visible breathing (~1 cm), head almost still, slight smile at the camera. No abrupt gestures. **The end must resemble the beginning.**

**Typical mistakes:** moving too much; swaying like a metronome; freezing like a mannequin.
**File:** `idle.json` (`idle_2.json`). **Today:** procedural (still to decide which clip to use).

---

### ⭐ `holdSign` · presents the sign · ▶ 2 s + 🔁 3 s

![holdSign](ideal/holdSign.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**Where it appears:** age question; the sign is on her right (on your left looking at the screen).

**Starting pose (1 s):** standing, somewhat turned toward the sign, free hand on the hip.

**Step by step**
1. **0–1 s:** extend the right arm toward the sign, sideways, at chest height, **palm up**, fingers open, like a presenter. Arm at ~50° from the body.
2. **1–2 s:** hold, smile at the camera, tilt the head ~8°.
3. **3 s loop:** arm extended with a soft hip sway (±5°).

**Final pose (1 s):** arm extended toward the sign, free hand on the hip.
**Typical mistakes:** arm too low; pointing with the finger; looking at the sign instead of the camera.
**File:** `holdSign.json`. **Today:** clip `Sit`.

---

### `leanSign` · leaning on the sign · 🔁 3 s

![leanSign](ideal/leanSign.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**Starting pose (1 s):** standing, body turned toward the sign (on your right).

**Step by step**
1. **Rest side and right elbow** on the imaginary sign: body ~10° toward it, hip shifted, forearm resting (elbow ~85°).
2. **Left hand at head height**, waving slowly (wrist ±35°, ~2 times/s), arm almost straight.
3. Head tilted ~14° toward the sign, calm smile, looking at the camera.

**Final pose (1 s):** same as the starting one.
**Typical mistakes:** really leaning with weight (the trackers move); waving with the hand against the body.
**File:** `leanSign.json`. **Today:** clip `Lean`.

---

### ⭐ `flail` · being thrown · 🔁 1–1.5 s

![flail](ideal/flail.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**Where it appears:** when she is thrown. It is seen in the foreground, without moving, ~0.3 s; then it rises and shrinks until it exits at the top. Short and frantic.

**Starting pose (1 s):** the final one of any version of the act: facing the plane, hands at shoulder height.

**Step by step**
1. **Arms up, open in a V** (~120°), shaking them fast (~6 times/s, ±25°).
2. **Head back ~15°**, mouth open (a scream), legs apart ~20°.
3. If you can, **lift the heels** with little hops, body light.

**Final pose (1 s):** arms in a V, head back, mid-movement (the website takes her off screen before she stops).
**Typical mistakes:** small gestures; arms in front instead of at the sides; slow cycles.
**File:** `flail.json`. **Today:** clip `fliying` in a loop (`flail@gag:agegate`, «on top» layer).

---

<a id="card-02"></a>

# Card 02 · Loading screen (the mascot looks, probes and gets the boop)

**How it looks on the site (reference):**

![peek](img/intro-loader-peek.jpg) ![beside](img/intro-loader-beside.jpg) ![sit](img/intro-loader-sit.jpg) ![face](img/intro-loader-face.jpg)


It is the first thing the visitor sees after the +18 alert (or right on entering if they already passed it). First read [03 · How to act](#acting) and [Card 01](#card-01).

### How the scene works (so you know what you are acting)

1. **Four layouts at random** (`pickVariant('loader', 4)`, never repeats the previous one). In all of them she is **in front of the loading logo/word** while the bar rises:
   - **Peeking from below:** `bust`; only head, torso and the reaching hand peek over the bottom edge of the screen.
   - **Beside:** `bust`; to the right of the logo, leaning toward it.
   - **Sitting on the letters:** `full`; uses `sitLogo`.
   - **Full-screen face:** `face`; the head fills the screen.
2. While loading she does `stareTry` (in the sitting variant, `sitLogo`): looks at the camera and **probes the screen with her hand**.
3. **On reaching 100 %** she boops herself: `boopBack`; she falls backward with arms up and shoots upward, from there she travels to the Hero.

**Framing:** that of each layout (`bust` / `full` / `face`, see the table in [03 · How to act](#acting)). Record **always with the head, neck, shoulders and main hand** well visible; in `face` only head and neck matter.

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

### ⭐ `stareTry` · looks at and probes the screen · 🔁 4.5 s

![stareTry](ideal/stareTry.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** during the whole loading she looks at them, brings the hand close to the screen, **hesitates** and withdraws it; again, and again. It is what is seen most of the whole loading, so it must be pleasant in a loop.

**How to position yourself (starting pose, hold 1 s)**
- Standing, at arm's length from the imaginary plane, feet at hip width, shoulders parallel to the plane.
- Arms hanging relaxed, elbows slightly bent. Head straight, **eyes on the camera**, slight smile.
- The screen you are going to probe is **in front of your chest, ~45 cm away**.

**Step by step**
1. **0–1.1 s · rest.** Breathe, look at the camera. One blink and a slight head tilt (~5°).
2. **1.1–2.0 s · reaching.** Raise the **right** hand slowly, arm almost straight forward (~80° elevation), fingers **flat and loose**, palm toward the plane. The head moves ~4° toward the hand.
3. **2.0–2.9 s · hesitation.** At ~8 cm from the plane **brake**: the hand **trembles a little and pulls back ~3 cm** (like someone who doesn't dare touch), head tilted.
4. **2.9–3.9 s · withdraw.** Lower the hand back to the side, unhurried; smile sideways.
5. **3.9–4.5 s · rest** again. Same point as the start.

**Final pose (hold 1 s):** same as the starting one (loop): arms loose, gaze at the camera. The hand comes down **< 3 cm** from where it started.

**Typical mistakes:** actually touching the plane (it must hesitate first); looking at the hand instead of the camera; abrupt movement when withdrawing; closed fist.
**File:** `stareTry.json` (`stareTry_2.json` if you make another). **Today on the website:** procedural (no clip assigned in `slots.json`).

---

### ⭐ `sitLogo` · sitting on the logo · 🔁 4.5 s

![sitLogo](ideal/sitLogo.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** only in the «sitting on the letters» layout (`full`). She is **sitting on the edge of the logo**, swings her legs and does the probing of `stareTry` with her hand.

**How to position yourself (starting pose, hold 1 s)**
- **Sitting on an imaginary ledge at the height of your hip/knee**: if you record standing, **bend the knees ~90° as if you were on a high stool** (thighs forward, ~88° relative to the torso), or really sit on a low bench in the recording world.
- Back straight, slightly back (~4°). **The legs hang** from the knee, calves bent ~80°.
- Arms loose, gaze at the camera. The imaginary plane is at arm's length in front.

**Step by step**
1. **0–1 s:** swing the calves gently, **one forward and the other back** (cycle ~2.4 s, ±18°).
2. **1–2.9 s:** at the same time, do the probing of `stareTry`: **right** hand forward, hesitate, withdraw.
3. **2.9–4.5 s:** return to rest; the leg swing **is not interrupted**.

**Final pose (hold 1 s):** sitting, arms loose, legs in the middle of the swing; it must match the start.

**Typical mistakes:** rigid legs (looks like a statue); swing too big (goes out of frame); probing with the arm of the wrong side.
**File:** `sitLogo.json`. **Today:** procedural.

---

### ⭐ `boopBack` · boop and shot away · ▶ ~1.5 s

![boopBack](ideal/boopBack.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** the bar reaches 100 %: **something hits her on the nose** («boop»), she throws head and body back with arms in the air and the website launches her upward.

**How to position yourself (starting pose, hold 1 s):** standing, at arm's length from the plane, the **right hand extended in front at ~35 cm** from your face, index finger toward the center of the plane, eyes crossed toward the tip of the nose. Feet at hip width.

**Step by step**
1. **0–0.2 s · boop.** Blink and **throw the head back ~30°** suddenly; the eyes open.
2. **0.2–0.8 s · stagger.** The whole body **leans backward** (back ~15–20°, hip ~14°), **both arms rise to the sides ~140°**, flail a little (as she loses her balance). If you can, **heels off the floor**.
3. **0.8–1.5 s · frozen** for an instant in that «ah!» pose with the mouth open; the website does the rest (she is flung away).

**Final pose (hold 1 s):** body back, arms high ~140°, head back. It is an unbalanced pose: **do not hold it with weight**, just rest on the heels for a second.

**Typical mistakes:** going too slow; arms against the body; not throwing the head back (the hit is lost); twisting the torso instead of leaning it.
**File:** `boopBack.json` (in the old guide `boopFallBack`). **Today:** procedural; also reused in `/c` and the redeem popup.

---

<a id="card-03"></a>

# Card 03 · Hero (falls from the sky, rubs the bump and waves)

**How it looks on the site (reference):**

![fall](img/intro-hero-fall.jpg) ![wave landing](img/intro-hero-wave.jpg)


It is the cover of the home page, right after loading. First read [03 · How to act](#acting).

### How the scene works (so you know what you are acting)

1. She arrives from loading in a **flight stretched like chewing gum** and **falls onto the title** of the Hero (the glass with the letters): the landing, the squash («SPLAT») and the bounce are **screen animation (CSS/springs)**, not of your body. In code there is currently **no** `landSquash` pose: that blow is done by the website deforming the box. During the flight and the fall `flail` is used (card in [Card 01](#card-01), same gesture of arms in a V and screaming).
2. She **sits on the edge of the title** swinging her legs and plays kicking the letters (all DOM).
3. **Variant B (random, 50 %):** before playing she rubs the bump (`rubHead`), shakes it off by waving (`waveHero`) and returns to `idle`.
4. Later, **when scrolling out of the Hero** the iris (a circle) closes over her: she waves with `waveHero` at the camera.

**Framing:** `full` (whole body, no slot of its own: the mascot flies around the website). In a wide shot the arm movement and the head are readable; the fine hands are not.

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

### `flail` (in the Hero, fall)

The same card as in [Card 01](#card-01) (arms in a V, head back, scream, ~1–1.5 s in a loop). Here she is seen **whole and small**, falling: exaggerate even more (arms ±30°, legs apart 25°). **Do not record another**: the door one works.

---

### ⭐ `rubHead` · rubs the bump · 🔁 2.5 s

![rubHead](ideal/rubHead.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** after the blow she lands sitting on the title and rubs her head with one hand with an «ouch» gesture. Hero variant B, also in the Raffles jar gag and the Collabs strings gag.

**How to position yourself (starting pose, hold 1 s):** standing, feet at hip width, shoulders somewhat drooped, head tilted ~10° forward (toward the chest). The **right hand** hangs; the left stays loose.

**Step by step**
1. **0–0.5 s:** raise the **right hand** toward the crown (**arm sideways, ~135°**, elbow out, forearm curved inward) and **rest the fingers** on top of the head, slightly to the right.
2. **0.5–2.0 s:** rub in **small circles** (~3 cm, ~1.5 turns/s). Close one eye, shrink the neck, **head tilted ~7° toward the hand**.
3. **2.0–2.5 s:** leave the hand on the head, still rubbing gently without stopping.

**Final pose (hold 1 s):** hand on the head, neck shrunk, reproachful gaze at the camera. It ends as the loop began: **hand at crown height** (< 3 cm difference).
**Typical mistakes:** rubbing the forehead instead of the crown; arm against the head without separating the elbow (the silhouette is lost); going too fast.
**File:** `rubHead.json`. **Today:** procedural.

---

### ⭐ `waveHero` · big wave · 🔁 2–3 s

![waveHero](ideal/waveHero.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she waves at the camera with the arm up; in the Hero after rubbing her head, when the iris closes, and in other places as a short celebration (`/c`, login, console, countdown).

**How to position yourself (starting pose, hold 1 s):** standing, at arm's length from the plane, feet at hip width, arms loose, smile at the camera.

**Step by step**
1. **0–0.5 s:** raise the **right** arm up and to the side until **~140°** (the hand ends up above the head, a hand-span to the right), **head tilted ~6°** toward that side.
2. **0.5–2.5 s:** **wave the hand** (wrist ±30°, ~2 swings per second, fingers open) with a slight arm oscillation (±7°). Smile at the camera.
3. **2.5–3 s:** leave the arm up, without stopping the hand for more than an instant.

**Final pose (hold 1 s):** arm up waving, head tilted. In a loop, it must end with the hand at the same height as at the start.
**Typical mistakes:** arm too low (ends out of frame); moving the whole arm instead of the wrist; looking at the hand.
**File:** `waveHero.json`. **Today:** procedural (in `slots.json` it is **disabled** with `off`, so no clip comes out).

---

<a id="card-04"></a>

# Card 04 · Between sections (arrivals, exits, swing and «are you still there?»)

**How it looks on the site (reference):**

![turntable](img/polish-dark-gag-musicsleep.jpg) ![knock](img/polish-dark-gag-knock.jpg) ![nav swing](img/polish-dark-gag-navhang.jpg)


Everything she does around the home page **between** sections. First read [03 · How to act](#acting).

### How the scene works (so you know what you are acting)

1. **Travel between sections.** When changing section she flies in an arc (code geometry, `travel.ts`): it is not a pose and there is nothing to record.
2. **Arrivals.** When the section is half visible, she arrives with one of **3 variants at random**: `runSkid` (runs and skids), `dropSquash` (falls and squashes) or `rideIn` (arrives riding/sliding). After some of them, `yawnArrive` (yawn) or `outOfBreath` (out of breath). Used in Commissions, Raffles and Links.
3. **Exit.** When the section leaves the screen she goes away with `walkOff`.
4. **Long rest in Music:** `sleepTurntable` (asleep on the turntable).
5. **Page gags:** `hangNav`/`dropFall` (hangs from the menu and lets go) and `knockScreen` (after 9 s without touching anything she knocks on the glass).

**Framing:** that of the spot where she lands (`MascotSlot`): Commissions = `bust` (waist up), Raffles = `full`, Links = `bust` or `full`, Music = `full`, hanging = `full`, `knockScreen` = `face`. **Arrivals are almost always seen with the legs** (run, skid); record them thinking in `full`.

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

### ⭐ `runSkid` · arrives running and skids · ▶ 1.5 s

![runSkid](ideal/runSkid.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she runs into the section's spot and **brakes skidding** with arms open.

**How to position yourself (starting pose, hold 1 s):** standing, mid-run: **body leaning ~14° forward**, one foot in front of the other, arms bent ~70° (elbows tucked, loose fists). Look at the camera.

**Step by step**
1. **0–0.8 s · running in place.** Run **without advancing more than 30 cm**: knees up, arms in counter-phase, ~3 strides per second, leaning.
2. **0.8–1.0 s · skid.** Lean **backward ~8°**, plant both feet **open ~22°**, stretch the arms **open at ~65° to balance**, head a bit back.
3. **1.0–1.5 s:** keep holding the skid and recover slowly to an almost neutral posture.

**Final pose (hold 1 s):** feet open, arms open ~60°, body somewhat back, «phew» smile. No additional step.
**Typical mistakes:** really advancing (the trackers go out of range); not braking suddenly; arms against the body.
**File:** `runSkid.json`. **Today:** procedural. (Also used by the countdown shadows when the door opens.)

---

### ⭐ `dropSquash` · falls and lands crouched · ▶ 1 s

![dropSquash](ideal/dropSquash.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she falls from above into the spot; squashes the knees on landing and springs up with arms raised. Also in Journey, Stats and Raffles (first time).

**How to position yourself (starting pose, hold 1 s):** standing, **on tiptoe**, arms at the sides at ~70° (as if falling), head somewhat forward (~8°).

**Step by step**
1. **0–0.35 s · fall.** Stay on tiptoe, arms open, legs slightly forward.
2. **0.35–0.45 s · impact.** **Crouch suddenly**: knees ~100°, torso leaning ~22°, arms somewhat forward, head down. It is a sharp blow (bend **fast**).
3. **0.45–0.65 s:** hold squashed.
4. **0.65–0.85 s · stand up.** Straighten the legs and **raise the arms in a V (~105° more)**, like «ta-da!».
5. **0.85–1 s:** hold the pose.

**Final pose (hold 1 s):** standing, arms in a V, smile. Stable pose.
**Typical mistakes:** crouching slowly (the impact is not read); really jumping (you may lose trackers); forgetting the «ta-da».
**File:** `dropSquash.json`. **Today:** procedural.

---

### `rideIn` · arrives sliding while seated · ▶ 2 s

![rideIn](ideal/rideIn.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she slides into the spot **seated in the air** (as on a cloud or a cart) and at the end jumps to her feet.

**How to position yourself (starting pose, hold 1 s):** as if seated on a high stool: **thighs forward ~85°, calves bent ~80°**, back leaning ~8° forward, hands gripping the imaginary edge at lap height (arms bent ~55°).

**Step by step**
1. **0–1.4 s · sliding.** Gently rock the hip from side to side (±5°, ~2 s per cycle), still seated.
2. **1.4–1.85 s · jump.** **Straighten the legs** until you are standing and **spread the arms ~85° to the sides**, body somewhat back.
3. **1.85–2 s:** hold.

**Final pose (hold 1 s):** standing, arms open to the sides, smile at the camera.
**Typical mistakes:** not holding the seated posture (you sink); standing up too early; arms against the body.
**File:** `rideIn.json`. **Today:** procedural.

---

### `outOfBreath` · out of breath, «wait» · ▶ 2 s

![outOfBreath](ideal/outOfBreath.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she has just arrived running: bends the body panting and raises a finger («wait a second»).

**How to position yourself (starting pose, hold 1 s):** standing, legs almost straight, **torso leaning ~36° forward**, **hands on the thighs** (arms forward, ~55°), head down (~12°), shoulders drooped.

**Step by step**
1. **0–1.1 s · panting.** Raise and lower the shoulders and chest (~1.5 breaths/s), head following.
2. **1.1–1.5 s · finger.** Raise the **left arm sideways to ~125°** with **one finger up**.
3. **1.5–2 s:** wag the finger a little (±8°) while panting less.

**Final pose (hold 1 s):** torso bent, left arm up with a finger, soft panting.
**Typical mistakes:** staying upright; forgetting the finger; panting too small.
**File:** `outOfBreath.json`. **Today:** procedural.

---

### `walkOff` · walks away and waves over the shoulder · ▶ 2 s

![walkOff](ideal/walkOff.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she turns and **walks away sideways**; looks back and waves.

**How to position yourself (starting pose, hold 1 s):** standing, facing the plane, arms loose.

**Step by step**
1. **0–0.6 s · turn.** Turn **82° on the heels** toward your left (ends in profile).
2. **0.6–1.1 s · walking in place.** Short steps (~3.5/s), arms swinging (±22°); do not advance more than 30 cm.
3. **1.1–1.6 s · wave.** **Turn only the head ~70°** toward the camera and **raise the right arm ~130°** waving the hand.
4. **1.6–2 s:** keep waving, walking.

**Final pose (hold 1 s):** in profile, head turned to the camera, right arm waving.
**Typical mistakes:** turning the whole body toward the camera; forgetting the wave; advancing with long steps.
**File:** `walkOff.json`. **Today:** procedural.

---

### `sleepTurntable` · asleep on the turntable · 🔁 4 s

![sleepTurntable](ideal/sleepTurntable.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** Music section (if play has not been pressed): she **sleeps on the platter** of the record player, on her side, breathing.

**How to position yourself (starting pose, hold 1 s):** **sitting on the floor (or a low bench) with the legs tucked** (thighs ~85°, calves ~105°). **Hip turned ~78°** to your right (you rest your right side, as if lying down). Back curved ~30° forward, **head drooped** tilted toward the shoulder (~8°) and lowered ~18°. Arms crossed in front (elbows ~95°, forearms together, like a pillow).

**Step by step**
1. **0–2 s:** breathe very slowly: the torso rises and falls ~2°, **without moving head or arms**.
2. **2–4 s:** another breath; if you want, a short snore with a slight shrug of the shoulders.

**Final pose (hold 1 s):** same sleeping posture. Loop without jumps.
**Typical mistakes:** moving too much (she looks awake); opening the eyes; head upright.
**File:** `sleepTurntable.json`. **Today:** procedural.

---

### `yawnArrive` · arrives yawning · ▶ 2.5 s

![yawnArrive](ideal/yawnArrive.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she arrives walking drowsily, **rubs an eye** and **yawns with arms to the ceiling**.

**How to position yourself (starting pose, hold 1 s):** standing, head somewhat forward (~14°), **right hand to the eye** (elbow ~110°, forearm toward the face), other hand loose.

**Step by step**
1. **0–0.9 s · walking.** Walk in place with slow steps (~2/s), rubbing your eye.
2. **0.9–1.0 s:** lower the hand.
3. **1.0–2.0 s · yawn.** **Arms up in a V ~150°**, head back ~26°, torso stretched, mouth open.
4. **2.0–2.5 s:** lower the arms and relax the shoulders.

**Final pose (hold 1 s):** standing, relaxed, shoulders drooped.
**Typical mistakes:** yawning without raising the arms; eyes very wide open; walking too fast.
**File:** `yawnArrive.json`. **Today:** procedural.

---

### ⭐ `knockScreen` · knocks on the glass · 🔁 3 s

![knockScreen](ideal/knockScreen.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** after 9 s without touching anything, she appears in the **foreground, face on** (`face`, 540 px box) and **knocks with her knuckles** on the screen: «are you still there?». Also in the countdown (door frame).

**How to position yourself (starting pose, hold 1 s)**
- Standing, at **~30 cm from the plane**, back leaning ~10° forward.
- **Left hand open, resting on the plane** at shoulder height (elbow ~50°).
- **Right hand in a loose fist** at face height, forearm almost vertical (~40°). Head tilted ~7° toward the hand, eyes at the camera.

**Step by step**
1. **0–0.6 s · burst.** **Two sharp knocks** with the knuckles (~0.16 s each), move **only wrist and forearm**.
2. **0.6–1.4 s · pause.** Hand in the air, **tilt the head ~8°** as if listening.
3. **1.4–2.0 s:** another burst of two knocks.
4. **2.0–3.0 s:** pause, «hello?» look.

**Final pose (hold 1 s):** same as the starting one.
**Typical mistakes:** whole arm swinging; knocking with the index finger; going through the plane; moving the head with each knock.
**File:** `knockScreen.json`. **Today:** procedural.

---

### ⭐ `hangNav` · hanging from the menu · 🔁 2.6 s

![hangNav](ideal/hangNav.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** swing gag (on reaching Collabs, once) and profile menu: she hangs from the menu bar with **both hands** and swings.

**How to position yourself (starting pose, hold 1 s):** **arms stretched straight up** (~168° from the body, **do not bend the elbows**), hands gripping an imaginary bar above your head at shoulder width. Feet **without support** (heels raised or knees bent), head somewhat back (~6°).

**Step by step**
1. **0–1.3 s:** **swing the body from side to side** (hip ±9°, torso ±4°), legs **hanging and trailing** a little behind.
2. **1.3–2.6 s:** swing back to the other side. The head acts as a counterweight (±5°).

**Final pose (hold 1 s):** hanging at the center of the swing, arms straight. Clean loop.
**Typical mistakes:** bending the elbows; resting the feet; not swinging the hip.
**File:** `hangNav.json`. **Today:** procedural.

---

### `dropFall` · lets go and falls · ▶ 1.5 s

![dropFall](ideal/dropFall.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** end of the swing: she **lets go** of the bar and falls on her feet with the legs kicking.

**How to position yourself (starting pose, hold 1 s):** the final one of `hangNav` (arms up, hanging).

**Step by step**
1. **0–0.3 s:** **let go of the bar** and open the arms in a V (~140°), **shake them** (~7 swings/s, ±18°).
2. **0.3–1.2 s:** **kick with the legs** (steps in the air, ±12°), head back ~14° (screaming).
3. **1.2–1.5 s:** stop flailing, arms still up.

**Final pose (hold 1 s):** arms in a V, legs apart ~14°, head back. Stable pose.
**Typical mistakes:** arms that come down too early; really jumping; not kicking.
**File:** `dropFall.json`. **Today:** procedural.

---

<a id="card-05"></a>

# Card 05 · Commissions (counter) and Raffles (capsule machine)

**How it looks on the site (reference):**

![counter](img/polish-dark-shm-0.jpg) ![ladder](img/polish-dark-shm-1.jpg) ![cash](img/polish-dark-shm-2.jpg) ![hugging](img/polish-dark-rm-0.jpg) ![inside the dome](img/polish-dark-rm-1.jpg) ![on top](img/polish-dark-rm-2.jpg)


The two «shop» sections of the home page. First read [03 · How to act](#acting).

### How the scene works (so you know what you are acting)

**Commissions.** She is the **shopkeeper behind the counter** (`bust`: seen from head to waist; 310×320 px box). The website draws the counter, rate labels, ladder, drawer, stapler and money.
1. **On arrival** she sometimes counts money (`countCash`, 1 time in 3) until you press a rate.
2. **If you press a rate** (3 variants): she climbs down a ladder (`ladderDown`) or slams the drawer shut (`slamDrawer`), then **takes the label** (`takeTag`) and **reads it** (`readTag`).
3. **Order button:** she staples it and hands it to you (`staple`).
4. **Closing the shop** («closed» sign): she dozes on the counter (`dozeCounter`).

**Raffles.** She is next to the **capsule machine** (`full`, 140×270 px box, small): the whole body is seen at small size, so **exaggerate the arm and body gestures** (fine hands are barely readable).
1. **Warm-up (show):** she turns the crank (`crank`); on the 3rd turn the lid pops off and she does the magnifier/whistle/broom gag (see [Card 04](#card-04)).
2. **Real raffle:** she opens the capsule (`openCapsule`), catches it (`catchCapsule`).
3. **Loose gags:** `kickCrank` (kick to the machine), `magnifier` (magnifying glass), `digDome` (digs a hole, 404), `rollAway` (rolls away).

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

## COMMISSIONS · counter (`bust`, waist up)

### ⭐ `countCash` · counts the money · 🔁 3 s

![countCash](ideal/countCash.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** on reaching the section, she **counts bills**, passing them from one hand to the other, **until you choose a rate**. It repeats endlessly.

**How to position yourself (starting pose, hold 1 s):** standing, **imaginary counter at waist height**. Torso leaning ~8° forward, **head down ~22°** looking at the hands. **Both hands at chest height, in front**, elbows ~100° with the forearms almost horizontal, as if holding a wad of bills: **left hand holds the wad, right one runs through it**.

**Step by step**
1. **0–1 s:** with the right thumb, **«flick through the bills»** one by one: the hand rises and falls ~3 cm (~8 passes/s), the wad in the left.
2. **1–2.2 s:** move the head slightly from side to side (±5°) as if counting. A micro-pause midway (as if losing count).
3. **2.2–3 s:** return to the rhythm of the start.

**Final pose (hold 1 s):** same as the starting one (loop).
**Typical mistakes:** hands too low (the counter hides them); looking at the camera (she must look at the money); fingers in a fist.
**File:** `countCash.json`. **Today:** procedural.

---

### ⭐ `takeTag` · takes the label · ▶ 1.5 s

![takeTag](ideal/takeTag.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she stretches out the arm, **takes a rate label** and brings it to her face.

**How to position yourself (starting pose, hold 1 s):** standing, at arm's length from the plane; arms loose, gaze ahead. **The label hangs in front and above, at the height of your forehead and ~20 cm to the right.**

**Step by step**
1. **0–0.5 s · reaching.** Raise the **right** arm up and to the side (~165°), **head back ~18°** looking at the label. Pinch **between two fingers** (it is paper, light).
2. **0.5–0.8 s:** pull a little toward you.
3. **0.8–1.2 s · to the face.** Lower the arm and **bend the elbow ~110°** bringing the label to ~25 cm from the face; **head forward ~16°**.
4. **1.2–1.5 s:** hold.

**Final pose (hold 1 s):** elbow bent, label at eye height, head leaning toward it. `readTag` continues from here.
**Typical mistakes:** arm too low (not seen); holding with the whole hand (looks heavy); not bringing the label to the face.
**File:** `takeTag.json`. **Today:** procedural.

---

### ⭐ `readTag` · reads the label up close · ▶ 2 s

![readTag](ideal/readTag.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she holds the label with **both hands** and reads it nodding. Also in login (typing), `/c` and the Terms.

**How to position yourself (starting pose, hold 1 s):** **two hands in front of the chest** (~45° of arm, elbows ~100°), holding a **small card** at sternum height (thumbs up). Head down ~24° looking at the card. Torso leaning ~6°.

**Step by step**
1. **0–0.8 s:** nod the head (±7°, one cycle), moving only the eyes from left to right as if reading.
2. **0.8–1.4 s:** bring the card ~10 cm closer to the face, torso forward ~8°.
3. **1.4–2 s:** **lower it and rest it** on the imaginary counter (hands ~20 cm lower), without letting go.

**Final pose (hold 1 s):** card resting, head tilted, gaze at the camera.
**Typical mistakes:** hands too open (you can't see she is holding something); forgetting the nod; looking at the camera while reading.
**File:** `readTag.json`. **Today:** procedural.

---

### `ladderDown` · climbs down the ladder · 🔁 2 s

![ladderDown](ideal/ladderDown.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** «choose rate» variant: she **climbs down a ladder** toward the counter, holding on.

**How to position yourself (starting pose, hold 1 s):** **arms up at ~118°** gripping the rungs (like a rope), elbows **almost straight** (do not bend), torso 5° forward. Knees ~40° to start going down.

**Step by step (cycle)**
1. **0–0.5 s:** lower one hand ~15 cm (the other stays up). One leg goes down, the other bends ~80°.
2. **0.5–1 s:** switch hand and leg.
3. **1–2 s:** repeat (2 cycles). Do it **in place**, without really advancing or going down.

**Final pose (hold 1 s):** holding on, knees bent, head slightly down (−8°).
**Typical mistakes:** arms against the body; advancing; no hand rhythm.
**File:** `ladderDown.json`. **Today:** procedural.

---

### `slamDrawer` · slams the drawer shut · ▶ 1 s

![slamDrawer](ideal/slamDrawer.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** «choose rate» variant (and error in login): she **pushes a drawer with a sharp blow** and looks at the camera.

**How to position yourself (starting pose, hold 1 s):** standing, **arms in front ~48°**, elbows ~25° bent, hands open at belly height (imaginary drawer open in front of the waist).

**Step by step**
1. **0–0.3 s:** **push with both hands forward and down**, torso leaning ~22°, head down.
2. **0.3–0.45 s:** sharp blow, **stop dead**.
3. **0.45–0.7 s:** straighten up again and **look at the camera with a «what?» face** (head up).
4. **0.7–1 s:** hold.

**Final pose (hold 1 s):** upright, hands on the edge, gaze at the camera.
**Typical mistakes:** pushing slowly (it doesn't sound); forgetting the look at the camera.
**File:** `slamDrawer.json`. **Today:** procedural.

---

### ⭐ `staple` · staples the ticket · ▶ 1 s

![staple](ideal/staple.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** on pressing «order», she **hits a stapler with her palm**. Also in login (success) and console.

**How to position yourself (starting pose, hold 1 s):** standing, **imaginary stapler on the counter at waist height, in front of the right hand**. Right arm at ~90° forward, hand open with the palm down, ~25 cm above the stapler; left loose.

**Step by step**
1. **0–0.2 s:** raise the hand (forearm ~30°) as if preparing the blow.
2. **0.2–0.45 s:** **sharp blow downward** with the palm, torso forward ~10°, head forward ~8°.
3. **0.45–0.6 s:** rebound and leave the hand.
4. **0.6–1 s:** **nod satisfied** (~10°) and look at the camera.

**Final pose (hold 1 s):** hand resting on the stapler, head slightly tilted.
**Typical mistakes:** hitting with the fist; slowly; going past the counter height.
**File:** `staple.json`. **Today:** procedural.

---

### ⭐ `dozeCounter` · dozes on the counter · 🔁 4 s

![dozeCounter](ideal/dozeCounter.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** after closing the shop, she **dozes leaning on her arms on the counter**. Also in the countdown (at 30 s) and the console (maintenance).

**How to position yourself (starting pose, hold 1 s):** **imaginary counter at chest height**. **Torso bent ~38° over it**, crossed forearms resting in front (elbows ~100°, arms ~78° forward), **the forehead rests on the arms**: head lowered ~42° and tilted ~12°.

**Step by step**
1. **0–2 s:** breathe very slowly; **the torso rises ~2° and falls**, without moving arms or head.
2. **2–4 s:** a micro head jerk (like a nod) at ~3 s and back.

**Final pose (hold 1 s):** same posture. Loop without jumps.
**Typical mistakes:** moving too much; head straight (she looks awake); resting real weight (the trackers move).
**File:** `dozeCounter.json`. **Today:** procedural.

---

## RAFFLES · capsule machine (`full`, ~140 px wide: exaggerate)

### ⭐ `crank` · turns the crank · 🔁 2 s per turn

![crank](ideal/crank.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she turns the **machine's crank** at chest height; also in login (security key).

**How to position yourself (starting pose, hold 1 s):** **imaginary crank in front of the chest, at ~40 cm**, vertical plane. **Both hands on the handle** (one over the other), elbows ~70° bent, arms ~38° forward. Torso forward ~7°, head down ~14° looking at the crank. Legs shoulder-width apart, **slightly bent** (it is hard).

**Step by step**
1. **0–2 s · one turn.** **Draw a circle ~25 cm in diameter** on the plane with both hands (clockwise looking at the screen); the chest accompanies with a slight sway (±3°).
2. **2–4 s:** second turn, the same.

**Final pose (hold 1 s):** hands at the lowest point of the circle. Loop: the hand ends where it started (< 3 cm).
**Typical mistakes:** circle too small; hands apart; irregular rhythm.
**File:** `crank.json`. **Today:** procedural.

---

### `kickCrank` · kicks the machine · 🔁 1 s

![kickCrank](ideal/kickCrank.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she throws a tantrum: **kicks the machine** that won't turn (or shakes the lid gag).

**How to position yourself (starting pose, hold 1 s):** standing, facing front, arms **slightly forward and open (~24°)**, head somewhat back (−6°). **Hip somewhat back**, left leg planted, the right one getting ready for the forward kick.

**Step by step (1 s cycle)**
1. **0–0.5 s:** **kick forward with the right leg**: knee ~110° at maximum, foot ~20 cm from the imaginary machine, without touching.
2. **0.5–1 s:** pull the leg back and plant it; the torso sways.

**Final pose (hold 1 s):** standing stable, same as at the start.
**Typical mistakes:** really hitting; losing balance; kick too low.
**File:** `kickCrank.json`. **Today:** procedural.

---

### `catchCapsule` · catches the capsule in flight · ▶ 1.5 s

![catchCapsule](ideal/catchCapsule.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** real raffle: **a capsule flies out** and she catches it with both hands.

**How to position yourself (starting pose, hold 1 s):** standing, facing front, hands open at the sides, gaze up-left.

**Step by step**
1. **0–0.45 s · reaching.** Raise both arms to the front (~110°), hands open and **head back ~26°** following the flight.
2. **0.45–0.65 s · catching.** **Close the hands together** and bring them to the chest suddenly.
3. **0.65–1.2 s:** bent forward, head down (~24°) looking at what you hold cupped, **arms ~52°, elbows ~95°**.
4. **1.2–1.5 s:** hold.

**Final pose (hold 1 s):** hands cupped at chest height, looking down. `openCapsule` continues from here.
**Typical mistakes:** hands open at the end; looking at the camera instead of the capsule; no «impact» when catching.
**File:** `catchCapsule.json`. **Today:** procedural.

---

### ⭐ `openCapsule` · opens the capsule · ▶ 2 s

![openCapsule](ideal/openCapsule.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she twists the two halves of the capsule, **opens it** and shows what is inside. Real raffle, admin console.

**How to position yourself (starting pose, hold 1 s):** **two hands in front of the chest** (arms ~62°, elbows ~100°), gripping a capsule the size of a tennis ball (one half in each hand).

**Step by step**
1. **0–0.3 s:** head forward ~20° looking.
2. **0.3–1.0 s · twisting.** **Rotate the wrists in opposite directions** (±50°, ~1.5 cycles/s) as if unscrewing.
3. **1.0–1.2 s:** separate the hands (~10 cm).
4. **1.2–1.7 s · showing.** The **right hand rises and advances** (arm +22°) showing the contents, head slightly back (−4°).
5. **1.7–2 s:** hold.

**Final pose (hold 1 s):** right hand forward with the palm up, showing; head somewhat back.
**Typical mistakes:** twisting with the whole arm; not separating the hands; gaze at the camera during the twist.
**File:** `openCapsule.json`. **Today:** procedural.

---

### `magnifier` · looks through the magnifying glass · 🔁 4 s

![magnifier](ideal/magnifier.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she examines something with a **magnifying glass**: Collabs, 404, redeem popup, `/c`.

**How to position yourself (starting pose, hold 1 s):** **imaginary magnifying glass in the right hand, at ~30 cm from the face**, arm ~88° forward, elbow ~108° bent; the **left holds something at chest height** (arm ~35°). Torso forward ~14°, head tilted ~8° to the right. One eye magnified: wink the other.

**Step by step**
1. **0–2 s:** **turn the head** from left to right (±16°, ~1 cycle every 3 s) as if scanning.
2. **2–4 s:** return. Lean in a little (~4 cm) midway through the cycle.

**Final pose (hold 1 s):** same as the starting one (loop).
**Typical mistakes:** magnifying glass too close (the face is covered); moving both arms at once; not winking.
**File:** `magnifier.json`. **Today:** procedural.

---

### `digDome` · digs a hole · ▶ 2.5 s

![digDome](ideal/digDome.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** (404 and the dome scene) she **sits and digs** with both hands, and at the end **an arm pops out** with a jump.

**How to position yourself (starting pose, hold 1 s):** **crouched/seated** (thighs ~85°, calves ~80°), torso leaning ~20° forward, **head down ~14°**, both hands like shovels in front at belly height (arms ~48°).

**Step by step**
1. **0–1.8 s · digging.** **Move both hands alternating up and down** (±22°, ~1.5 cycles/s) as if excavating.
2. **1.8–2.1 s · pops out.** She straightens up (torso ~−2°), **the right arm shoots out to the side ~130°** and the head rises ~16°.
3. **2.1–2.5 s:** hold.

**Final pose (hold 1 s):** seated, right arm up, head upright.
**Typical mistakes:** digging silently (without effort); forgetting the final arm.
**File:** `digDome.json`. **Today:** procedural.

---

### `rollAway` · rolls away · ▶ 2 s

![rollAway](ideal/rollAway.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she curls into a ball and **rolls away** (almost ~310° of rotation).

**How to position yourself (starting pose, hold 1 s):** standing, arms loose.

**Step by step**
1. **0–0.4 s · curling into a ball.** **Squat down** (thighs ~112°, calves ~130° bent), **torso leaning ~40°, head tucked ~30°**, arms hugging the knees (elbows ~105°).
2. **0.3–1.8 s · rolling.** **Turn the hip to the side** (~310° in total, it is an **imaginary** movement: do not really roll, simulate with a sway of shoulders and head).
3. **1.8–2 s:** hold.

**Final pose (hold 1 s):** squatting, curled into a ball.
**Typical mistakes:** really rolling (you lose trackers); staying upright; not tucking the knees.
**File:** `rollAway.json`. **Today:** procedural.

---

<a id="card-06"></a>

# Card 06 · Links and page gags

**How it looks on the site (reference):**

![switchboard](img/polish-dark-lm-0.jpg) ![paper plane](img/polish-dark-lm-1.jpg) ![lazy](img/polish-dark-lm-2.jpg)


First read [03 · How to act](#acting) (imaginary screen at arm's length, framings, loop and props rules). The +18 door cards are in [Card 01](#card-01).

### How the scene works (so you know what you are acting)

1. **The Links section** has three decor versions (switchboard, paper plane, «lazybones»). The mascot is next to the row of links and **acts on the real elements**: points at a row, plugs a cable into a link, throws a plane, etc. The versions choose their poses; all are one-shot (▶) except `holdCup` and `sitWave` (🔁).
2. **The objects are drawn by the code** (link row, cable, sheet, cup, ledge). You mime them with empty hands ([03 · How to act](#acting) §4).
3. **Framing:** `full` (whole body with air). Here **the feet and balance count**: do not take long steps and end where you started.
4. **Page gags** (`knockScreen`, `hangNav`, `dropFall`) appear in any section: they are foreground or hang from the menu.

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

### ⭐ `reachRow` · reaches an arm toward a row · ▶ 1 s

![reachRow](ideal/reachRow.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she turns her head and stretches her arm toward a link (or a row of the form) to point at it or touch it. It is the most reused card on the website (Links, Commissions, profile, /c): do it cleanly.

**How to position yourself (starting pose, 1 s)**
- Standing, feet at hip width, arms hanging with elbows slightly bent, facing the plane.
- The imaginary row is **to your left**, at waist height, ~60 cm from your body. It is the **arm you see on the left of the screen** (your left if you look straight ahead).
- Head forward, looking at the camera.

**Step by step**
1. **0–0.4 s:** turn the head ~20° toward the row and, at the same time, open the left arm ~58° outward and somewhat forward (~18°), forearm almost straight. Lean the trunk ~8° to that side.
2. **0.4–1 s:** hold with the **hand open, fingers extended**, wrist loose (~6° outward). No trembling.

**Final pose (1 s):** left arm extended toward the row at waist height, trunk tilted ~8°, head turned ~20°. The website holds it while she acts on the row.

**Typical mistakes:** raising the arm to shoulder height (confused with a wave); pointing with the index finger; looking at the camera instead of the row; moving the feet.

**File:** `reachRow.json`. **Today on the website:** procedural.

---

### `plugCord` · plugs in the cable · ▶ 1.5 s

![plugCord](ideal/plugCord.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** seated, she pulls a cable upward and plugs it into the hole of a link («switchboard» version).

**How to position yourself (starting pose, 1 s):** **seated in the air** (or on a low chair): thighs almost horizontal forward (hip and knee ~85°), calves down, feet bearing no weight. Back straight with a lean of ~8°. Arms loose on the thighs. The imaginary hole is **in front of your chest, at ~40 cm**.

**Step by step**
1. **0–0.45 s · pulling.** Raise the right arm up and to the side (~130°) as if grabbing a hanging cable; the head tilts back ~10° following the hand.
2. **0.45–0.7 s · down to the hole.** The arm comes down and moves forward ~88° toward the plane, elbow ~30° bent, at chest height. The head tilts forward ~18°, looking at the hole. The trunk leans a little more (~14°).
3. **0.7–1.5 s · plugging in.** A short «click» with the wrist (a push of ~5 cm) and stay looking at the hole.

**Final pose (1 s):** right arm extended forward at chest height, head tilted ~18°, seated.

**Typical mistakes:** bringing the arm in front instead of up and to the side; forgetting to lower the head when plugging in; standing up at the end.

**File:** `plugCord.json`. **Today:** procedural.

---

### `paperPlane` · folds and throws a paper plane · ▶ 2.5 s

![paperPlane](ideal/paperPlane.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she quickly folds a sheet between her two hands, throws it up and to the right («plane» version). Also used for «send» in /c.

**How to position yourself (starting pose, 1 s):** standing, feet at hip width. **Both hands at chest height, together**, as if holding a sheet of paper (imaginary A4 at ~20 cm from the chest), elbows ~100°, head somewhat down (~20°) looking at the hands.

**Step by step**
1. **0–1.4 s · folding.** Move the fingers **fast and tiny** (vibration ±7° in the wrists), like making hems. The head stays down; the trunk ~8° forward.
2. **1.4–1.75 s · setting up the throw.** Separate the hands: the right rises and moves away (~40° outward) while the left lets go.
3. **1.75–2.5 s · throwing.** The right arm opens diagonally **up and to the right** (~118° relative to the body) with the hand open; **the head rises and turns ~14°** following the plane.

**Final pose (1 s):** right arm high on the diagonal, head high looking where it flies, smile.

**Typical mistakes:** folding with big movements (looks like clapping); throwing facing the camera (the plane exits to the right); lowering the arm too early.

**File:** `paperPlane.json`. **Today:** procedural.

---

### `footFlick` · little kick while lying down · ▶ 1.5 s

![footFlick](ideal/footFlick.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** lying face down, with the feet in the air, she gives something a little kick («lazybones» version; in /c, the foot «kicks» the button).

**How to position yourself (starting pose, 1 s):** **lying face down** (in VRChat, on the floor or on a test bed) and propped on the elbows: trunk horizontal, head high looking at the camera, forearms forward with the elbows at ~50°. **Knees bent ~40°**, feet in the air.
- Framing note: the website uses the `legs`/`full` shot: if you can't lie down, rest the trunk on a table at hip height, but the legs must be in the air.

**Step by step**
1. **0–0.6 s:** still, smiling, feet swaying a little.
2. **0.6–1.15 s · kick.** The right leg **shoots upward** from the knee (goes from ~40° to ~110°), with the foot loose, and returns.
3. **1.15–1.5 s:** return to the posture, head turned ~10° to see where the thing landed.

**Final pose (1 s):** same as the starting one, knees ~40°.

**Typical mistakes:** moving the hip instead of the knee; slow kick (it must be a snap); forgetting the head.

**File:** `footFlick.json`. **Today:** procedural.

---

### `cheekyCover` · covers half her face and peeks out · ▶ 1.5 s

![cheekyCover](ideal/cheekyCover.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she covers half her face with her hand, peeks out and smiles mischievously. In /c it is the «we look sooo good»; also «shush» and «whistle» (see [Card 09](#card-09)).

**How to position yourself (starting pose, 1 s):** standing, arms loose, head forward. `bust`/`full` framing.

**Step by step**
1. **0–0.4 s · covering.** The right arm rises **bent** (elbow ~110°, forearm toward the face, ~120°) until the **palm covers the right half of the face** (at 5 cm). The head tilts ~8° toward the hand.
2. **0.4–0.8 s:** hold, looking over the hand.
3. **0.8–1.2 s · peeking.** Turn the head ~12° and lower the hand just 4–5 cm: **only one eye and half a smile are seen**.
4. **1.2–1.5 s:** hold.

**Final pose (1 s):** hand halfway, eye at the camera, head tilted.

**Typical mistakes:** covering both eyes; taking the hand away completely; moving the head too much (it must look «playful», not nervous).

**File:** `cheekyCover.json`. **Today:** procedural.

---

### `blush` · blushes · 🔁 2–3 s

![blush](ideal/blush.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** hands on the cheeks, averted gaze and a shy sway. The website uses it after a compliment, when sending something and when «hide password» is pressed (admin).

**How to position yourself (starting pose, 1 s):** standing, **both hands pressed to the cheeks** (palms over the cheeks, fingers up), elbows out ~16° and at chest height (~82° forward). Head slightly down (~8°) and **turned ~26° to your right** (looking to one side, not at the camera).

**Step by step**
1. Move **the head and hip with a soft sway**: ±5° of head, ±2° of hip, cycle of ~2.8 s.
2. Keep the hands still against the cheeks; only the shoulders rise and fall a little (breathing).
3. Close the cycle returning exactly to the starting posture.

**Final pose (1 s):** identical to the starting one (loop < 3 cm difference in the hands).

**Typical mistakes:** looking at the camera; hands that slide; swaying with the feet (they must be nailed down).

**File:** `blush.json`. **Today:** procedural.

---

### `holdCup` · holds the cup · 🔁 2 s

![holdCup](ideal/holdCup.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she offers a cup to the visitor with both hands («lazybones» version of Links; also a sip on the Stats podium).

**How to position yourself (starting pose, 1 s):** standing, **both hands together at navel-chest height, ~35 cm in front**, as if gripping a cup (palms inward, fingers curved, thumbs up). Elbows tucked to the body (~10° apart), forearms ~82° upward. Back ~6° leaning, head ~4° down.

**Step by step**
1. Do a soft arm sway (±2°), rhythm ~2 s per cycle.
2. Keep the cup **horizontal** (do not tip it).
3. Look at the camera and smile a little.

**Final pose (1 s):** same as the starting one.

**Typical mistakes:** holding the cup with one hand; elbows apart like in a fighting stance; raising the shoulders.

**File:** `holdCup.json`. **Today:** procedural.

---

### `backAlready` · «you're back already?» · ▶ 1.5 s

![backAlready](ideal/backAlready.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she puts her hands on her hips and looks surprised at the visitor returning to the section.

**How to position yourself (starting pose, 1 s):** standing, relaxed, arms loose, looking at the camera.

**Step by step**
1. **0–0.3 s · surprise.** Tilt the head ~8° back and the trunk ~5° backward; open the arms ~40° and bend the elbows ~100° with the **hands on the hips** (akimbo).
2. **0.3–0.75 s:** a **small head tremor** from side to side (±4°, fast), like «you again!».
3. **0.75–1.5 s:** stay akimbo, head still, gaze at the camera, eyebrow up.

**Final pose (1 s):** akimbo, head ~8° back.

**Typical mistakes:** arms too close; shaking the whole body; looking out of the corner of the eye.

**File:** `backAlready.json`. **Today:** procedural.

---

### `sitWave` · seated, waves · 🔁 3 s

![sitWave](ideal/sitWave.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** seated on an edge (Links ledge, a product block), she swings her feet and waves. In /c it closes the order popup (idle).

**How to position yourself (starting pose, 1 s):** **seated in the air** (or on a low stool): thighs almost horizontal (hip ~88°), calves hanging (knees ~78°), feet loose. Back straight, head tilted ~6° to your left, looking at the camera.

**Step by step**
1. **Right arm up**, ~138° relative to the body (almost vertical), hand **open**; wave with an oscillation of **±30° in the wrist**, ~1.5 swings/s.
2. **Legs:** swing the calves **alternately** (±20°, rhythm ~1 s per cycle), like a child on a wall.
3. The head stays tilted and the smile fixed.

**Final pose (1 s):** same as the starting one (for the loop).

**Typical mistakes:** legs in sync (they must alternate); waving with the arm against the body; standing up at the end.

**File:** `sitWave.json`. **Today:** procedural.

---

### Page gags (reference)

#### `knockScreen` · knocks on the screen · 🔁 2 s
Appears in any section after ~9 s without touching anything («are you still there?») and in the countdown room. **Foreground** framing (head + hands). It is a variant of `tapGlass`: same leaning posture (back ~10°, head tilted ~7° as if listening, one fist knocking at shoulder height, **two knocks, pause, two more**; the other hand rests open with the elbow ~50°). The full technique is in [Card 01](#card-01) (`tapGlass`). **File:** `knockScreen.json`. **Today:** procedural.

#### `hangNav` · hanging from the menu · 🔁 2 s (4 s if the profile menu uses it)
The full technique is in [Card 08](#card-08).

#### `dropFall` · lets go and falls · ▶ 0.7 s
**What the visitor sees:** after swinging from the menu (on entering Collabs), she lets go and falls screaming.
**Starting pose (1 s):** that of `hangNav`, arms stretched up.
**Step by step:** (1) let go of the hands and throw **the arms in a V upward** (~140°, flapping ±18°, ~7 times/s) while (2) the legs open ~14° and kick and (3) the head is thrown back ~14°, mouth open.
**Final pose (1 s):** arms up, legs kicking; the website takes her off screen before she stops.
**Typical mistakes:** lowering the arms (it looks like she lands); legs still.
**File:** `dropFall.json`. **Today:** procedural.

---

<a id="card-07"></a>

# Card 07 · Countdown room (her shadow)

**How it looks on the site (reference):**

![room](img/new-countdown-room.jpg) ![throw](img/new-countdown-throw.jpg) ![rod ready](img/new-countdown-fish-hold.jpg) ![cast](img/new-countdown-fish-cast.jpg) ![reel](img/new-countdown-fish-reel.jpg)


First read [03 · How to act](#acting) (general rules). **This scene is different**: the mascot is not seen, only **her shadow** cast on the floor.

### How the scene works (so you know what you are acting)

1. **Dark room with a giant clock.** The visitor sees a **real 3D shadow of the same model, seen from behind and stretched** on the floor, in front of them. You act **with your back to the camera** (the visitor sees the nape of your neck).
2. **It is a silhouette:** the **big, readable arms and legs** matter, not the fingers or the face. Exaggerate by 30–40 % (more than in the rest of the website). Head and shoulders mark the intention.
3. **Framing:** `full`. The whole body visible is enough; small details don't count.
4. **Objects drawn by the code:** the fishing rod and the ball. You **mime** them with empty hands.
5. **Two new random events** (every ~25–45 s): **she throws you a ball** (`throwWind` + `throwIt`) and **fishes a ball** that rolls in from the door (`fishHold` → `fishWind` → `fishCast` → `fishReel`).
6. **Poses that already exist and are reused** (nothing new needs to be recorded):

| Moment | Pose | Status |
|---|---|---|
| Shadow at rest | `idle` | reuses |
| Last 10 s, «here it comes», random chat | `stareTry` 🔁 | reuses |
| Peeks out at the full minute | `leanIn` ▶ 1.6 s | reuses |
| Random chat (waves) | `waveGlass` | reuses |
| Caresses on the shadow | `blush` ▶ 4 s | reuses |
| If nobody comes, she falls asleep | `dozeCounter` 🔁 | reuses |
| Fright (the door shakes) | `flail` ▶ 1 s | reuses |
| You knock on the door | `knockScreen` ▶ 2 s | reuses |
| You press the «hit» button | `cheekyCover` ▶ 1.4 s | reuses |
| A ball falls on her («ouch») | `rubHead` ▶ 1.5 s | reuses |
| At zero (everyone celebrates and leaves) | `waveHero` and then `runSkid` | reuses |
| **She throws you a ball** | `throwWind` + `throwIt` | **new** |
| **She fishes a ball** | `fishHold`, `fishWind`, `fishCast`, `fishReel` | **new** |

«crew» Easter egg (type «crew» or press 4 times): other shadows borrow already-made poses (cat `stareTry`, rabbit `holdCup`, chibi `waveGlass`, tall one `idle`, fox `outOfBreath`). There is nothing to record.

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

### ⭐ `throwWind` + `throwIt` · throws you a ball · ▶ 0.4 s + 0.2 s

![throwWind](ideal/throwWind.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** the shadow winds up the right arm and throws it **toward the visitor**. Record both as **a single continuous throw**; the website cuts it in two (`throwWind` up to the furthest-back point, `throwIt` from there).

**What it means for you:** with your back to the camera, the «screen» is the camera/visitor in front of you. You throw **forward, toward the screen**.

**How to position yourself (starting pose, 1 s):** back to the camera, standing, feet at hip width, arms hanging, **imaginary ball in the right hand** (the size of a tennis ball), head forward.

**Step by step**
1. **0–0.4 s · winding up (`throwWind`).** Right arm **up and behind** the head (shoulder ~165° upward, elbow ~70° bent, shifted ~22° outward). **The left arm goes forward** for balance (~60° forward, ~20° open). Trunk leaning ~10° back and **turned ~25° away from the camera**. **Left knee raised** ~38° (thigh) and 50° (leg).
2. **0.4–0.6 s · throwing (`throwIt`).** The arm **crosses the body in a whip** forward (shoulder from ~165° to ~40°, elbow straightens from ~70° to ~10°). The trunk goes from -10° to +16° and turns ~15° to the front. **The knee comes down and the left foot lands** (thigh ~-22°, knee ~10°). The head lowers ~10°.
3. **0.6 s onward:** hold the follow-through.

**Final pose (1 s):** trunk forward ~16°, right arm extended forward and down, weight on the left foot.

**Typical mistakes:** throwing with the elbow tucked; forgetting the knee (the silhouette loses strength); throwing from the side instead of toward the camera; long takes: the whole throw lasts **less than 0.7 s**.

**File:** `throwWind.json` and `throwIt.json` (or a single take `throw.json` that I will cut). **Today on the website:** procedural.

---

### ⭐ `fishHold` · holds the rod · 🔁 2 s

![fishHold](ideal/fishHold.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** the silhouette with a rod pointing forward and down, swaying a little, head down following the line. It is also **the pose between the other steps**.

**How to position yourself (starting pose, 1 s):** back to the camera, standing. **Both hands in front of the belly**, at ~30 cm, **gripping an imaginary rod that points forward and down** (about 30° below the horizontal). Elbows ~40° bent and ~14° from the body; shoulders relaxed. Trunk ~3° backward, head ~10° down.

**Step by step**
1. Keep the rod still and leave **a tiny sway** of the forearms (±2°, ~2.4 s per cycle).
2. The head lowers (~10°) looking at where the line falls.
3. Close the cycle in the same posture.

**Final pose (1 s):** same as the starting one.

**Typical mistakes:** rod too vertical (reads as a cane); elbows apart; moving the shoulders.

**File:** `fishHold.json`. **Today:** procedural.

---

### `fishWind` · rod back · ▶ 0.5 s

![fishWind](ideal/fishWind.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** the rod goes over the shoulder, the weight goes to the back foot and the trunk leans and turns.

**Starting pose (1 s):** that of `fishHold`.

**Step by step**
1. **0–0.5 s:** both arms rise **~100° more** until they are **above the head, pointing back**; elbows bend ~70°.
2. The **trunk leans ~12° backward** and **turns ~18° away from the camera**; the head ~6° back.
3. **The right (rear) leg loads:** the thigh rises ~10° and the weight goes to that foot.

**Final pose (1 s):** rod stretched back over the shoulder, trunk turned ~18°.

**Typical mistakes:** raising only the right arm; not turning the trunk (the silhouette stays flat).

**File:** `fishWind.json`. **Today:** procedural.

---

### `fishCast` · the whip · ▶ 0.25 s

![fishCast](ideal/fishCast.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** the rod cracks forward and the line flies.

**Starting pose (1 s):** the final one of `fishWind`.

**Step by step**
1. **0–0.22 s:** **whip**: both arms return **forward** (from ~152° to ~40°), forearms straighten (from ~70° to ~20°). The trunk goes from -12° (back) to +12° (forward) and **un-turns** toward the camera. The head lowers ~14°.
2. The **front foot (left) takes a short step** forward: thigh ~-18°, knee ~12°.
3. **Hold the end for an instant** (a pause for the line to fall).

**Final pose (1 s):** arms forward and down, trunk forward, one foot forward.

**Typical mistakes:** taking the step before throwing; stopping the arm halfway; moving the shoulders upward.

**File:** `fishCast.json`. **Today:** procedural.

---

### `fishReel` · reels in against the pull · 🔁 2 s

![fishReel](ideal/fishReel.jpg)
*Ideal posture reference (annotated). Match the posture, not the detail.*

**What the visitor sees:** she leans back against the pull of the fish/ball, with the legs planted; one hand turns the reel.

**Starting pose (1 s):** that of `fishHold`.

**Step by step**
1. **0–0.6 s · 3 tugs.** The arms pull toward you **3 times** (~14° amplitude) with the trunk going back ~6° each time.
2. **0.6–2 s · reeling in.** The **left hand turns the reel** in small circles (~28°, ~1.5 turns/s); the right keeps the rod taut. The **trunk stays leaning ~14–20° back**.
3. **Legs planted:** left foot forward (thigh ~-24°, knee ~14°), hip ~6° backward, head ~12° forward.

**Final pose (1 s):** same as the loop's starting one (trunk ~14° back, arms taut).

**Typical mistakes:** reel without rhythm; forgetting the hip and the legs (in silhouette they are the most visible); letting go of the rod with one hand.

**File:** `fishReel.json`. **Today:** procedural.

---

<a id="card-08"></a>

# Card 08 · 404, profile menu and admin

**How it looks on the site (reference):**

![404 page](img/new-404.jpg)


First read [03 · How to act](#acting). Here almost everything reuses poses already made; what matters is **how long** each one lasts and **what improvements** each scene asks for.

### How the scene works (so you know what you are acting)

1. **404 («lost and found»):** she is next to the gigantic «4-0-4», whose **0 is a hole**. She searches for the lost page with a magnifying glass (`magnifier` 🔁); if you press the hole, she **digs** to bring out the way home (`digDome` ▶); when she finds it, she **presents the «take me home» sign** (`holdSign` 🔁). `full` framing next to the number.
2. **Profile menu** (session avatar in the bar): the drop-down panel **hangs from her hands** (`hangNav`), hanging from the bottom edge of the bar. **She holds on as long as the menu is open** (many seconds); when it closes, she goes back to `idle`. `full` framing.
3. **Admin (`/admin/login` and console):** studio «live» panel. It is not public, but she acts:
   - **Login:** reacts to what you do (you type, you make a mistake, you get in).
   - **Console:** rest according to the mode, plus short acts.
   `bust`/`full` framing; the hand and head gestures are what is readable.

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

### ⭐ `hangNav` · hanging from the menu · 🔁 4 s (the website holds it)

**What the visitor sees:** she hangs from the bottom edge of the bar with both hands, arms stretched up, body and legs swaying slowly; she carries the panel with her.

**How to position yourself (starting pose, 1 s):** standing, **two hands up gripping an imaginary horizontal bar** at ~35 cm above your head and at shoulder width. **Arms stretched almost fully** (~168° relative to the body, elbows almost straight; do not bend them). Fists closed on the bar. Head ~6° back (looking up and a little toward the camera). Legs relaxed hanging: **heels raised or feet bearing no weight**.

**Step by step**
1. **Hip sway** ±9° in cycles of ~2.6 s; the chest accompanies ±4°.
2. **Head** tilted ±5° opposite to the sway.
3. **Legs** follow the movement: they open ±5° with the swing and the knees ~14°, slightly lagging behind the hip.
4. **Small effort** in the shoulders (they rise ~2 cm), no screaming: the menu is heavy.
5. Record 4 s calmly; the end must resemble the beginning.

**Final pose (1 s):** same as the starting one (arms up, body at the center of the sway).

**Typical mistakes:** bending the elbows; big sway (it reads as a swing); resting the feet on the floor and losing the sense of weight.

**File:** `hangNav.json`. **Today on the website:** procedural.

---

### `magnifier` · with the magnifying glass · 🔁 3 s

**What the visitor sees:** she brings a magnifying glass up to what she is looking at (in 404, to the hole; in redeem, to the code).

**Starting pose (1 s):** standing, left arm hanging; **right hand closed as if gripping the handle of a magnifying glass** at chest height. The imaginary magnifying glass (≈12 cm) is ~25 cm from the right eye.

**Step by step**
1. **0–0.5 s:** raise the magnifying glass in front of the right eye, **squinting** that eye; the head moves ~15 cm closer to the «thing».
2. **0.5–2.5 s:** slowly sweep the magnifying glass (±10 cm) as if searching; the head follows it ±8°.
3. **2.5–3 s:** return to the center.

**Final pose (1 s):** same as the starting one (loop).
**Typical mistakes:** the magnifying glass too far from the eye; sweeping with the whole body.
**File:** `magnifier.json`. **Today:** procedural.

---

### ⭐ `digDome` · digs the hole · ▶ 2.5 s

**What the visitor sees:** on pressing the hole of the 0, she crouches and digs extremely fast; clods fly; she ends with a proud arm up. **Requested improvement:** record it **standing** (not seated).

**Starting pose (1 s):** standing, leaning somewhat forward (~10°), looking at the imaginary hole at your feet (at ~40 cm).

**Step by step**
1. **0–0.4 s:** bend the knees ~40° and lower the torso ~35°, **both hands together** like a shovel toward the floor.
2. **0.4–2 s:** dig **fast**: alternating hands backward (~5 times/s), gaze into the hole.
3. **2–2.5 s:** come up and **raise one arm** (~140°) with the fist closed, smiling at the camera.

**Final pose (1 s):** standing, one arm up, proud.
**Typical mistakes:** digging with one hand only; looking at the camera while digging; final arm low.
**File:** `digDome.json`. **Today:** procedural.

---

### `holdSign` · presents «take me home» · 🔁 3 s

Same technique as in [Card 01](#card-01). Here the sign is next to her and **she presents it to the camera**. **File:** `holdSign.json`. **Today:** clip `Sit` (displaced at the +18 door).

---

### Admin login (`/admin/login`): which pose at each moment

| Moment | Pose | Duration | Notes for recording |
|---|---|---|---|
| You type your name or password | `readTag` 🔁 | while you type | looks at something small at ~25 cm, head down ~15° |
| They reject the card | `slamDrawer` ▶ | ~1 s | sharp door slam with the right arm |
| Security key scan | `crank` 🔁 | while it scans | turns a crank: 2 s per turn |
| First time («first day? choose a password») | `waveHero` ▶ | ~1.5 s | big wave, arm up |
| Success (they stamp the pass) | `staple` ▶ | ~1 s | one sharp blow downward with the right hand |
| You hide the password («I'm not looking!») | `blush` ▶ | ~1.5 s | hands to the cheeks, see 06 |

**Files:** those of each pose (`readTag.json`, `slamDrawer.json`, `crank.json`, `waveHero.json`, `staple.json`, `blush.json`). **Today:** procedural (except `waveHero`, disabled in slots).

### Admin console: rest and acts

| Situation | Pose | Duration |
|---|---|---|
| Normal | `idle` 🔁 | — |
| Attack mode | `flail` 🔁 | the rest is **frantic and tired**: arms in a V (~120°) but slower and without jumping |
| Maintenance | `dozeCounter` 🔁 | dozing |
| They approve a commission | `staple` ▶ | ~2 s |
| A prize is created | `openCapsule` ▶ | ~2.6 s |
| «Welcome» after a while | `waveHero` ▶ | ~1.8 s |

**Today on the website:** `flail` uses the clip `fliying`; the rest, procedural. There are no mandatory new takes: if you want one, make it a **tired `flail`** (movements at ~60 % amplitude).

---

<a id="card-09"></a>

# Card 09 · Commissions website (/c) and redeem minigames

First read [03 · How to act](#acting). **Almost nothing is new here:** the two scenes reuse cards that are already in `01`, `06`, `07` and `08`. The only optional thing is the 8 new redeem takes (at the end).

### How the scene works (so you know what you are acting)

1. **/c (commissions website).** The mascot reacts to what you read and press, inside a **large round frame on a dark background**. **`bust` framing**: you see **head, shoulders, arms and hands down to the waist**; the legs don't count (in `footFlick` and `sitWave` the leg gesture is lost: what reads is the trunk and the face). That is why the takes must **read well up close**: marked hand and face gestures, **exaggerated by 30 %**.
2. **Redeem (prize popup and minigames).** The 3D mascot is **next to the popup** (desktop only, ≥ 1100 px) with **only five poses**: `magnifier`, `leanIn`, `boopBack`, `waveHero` and `idle`. The design asked for more reactions, hence the 8 optional takes. **All ▶, in place, 1–2 s.** It only affects the test website (staging); the prize is decided by the code.
3. **Props:** labels, drawer, stapler, cup… are drawn by the code; you mime them ([03 · How to act](#acting) §4).

Symbols: ⭐ record it first · ▶ once · 🔁 loop.

---

### Reuse table for /c (each beat → existing card)

The poses that **are not described in this folder** (`readTag`, `takeTag`, `countCash`, `dozeCounter`, `slamDrawer`, `staple`, `openCapsule`…) are recorded from the guide of the «Commissions (home)» piece and follow the same format. Here only **where they are heard/used** is listed.

| Where in /c | Beat | Card | Described in |
|---|---|---|---|
| **Landing** | The order box comes into the screen | `leanIn` | `01` |
| | After sending a request | `blush` | `06` |
| | Collab models: «up!» | `boopBack` | (the `boopBack` card of the door/hero; file `boopBack.json`) |
| | Collab models: «we look sooo good» | `cheekyCover` | `06` |
| | Petting a model | `rubHead`, `blush`, `boopBack`, `cheekyCover`, `flail` | `06`, `01` |
| **Process (6 steps)** | order | `leanIn` | `01` |
| | wait | `dozeCounter` | — |
| | pay | `countCash` | — |
| | make it | `magnifier` | `08` |
| | approve | `readTag` | — |
| | delivered | `openCapsule` | — |
| **Products** | photo set | `waveHero` | — |
| | avatar edit | `magnifier` | `08` |
| | custom video | `sitWave` | `06` |
| **Form (7 beats)** | 1 `reachRow` · 2 `holdSign` · 3 `readTag` · 4 `paperPlane` · 5 `boopBack` · 6 `slamDrawer` (send!) · 7 `blush` | | `06`, `01` |
| **FAQ** | pay `countCash` · changes `readTag` · full `dozeCounter` · discord `plugCord` · «can you say no?» `cheekyCover` | | `06` |
| **Reviews** | enters: `readTag` · each following review: `blush` | | `06` |
| **Closed pages** (closed, full, waitlist, pause, one at a time) | `leanSign` · `dozeCounter` · `staple` · `readTag` · `reachRow` | | `01`, `06` |
| **Order popup** | kick `footFlick` · paid stamp `slamDrawer` · mail `paperPlane` · next step `reachRow` · preview curtain `takeTag` · code `paperPlane` · «I've already paid» `countCash` · after a message `readTag` · rest `sitWave` | | `06` |
| **Terms (`/c/tos`)** | one existing pose per section: `countCash`, `dozeCounter`, `leanSign`, `readTag`, `staple` | | `01` |

**Tips for this take (`bust`):**
- Keep **the hands between the chest and the shoulders** (from the waist down is cut off).
- **Tilt the head more** and smile more: it is a small frame.
- If a gesture is a leg one (`footFlick`), **do the face gesture**: surprise, wink.

**Optional wish:** a **real high five** (`boopBack` is a head boop). For «up!» it would work better: right hand at head height, palm toward the camera, sharp blow. Suggested file: `highFive.json` (today it does not exist in the code; let me know if you want me to add it).

---

### Redeem minigames · optional new takes (all ▶ in place)

**Framing:** `bust` (popup beside). Look at the camera unless the card says otherwise. **All start and end in `idle`** (standing, relaxed).

#### `cheer` · «prize!» · ▶ 1.5 s
**What the visitor sees:** wins the prize («IT'S IN ♡♡», «BULLSEYE»).
**Starting position (1 s):** standing, arms hanging.
**Step by step:** (1) **jump straight up** with both hands up in a V (~150°), fists closed; (2) land **crouched** (knees ~30°); (3) rise smiling, arms ~60° up.
**Final pose (1 s):** standing, one arm up, big smile.
**Typical mistakes:** jumping with arms against the body; stiff landing.
**File:** `cheer.json`. **Today:** reuses `waveHero`.

#### `clap` · claps · ▶ 1.5 s
**What the visitor sees:** «pof ♡ look look look».
**Starting position (1 s):** standing, **hands in front of the chest**, ~25 cm apart, elbows ~90°.
**Step by step:** **five quick claps** (~0.2 s) at chest height; **bounce on tiptoes** (heels ~3 cm up) on each clap; head tilted ~8°.
**Final pose (1 s):** hands together, smile.
**Typical mistakes:** clapping at the face; no bounce; hands out of frame.
**File:** `clap.json`. **Today:** reuses `waveHero`.

#### `hop` · happy little hop · ▶ 1 s
**What the visitor sees:** «want to see something pretty?».
**Starting position (1 s):** standing, **hands together under the chin** (~10 cm).
**Step by step:** **a little hop of ~10 cm** with the feet together, hands still together; the head tilts ~10° on landing and the smile widens.
**Final pose (1 s):** hands under the chin, head tilted.
**Typical mistakes:** jumping too high; separating the hands.
**File:** `hop.json`. **Today:** reuses `waveHero`.

#### `slump` · disappointment · ▶ 1.5 s
**What the visitor sees:** «nooo, empty», «TIMBERRR».
**Starting position (1 s):** standing, arms hanging.
**Step by step:** **the shoulders drop** ~5 cm, the **head lowers ~25°**, the arms hang limp; **a small head shake of «no»** (±10°, twice).
**Final pose (1 s):** shoulders drooped, head down ~25°.
**Typical mistakes:** excessive drama (theater); looking at the camera.
**File:** `slump.json`. **Today:** reuses `boopBack` (panting).

#### `biteLip` · nerves · 🔁 2 s
**What the visitor sees:** «come on come on come on…».
**Starting position (1 s):** standing, **hands near the mouth** (at ~8 cm), one closed over the other.
**Step by step:** **shift the weight from foot to foot** every ~0.8 s (hip ±4°); the head tilts ±5°; the gaze goes to one side and back; **«bite» the lip** (jaw visible).
**Final pose (1 s):** same as the starting one (loop).
**Typical mistakes:** hands on the face (they cover the expression); moving a lot.
**File:** `biteLip.json`. **Today:** reuses `leanIn`.

#### `noNo` · «not yet!» · ▶ 1.5 s
**What the visitor sees:** «wait, wait».
**Starting position (1 s):** standing, relaxed.
**Step by step:** **the right index finger rises to shoulder height** (at ~25 cm from the body) and **wags side to side** (±20°, 3 times) while **the head says no** (±12°).
**Final pose (1 s):** finger up, head forward.
**Typical mistakes:** pointing at the camera; moving the whole arm.
**File:** `noNo.json`. **Today:** reuses `boopBack`.

#### `inhaleBlow` · «PFFFF» (scratch and win) · ▶ 2 s
**What the visitor sees:** they blow the dust off the scratch card.
**Starting position (1 s):** standing, relaxed.
**Step by step:** (1) **0–0.8 s:** inhale **big** (chest +3 cm, shoulders up); (2) **0.8–2 s:** blow **long to one side** (head turned ~30°, cheeks puffed, lips in an «o»), body coming down.
**Final pose (1 s):** standing, head turned ~20°.
**Typical mistakes:** blowing straight ahead; short inhale.
**File:** `inhaleBlow.json`. **Today:** reuses `magnifier`.

#### `whistle` · innocent whistle · 🔁 1.6 s
**What the visitor sees:** «free retry, don't tell anyone».
**Starting position (1 s):** standing, **hands behind the back** (elbows back ~30°), looking **up** (~20°).
**Step by step:** soft sway from side to side (hip ±5°, ~1.6 s per cycle); lips in an «o»; gaze returning to the camera midway through the cycle.
**Final pose (1 s):** same as the starting one.
**Typical mistakes:** hands out from behind the back; staring at the camera.
**File:** `whistle.json`. **Today:** reuses `cheekyCover`/`idle`.

---

<a id="status"></a>

# 90 · Animation status

Which pose already has a recorded clip and which is still procedural (code in `life.ts`). Source: `public/anim/slots.json` and `public/anim/ready/`. ⭐ = record it first.

Clips ready today: `Hit`, `Idle`, `Idle2`, `LayCrystal`, `Lean`, `Sit`, `Sit2`, `Wave`, `boop`, `fliying`, `knockglass`.

| Pose | Card | Today on the website |
|---|---|---|
| ⭐ `idle` | 01-puerta-18 | procedural (no clip assigned) |
| ⭐ `holdSign` | 01-puerta-18 | clip `Sit` |
| `leanSign` | 01-puerta-18 | clip `Lean` |
| ⭐ `leanIn` | 01-puerta-18 | clips `Idle` / `Lean` |
| ⭐ `tapGlass` | 01-puerta-18 | clip `knockglass` |
| `pressGlass` | 01-puerta-18 | procedural |
| `waveGlass` | 01-puerta-18 | procedural |
| ⭐ `flail` | 01-puerta-18 | clip `fliying` (+ variant `flail@gag:agegate`, layer on top) |
| `waveHero` | 03-hero | disabled in slots (`off`) |
| Remaining poses (`stareTry`, `boopBack`, `sitLogo`, `rubHead`, transitions, commissions, raffles, links, gags, countdown) | 02 to 09 | procedural |

To assign a clip to a pose: `/lab/anim` (saves to `public/anim/slots.json`). For a newly recorded clip: `edicion-tutorial.md` (not included in this document).
