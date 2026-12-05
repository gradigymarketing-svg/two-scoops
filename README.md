# 🍦 Two Scoops

A tiny private app for couples. No app store, no build step. It's plain HTML/JS hosted free on GitHub Pages, with a free Firebase database so the two of you stay in sync.

**What's inside**

| Feature | What it does |
|---|---|
| Pairing | One person creates a room and shares a 6-character code or link. The partner joins. Max 2 people per room. |
| 5 games | Would You Rather, Who's More Likely To, Never Have I Ever, How Well Do You Know Me?, Truth or Dare. Answers stay hidden until **both** have answered. |
| Daily Scoop | One photo a day. You can't see your partner's until you post yours (enforced by the database rules, not just the UI). Plus a 6-day memory lane. |
| Chat | Private realtime chat for the two of you, with unread badge. |
| Date Night Wheel | Spin for food, movie, date ideas or ice-cream flavours. Edit the options. Send the result to chat. |
| Together counter | Days together, next month-day, next milestone (day 100, 365 ...), shared hashtag. |
| Thinking of you | One tap sends a 💗 to your partner's screen. |
| App lock | 4-digit PIN on each device. |
| Installable | Works as a home-screen app (PWA) on Android and iPhone. |

## Try it right now (demo mode)

No setup needed. From this folder:

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

While `firebase-config.js` still has the `YOUR_...` placeholders, the app runs in **demo mode**: data stays in your browser. Tap **Invite demo partner (bot)** on the home screen to play with a bot, or open a second tab and join with the code to play as two people.

## Go live with your partner (about 15 minutes)

### 1. Create the Firebase backend (free "Spark" plan, no card)

1. Go to <https://console.firebase.google.com> → **Add project** (name it e.g. `two-scoops`; Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.**
3. **Build → Realtime Database → Create database** → pick the region nearest you → **Start in locked mode**.
4. In Realtime Database → **Rules** tab, paste the contents of `database.rules.json` and **Publish**.
5. **Project settings (gear) → General → Your apps → Web (`</>`)** → register an app → copy the `firebaseConfig` values.
6. Paste them into `firebase-config.js` (`apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`).
   These values are safe to publish. Access is protected by the rules, not by hiding the key.
7. **Authentication → Settings → Authorized domains** → add `YOUR-USERNAME.github.io`.

### 2. Put it on GitHub Pages

```bash
cd two-scoops
git init -b main
git add .
git commit -m "Two Scoops 🍦"
git remote add origin https://github.com/YOUR-USERNAME/two-scoops.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**. Every push to `main` redeploys. Your app will be at `https://YOUR-USERNAME.github.io/two-scoops/`.

> Tip: the repo can be **private** if your GitHub plan allows Pages for private repos; otherwise it's public, but only the code is public, never your chats or photos.

### 3. Install it on both phones

- **Android (Chrome):** menu → *Install app* / *Add to Home screen*.
- **iPhone (Safari):** Share → *Add to Home Screen*.

Open it, one of you taps **Start a room**, shares the code, the other taps **I have a code**. 💗

## How it works

```
index.html            app shell
css/style.css         ice-cream theme
js/app.js             router, lock screen, room lifecycle, badges
js/views/*.js         welcome, home, games, chat, snap, wheel, settings
js/decks.js           all questions, seeded shuffle (both phones see the same order)
js/firebase-adapter.js   real backend (Realtime Database + anonymous auth)
js/demo-adapter.js       offline demo backend + bot (same API)
database.rules.json   security rules (paste into Firebase console)
```

**Data model** (`rooms/{CODE}/…`): `members`, `meta` (start date, hashtag), `chat`, `play` (current game state), `answers/{game_session_idx}/{uid}`, `snaps/{YYYY-MM-DD}/{uid}`, `stats`, `poke`.

**Privacy notes**
- Each device signs in anonymously. Only the two members of a room can read it; a third person can't join. Partner answers and photos are hidden by the **rules** until you've submitted yours.
- Photos are shrunk to ~640px JPEG and stored inside the database (no paid Storage needed).
- Data isn't end-to-end encrypted. The Firebase project owner (you) could technically read it in the console.
- Anonymous accounts live in the browser. If you clear site data or reinstall, that device gets a new identity and can't re-enter a full room. Fix: use *Leave room* on the old device first, or delete the old member in the Firebase console (`rooms/CODE/members`) and rejoin. (A future upgrade could add Google sign-in.)

## Customising

- **Questions:** edit `js/decks.js`. Add lines to any deck, or add your own inside jokes.
- **Colours:** change the CSS variables at the top of `css/style.css`.
- **Wheel options:** edit in the app (saved on that device) or change defaults in `js/decks.js`.
- **Ideas to add next:** love-note jar, shared bucket list, anniversary reminders, 36 questions to fall in love, mood check-in.

## Care + Ours (new)

**Care tab 🌸** – period care for two, built around what research says couples need:
- *My cycle* is **private by default** (`cycle/<uid>` is readable only by its owner). She picks exactly what to share (dates/phase, today's check-in, comfort list) and can stop at any time, which deletes the shared summary (`care/<uid>`).
- Daily check-in: pain, mood, and a "what I need today" picker.
- *Support* view for the partner: phase-aware Care Coach (try / say / skip), her asks for today, comfort list, one-tap sweet nudges, a shared Care Run shopping list, a Period-IQ quiz and conversation starters.
- Cycle phases are estimates from averages. Evidence for strict "cycle syncing" is limited, so her check-in always wins.

**Ours 💌** – love-note jar (sealed until opened), shared bucket list, special dates / anniversaries, deep-talk questions, plus a daily mood check-in on Home.

After pulling these changes, **re-publish `database.rules.json`** in Firebase console → Realtime Database → Rules (new nodes: cycle, care, carerun, bucket, events, nudge, notes, opened, mood).

## Late Night + levels (new)

**Late Night 🌶️** (`#/spicy`, 18+ gate): a heat dial (Flirty / Spicy / Steamy) where each partner secretly picks a limit and games use the *lower* of the two; "Sorbet" stop word and pass-any-card everywhere. Games: Truth or Dare, Spicy Would You Rather, Never Have I Ever, Yes/No/Maybe (private answers, only mutual yes/maybe shown, a No stays hidden), Love Dice, timed Heat Challenges, and a Tonight's Plan builder. Content is playful and sensual, never graphic.

**Levels ⭐** (`#/levels`): shared XP and levels, a both-active streak (one missed day is forgiven), three daily quests with a bonus, and trophies.

New rules nodes to publish: `late`, `heat`, `xp`, `activity`.

_Last updated: Late Night + Levels release._

## Accounts and email list

People sign up with **email + password**. On the sign-up screen there is an *unchecked* box to opt in to reminders, tips and offers. Each account is stored at `users/<uid>` as `{email, marketingOptIn, consentAt, createdAt}`, readable only by its owner (and by you in the Firebase console). Anyone can change the opt-in in **Us → Account**.

One-time setup: Firebase console → Authentication → Sign-in method → enable **Email/Password**. Leave **Anonymous** on for now so people who already used the app can upgrade to an email without losing their room.

Export your list: Realtime Database → `users` → ⋮ → Export JSON, then
`python3 tools/emails-to-csv.py users.json > list.csv` (opted-in only; add `--all` for every account). Import the CSV into Brevo or Mailchimp. Only email people who ticked the box.

Demo mode skips the sign-in screen; add `?auth` to the URL to see it.

## Plus passes (free taste of Plus)

Late Night's **Steamy** level needs Plus. Every couple gets a **free Plus hour a day**, and every 7 days of shared streak earns a **24-hour pass**. A pass belongs to the room, so when one partner starts it both unlock. Passes are stored at `rooms/<room>/pass/<id>`, are write-once, and the rules cap their length. They are written from the app, so they are a soft gate; paid Plus will use a flag only your server can write. No ads yet: opt-in rewarded ads are planned for later (see the monetization plan).

## Subscriptions (Two Scoops Plus)

One couple subscription, paid in INR through Razorpay (UPI AutoPay, cards, netbanking). Prices: ₹99/month, ₹799/year (both with a 7-day first-time trial), ₹199 one-off 3-month pass.

How it fits together: the app opens Razorpay Checkout; Razorpay calls the `razorpayWebhook` function; the function writes `rooms/<room>/pass/paid`; the app already unlocks Plus from `pass/*`. Clients cannot write `pass/paid` (the rules only allow `d-` and `s-` ids), so access cannot be faked from the browser.

Money lands in the bank account you add in the Razorpay Dashboard (Settings, Bank Accounts). No bank or card details are ever stored in this repo or app.

Setup (once):
1. Razorpay: create an account, finish KYC, add your settlement bank account, enable Subscriptions. Start in Test Mode.
2. Run `RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... node tools/create-razorpay-plans.js` on your computer. It prints `PLAN_MONTHLY` and `PLAN_YEARLY`.
3. Copy `functions/env.example` to `functions/.env` and fill in the key id and the two plan ids.
4. Firebase: upgrade the project to the Blaze plan (pay-as-you-go; low volume stays inside the free quota). Then, in the repo folder: `firebase functions:secrets:set RAZORPAY_KEY_SECRET`, `firebase functions:secrets:set RAZORPAY_WEBHOOK_SECRET`, then `firebase deploy --only functions`.
5. Razorpay Dashboard, Webhooks: URL `https://asia-south1-two-scoops-333bd.cloudfunctions.net/razorpayWebhook`, the same webhook secret, events `subscription.authenticated`, `subscription.charged`, `subscription.cancelled`, `subscription.halted`, `subscription.completed`, `payment.captured`.
6. Test with Razorpay test keys, then switch to live keys and set `billingLive: true` in `firebase-config.js`.

Never paste the Razorpay key secret into chat, the repo or the app. Only the key id (public) goes in `functions/.env`.

## Story voices (ElevenLabs)
Stories have three voice choices: Female narrator, Male narrator and Full cast (narrator plus a female and a male character).
Until recordings exist, the app uses the phone's own voices (Full cast uses a woman's and a man's voice from the phone) and
makes rain, fire, water and a music bed live. For studio quality, run on your own computer (add `--dry` first for the cost):
`ELEVENLABS_API_KEY=... node tools/make-voice.mjs --set f,m,cast --female <ID> --male <ID>`
then upload the resulting `audio/` folder to this repo. Any story with `audio/<set>/<story-id>.mp3` uses it automatically.
Never put your API key in the repo or the app.
