# Methusalix

Interactive concept mockup: a repairable open-hardware phone running **Methusalix OS** and the **Methusalix** peer-to-peer messenger, with chat, voice and video.

The site has one page and is browse-only. You rotate a three.js model of the phone and use its screen: lock screen, home screen, Settings, and the Methusalix app (chats, group chat, calls, identity). Messages and calls are simulated in the browser. Nothing is sent anywhere and nothing is stored.

## What is in the mockup

| Part | Detail |
|---|---|
| Chassis | Concept device, about 157 × 73 × 9.6 mm: two-part back cover held by T5 star screws, camera island, power key with fingerprint reader |
| Colourways | Deep Blue, Moss Green, Graphite |
| Views | Front, back, side, exploded (back covers, battery module, mainboard) |
| OS | *Methusalix OS* (fictional): open source, no proprietary platform services, relockable bootloader |
| Messenger | *Methusalix*: keypair identity with no phone number, Waku v2 transport, delivery states, offline queue (try Airplane mode in Settings), voice and video call flow |
| Background | Optional space background: starfield and a few slow comets behind the phone, toggled with the "Space background" switch and remembered in this browser |

### Design decision: Whisper → Waku, media over WebRTC

The brief referenced the Whisper messaging protocol, which is deprecated. Its successor is **Waku v2**, which replaced Whisper's proof-of-work spam control with RLN rate limiting. Neither protocol suits real-time media: gossip relays add too much and too uneven latency. Methusalix therefore splits the job:

- **Waku**: identity, messages, call signalling and key exchange
- **WebRTC/SRTP**: voice and video, sent directly between the phones

The trade-off: a direct connection shows each side's IP address to the other unless the call goes through a TURN relay. A real product has to choose a default here.

## Stack

Vite + React + TypeScript + Tailwind, the same stack Lovable generates, plus `three`.

```
src/
  App.tsx            page layout, controls, spec table, footer
  phone/ui.ts        phone OS + Methusalix app, drawn to one 2D canvas
  phone/model.ts     three.js model; uses the UI canvas as the screen texture
  phone/space.ts     optional starfield and comets behind the phone
  phone/data.ts      fictional sample chats and call log
```

The UI canvas appears twice: flat in the side panel, and as the emissive texture on the 3D screen. Taps on the 3D screen are raycast to UV coordinates and passed to the same hit-testing.

## Run locally

```sh
npm install
npm run dev        # http://localhost:8080
npm run build      # static output in dist/
```

## Publish with Lovable

The full guide, including a ready-made Lovable prompt and the project-knowledge text, is in [docs/LOVABLE.md](docs/LOVABLE.md).

Lovable cannot import an existing repository. Connecting a Lovable project to GitHub always creates a **new** repository and starts two-way sync. The working route is to create an empty Lovable project, then push this code into the repository Lovable created:

1. In Lovable, create a new project named `methusalix`. The starter content does not matter; it gets replaced.
2. Go to **Project settings → GitHub → Connect** and pick the `anauroch` account. Lovable creates a repository, for example `anauroch/methusalix-1a2b`.
3. From a clone of this repository, replace that repository's contents:
   ```sh
   git remote add lovable https://github.com/anauroch/<lovable-repo>.git
   git push lovable main --force
   ```
4. Back in Lovable, wait for the sync. The preview should show the phone.
5. Select **Publish**. Set the subdomain (for example `methusalix.lovable.app`) and visibility to public.

From then on, the Lovable-created repository is the one that syncs. Either work there and archive this repository, or keep this one as the source and push to the `lovable` remote after each change. Don't edit both, or they will drift apart.

Any static host also works without Lovable: `npm run build` and serve `dist/`.

## Disclaimer

Concept mockup for illustration only. The device, Methusalix OS, the Methusalix app, the contacts and the messages are fictional.
