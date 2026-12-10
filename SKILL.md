---
name: what-if
description: Makes a long-form "What if ...?" YouTube explainer video (16:9, 1920x1080, 30 fps, MP4 + AAC + .srt) of any length from a story idea - clean stick people with black round heads and big white eyes over blurred illustrated backgrounds (hospital, library, classroom, living room, space ...), a voice-over, word-by-word captions with a green highlighted word, animated counters, timers, charts and title cards, sound effects and music, all rendered locally on Windows. The video lands on the length the user asks for. Use when the user runs /what-if or asks for a "what if" video, a long-form stick-figure / stickman explainer, or a hypothetical-scenario video for YouTube.
---

# /what-if

```
idea ─► research ─► script.txt ─► story.json ─► voice ─► fit length ─► review ─► render ─► mix ─► MP4 + .srt ─► QC
                    you write      wis board    wis voice  wis fit      wis review  wis render wis mix wis final   wis qc
```
The studio is this skill's folder (the repo root). Everything runs through `wis.cmd` (Windows, PowerShell or Git Bash):
`.\wis.cmd <command> <project>` where a project is a folder in `projects/`. Finished videos go to `output/<project>.mp4`.
First use on a machine: `powershell -ExecutionPolicy Bypass -File install.ps1`, then `.\wis.cmd doctor` must say all good.

The user gives a story idea and, optionally, a length ("10 minutes"). Default length: **8 minutes**. Do the whole
job without stopping for approval unless the idea is unclear; show the script to the user only when they asked to see it first.

## Style (match it every time)
- Second person: "What if **you** ...?" The viewer is the main character, `you`, in a blue hoodie, in nearly every shot.
- Simple, clean, a little funny. Real numbers (sourced), concrete images, one idea per sentence, short sentences.
- Black round heads, big white eyes, simple coloured bodies; backgrounds are detailed but **blurred** so people pop.
- Captions: Poppins Bold white, 1-4 words at a time, popping in word by word, **one green word** per caption.
- Film look (automatic): depth of field (far and near things blurred), soft bloom, fine grain, a `CHAPTER n` pill top
  left, a name tag over dialogue captions, seats under everyone sitting, people (`extras=`) in public places.
- Numbers get overlays: counters counting up ("BOOKS READ 33,582" in yellow), timers, bars, charts, big words.

## Steps
1. **Idea → angle.** Turn the idea into a "What if ...?" title and a story arc that escalates:
   *hook* (the premise in one line + the most surprising number + the catch, under 30 s) → *first day / first steps* → *it gets harder*
   (body, money, people, science) → *the twist or limit* (why it fails or what it really costs) → *the ending*
   (an answer, a lesson or a funny final image). Split it into 4-8 `## Chapters` (each gets a title card).
2. **Research.** Look up the real numbers, facts and studies (WebSearch). Use round, defensible figures and say
   "about", "around", "studies suggest" where it's uncertain. Never invent statistics, quotes or studies.
3. **Length.** Words needed ≈ `minutes × 150` (the voice speaks ~2.7 words/s; shots add pauses). `wis board` prints the
   rough target for the header's `minutes:`. The length is a guide, not a goal: the story decides, and 8:37 or
   9:12 is fine. Do not pad or slow the voice to hit a round number. Use `wis timeline <slug>` (natural speed and pauses)
   instead of `wis fit`; use `wis fit` only when the user asks for an exact length.
4. **Script** → `projects/<slug>/script.txt` (format below). A new shot every 1-2 sentences (≈ every 4-8 s), so an
   8-minute video has ~80-110 shots. A new idea gets a new setup: change the place, action, camera or overlay.
   Put a visual on every number (counter, timer, big, chart, bar, compare). Mark the one word per sentence that
   matters with `*stars*` - it becomes the green caption word.
   Write numbers as digits ("89,000", "130 million", "3.5%", "$5", "1964", "21st"): captions show the digits and
   the voice gets them spelled out (eighty-nine thousand), so it never reads them digit by digit.
5. **Build:**
   ```
   .\wis.cmd board <slug>      # script -> story.json; fix every error it prints
   .\wis.cmd voice <slug>      # Chatterbox voice + Parakeet word timings (cached per line; misheard lines are re-made)
   .\wis.cmd timeline <slug>   # natural length (default). `wis fit <slug>` only for an exact length the user asked for
   .\wis.cmd validate <slug>
   .\wis.cmd review <slug>     # contact sheet of every ~8th shot -> LOOK at it (Read the jpg) before the full render
   .\wis.cmd render <slug>     # ~150 fps with NVENC; only changed shots re-render
   .\wis.cmd mix <slug>; .\wis.cmd final <slug>; .\wis.cmd qc <slug>
   ```
   Or `.\wis.cmd build <slug>` for all of it in one go (still look at the review sheet).
   If `fit` says the script is too short/long, add or cut sentences, then `board`, `voice`, `fit` again.
   After editing the script, `board` keeps the speed and pauses `fit` chose.
6. **Check.** Read `projects/<slug>/build/contact_sheet.jpg` and a few frames (`wis stills <slug> s012@50%,s040@30%`).
   Look for: people hidden behind overlays or captions, two people on top of each other, props floating, an overlay
   cut off at the edge, the same setup three times in a row. Fix in the script and re-run `board` → `render`
   (unchanged shots are cached).
7. **Deliver** `output/<slug>.mp4` + `output/<slug>.srt` with the length, and offer a title, description and thumbnail idea.

## script.txt format
```
title: What If You Read Every Book Ever Written?
minutes: 8
voice: am_michael          # narrator: leave as is (= Chatterbox's own voice), or a recording to copy: voice: me.wav
music: curious             # curious | playful | wonder | dark | off | path/to/file.mp3
theme: prison              # optional: cards and overlays in the video's own style (see Themes)
cast: you = hoodie #3b82f6 | mom = dress #e5577a hair=long | doc = scrubs hat=surgical acc=stethoscope af_sarah

## The Plan                                  <- chapter: title card on the next shot + a fade
                                             (`## Stay put | PATH A` replaces the "Chapter N" tag)
@ library | you read happy | book_stack .74 n=6 @every | counter "BOOKS READ" 0>33582 @every | medium push
What if you decided to read *every* book ever written?
Every novel, every textbook, every cookbook.
@ kitchen | mom talk worried | you read tired | two_shot
mom: "Sweetie, have you eaten today?"
you: "Just one more chapter."
```
Header keys: `title minutes voice speed music theme cast dialogue_voice captions(on/off) blur watermark`.
**Cast**: `name = outfit #colour [#pants] hat hair acc… glasses voice`. `you` exists even if not in the cast.
**Voice:** the narrator is **Chatterbox** (local, free, on the GPU) in its default voice. Characters with a Kokoro voice in
the cast (`mom = dress af_sarah`) get Chatterbox copying that Kokoro voice, so each character sounds different.
`voice: path/to/clip.wav` (10-20 s of clean speech, a voice you have the rights to) makes the narrator copy that voice.
Every line is checked with the speech recogniser and re-made (up to 3 takes) if a word came out wrong.
Chatterbox has no speed setting: `wis fit` time-stretches the takes (pitch kept) without re-generating them.
Fallback: without Chatterbox installed (or `wis voice <slug> --engine kokoro`) the Kokoro voices are used.
Lines under an `@` line are narration; `name: "text"` is dialogue in that character's voice (the speaker talks).

**`@` shot line** — parts split by `|`, each recognised by its first word:
| part | syntax | examples |
|---|---|---|
| location (first) | `place [day/night/evening] [lighting] [key=val] ["board text"]` | `@ classroom text="1,000 WORDS / MIN"`, `@ void col=#2b2f45`, `@ restaurant extras=6` (background people), `@ park dof=8` |
| actor | `name action [expression] [x 0-1] [left/right] [outfit] [hat] [held prop] [#col] [y=] [scale=] [hold=]` + timed `action@word`, `expr@word`, `walk>.8@word` | `you shocked@million`, `doc explain worried 0.7`, `you float 0.35 y=0.72 outfit=astronaut hat=helmet` |
| prop | `type [x] [z=] [y=] [scale=] [@word] [pop/drop/grow/float/spin] [count=1>200] [n=]` | `couch .45`, `money_pile .78 @million drop`, `book_stack .7 count=1>40` |
| overlay | `type "text" ["sub"] [0>N] [@word] [pos=] [key=val]` | `counter "BOOKS READ" 0>33582 @every`, `big "89,000 YEARS" "non-stop"`, `timer 0>780000000 h "READING TIME"`, `bar "EYE HEALTH" 100>15`, `chart 1,2,3,5,8 "BOOKS LEFT"`, `compare "YOU" "250 wpm" "SPEED READER" "1,000 wpm"`, `icon cross prof @fast`, `list "No phone" "No games"`, `date "DAY 1"`, `label "you" you`, `quote "..." "Author"`, `notify "+$100" "Lily hates you" app=BANK n=2` (a phone push notification sliding in at the top; `n` stacks them, `icol=#e0453a` = red icon, `icon=♥`), `choice "Stay" "1:02" "Walk" "5:40" n=1`, `ending "Rescued on day 4" kind=good n=3 of=7 back=2:14` |
| inset | `inset device [left/right] [place= who=name:action:expr+…] ["text"…]` devices: `phone tablet laptop tv card half`, plus `chat`, `browser` | `inset phone place=kitchen who=mom:talk:happy "Mom"` (live video call), `inset tv place=tv_studio who=host:talk "BREAKING NEWS"`, `inset half left place=kitchen who=mom:phone "MOM"` + `inset half right …` (split screen, on `@ void`), `inset chat "Friend" "them: where are you??" "me: home"`, `inset browser "how to fix wifi" error="No results"`, `inset card "FACT" "6 billion people / online"` |
| fx | `type [target] [@word]` | `sparkles you`, `confetti @won`, `shake @boom`, `sweat you` |
| sound | `sfx name [@word]` | `sfx cash @money`, `sfx record_scratch @but` |
| camera | `shot [move] [on=name or a+b] [@word]` (several = keys over time) | `medium push`, `close you push`, `wide @but`, `medium on=doc` |
| transition | one word | `whip`, `fade`, `dissolve`, `zoom`, `flash`, `slide`, `cut` |

`@word` times something on a spoken word of that shot (`@every`, `@million#2` for the 2nd one, `@50%`, `@1.5` s).
Counters: `short=true` prints 130M instead of 130,000,000.
**Interactive stories** ("choose your path"): `choice "A" "time" "B" "time" [n=] [title=] [keep=false]` shows two
options with the video time to skip to and a countdown bar (best over two `inset half` screens on `@ void`); option A
says KEEP WATCHING unless `keep=false`. `ending "text" kind=best|good|okay|bad n= of= back=m:ss [backText=]` ends a
branch with THE END, "ENDING n OF m" and a jump-back button. Start each branch with `## Title | PATH A`. Overlay positions: `top top_left top_right center left right bottom`.
Layout is automatic when you give no x: 1 person centre (left if a side overlay is up), 2 people facing each other,
props on the free side, beds under lying people (a `leaf_bed` in the wild), sitters on a seat (or on the ground in the wild), a desk in front of the person sitting at it, camera varied shot to shot.

## Catalog (`.\wis.cmd catalog` prints the live list)
- **Locations (57):** void, studio, bedroom, living_room, kitchen, office, classroom, library, hospital, lab, street, city, suburb, park, forest, beach, desert, mountain, snow, space, mars, underwater, gym, restaurant, supermarket, courtroom, prison, stage, tv_studio, bank, airplane (looking down the aisle: rows of seats, bins, seated passengers from `extras=`; `view=side` = side view with windows), car, bathroom, farm, hallway, volcano, cave, jungle, river, crash_site, hut, canopy, hilltop, yard, cellblock (`open=1` slides the bars aside), prison_gate (`text="BLACKRIDGE
PENITENTIARY"` = the sign), club (neon night club, `text=` = the neon sign), ship_deck (promenade deck, railing, lifeboats overhead), cabin (portholes), bridge (`alarm=1` = red light), atrium (grand hall, chandelier), engine_room (`alarm=1`), ship_corridor (cabin doors, handrail), cockpit (jet cockpit, `code=7500` shows a code on the radio, `alarm=1`), airport (night tarmac with a parked jet, `police=1` = police cars with flashing lights, `stairs=1` = airstairs at the door), ocean (open sea from a lifeboat; the ship far away listing `list=` degrees, `ship=0` hides it), map. Any shot: `tilt=6` leans and sways the whole frame like a listing ship (keep it under ~14). `void col=#hex` = plain gradient for number/graph shots.
- **Actions (80):** idle stand talk explain point point_up present wave think scratch_head shrug cheer celebrate clap shocked surprised panic facepalm sad cry angry scared cower sick cough tired yawn stretch look gather scoop pour light search count hands_hips proud arms_crossed pray hug walk run jump dance exercise lift nod shake_head fall faint dizzy float swim sit sit_talk sit_think sit_sad sit_type type sit_read sit_phone sit_eat drive lie sleep lie_sick read phone call eat drink write hold hold_up give carry push throw shoot sneak
- **Expressions (36):** neutral calm happy smile excited laughing proud love starry sad cry worried nervous angry furious determined shocked surprised scared terrified sleepy tired bored sleeping thinking confused suspicious smug sick pain disgusted dizzy dead relieved embarrassed crazy
- **Outfits:** tshirt hoodie sweater jacket scrubs labcoat suit shirt dress gown pajamas uniform astronaut chef vest tank jumpsuit robe apron none · **Hats:** cap beanie hardhat chef surgical crown party tophat cowboy grad police helmet headphones glasses sunglasses bow halo wizard viking · **Hair:** long pigtails bun ponytail spiky curly afro mohawk bald · **Acc:** stethoscope tie badge nametag backpack medal scarf necklace cape
- **Props (79):** bed hospital_bed desk table chair office_chair couch bench stool tv laptop computer book_stack bookshelf money_pile money_bag gold_bars coin box door plant lamp fridge car bike tree house rocket sign whiteboard podium trophy cake food_table iv_stand heart_monitor clock calendar globe microphone dog cat ball gift suitcase trash_can toilet battery bulb skull heart cloud crowd log plane_seat leaf_bed campfire(smoke=) caiman canoe(motor) eyes jaguar berries smoke sticks plane lighter(on) candy_bag tarp glasses shoe bugs spider frog fuel_can arm stingray footprints bunk lifeboat(`front=true`, people sit inside; `text=`)
- **Held (38):** book phone cup burger pizza apple pen sign briefcase money cash_fan coin pill pills syringe flashlight umbrella flower trophy gift key map barbell box bag ball microphone camera sword torch letter newspaper controller bottle knife_fork sticks fuel lighter
- **FX:** shake punch flash confetti money_rain rain snow sparkles hearts zzz sweat question exclaim idea anger puff speedlines glow flood(`level=` 0-1 of the frame, `rise=` seconds: water rising over the bottom of the frame)
- **Overlays:** counter big title chapter label date timer bar list compare chart icon cross_out flash_text quote choice ending notify subscribe · **Icons:** check cross question exclaim heart money skull warning idea zzz arrow_up arrow_down fire clock globe brain battery_low star trophy
- **Shots:** wide establishing full medium medium_close close closeup ecu group two_shot · **Moves:** still drift push pull zoom_in pan_left pan_right tilt_up tilt_down shake · **Lighting:** day night evening warm cold dark dream flashback danger toxic
- **Sounds:** applause bell boing cash clock crowd_cheer crowd_gasp ding door drumroll fanfare glass heartbeat impact monitor_beep phone_ring plane pop punch rain record_scratch riser scribble slide sparkle sting swish thud tick ticks traffic waves whip whoosh … Most sounds are added automatically (transitions, counters, fx, props, ambience per location).

## Themes (cards always fit the video)
Every video's cards and overlays match its world, not a generic look. Set `theme:` in the header when one fits,
and when none fits, build a new one in `engine/overlays.js` + `engine/screens.js` + `THEMES` in `engine/compositor.js`
before writing the script (then `wis review` the cards).
- **prison** (crime, jail, heists, escapes): orange accent, Anton stencil type. Title = riveted steel slab with hazard
  tape, padlock, bars dropping and a searchlight; `kicker=` becomes a red rubber stamp. Chapter cards the same.
  `date` = steel plate, `label` = inmate tag, `list` = numbered orange squares, `compare` = steel plates with VS,
  `quote` = torn page taped to the wall (top of frame), `inset card` = manila case file with a stamped heading, HUD = steel pill.
  Prison places: `prison` (cell), `cellblock`, `yard`, `prison_gate`, `courtroom`; lying in a cell uses a `bunk`.
- **neon** (social comedies, powers, money, romance - the trending "what if" look): dark glass panels with glowing
  pink tubes, yellow numbers with a pink glow, Poppins. Title = a neon panel that flickers on with a yellow tag (`kicker=`);
  `label` = pink pill, `date` = glass with a neon edge, `list` = neon number rings, `compare` = cyan vs pink glass plates,
  `quote` = neon speech bubble (top of frame), `inset card` = glass with a pink edge, HUD = neon pill. Pair it with
  `you = hoodie #f5b700` (yellow hoodie) and the `club` location.
- **ship** (sea, cruise, shipwreck, navy, pirates): navy deck plates with white rims and orange accents, Anton.
  Title = a navy plate bobbing on waves under a spinning life ring, orange tag (`kicker=`); `inset card` = navy header
  with an orange stripe; HUD = navy plate with a red-and-white life-ring stripe; numbers orange. Pair it with the ship
  locations below, `tilt=` for a listing ship and `flood` for rising water.
- No theme = the default clean look.

## Directing tips
**Scene logic (the viewer must never be confused):**
- Everyone the sentence talks about is visible: in the shot, in an `inset`, or in a `half` split screen. "You and your
  mom" = both on screen. Never narrate about a person who is not shown.
- People in different places are never side by side in one room. A call, a text or a video chat = the caller in
  their place + `inset phone place=<their place> who=<them>` (or `chat`); two places at once = two `inset half` on `@ void`.
- Screens are content: show what's on the phone, laptop or TV with an inset (a call, a chat, a search, the news),
  not just a person holding a device. Facts get an `inset card` or a counter, not just narration.
- Public places (restaurant, street, park, supermarket, office, classroom, city) get `extras=4..8`.
- Sitting fits the place. Indoors and in town, every sitter gets a chair/stool/bench/office chair under them and
  typists a desk + laptop. In wild and nature places (`jungle river hut cave crash_site canopy hilltop forest beach
  desert mountain snow volcano mars`) people sit **on the ground** (knees up, no seat): a survival story has no chairs.
  Lying people there get a `leaf_bed`. A seat prop placed next to the sitter (`log .4`, `plane_seat .5`) is always used.
  Override per shot with `sit=ground` / `sit=seat` on the location (`@ beach sit=seat` = bench), per person with
  `seat=ground`, `seat=log`, `seat=couch` …, or `seat=false` for nothing at all.
- Vary the frame every shot: wide → medium → close-up → insert (screen inset) → number shot.
- Hook (first 10 s): the premise + the wildest number on screen, camera pushing in. No title card before it.
- **Hook = gain + catch + open question, all inside 30 s.** Say the reward AND its hidden price (or the danger) up
  front, then end on a question the viewer needs answered ("And by week 4, you'll have to choose."). The viewer may know
  the catch before `you` does: that tension holds them. Never save the catch for a later chapter.
  (Real numbers: a video that opened on a cosy morning and explained its catch at 7:00 held viewers 50 s on average; one
  that opened on tension and a mystery held them 4:43.)
- **Open on tension, not routine.** First shot = the moment things change, not a normal morning before it.
- **Chapter 1 escalates every shot.** No lists of similar small gags (bus, office, printer...): one example, then a
  bigger one, then the first big turn. Cut anything that repeats a beat the viewer already got.
- **No flashback after the hook.** Chapter 1 goes on from the hook's moment, never "15 minutes earlier, everything
  was perfect". Give the backstory in a clause while the crisis runs ("you were at dinner with your mom when..."). A
  cruise-ship video jumped back to a calm dinner at 0:31; the crisis restarted at ~1:45 and the average view was 1:53.
- **Ask the viewer one real question around 3:00.** At the first hard choice, let `you` (or the narrator) ask "What
  would you do: ...?" with two options on screen (`compare` or `list`), and repeat that question in the pinned comment.
  Videos with no comments get no social proof; a choice to argue about gets the first ones.
- `wis board` warns when the part before the first `##` chapter runs over ~35 s, and when chapter 1 jumps back in time ("earlier", "everything was perfect", a clock time before the hook's).
- Show, don't decorate: the action on screen is what the sentence says (eats → `eat`, can't sleep → `lie` + `zzz`).
- Alternate: person shot → number shot (`void` + counter/big/chart) → two-person scene → back.
- Two people talking: `two_shot`; one explaining: `medium on=doc`; reveals: `close you push` + `shocked@word`.
- Survival beats: `jungle`/`river`/`crash_site` + `gather` (sticks), `scoop` (water), `pour` (fuel), `light` + `campfire smoke`.
- Body/health beats: `hospital` + `doc`; science: `lab` + `prof`; money: `bank` + `money_pile`; the future: `space`/`city night`.
- End on an answer and a warm image (`living_room evening`, sitting together, `happy`).
- **Last shot = like and subscribe.** After the question for the comments, one more shot on `void` with `subscribe @like`
  (a thumbs-up and a SUBSCRIBE button with a bell, clicked by a cursor) and one line asking to like and subscribe -
  best with a joke from the story's own premise ("And if you hated it... that's 100 dollars for me."). Person at x ≈ .11.

## Files
`engine/` canvas engine (stick people, actions, props, backdrops, overlays, camera, captions) · `tools/wis.py` CLI ·
`tools/board.py` script parser · `tools/tts.py` voice · `tools/mix.py` sound · `config.json` defaults (optional) ·
`examples/read-every-book.txt` a complete 2-minute script · voice models + Python live in `%USERPROFILE%\.what-if-studio`
(or a Football Cartoon Studio install in `%USERPROFILE%\.football-studio` is reused).
