import { useEffect, useRef, useState } from "react";
import { createPhoneUI } from "./phone/ui";
import { createPhoneModel, type Colourway, type PhoneModel, type View } from "./phone/model";

const COLOURS: { id: Colourway; name: string; swatch: string }[] = [
  { id: "blue", name: "Deep Blue", swatch: "#2b4fa0" },
  { id: "green", name: "Moss Green", swatch: "#2f4a3b" },
  { id: "graphite", name: "Graphite", swatch: "#1c1d20" },
];
const VIEWS: { id: View; name: string }[] = [
  { id: "front", name: "Front" },
  { id: "back", name: "Back" },
  { id: "side", name: "Side" },
  { id: "exploded", name: "Exploded" },
];
// Space background preference, kept in this browser only (same idea as the atlas "Effects" switch).
const FX_KEY = "mx-fx";
const readFx = () => { try { return localStorage.getItem(FX_KEY) !== "0"; } catch { return true; } };
const saveFx = (on: boolean) => { try { localStorage.setItem(FX_KEY, on ? "1" : "0"); } catch { /* storage unavailable */ } };

const SPEC: [string, string][] = [
  ["Chassis", "About 157 × 73 × 9.6 mm and 190 g, two-part back cover held by T5 star screws"],
  ["Display", "6.3″ OLED, punch-hole selfie camera"],
  ["Repair", "Modular: battery, display, USB-C port, cameras and back covers are user-replaceable"],
  ["OS", "Methusalix OS: open source, no proprietary platform services, relockable bootloader, open app repositories"],
  ["Messaging", "Methusalix, peer-to-peer over Waku v2. Identity is a keypair, no phone number"],
  ["Calls", "Waku carries signalling and key exchange; media runs peer-to-peer over WebRTC/SRTP"],
];

export default function App() {
  const stageRef = useRef<HTMLElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const flatRef = useRef<HTMLCanvasElement>(null);
  const modelRef = useRef<PhoneModel | null>(null);
  const uiRef = useRef<ReturnType<typeof createPhoneUI> | null>(null);
  const [colour, setColour] = useState<Colourway>("blue");
  const [view, setView] = useState<View>("front");
  const [spin, setSpin] = useState(false);
  const [fx, setFxState] = useState<boolean>(readFx);
  const fxRef = useRef(fx);
  const setFx = (on: boolean) => { setFxState(on); fxRef.current = on; saveFx(on); modelRef.current?.fx(on); };
  const [state3d, setState3d] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const ui = createPhoneUI(flatRef.current!, { onPowerPress: () => modelRef.current?.press() });
    uiRef.current = ui;
    let model: PhoneModel | null = null;
    try {
      model = createPhoneModel(stageRef.current!, glRef.current!, labelsRef.current!, ui);
      model.fx(fxRef.current);
      setState3d("ready");
    } catch (err) {
      console.error(err);
      setState3d("failed");
    }
    modelRef.current = model;
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (ui.frame()) model?.screenChanged();
      model?.frame(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); model?.destroy(); ui.destroy(); modelRef.current = null; uiRef.current = null; };
  }, []);

  return (
    <>
      <header className="top">
        <h1>Methusalix on open hardware</h1>
        <span className="tag">Concept mockup</span>
        <p>A repairable phone running Methusalix OS and its peer-to-peer messenger, with chat, voice and video. Every screen is clickable.</p>
      </header>
      <main className="wrap">
        <section className={"stage" + (fx ? " fx" : "")} ref={stageRef} aria-label="3D phone model">
          <canvas id="gl" ref={glRef} />
          <div id="labels" ref={labelsRef} />
          {state3d !== "ready" && (
            <div className="load">{state3d === "loading" ? "Loading the 3D model…" : "The 3D view could not load in this browser. The flat screen beside it still works."}</div>
          )}
          <p className="hint">Drag to rotate · scroll to zoom · tap the screen to use it · the right-side key is power and fingerprint</p>
        </section>
        <aside>
          <div className="ctl">
            <span>Colour</span>
            <div className="row">
              {COLOURS.map((c) => (
                <button key={c.id} aria-pressed={colour === c.id} onClick={() => { setColour(c.id); modelRef.current?.colour(c.id); }}>
                  <i style={{ background: c.swatch }} />{c.name}
                </button>
              ))}
            </div>
          </div>
          <div className="ctl">
            <span>View</span>
            <div className="row">
              {VIEWS.map((v) => (
                <button key={v.id} aria-pressed={view === v.id} onClick={() => { setView(v.id); modelRef.current?.go(v.id); }}>{v.name}</button>
              ))}
            </div>
          </div>
          <div className="row">
            <button onClick={() => uiRef.current?.powerKey()}>Press power key</button>
            <button aria-pressed={spin} onClick={() => { const on = !spin; setSpin(on); modelRef.current?.spin(on); }}>Turntable</button>
            <label className="switch" title="Starfield and slow comets behind the phone. Off shows the plain studio background.">
              <input type="checkbox" role="switch" checked={fx} onChange={(e) => setFx(e.target.checked)} />
              <span className="track" aria-hidden="true" />
              Space background
            </label>
          </div>
          <figure>
            <canvas id="ui" ref={flatRef} aria-label="Phone screen, flat view" />
            <figcaption>The same screen, flat. Your keyboard types into an open chat; Enter sends.</figcaption>
          </figure>
          <table>
            <tbody>
              {SPEC.map(([k, v]) => (<tr key={k}><th>{k}</th><td>{v}</td></tr>))}
            </tbody>
          </table>
        </aside>
      </main>
      <footer className="foot">
        <p>Concept mockup for illustration only. The device, Methusalix OS, the Methusalix app, the people and the messages are fictional. Messages and calls are simulated in your browser and never leave it.</p>
      </footer>
    </>
  );
}
