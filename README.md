# Volta Grid — Isometric Data Center (Three.js)

**Live Demo:** [volta-grid.vercel.app](https://volta-grid.vercel.app)

An immersive, light-theme **isometric** WebGL experience: a scroll journey that travels the power network, and **click-to-dive** — click any node and the camera zooms into it while an info panel slides in (like NRG's clickable hotspots → "Control Room").

## Files
- `index.html` — markup, import map, CDN scripts
- `styles.css` — light theme, captions, info panel, modal, loader
- `app.js` — the scene, camera rig, scroll journey, focus/dive system

## Run it (use a local server — don't double-click)
```bash
cd volta-iso
python3 -m http.server 8080   # → http://localhost:8080
```
Or `npx serve .`, or VS Code “Live Server”. First load needs internet (Three.js + GSAP + Lenis from CDN).

## How the experience works
1. **Loader** with real % → Enter.
2. **Intro** — nodes pop in, pipes draw themselves, energy dots start flowing.
3. **Scroll journey** — scrolling pans + zooms the isometric camera through 5 framed “stops,” each with its own caption (Compute → Resilience → Delivery → The System).
4. **Hover** a node (or its label) → it lifts and its label highlights.
5. **Click a node or a label** → camera **dives in**, the rest dims via a scrim, and an **info panel** slides in with description + stats.
6. **Close** (× button, click empty space, or Esc) → camera returns to the scroll position.

Respects `prefers-reduced-motion`; on touch, tap a node to dive in.

## Camera rig (how the “dive” works)
Orthographic camera keeps a fixed isometric direction. We only ever animate a **target point** (`camState.tx/ty/tz`) and **`zoom`**. Scroll lerps these across `STOPS`; a click GSAP-tweens them to frame the node (offset left so the panel doesn't cover it). This keeps the iso projection intact while still feeling like a 3D dive.

## Tuning
- **Iso angle:** `const ISO = new THREE.Vector3(18,15,18)`
- **Scroll stops / captions:** the `STOPS` array
- **Node layout / copy / stats:** the `NODES` array (`pos:[x,z]`, `stats:[[label,value],...]`)
- **Dive framing / zoom:** inside `focusNode()` (`zoom: 2.35`, target offset)
- **Scroll length / pace:** `#scrollSpace { height: 560vh }` in CSS
- **Colors:** CSS vars + `BLUE/WHITE/NAVY` in `app.js`

## Swap in real art (biggest quality jump)
Every node is built by a `buildX()` function using primitives. To use modeled assets, load a `.glb` with GLTFLoader inside that function and return the group instead. See `IMPLEMENTATION_PLAN` (Notion) for the full art + polish roadmap.
