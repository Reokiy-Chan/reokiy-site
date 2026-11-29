# Mocap guide · Valve Index + Vive Tracker 3.0

How to record the mascot's animations yourself with your VRChat full-body setup, for free. Hand me the clips and I wire them into the site. This guide grows as new animations are added.

## Part 1 · Step by step (for beginners)

This part assumes your Index and Vive Trackers already work in VRChat with full-body tracking. Everything else is explained from zero. Take it slowly: the first time takes about an hour, after that a take is a few minutes.

### How it works, in one picture

```
You move in VRChat ──► the world "AnimRecStudio" writes your movement into VRChat's log file
                   ──► Json2Anim (a small Windows program) reads that log and saves a .json file
                   ──► JsonAnimImporter (inside Unity) turns the .json into an animation clip (.anim)
                   ──► you send me the .anim, I put it on the site
```

You need three free things: a VRChat world, a Windows program and a Unity add-on. Nothing is paid.

---

### Step 1 · Download the tools (10 min, once)

1. Make a folder for everything, for example `Documents\mocap\`. Inside it make two more: `Documents\mocap\Json2Anim\` and `Documents\mocap\takes\`.
2. Download **Json2Anim**: [Json2Anim_release_v1.1.zip](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/Json2Anim_release_v1.1.zip).
   - Right click the zip → **Extract All…** → choose `Documents\mocap\Json2Anim\`.
   - Inside you should see `Json2Anim.exe`. That is the program you'll open every session.
   - If Windows shows "Windows protected your PC" the first time you open it: click **More info → Run anyway**. It's a small unsigned community tool ([source page](https://github.com/taa829/AnimRec_Utilities)).
3. Download **JsonAnimImporter**: [JsonAnimImporter_v1.1.unitypackage](https://github.com/taa829/AnimRec_Utilities/releases/download/v1.1-release/JsonAnimImporter_v1.1.unitypackage). Keep it in `Documents\mocap\`; you'll use it in Step 3.

### Step 2 · Turn on VRChat's log (5 min, once)

The recording world sends your movement through VRChat's log file, so the log must be on.

1. Open VRChat (desktop or VR, either is fine for this).
2. Open the **Settings** menu and look for the **Debug** / logging section. Turn on the option that enables **debug log output** (the [tool's README](https://github.com/taa829/AnimRec_Utilities) shows a screenshot of this toggle).
3. You don't need to touch the log yourself, but it's good to know where it lives: press `Win + R`, paste `%USERPROFILE%\AppData\LocalLow\VRChat\VRChat` and press Enter. You'll see files called `output_log_….txt`. Json2Anim reads the newest one automatically.

> Can't find the toggle? Don't worry yet. Do a test take (Step 4). If Json2Anim never shows a preview, the log is the reason; come back here.

### Step 3 · Prepare Unity (15 min, once)

You already have a Unity project for your avatar (the one you upload to VRChat from). We use it only to **look at** the clips; we don't upload anything.

1. Open the project from the **VRChat Creator Companion** (or Unity Hub) as usual.
2. Top menu: **Assets → Import Package → Custom Package…** → pick `JsonAnimImporter_v1.1.unitypackage` → in the window that opens click **Import**.
3. Wait for Unity to finish. A new menu **TaaDev** appears in the top bar. If you see it, it worked.
4. Important: **never move or rename** the `JsonAnimImporter` folder it created in your Project window.
5. In the Project window, right click `Assets` → **Create → Folder**, name it `Mocap`. Your clips will go there.
6. Make a test copy of your avatar so you never break the real one: in the Hierarchy, right click your avatar → **Duplicate**, rename the copy `Avatar_MocapPreview`, and hide the original (untick the checkbox next to its name in the Inspector).

### Step 4 · Record a take (5 min per take)

Do a first test with the card `idle` (Part 2): it's easy and shows whether everything works.

1. **Open Json2Anim first.** Double-click `Json2Anim.exe`. Wait until it says **"Monitoring client log file..."**. Leave it open in the background.
2. **Start VRChat in VR** with your trackers on, as you always do.
3. **Change to the right avatar.** Use the same avatar as the site's mascot (Airi / Serene). With a different body shape, hands and feet won't land in the right place.
4. **Go to the world.** Open the [AnimRecStudio world page](https://vrchat.com/home/world/wrld_210c3cfe-3fc9-48e4-9a9f-f5ff31cb4ea5/info), click **Invite Me**, and accept the invite in VRChat. Going alone is best (Invite or Private instance), so nobody walks into your shot.
5. **Calibrate.** Stand straight, feet hip-width apart, arms relaxed, and calibrate full-body like always. Check in a mirror that knees and feet follow you well. If a tracker shakes, re-pair it now.
6. **Clear your space.** About 2 × 2 m with nothing to trip on. For cards with falls, put the mattress, a sofa or a mat behind you.
7. **Read the world's panels.** AnimRecStudio has its own in-world buttons and instructions to start, stop and export a recording. Read them once; they're the source of truth for which button does what.
8. **Do the take:**
   - Stand in the card's **start pose** and hold it for 1 second (that gives me a clean first frame).
   - Press record in the world.
   - Act the card. Exaggerate a little: cartoon, not realistic. Stay **in place**: the site moves her around the screen, you only perform.
   - Finish in the card's **end pose** and hold it for 1 second.
   - Press stop.
9. **Export from the world.** Use the world's export button. This writes the take into the VRChat log, and Json2Anim picks it up by itself.
10. **Look at Json2Anim** (take off the headset or use the desktop overlay). A preview of your take appears with a **Play** button. Watch it:
    - Looks good → go to the next step.
    - Not happy (tracker glitch, wrong pose, you laughed) → just record again. Nothing is saved until you export.

### Step 5 · Save the take as a file (1 min)

1. In Json2Anim click **Export**.
2. A "Processing" window appears. Long takes can take a while; wait.
3. Choose `Documents\mocap\takes\` and name the file exactly like the card, for example `idle.json`. If you do several attempts, add a number: `idle_2.json`.

### Step 6 · Turn it into an animation clip in Unity (2 min)

1. In Unity, top menu **TaaDev → Anim Importer**.
2. Click **Select file & Import clip** and choose your `.json` (e.g. `idle.json`).
3. When it asks where to save, choose `Assets/Mocap/` and keep the same name (`idle.anim`).
4. **Keyframe reduction: leave it OFF.** It makes the file smaller but the movement looks robotic.

### Step 7 · Check it on your avatar (2 min)

1. Drag `idle.anim` from the Project window **onto `Avatar_MocapPreview`** in the Hierarchy. Unity creates a small animation controller for it automatically.
2. Press **Play** (the ▶ at the top). Your avatar copy now moves like you did.
3. Look for problems: feet sliding, hands passing through the body, a sudden jump at the start or end. If something looks wrong, record that card again; it's faster than fixing it.
4. Press **Play** again to stop. Nothing you did in Play mode is saved, which is fine.

> Never upload `Avatar_MocapPreview` to VRChat. It's only for looking.

### Step 8 · Send them to me

1. Put all your `.anim` files (or the `.json` files, either works) in one folder.
2. Right click the folder → **Send to → Compressed (zipped) folder**.
3. Send me the zip. I convert the clips for the site's model and hook each one to its moment.

### Before you send: checklist

- [ ] It starts and ends in the pose the card asks for, held ~1 second.
- [ ] Loops (🔁) close: the end looks like the start, so it can repeat without a jump.
- [ ] Recorded in place, no walking away.
- [ ] Fingers look right on hand cards (`tapGlass`, `stareTry`, `knockKnock`).
- [ ] File named after the card (`tapGlass.anim`).

### If something goes wrong

| Problem | Fix |
|---|---|
| Json2Anim never shows a preview | Check the debug log toggle (Step 2). Make sure Json2Anim was already open **before** you exported in the world. Restart Json2Anim and export again. |
| There's no **TaaDev** menu in Unity | The package didn't import. Repeat Step 3.2 and click **Import** at the end. |
| The clip shakes or legs twist | A tracker lost tracking. Re-pair it, recalibrate, record again. Avoid standing with your back to the base stations. |
| Feet slide or float in the preview | Recalibrate standing straight; check your avatar's height and scale in VRChat. |
| The take is very long and slow to process | Keep takes short: only the card, plus 1 second before and after. |

---

## Part 2 · Animation cards

🔁 loop · ▶ once · ⭐ record first

### Intro

Each visit picks a random version of every moment (never the same as last time). Cards without ⭐ are the extra versions.

| Where it plays | Cards |
|---|---|
| ![18+ notice](img/intro-gate.jpg) ![Lean variant](img/intro-gate-lean.jpg) **18+ notice** (2 versions) | ⭐ `idle` 🔁 4–6 s: relaxed, small weight shifts. Everything starts and ends here.<br>⭐ `holdSign` ▶ 2 s + 🔁 3 s: right arm out at chest height, presenting the sign ("ta-da"), small hip sway.<br>`leanSign` 🔁 3 s: lean your side/elbow on the sign (to your right), free hand waving slowly. |
| ![Knock](img/intro-glass.jpg) ![Press](img/intro-glass-press.jpg) ![Wave](img/intro-glass-wave.jpg) **After "yes": close-up on the glass** (3 versions) | ⭐ `leanIn` ▶ 1.5 s: lean (don't step) toward an imaginary glass, face ~30 cm away, hands at shoulder height.<br>⭐ `tapGlass` 🔁 2–3 s: knock-knock with the knuckles, head tilt between knocks.<br>`pressGlass` 🔁 3 s: both palms flat on the glass at shoulder height, head tilted, slowly squish a cheek against it.<br>`waveGlass` ▶ 2 s: peek in from your right side, big friendly wave, then step to centre. |
| ![Peek](img/intro-loader-peek.jpg) ![Beside](img/intro-loader-beside.jpg) ![Sit](img/intro-loader-sit.jpg) ![Face](img/intro-loader-face.jpg) **Loader** (4 layouts) | ⭐ `stareTry` 🔁 4–6 s: close, staring into the lens; hand slowly reaches for the screen, hesitates, pulls back, tries again open-palmed. Used in every layout.<br>⭐ `boopFallBack` ▶ 1.5–2 s: head snaps back from a forehead boop, eyes shut, arms fly up, fall backwards onto the bed (sit first, then fall).<br>`sitLogo` 🔁 4 s: sitting on a table edge, legs dangling and swinging, one hand reaching toward you (the "sitting on the logo" layout). |
| ![Hero](img/intro-hero-fall.jpg) ![Wave landing](img/intro-hero-wave.jpg) **Hero: drops from the ceiling** (2 versions) | `flail` 🔁 1–1.5 s: lying on your back, wave arms and legs as if falling.<br>`landSquash` ▶ 1 s: land crouched, bounce up.<br>`pokeLetters` ▶ 1.5 s: curious pokes at something waist high.<br>`slipSplat` ▶ 1.5 s: slip backwards, arms windmilling, end face down on the mat.<br>`rubHead` ▶ 1.5 s + `waveHero` ▶ 1.5 s: sitting after the landing, rub the top of your head ("ow"), then wave at the viewer. |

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

### Section roles

She now does the job in each section and travels between them. Every section has 3 versions per visit. Spec: `docs/superpowers/specs/2026-11-24-mascot-role-design.md`.

| Where it plays | Cards |
|---|---|
| ![Asleep on the turntable](img/polish-dark-gag-musicsleep.jpg) **Between sections** (arrivals and exits, 3 arrival versions) | ⭐ `runSkid` ▶ 1.5 s: run in from your left, skid to a stop, arms out for balance.<br>`dropSquash` ▶ 1 s: drop from a small step, land crouched, bounce up.<br>`rideIn` ▶ 2 s: sitting, leaning as if gliding in on something, hop off.<br>⭐ `walkOff` ▶ 2 s: turn right and walk out of frame, small wave over the shoulder.<br>`outOfBreath` ▶ 2 s: hands on knees, panting, hold up one finger ("wait up").<br>`sleepTurntable` 🔁 4 s: curled up lying on your side, slow breathing.<br>`yawnArrive` ▶ 2.5 s: walk in rubbing an eye, big yawn, stretch. |
| ![Counter](img/polish-dark-shm-0.jpg) ![Ladder](img/polish-dark-shm-1.jpg) ![Cash](img/polish-dark-shm-2.jpg) **Commissions** (3 versions: counter · ladder · cash) | ⭐ `takeTag` ▶ 1.5 s: reach up, unhook something small, bring it to your face.<br>⭐ `readTag` ▶ 2 s: read it held in both hands, nod, place it on a table in front.<br>`ladderDown` ▶ 2.5 s: climb down three steps of a ladder, something held in your teeth.<br>`countCash` 🔁 3 s: counting coins from one hand into the other, lips moving.<br>`slamDrawer` ▶ 1 s: push a drawer shut with both hands, look up at the viewer.<br>`staple` ▶ 1 s: one hard stapler press on a table, proud nod.<br>`dozeCounter` 🔁 4 s: arms crossed on a table, head on them, asleep. |
| ![Hugging](img/polish-dark-rm-0.jpg) ![Inside the dome](img/polish-dark-rm-1.jpg) ![On top](img/polish-dark-rm-2.jpg) **Raffles** (3 versions: hugging · inside the dome · on top) | ⭐ `crank` 🔁 2 s: turn a big crank at hip height with both hands.<br>⭐ `catchCapsule` ▶ 1.5 s: cup both hands, catch a falling ball, look at it.<br>⭐ `openCapsule` ▶ 2 s: twist a ball open, hold the inside up to the viewer.<br>`magnifier` 🔁 3 s: lean in, one eye squinting through a lens, slow scan.<br>`digDome` ▶ 2.5 s: sitting, dig with both hands through a pile, pop up holding one.<br>`kickCrank` 🔁 2 s: sitting high, kick backwards with one heel in rhythm.<br>`rollAway` ▶ 2 s: curl up tight and roll to your right. |
| ![Switchboard](img/polish-dark-lm-0.jpg) ![Paper plane](img/polish-dark-lm-1.jpg) ![Lazy](img/polish-dark-lm-2.jpg) **Links** (3 versions: switchboard · paper plane · lazy) | ⭐ `reachRow` ▶ 1 s: reach to your left at waist height, fingers open.<br>`plugCord` ▶ 1.5 s: sitting, pull a cord up and plug it into a hole in front of you.<br>`paperPlane` ▶ 2.5 s: fold a sheet quickly, throw it up and to the right.<br>`footFlick` ▶ 1.5 s: lying on your belly, kick one foot up to flick something.<br>`cheekyCover` ▶ 1.5 s: hand over half your face, peek out, grin.<br>`blush` ▶ 1.5 s: hands on cheeks, look away, small sway.<br>`holdCup` 🔁 2 s: hold a cup out to the viewer with both hands.<br>`backAlready` ▶ 1.5 s: surprised look toward the viewer, hands on hips.<br>`sitWave` 🔁 3 s: sitting on a ledge, feet swinging, wave goodbye. |
| ![Knock](img/polish-dark-gag-knock.jpg) **Idle knock** (any section, after 9 s idle) | `knockScreen` 🔁 2 s: close-up, leaning to the glass, one fist knocks twice, pause, again; the other hand rests, head tilted to listen. |
| ![Nav swing](img/polish-dark-gag-navhang.jpg) **Nav swing** (once, on entering Collabs) | `hangNav` 🔁 2 s: hanging from the menu bar by both hands, arms straight up, body and legs swaying.<br>`dropFall` ▶ 0.7 s: lets go, arms flung up, legs kicking, falling. |
