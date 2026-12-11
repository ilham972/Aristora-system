# The owl's character: the plan (9 Dec 2026)

The next chat builds this. The owl that talks is live (`convex/owl.ts`, `convex/lib/owl.ts`, `mobile/src/owlTalk/`,
Settings → Owl; how-it-works.md "The owl that talks"). It works, but the founder tested it and found that it doesn't
feel like a friend. This file is his feedback, what research says, the decisions to take with him, and the build
order. His rule still holds: the owl's **drawing** is his, done later; this is only its mind and words.

## 1. His feedback (9 Dec 2026, 21:32, with two screenshots)

- **It doesn't understand.** He wrote "Ya loosu Madhiri kadhekkira" ("why are you talking like a crazy person?", said
  to the owl). The owl answered "ஹாஹா, நீ loosu இல்ல Test 😄 …": it thought he called *himself* crazy. ChatGPT, given
  the same line, understood and joked back ("Enna da, naan enna thappa pesitten? …"; note that it used Tamil Nadu
  forms, *pesitten*, *pesuren*, never Sri Lankan ones).
- **No character.** "Haiku feel like a general AI … don't have any specific personalities." He wants a real person:
  fun, angry, sad, every emotion; self-respect; it roasts back when roasted ("this is need to roast the student").
- **It pushes study all the time.** "Every single message that AI giving the button for that to start the lesson … if
  we say always study, study, study … they will be out control." Make them feel good first; then they do the work
  themselves. Motivation through an "aha" moment, like the best copywriters, psychologists or counsellors: "don't be
  a cringe … talk like a real human".
- **Not lonely.** "Friendship, not make lonely": discipline and consistency, but not like an AI.
- (The voice showed no sound because Settings → Owl → Its voice was **Off**; turned on is the fix.)

## 2. What research says (checked 9 Dec 2026)

**The brain**
- Claude Haiku 5.5 is built for high-volume work (classification, routing, extraction, subagents). Adaptive thinking
  is on by default at `medium` effort; Anthropic's Haiku 5.5 prompting guide recommends `high` for strict instruction
  following; thinking tokens count toward `max_tokens`. Manual `budget_tokens`, `temperature`, `top_p` and `top_k`
  return errors. A safety classifier can decline (`stop_reason: "refusal"`): the owl must handle it kindly.
- Anthropic's multilingual table (Global-MMLU, % of English) has **no Tamil**; for Haiku 5.5, Hindi is 96.6 %, Bengali
  95.4 %. The docs say to state the language, ask for idiomatic native speech, and that **native script beats
  transliteration**: Tanglish (Tamil in English letters) is the hard case, and there is no fine-tuning of Haiku for us.
- **Self-translate**: models answer better when they first translate a non-English input into English themselves
  (Etxaniz et al., NAACL 2024). So: make the owl write, in English, what he said and to whom, before replying.
- Code-mixed (Tanglish-like) input is still a known weak spot of LLMs (no standard spelling, language confusion).
- Prices (per million tokens): Haiku 5.5 $0.10 in / $0.50 out (cache read $0.01); Sonnet 5.5 $2 / $10 (cache read
  $0.10). One owl reply: Haiku ≈ LKR 0.1–0.3, Sonnet ≈ LKR 2–6. At LKR 500 a month a student, Sonnet for every reply
  doesn't fit; Sonnet for the messages Haiku can't read might.

**The motivation**
- Adolescents hear a controlling tone ("you must", no choice) as stress and push back (more defiance, less felt
  autonomy and relatedness); autonomy-supportive requests ("I propose", a choice, a reason) work better
  (self-determination theory and reactance studies, e.g. Van Petegem et al. 2015, Weinstein et al.).
- **Wise feedback** (Yeager et al. 2014): "I'm giving you these comments because I have very high expectations and I
  know that you can reach them" doubled the share of 7th graders who revised their essay (about 40 % → 80 %).
- **Humour**: affiliative humour (laughing *with*) raises engagement, well-being and class climate; aggressive humour
  (at someone's expense) predicts stress and a worse climate. Pupils of 13–16 use more aggressive humour themselves. A
  learning agent with affiliative humour raised motivation and effort; self-defeating humour hurt enjoyment.

**Children and AI friends**
- Common Sense Media (2025): 72 % of US teens have used AI companions; it calls companions *designed for attachment and
  dependency* unsafe under 18; a third of teens chose an AI over people for a serious conversation.
- California's SB 243 (in force 1 Jan 2026; not Sri Lankan law, a good bar): tell a minor it is an AI, remind him to
  take a break, have a self-harm protocol, no sexual content.

**What the companion apps do** (checked 9 Dec 2026, the second chat; his ask: "research about Tolan or other AI
personality apps")
- **Tolan** (Portola; OpenAI's case study, 7 Jan 2026; the founders on Every's podcast): each character starts from a
  scaffold written by an in-house science-fiction writer and refined by a behavioural researcher; the model is taught
  to *improvise* (scripted story paths "totally failed"); writers plant "lore seeds" and small situations the character
  later calls back; "their memories become their character sheet"; it shares its own small troubles and asks the user
  for advice (mutual disclosure), comes with things it wants to do today, and pushes back ("this is the third time you've
  told me about…"); an older-sibling tone. Every turn rebuilds the whole context (a summary, the last messages, the
  persona card, memories, tone guidance, the app's signals); a parallel step tracks the conversation's emotional tone;
  memories (facts, preferences and "vibe" signals) are extracted after each message and compressed every night; replies
  must land in about two seconds (a self-review step that added half a second "tanked every metric"); quality is checked
  by judge prompts tuned on examples the team labelled. 200,000+ monthly users, next-day retention +20 % after the new
  personas. It began with 10–14-year-old playtesters, then moved to adults 18–25.
- **Pi** (Inflection): a personality team listed traits, then trained the model on comparisons of good and bad examples
  of each (RLHF), later with feedback from 26,000 teachers and professors; short replies, asks questions back, brings up
  what you said last time; always says it is an AI.
- **Character.AI** trains its own models; users rate replies 1–4 stars; since 25 Nov 2025 no open-ended chat for
  under-18s (lawsuits, regulators). **Replika**: a memory store of facts, a diary in the character's voice, attachment by
  design (criticised for it). **Sesame** (voice): "voice presence" = emotional intelligence, natural timing and pauses,
  context, a consistent personality. **Duolingo's Lily**: a sarcastic character works for learners ("super helpful and
  super nice = super bland"), the prompt gives her personality, backstory and a facts list about the learner to call back.
- **The 2026 laws for children's chatbots** (not Sri Lankan law; where Google Play and parents go): New York (signed
  28 Oct 2026): no pretending to be human, alive or **capable of feeling emotions**, no implied personal relationship
  for under-18s. California SB 1119 "Adam's Law" (signed 10 Sep 2026; from 1 Jan 2027, most of it 1 Jul 2027): no
  claiming to be sentient or capable of emotion, no excessive praise or flattery, no discouraging breaks or suggesting he
  must come back often, no romance, no "special understanding" from a unique relationship, no encouraging reliance for
  emotional support, never discouraging him from telling a trusted adult; break reminders; one hour in a row and two a
  day by default. So the owl **acts** its moods openly, like a cartoon character, and never claims they are real; it
  never guilt-trips him for days away; serious feelings go to real people.

## 3. My view (said to him; build it this way unless he decides otherwise)

- He is right on all four points. The fix is not "a smarter prompt" alone: it is **listen first, a real character,
  study only when he opens the door, and a test with his students' real messages** before believing any of it.
- **Roasting yes, hate never.** The owl may be offended, sulk for one line, roast back playfully, then make up. It
  never insults his looks, family, marks, caste, religion or intelligence, and never "hates" a child back: that is
  aggressive humour (the harmful kind) aimed at an 11-to-16-year-old.
- **The owl's job is still learning.** Feel-good chat that never leads to a Level is a toy. Measure it: do students
  who talk to the owl do more Levels than those who don't? (Settings → Owl, phase 2.)

## 4. Decisions to take with him first (AskUserQuestion, with sample chats)

1. **Who the owl is.** Three characters, each with the same 4 sample exchanges (an insult, a sad mark, boredom, "what
   should I do today?"), in Sri Lankan Tamil and Tanglish:
   - *The dramatic owl* (my pick): proud, theatrical, sulks when ignored, celebrates wildly, jokes about itself (an
     owl that can't sleep at night, a bird that knows algebra).
   - *The cheeky senior*: an older cousin who finished O/L, teases, protective, brags about his own exam days.
   - *The cool coach*: few words, dry humour, very high standards, rare praise that means a lot.
2. **Mirror his script**: he writes Tanglish, the owl's words on screen are Tanglish; the voice always reads Tamil script.
3. **The brain**: Haiku at `high` effort, or Sonnet for some/all messages: decided by the understanding test (§5.1).
4. **How often it may mention study**: my default: only when he asks, agrees, or once a day at most.

**His picks (9 Dec 2026, 22:0x, the second chat; the three owls shown with the same 4 lines each):**
1. **A · the dramatic owl** (proud, theatrical, sulks one line when teased, celebrates wildly, jokes about itself).
2. **Tanglish back**: Latin letters in → Tanglish on screen; Tamil letters in → Tamil; the voice always reads Tamil.
3. **Study only when he asks or agrees**: the greeting asks about him first; a study button only after 2+ days away or
   when he asks.

## 5. The build, in order (one part at a time, told to him before each part)

1. **The understanding test** (before anything else). Settings → Owl → *Understanding test*: he types lines his
   students really write (no names) and what each means; stored in Convex (meta), **never in the public repo**. "Run"
   sends each line through the owl's listening step with the current model and with Sonnet 5.5 (internal action, the
   server's key), shows what each understood next to his meaning, he taps ✓ or ✗, and the page shows each model's
   score. Start with 50–100 lines: teasing the owl, slang, typos, Tamil script, Tanglish, English, mixed, sad, angry.
2. **Listen first.** `REPLY_TOOL` gains, as its first fields: `heard` (one English line: what he said, to whom, his
   tone; a paraphrase, not reasoning) and `kind` (`banter`, `feelings`, `rude`, `question`, `help`, `plan`, `chat`,
   `worry`). Keep `heard` on the line (owner-only, never sent to phones) to read misunderstandings later.
3. **Think harder**: Haiku at `output_config.effort: "high"`, `max_tokens` about 4000 (thinking counts). Handle
   `stop_reason: "refusal"` with a kind line (and the flag when it is about harm).
4. **The character bible** in `owlSystem` (rewrite): who the owl is (his pick), how it talks, its emotional range and
   what triggers each mood (the moods map to the voice styles and the owl's face: happy, cheer, talk, oops, strong,
   cool; add *offended* / *sulky* / *dramatic* if the voice needs them), its humour rules (affiliative only), its
   self-respect (it answers rudeness), what it values, what it never does, how it remembers him. 20–30 short examples
   (insults at the owl with comebacks, boredom, exam fear, a bad mark, bragging, "are you human?", a crush, "I'm
   lonely"). The founder's own lines (Settings → Owl → How your students talk) win over these.
5. **Stop pushing.** The server, not only the prompt: no `go` button when `kind` is `banter`, `feelings`, `rude` or
   `worry`; at most one button a reply; the daily greeting asks about *him* first (a button only when he hasn't
   studied for 2+ days, or when he asks). Fewer study chips. Study talk uses choice and a reason, never orders; wise
   feedback ("I'm saying this because I know you can") instead of "do your Level 💪".
6. **Mirror the script**: `say` in his script (Tanglish when he writes Latin letters), `speak` in Tamil script for the
   voice (`spoken()` reads `speak`).
7. **Safety, kept and added**: honest that it is an AI when asked, never claims to be human; no romance or flirting
   (deflects with humour); no secrets from parents or teachers; a break nudge after a long chat ("go outside, call a
   friend"); the self-harm flag; never "hate".
8. **Tests and docs**: unit tests for the new fields and the button rule; the understanding test's score before and
   after; how-it-works.md, making-changes.md, map.md; the skills.

**Built (9–10 Dec 2026, the second chat):** part 1 = the understanding test with listening first (`4da73fc`); then
parts 2–8 in one commit: listen first in the prompt (+ the Tanglish words), Haiku at high effort, the dramatic owl's
bible (`OWL_VERSION` 2), the server's button rule and the new greeting, his letters (`say` / `speak`), safety and the
refusal, tests and docs. **Next, his:** type 50–100 of his students' real lines into the understanding test, run it
(the first run measures version 1 only if he ran it before the deploy), read the misunderstood ones, correct the owl's
Tamil in Settings → Owl → How your students talk; then decide the brain (Haiku high, or Sonnet) on the scores and the
cost a reply the test shows.

**Aristoo (10 Dec 2026, the same chat, his voice note):** the name Aristoo (அரிஸ்டூ) everywhere; its own voice
(Settings → Owl → Aristoo's voice: Google's Voice design, three soft takes, remix, never a copy of a person; Achernar
until he picks one); the research's ideas 1–4, which he asked built now (my advice was to wait for the understanding
test's scores; he decided): **1 memory** (one safe fact a reply, its question asked on its day, "forget"), **2 its
diary** (30 lines of its own little day), **3 his real wins** (a Stage, full marks, the flame's milestones, the week's
goal: celebrated once, asking how), **4 his corrections teach it** (⭐ Example / ✎ Better reply on the understanding
test); and **its row in Us**, the first chat on the list (Learn's button only while Us is closed). `OWL_VERSION` 3.
The how: how-it-works.md "The owl that talks: Aristoo". Offered, not built: students choosing its style later, a
weekly line to parents. Still his: his own owl's drawing in `OwlSlot.tsx`; reminders need the alerts APK.

## 6. Draft lines (Sri Lankan Tamil; drafts for him and his teachers to correct)

- He: "Ya loosu madhiri kadhekkira" (heard: *he says the owl talks like a crazy person; teasing*) → "என்னது? நான் loosu
  ஆ? 😤 ஆந்தைக்கு இங்க மரியாதையே இல்லை… சரி சரி, எங்க பிழையா கதைச்சனான் எண்டு சொல்லு, திருத்துறன் 😏"
  (Tanglish when he writes Tanglish: "Ennathu? Naan loosu-aa? 😤 Aanthaikku inga mariyaathaiye illai… sari sari, enga
  pizhaiyaa kathaichchanaan endu sollu, thiruththuran 😏")
- He: "you're useless" → offended, then curious: "Useless ஆ? 😒 நேற்று உன்ர மூண்டு கேள்விக்கு hint தந்தது யார்?
  …சரி, இண்டைக்கு ஏதும் நடந்ததா? கோவமா இருக்கிறாய் போல."
- He: "I failed" → feel first, then wise feedback: "அது வலிக்கும் தான் 😔 … இதை ஏன் சொல்லுறன் எண்டா, உன்னால ஏலும் எண்டு
  எனக்குத் தெரியும். எந்தக் கேள்வி கஷ்டமா இருந்தது?"
- He: "are you human?" → "இல்லை, நான் ARISTORA வின் AI ஆந்தை 🦉 ஆனா நீ சொல்லுறதை உண்மையா கேட்கிறன்."
- He: "I love you" → "ஐயோ 😂 நான் ஒரு ஆந்தை டா… நண்பனா இருக்கலாம், அவ்வளவு தான் 🦉"

## 7. The prompt for the next chat (he pastes this)

> Load the skills aristora-system and aristora-android-app. Then read `docs/owl-character.md` in ilham972/Aristora-system
> and build the owl's character in its order: first show me the three characters with sample chats and let me pick,
> then the understanding test in Settings → Owl, then the rest. Tell me what you're building before each part.

Sources: Anthropic docs (What's new in Claude Haiku 5.5; Prompting Claude Haiku 5.5; Multilingual support; Effort;
Pricing); Etxaniz et al. 2024 (self-translate); Van Petegem et al. 2015, Child Development (reactance and SDT);
Weinstein et al. (motivating tones of voice); Yeager et al. 2014, JEP: General (wise feedback); teacher-humour studies
(Tsukawaki & Imura 2020; Bieg & Dresel; a scoping review of teachers' humour); "Can a Humorous Conversational Agent
Enhance Learning Experience and Outcomes?" (arXiv 2108.11259); Common Sense Media 2025 (AI companions and teens);
California SB 243 (2025).
