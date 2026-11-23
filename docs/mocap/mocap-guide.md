# Mocap guide · Valve Index + Vive Tracker 3.0

How to record the mascot's animations yourself with your VRChat full-body setup, for free. Hand me the clips and I wire them into the site. This guide grows as new animations are added.

## Part 1 · Pipeline (set up once, repeat per take)

### Tools

| Tool | Job | Link |
|---|---|---|
| Index + Vive Tracker 3.0 (hips + feet minimum) | Capture, same FBT as VRChat | you have it |
| VRChat world **AnimRecStudio** | Record your movement (body + fingers, no face) | [world](https://vrchat.com/home/world/wrld_210c3cfe-3fc9-48e4-9a9f-f5ff31cb4ea5/info) |
| **Json2Anim** v1.1 (Windows) | Reads the VRChat log, saves the take as JSON | [zip](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/Json2Anim_release_v1.1.zip) · [README](https://github.com/taa829/AnimRec_Utilities) |
| **JsonAnimImporter** v1.1 (Unity) | Turns the JSON into a humanoid `.anim` | [unitypackage](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/JsonAnimImporter_v1.1.unitypackage) |
| Your avatar's Unity project | Preview the clip on the avatar | you have it |

### One-time setup

1. In VRChat settings, turn on **debug log output** (Json2Anim needs it). Logs live in `C:\Users\<you>\AppData\LocalLow\VRChat\VRChat\`.
2. Unzip Json2Anim into its own folder.
3. Import `JsonAnimImporter_v1.1.unitypackage` into your avatar project. A **TaaDev** menu appears. Don't move the `JsonAnimImporter` folder afterwards.

### Recording tips

- Calibrate FBT as usual, standing straight, feet hip-width apart.
- Use the same base avatar as the site (Airi / Serene) so hands and feet land right.
- **Act in place.** The site moves her around the screen; you only perform.
- Clear about 2×2 m. Falls go onto the bed or a mat.
- Re-pair a jittery tracker before the take, not after.

### Each take

1. Start `Json2Anim.exe` and wait for **"Monitoring client log file..."**.
2. In AnimRecStudio, stand in the card's **start pose**, record, act, end in the **end pose**, stop, export (the world writes it to the log; its in-world panels explain the buttons).
3. Json2Anim shows a preview. Happy? **Export** and save as `<card name>.json`.
4. Unity: **TaaDev → Anim Importer → Select file & Import clip** → save `<card name>.anim`. Leave keyframe reduction **off** (it makes motion look unnatural).
5. Send me the `.anim` files (or the `.json`) in a `mocap/` folder.

**Checklist:** starts and ends in the card's pose · loops close (last frame = first) · recorded in place · fingers clearly visible on hand-heavy cards · file named after the card.

---

## Part 2 · Animation cards

🔁 loop · ▶ once · ⭐ record first

### Intro

| Where it plays | Cards |
|---|---|
| ![18+ notice](img/intro-gate.jpg) **18+ notice** | ⭐ `idle` 🔁 4–6 s: relaxed, small weight shifts. Everything starts and ends here.<br>⭐ `holdSign` ▶ 2 s + 🔁 3 s: right arm out at chest height, presenting the sign ("ta-da"), small hip sway. |
| ![Glass close-up](img/intro-glass.jpg) **After "yes": close-up on the glass** | ⭐ `leanIn` ▶ 1.5 s: lean (don't step) toward an imaginary glass, face ~30 cm away, hands at shoulder height.<br>⭐ `tapGlass` 🔁 2–3 s: knock-knock on the glass with the index finger, head tilt between knocks. |
| ![Loader](img/intro-loader.jpg) **Loader** (the legs shown here get replaced) | ⭐ `stareTry` 🔁 4–6 s: close, staring into the lens; hand slowly reaches for the screen, hesitates, pulls back, tries again open-palmed.<br>⭐ `boopFallBack` ▶ 1.5–2 s: head snaps back from a forehead boop, eyes shut, arms fly up, fall backwards onto the bed (sit first, then fall). |
| ![Hero](img/intro-hero-fall.jpg) **Hero: drops from the ceiling** | `flail` 🔁 1–1.5 s: lying on your back, wave arms and legs as if falling.<br>`landSquash` ▶ 1 s: land crouched, bounce up.<br>`pokeLetters` ▶ 1.5 s: curious pokes at something waist high.<br>`slipSplat` ▶ 1.5 s: slip backwards, arms windmilling, end face down on the mat. |

### Section gags

| Where it plays | Card |
|---|---|
| ![Home](img/section-home.jpg) **Home** (avatar photo; or anywhere after 9 s idle) | `headpatMelt` 🔁 2 s + ▶ 2 s: lean into an invisible hand, shoulders up; then slowly melt down.<br>`knockKnock` ▶ 3 s: very close, knuckles on the glass, look around, hand to mouth "hellooo?". |
| ![Journey](img/section-journey.jpg) **Journey** (corrupt save) | `punchScreen` ▶ 2 s: side-of-fist thump on a screen, thumbs up. |
| ![Collabs](img/section-collabs.jpg) **Collabs** | `hangSwing` 🔁 2 s + ▶ 1 s: arms up as if hanging from a bar, legs swinging; let go, land sitting.<br>`bonked` ▶ 2 s: something hits her head: flinch, wobble, hold head. |
| ![Stats](img/section-stats.jpg) **Stats** (a number went down) | `stompThrow` ▶ 3 s: arms crossed pout, two stomps, grab something heavy and toss it over the shoulder. |
| ![Commissions](img/section-commissions.jpg) **Commissions** (bell) | `bellAnnoyed` ▶ 5 × 1.5 s: five short takes, each more annoyed: look, sigh, hands on hips, stomp, throw it up. |
| ![Raffles](img/section-raffles.jpg) **Raffles** (machine) | `shakeMachine` ▶ 4 s: grab something big with both hands, shake it, walk off whistling, hands behind back. |
| ![Music](img/section-music.jpg) **Music** (turntable) | `spinSplat` ▶ 3 s: two slow spins (the site speeds them up), end flat against an imaginary wall, arms wide. |
| ![Links](img/section-links.jpg) **Links** | `sitList` 🔁 4 s: sitting on a chair edge, swinging feet, now and then pointing down. |
