# MathCloud Tutorial — WASSCE Self-Tutoring Platform

A UCAT-style diagnostics & practice platform built for WASSCE prep, on
**Firebase Realtime Database only — no Firebase Authentication anywhere**,
including for admin. Both student and admin login are RTDB-based, so an
Auth-service outage can never lock you out of the console. See §7 for how
admin login stays reasonably secure without a real auth server, and what
it genuinely can't protect against.

## Files
```
index.html         Landing page + Student login only (no admin link — see §5)
admin-login.html    Unlisted admin sign-in page (not linked from index.html)
setup.html          One-time page to create your admin account (RTDB-based); shows the
                     existing admin instead of re-running once setup is done
student.html        Student portal: dashboard, diagnostics, practice/tests, results, explanations, subscription, profile
admin.html          Admin console: students, subjects & topics, question bank, subscriptions, devices, results
offline.html        Shown when the device has no internet connection
database.rules.json Realtime Database security rules — paste into Firebase Console → Realtime Database → Rules, then delete this file from the deployed project
seed-data/           Per-subject JSON files consumed by seed-wassce-curriculum.html
seed-wassce-curriculum.html  Run once per subject to push branded topic notes + questions in; delete when fully done
assets/
  style.css                                Shared dark/amber design system
  app.js                                   Shared JS: modals, hashing, device lock, greeting, TTS, subscription helpers, admin session
  firebase-config.js                       ⚠️ put your real Firebase project keys here
  mathcloud-question-upload-template.xlsx  Sample Excel template (also downloadable from the admin console)
  logo.png             ← add your logo here (used in the topbar/login badge)
  Marshall.png          ← add your photo here (used as the small profile avatar)
```

## 1. Connect Firebase
1. Create a Firebase project → enable **Realtime Database** (NOT Cloud Firestore).
2. You do **not** need to enable Authentication at all — this build never calls it.
3. Copy your web app config into `assets/firebase-config.js`.
4. Paste the contents of `database.rules.json` into Realtime Database → Rules → publish.

## 2. First run
1. Deploy the folder to Vercel (static site, no build step).
2. Visit `/setup.html` once to create your admin account (marshall12340@gmail.com
   + a password you choose — make it long and random, see §7). The database
   rule only allows this bootstrap write while no admin exists yet; reloading
   the page afterwards shows your existing admin instead of a form.
3. Bookmark `/admin-login.html` — this is your private admin sign-in URL.
   It is never linked from the public site.
4. **Subscriptions** tab → add at least one plan (e.g. "1 Month" / 1 month /
   ₦5,000) before students try to subscribe — the pay flow needs a plan to exist.
5. **Subjects & Topics** → either click **"Import standard WASSCE subject
   list"** to seed ~13 subjects with a general topic breakdown, or add your
   own. Either way, verify topic names against the current official WAEC
   syllabus before relying on them.
6. **Question Bank** → add questions one at a time, or download the sample
   `.xlsx` template and bulk-upload (Subject/Topic names in the sheet must
   match exactly what's in step 5).
7. **Students** → create accounts (name, email, password, assigned subjects).
   Share login details with them. New students have no subscription until
   you approve a payment or grant one manually.

## 3. How the one-device lock works
- On first login, the student's browser generates a random device ID
  (`localStorage`) and it's written to `students/{id}/deviceId`.
- Every later login compares the current browser's device ID against the
  stored one. A mismatch shows a modal explaining the account is locked to
  another device, with **Email** and **WhatsApp** buttons to contact you.
- Admin → Students (or Devices tab) → **Unlock** clears `deviceId`.
- Clearing browser storage / private browsing resets a device's ID, so this
  is a practical deterrent, not an unbreakable lock — there's no way around
  that without native app-level device attestation.

## 4. Subscriptions & payment
- Students see a live countdown on their dashboard and a **Subscription** tab.
- When a subscription expires, **Diagnostics, Practice/Tests and Topic
  Explanations** are replaced with a paywall card. Results and Profile stay visible.
- Payment is manual, since there's no payment gateway wired in: student picks
  a plan → sees your **Opay** details (9129225442, Marshall Jacob) → taps
  "I've paid," which opens WhatsApp with a prefilled message and logs a
  pending `subscriptionRequests` entry.
- Admin → **Subscriptions**: approve/reject pending requests after checking
  the WhatsApp receipt (approving stacks the new duration on top of any
  remaining time), grant/extend any student's plan manually (e.g. cash
  payments), and manage plan pricing/discount tiers.

## 5. Curriculum, notes, math & read-aloud
- Topic notes are edited with a **rich text editor** (Quill) — bold/italic,
  lists, links, images. Type LaTeX as `$x^2$` (inline) or `$$...$$` (display)
  and it renders as real math/science notation via **MathJax** everywhere
  notes or questions are shown to students.
- Every question and topic note has a **🔊 Read aloud** button using the
  browser's built-in text-to-speech (Web Speech API). Voice quality depends
  on the student's device/browser — there's no paid "natural voice" API wired in.
- Question bank: admin can **add, edit and delete** questions individually,
  plus bulk-import via the Excel template.

## 6. Realtime Database schema
```
adminUids/{uid}: true                          // set once by setup.html, then locked
admins/{uid}            { name, email, createdAt }
students/{id}            { name, email, passwordHash, status,
                           assignedSubjects:{subjectId:true},
                           assignedTopics:{subjectId:{topicId:true}},   // optional topic-level restriction
                           subscription:{status,plan,startAt,endAt},
                           deviceId, deviceInfo:{name,ua,platform,lastSeen}, lastLogin, createdAt }
subjects/{id}             { name, topics:{topicId:{name, explanation /* HTML from rich text editor */}} }
questions/{subjectId}/{topicId}/{questionId}
                           { question, optionA, optionB, optionC, optionD,
                             correct: "A"|"B"|"C"|"D", explanation, difficulty, createdAt }
results/{studentId}/{attemptId}
                           { type: "diagnostic"|"practice", subjectId, topicId, score, total,
                             scorePct, startedAt, finishedAt, breakdown, answers[] }
settings/plans/{planId}   { label, months, price }
subscriptionRequests/{id} { studentId, studentName, planId, planLabel, amount, submittedAt, status, reviewedAt }
```

## 7. ⚠️ Security note (read this — the model changed)
- **How admin login works without any auth server:** on login, the browser
  hashes the typed password and sends *that hash* to the database. A rule
  compares it against the real stored hash and only creates a session token
  if they match — critically, `admins/{id}` and `adminSessions/{id}` are
  both `.read:false`, so **no client, not even a legitimate one, can ever
  read the real password hash out of the database.** That's a real
  improvement over the student login pattern below.
- **Every admin write must carry `_writerId`/`_writerToken`** (handled for
  you by the `mcAdmin` helper in `app.js`) which the database checks against
  the live session before allowing the write — this is the actual security
  boundary, not just a client-side check.
- **What this genuinely can't do:** rate-limit or lock out repeated login
  guesses. Firebase Auth does that automatically; raw RTDB rules can't count
  attempts across requests. Your admin password's length/randomness is the
  only thing standing between an attacker and unlimited guesses — see §2.
- **Student password hashes are still world-readable to anyone who queries
  by email**, unchanged from before — the client verifies student logins by
  comparing hashes locally, and there's no server to do that check privately.
  Admin avoids this specific issue (see above); students still have it, as
  an accepted trade-off of keeping student login zero-friction.
- The Firebase **apiKey is not a secret** — it's fine that it's visible in
  `firebase-config.js`. It only identifies which Firebase project to talk
  to; it grants no access on its own.
- If you ever need to reset a forgotten admin password: there is no
  self-service reset (no server to email a reset link from). Delete
  `admins`, `settings/adminInfo` and `settings/adminIndex` in the Firebase
  console, then run `/setup.html` again.

## 8. What still needs you
- Real WASSCE-aligned questions — the platform ships with 3 example rows in
  the Excel template only; everything else you upload.
- `assets/logo.png` and `assets/Marshall.png` (not included — the UI
  gracefully falls back to an "MC" badge / hides the avatar until you add them).
- Firebase project keys in `assets/firebase-config.js`.
- Cross-check the imported WASSCE topic list against the current official
  WAEC syllabus — it's a general-knowledge approximation, not a live download.
- At least one subscription plan, created before students try to pay.


## Production hardening added in this revision

### 1. Realtime Database-only login
This build still does not use Firebase Authentication. Admin and student passwords are verified by Realtime Database rules rather than being compared against a browser-readable password hash.

Student password hashes are stored under:
`studentCredentials/{studentId}`

Student public profiles no longer need to contain `passwordHash`.

### 2. Important browser security limitation
A Firebase Web API key is not a secret and does not need to be hidden. Do not put service-account keys, database secrets or private credentials in `firebase-config.js`.

Also, Realtime Database rules cannot inspect an arbitrary token from `sessionStorage` during a `.read` request. Therefore a client that is legitimately allowed to read a piece of data can still inspect that data with browser developer tools. No frontend-only solution can prevent this.

For true server-side protection of question answers, scoring, private student records and admin-only reads, use a trusted server/Cloud Functions/custom backend or Firebase Authentication + rules. This revision reduces unnecessary exposure and protects stored password hashes, but it cannot make browser-delivered data invisible to the browser.

### 3. Curriculum seeding
The seeder now starts with:
- Mathematics
- English Language

Each subject has its own JSON file in `seed-data/`. Select a subject, preview its branded notes, sign in to the private admin console, then seed it. Add future subjects by placing another subject JSON file in `seed-data/` and adding one entry to the subject selector.

The note is stored as branded HTML and is rendered as a MathCloud Tutorial note with logo, headings, WASSCE exam focus and diagrams where appropriate.

After successful seeding:
1. Verify subjects, notes and questions.
2. Remove `seed-wassce-curriculum.html`.
3. Remove the `seed-data/` folder from the deployed site.
4. Keep a backup copy outside the public deployment.

### 4. Mock examinations and official results
`student.html` now includes a Mock Examination area. Results are generated from mock attempts only. Multiple mock attempts are retained and the best performance per subject is used for the official result summary.

The student result area includes:
- mock attempts
- best subject performance
- activity frequency
- automatic tutor/administrator comment
- performance table
- request for an original MathCloud result

The admin Results area includes an official branded result card with student details, subject performance, platform frequency, automatic comment and an admin-only Print Result action.

### 5. Deployment/CORS
Use HTTPS hosting such as Firebase Hosting, Vercel, Netlify or another normal HTTPS web host. Firebase Realtime Database requests through the official SDK do not require you to build a custom CORS proxy.

Do not use a browser CORS extension or public CORS proxy in production. If a hosting platform or custom domain has a separate CORS problem, fix it at that host/server rather than weakening Firebase rules.

### 6. Database rules
The supplied `assets/database_rules.json` is the ruleset for this revision. Paste it into:
Firebase Console → Realtime Database → Rules

Then publish it and keep a private backup. Do not deploy the rules JSON as a public web asset if you do not want visitors to inspect the rules.

## Mock Examination and Original Result rules (production revision)

- A student needs **at least one completed mock examination** before an Original MathCloud Result request is accepted.
- A 20-question Mathematics mock counts as one completed mock when all 20 questions are submitted and the result is saved with `type: "mock"`, `completed: true`, `total: 20`, `score`, `scorePct`, and `finishedAt`.
- Students may take multiple mocks. There is no forced maximum. The official result uses the **best percentage for each subject**, while retaining the exact best score such as `17/20`.
- The mock engine will never silently start a shorter examination. If 20 questions are selected, at least 20 valid unique questions must exist in the assigned question bank.
- Supported official mock sizes are 20, 30 and 40 questions.
- Duplicate questions are removed before the exact question count is checked.
- A pending Original Result request cannot be duplicated by the same student.
- Student result writes and Original Result requests now include a private session token checked by the Realtime Database rules. This reduces arbitrary result/request writes from unauthorised clients.
- The browser still cannot make data completely secret from a determined user using DevTools. Firebase Realtime Database without Firebase Authentication or a trusted server cannot enforce a hidden browser session identity for reads. For truly confidential marking keys and administrative data, move those operations to a trusted backend/Cloud Functions or use Firebase Authentication with server-side rules.
