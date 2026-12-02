# Publishing Methusalix with Lovable

The goal is a public, read-only concept-mockup site: one page, no backend, no sign-in.

Lovable can't import an existing repository. Connecting a Lovable project to GitHub always creates a new repository. There are two ways to get this code into a Lovable project:

| | Route A: push (recommended) | Route B: prompt |
|---|---|---|
| How | Lovable creates its repo, you push this code into it | Lovable's agent fetches the files from this public repo |
| Exact copy | Yes, byte for byte, including `og.png` and the lockfile | Only if the agent fetches every file verbatim |
| Needs | `git` on your machine | Lovable's agent able to read public URLs |
| Time | About 5 minutes | About 5 minutes plus checking |

Both routes end with the same publish steps.

---

## Route A: push into the Lovable repository

1. In Lovable, create a new project named **Methusalix**. Any one-line prompt will do; the content gets replaced.
2. **Project settings → GitHub → Connect** and choose the `anauroch` account. Lovable creates a repository (private by default) and starts two-way sync on its default branch.
3. On your machine:
   ```sh
   git clone https://github.com/anauroch/methusalix.git
   cd methusalix
   git remote add lovable https://github.com/anauroch/<lovable-created-repo>.git
   git push lovable main --force
   ```
4. Lovable pulls pushes to its synced branch. If the status says GitHub is ahead and nothing happens, push an empty commit: `git commit --allow-empty -m sync && git push lovable main`.
5. Optional: to end up with one repository named `methusalix`, rename this one (for example to `methusalix-source`) and archive it, then rename the Lovable repository to `methusalix`. Lovable keeps syncing after a rename. Don't delete the Lovable repository; deleting it stops the sync.

Then paste the **Project knowledge** below into Lovable and go to **Publish**.

---

## Route B: prompt Lovable to pull the code

Create a new Lovable project, then paste the prompt below as the first message. If Lovable says it can't read the URLs, use Route A. Don't let it rebuild the code from a description.

### Prompt

````text
Replace this project's starter app with the Methusalix mockup from the public GitHub repository https://github.com/anauroch/methusalix (branch: main).

COPY, DON'T REWRITE. Fetch each file listed below from its raw URL and write it at the same path with exactly the same content. Don't redesign, refactor, reformat, rename, shorten or "improve" anything. If you can't fetch a URL, stop and tell me which one. Don't recreate a file from memory or from a description.

What the site is: a single read-only page. A three.js model of a phone whose screen is a canvas-drawn, clickable mock OS and messenger called Methusalix. Messages and calls are simulated in the browser. No backend, no Supabase, no auth, no database, no routing, no analytics, no forms.

STEP 1 - Dependencies
Add "three": "^0.185.1" to dependencies and "@types/three": "^0.185.0" to devDependencies. Keep every existing dependency.

STEP 2 - Fetch and write these files verbatim (overwrite if they exist)
Base URL: https://raw.githubusercontent.com/anauroch/methusalix/main/
1. src/phone/data.ts   -> <base>src/phone/data.ts   (66 lines, sample chats and call log)
2. src/phone/ui.ts     -> <base>src/phone/ui.ts     (482 lines, the phone OS and app drawn to a 2D canvas)
3. src/phone/model.ts  -> <base>src/phone/model.ts  (248 lines, the three.js phone model)
4. src/phone/space.ts  -> <base>src/phone/space.ts  (141 lines, optional starfield and slow comets)
5. src/App.tsx         -> <base>src/App.tsx         (129 lines, page layout, controls, spec table, footer)
6. src/main.tsx        -> <base>src/main.tsx        (10 lines)
7. src/index.css       -> <base>src/index.css       (75 lines; replaces the starter CSS entirely, including the shadcn CSS variables)
8. index.html          -> <base>index.html          (27 lines; title, description, Open Graph tags including og:image:width/height, two theme-color tags, Geist font)
9. public/favicon.svg  -> <base>public/favicon.svg
10. public/robots.txt  -> <base>public/robots.txt
ui.ts, model.ts and space.ts are long. Write them in full; never replace parts with "..." or "rest unchanged".

STEP 3 - Remove the starter app
The new src/App.tsx doesn't use react-router, react-query, toasters or tooltips. Delete src/pages/Index.tsx and src/pages/NotFound.tsx and any other file that only the old App.tsx imported. Leave src/components/ui (shadcn) in place even though it is unused. Leave tailwind.config.ts, postcss.config.js and tsconfig files as they are.

STEP 4 - vite.config.ts
Keep the existing config (port 8080, lovable-tagger in development). Add this inside defineConfig:
  build: { rollupOptions: { output: { manualChunks: { three: ["three"] } } }, chunkSizeWarningLimit: 800 },

STEP 5 - Check
- The build passes with no TypeScript errors. If the project's TypeScript settings flag something in src/phone, fix it with the smallest possible type annotation and tell me what you changed. Don't change logic.
- The page shows the title "Methusalix on open hardware" with a "Concept mockup" tag, a 3D phone on the left, and controls (Deep Blue, Moss Green, Graphite; Front, Back, Side, Exploded; Press power key, Turntable, a "Space background" switch), a flat phone screen and a spec table on the right.
- With "Space background" on (the default), the 3D stage is dark space with stars and two or three comets drifting slowly. Off shows the plain light studio background. The choice is remembered after a reload.
- The production build puts three.js in its own file (assets/three-*.js).
- Tapping the phone screen unlocks it. Open Methusalix, open "Aino Virtanen", type a message and send it: ticks appear and a reply arrives after a few seconds.
- "Exploded" moves the back covers, battery and mainboard apart and shows labels.
- No errors in the browser console.

Report each file you wrote and its line count so I can compare it with the list above.
````

---

## Update prompt for the live project

Use this in the existing Lovable project (methusalix.lovable.app) to pull in the changes since the first import: the space background, the footer wording, the swatch outline, and the parts of the first import that didn't match the repository.

````text
Update this project from the public GitHub repository https://github.com/anauroch/methusalix (branch: main).

COPY, DON'T REWRITE. Fetch each file below from its raw URL and overwrite the file at the same path with exactly the same content. Don't redesign, refactor, reformat, shorten or "improve" anything, and don't touch files that aren't listed. If you can't fetch a URL, stop and tell me which one. Don't recreate a file from memory or from a description.

Base URL: https://raw.githubusercontent.com/anauroch/methusalix/main/
1. src/phone/space.ts  -> <base>src/phone/space.ts  (141 lines, NEW: starfield and slow comets behind the phone)
2. src/phone/model.ts  -> <base>src/phone/model.ts  (248 lines)
3. src/App.tsx         -> <base>src/App.tsx         (129 lines)
4. src/index.css       -> <base>src/index.css       (75 lines)
5. index.html          -> <base>index.html          (27 lines)
6. public/og.png       -> <base>public/og.png       (binary image, 1200 x 630; upload it as is if you can, otherwise skip it and tell me)
Write each file in full; never replace parts with "..." or "rest unchanged".

index.html must match the repository exactly. The previous import dropped three tags, which must now be present:
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="theme-color" content="#e9eaec" media="(prefers-color-scheme: light)" />
(next to the existing dark theme-color tag)

vite.config.ts: keep everything that is there and make sure defineConfig contains this build block. The previous import skipped it:
  build: { rollupOptions: { output: { manualChunks: { three: ["three"] } } }, chunkSizeWarningLimit: 800 },

Check:
- The build passes with no TypeScript errors, and the production build has three.js in its own file (assets/three-*.js).
- A "Space background" switch sits under "Press power key" and "Turntable", on by default. On: the 3D stage is dark space with small stars and two or three comets with tails drifting slowly across. Off: the plain light studio background. The choice is remembered after a reload.
- The Graphite colour dot has a visible outline in dark mode.
- The footer ends with "Messages and calls are simulated in your browser and never leave it."
- Unlock, open Methusalix, open "Aino Virtanen", send a message: ticks appear and a reply arrives.
- No errors in the browser console.

Report each file you wrote and its line count so I can compare it with the list above.
````

## Project knowledge (paste into Lovable: Project settings → Knowledge)

```text
Methusalix is a public, read-only concept mockup: one page, no backend, no auth, no database, no routing, no analytics. Don't add Supabase or any server feature.

Architecture
- src/phone/ui.ts draws the whole phone OS and the Methusalix messenger to one 2D canvas (logical size 540 x 1202, rendered at 2x). Taps are hit-tested against regions registered during each draw. All state is in memory.
- src/phone/model.ts builds the three.js concept phone (about 157 x 73 x 9.6 mm, 1 unit = 10 mm) and uses that same canvas as the screen texture. Taps on the 3D screen are raycast to UV coordinates and passed to ui.tap().
- src/phone/data.ts holds the fictional sample chats and call log.
- src/phone/space.ts is the optional space background: three star shells and three slow comets, nothing else. The "Space background" switch in App.tsx toggles it and remembers the choice in localStorage (key mx-fx).
- src/App.tsx is the page: header with a "Concept mockup" tag, 3D stage, side panel (colour, view, power, turntable, flat screen, spec table), footer disclaimer.

Rules
- Keep it a mockup: keep the "Concept mockup" tag and the footer disclaimer (device, Methusalix OS, app, people and messages are fictional).
- No real brand, company or product names anywhere in the UI, copy or metadata. The OS and the messenger are both called Methusalix. Technical protocol names (Waku, WebRTC, SRTP, USB-C) are fine.
- Visual style: Geist font; page ground #e9eaec (light) / #141517 (dark); a single orange accent #ff4f00 for focus and selected states only; phone UI accent #5b8cff.
- To change phone screens or messenger behaviour, edit src/phone/ui.ts. To change the hardware model, edit src/phone/model.ts. Keep both framework-free TypeScript, not React components.
- Waku carries messaging, signalling and key exchange; voice and video media go over WebRTC/SRTP. Keep that wording accurate in the UI and the spec table.
```

---

## Publish

1. In Lovable, select **Publish**.
2. Set the subdomain, for example `methusalix` → `https://methusalix.lovable.app`.
3. Set visibility to public.
4. Check the live site on a phone-sized screen too. Below 900 px the layout stacks: 3D model first, then the controls.
5. The "Edit with Lovable" badge sits over the bottom-right corner of the page. Lovable controls it, not the code: check the project's publish settings for an option to hide it (availability depends on the plan). Don't remove it with CSS or scripts.

### Social preview image

`index.html` points `og:image` at `https://raw.githubusercontent.com/anauroch/methusalix/main/public/og.png`, so link previews work with either route. If you later archive this repository, the URL keeps working. If you delete it, change both image tags in `index.html` to `https://<your-subdomain>.lovable.app/og.png`. Route A has the file already; for Route B, upload `public/og.png` to the Lovable project first.
