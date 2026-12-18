# bbops live

Levende web-features op VFX-niveau (deeltjes, licht, interactie) die bovenop een gewone webpagina draaien. De tekst blijft echte HTML. De pagina geeft elementen een rol als attribuut, en één klein script verbindt die rollen met een simulatie op de GPU.

Dit is een vroeg bewijs, geen pakket. Er is nog geen licentie gekozen.

## Bekijken

- [Fase 1](https://the-bonko.github.io/bbops-live/fase1/): één pagina met rollen en één feature.
- [Fase 0](https://the-bonko.github.io/bbops-live/fase0/): de eerste verkenning (alleen WebGPU).

Rechtsonder staat een testpaneel met fps, backend en een paar knoppen.

## Hoe het werkt

```html
<nav data-live="source">…</nav>
<h1 data-live="obstacle">Licht dat om je woorden stroomt</h1>
<a data-live="target">Bekijk de lamp</a>
<figure data-live="obstacle light">…</figure>
<script type="module" src="live/live.js"></script>
```

- `source`: hier ontstaan de deeltjes.
- `obstacle`: hier stromen ze omheen. Bij grote tekst om de letters zelf.
- `target`: hier stromen ze naartoe.
- `light`: dit element verlicht ze.

De rekenregels staan één keer in WGSL, in `fase1/live/kernels.js`. WebGPU gebruikt ze direct. Voor apparaten zonder WebGPU zet een kleine omzetter dezelfde tekst om naar GLSL en draait het op WebGL2, met hetzelfde beeld. Lukt ook dat niet, dan blijft de pagina gewoon werken. Bij "minder beweging" wordt het een stil beeld dat de layout volgt.

De simulatie loopt met een vaste tijdstap van 1/60 en is deterministisch: twee gelijke runs geven bit voor bit dezelfde deeltjes.

## Lokaal draaien

```
python serve.py
```

Daarna `http://localhost:8000/fase1/`. Voor een telefoon op hetzelfde wifi start het script ook een https-poort; WebGPU werkt alleen in een veilige context.

Opties in de url: `?backend=webgpu|webgl2|none`, `?q=low|high`, `?still=1`.
