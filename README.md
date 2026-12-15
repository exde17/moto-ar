# Moto AR: escaneas un QR y ves una moto 3D que se desarma y se vuelve a armar

## Cómo funciona

1. Imprimes una **tarjeta** con un QR.
2. Escaneas el QR con el celular y se abre la página web (no hay que instalar ninguna app).
3. Tocas **Abrir cámara** y apuntas a la misma tarjeta: la moto aparece parada encima.
4. Se desarma en piezas que flotan y luego se vuelve a armar, en bucle. También puedes
   usar los botones **Desarmar / Armar** y **Auto**.

Funciona en Android (Chrome) y en iPhone (Safari). Usa [MindAR](https://hiukim.github.io/mind-ar-js-doc/)
para el seguimiento de imagen y [three.js](https://threejs.org) para el 3D.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Visor AR. El QR lleva a esta página. |
| `moto.js` | La moto 3D (hecha con código) y la animación de despiece. |
| `marcador.html` | Genera la tarjeta con el QR y el archivo `targets.mind`. |
| `targets.mind` | *(lo generas tú)* La "huella" de la tarjeta que la cámara reconoce. |

## Pasos para publicarlo

La cámara del celular **solo funciona con HTTPS**, así que la carpeta tiene que estar en un hosting.

1. **Publica la carpeta** en cualquier hosting con HTTPS, por ejemplo:
   - **Firebase Hosting**: `firebase init hosting` (public dir = esta carpeta), luego `firebase deploy`.
   - **Netlify Drop** (https://app.netlify.com/drop): arrastra la carpeta.
   - **GitHub Pages**.
2. Abre `https://TU-DOMINIO/marcador.html`. La URL del QR ya viene puesta con tu `index.html`.
3. Pulsa **1 · Descargar tarjeta (PNG)** y **2 · Generar targets.mind** (tarda entre 10 y 40 s).
4. Sube `targets.mind` a la misma carpeta que `index.html` y publica de nuevo.
5. Imprime la tarjeta (mínimo unos 10 cm de ancho, en papel mate para que no brille).

> Si ya sabes la URL final (por ejemplo `mi-proyecto.web.app`), puedes generar la tarjeta en local
> escribiendo esa URL y publicar una sola vez.

**Importante:** `targets.mind` corresponde a *esa* tarjeta exacta. Si cambias la URL o el diseño,
genera los dos archivos otra vez.

## Probar en la computadora

```powershell
python -m http.server 8765
```

- `http://localhost:8765/index.html?modo=3d` → la moto en 3D sin cámara (puedes girarla con el mouse).
- `http://localhost:8765/marcador.html` → generador de la tarjeta.

## Usar una moto real (.glb)

Descarga o exporta un modelo `.glb` (por ejemplo de Sketchfab o Blender), ponlo en la carpeta y abre:

```
index.html?model=moto.glb
```

Cada pieza del modelo (cada malla) se separa por su cuenta. Mientras más piezas tenga el modelo, mejor se ve
el despiece. Para que el QR abra directamente ese modelo, pon en `marcador.html` la URL con `?model=moto.glb`.

## Holograma con anuncio y sonido

Cuando la cámara encuentra la tarjeta, aparece un presentador en holograma detrás de la moto y dice un
anuncio de 17 segundos (inventado, de la "Nébula 650") con subtítulos. La moto se desarma en
"Mírala por dentro", se vuelve a armar en "Y ahora, en segundos…" y acelera el motor en "¡lista para rodar!".
Al terminar, el holograma se apaga y la moto sigue en bucle. El botón **▶ Anuncio** lo repite.

| Archivo | Qué es |
|---|---|
| `holograma.mp4` | Video del presentador ya recortado: arriba la imagen, abajo la máscara (así la transparencia funciona en Android y iPhone). Incluye la voz. |
| `guion.json` | Texto de cada frase, cuándo empieza y qué hace la moto en ese momento (`explode`, `assemble`). |
| `holo.js` | Efecto holograma (tinte azul, líneas, brillo en el borde, proyector) y reproductor del anuncio. |
| `sfx.js` | Sonidos generados en el navegador: aire al desarmar, golpes metálicos al encajar, motor y destellos. |

La voz es sintética (voz neuronal en español `es-MX-JorgeNeural`), así que los labios del video no van
sincronizados. Para que quede perfecto, graba un video nuevo leyendo el guion y vuelve a generarlo.

### Rehacer el holograma con otro video

Los scripts están en `herramientas/` (Python 3 + ffmpeg):

```powershell
python -m pip install "rembg[cpu]" edge-tts numpy pillow
```

1. Extrae los cuadros: `ffmpeg -i mi_video.mp4 -vf "fps=24,scale=540:960" TRABAJO/in/%04d.png`
2. Voz y tiempos (edita las frases en `tts.py`): `python herramientas/tts.py TRABAJO/tts`
3. Recorta a la persona: `python herramientas/segment.py TRABAJO/in TRABAJO/mask`
4. Arma el video: `python herramientas/compose.py TRABAJO holograma.mp4`
5. Copia `TRABAJO/tts/guion.json` junto a `index.html`.

Si prefieres usar tu propia voz, cambia en `compose.py` el archivo `voz.wav` por el audio de tu video y
ajusta los tiempos de `guion.json` a mano.

## Tarjeta en la mesa o de frente

La página mira con qué ángulo ves la tarjeta y coloca la escena sola (`placer.js`):

- **Tarjeta en la mesa, vista inclinada:** la moto y el holograma se paran sobre la tarjeta.
- **Tarjeta de frente** (en una pantalla, en la pared, en la mano o mirando desde arriba): la moto se para
  sobre el borde de abajo y se ve de lado, con el holograma detrás.

Si cambias el ángulo, pasa de un modo al otro con una transición suave. Para fijar uno a mano, agrega
`?orientacion=mesa` o `?orientacion=pared` a la URL.

## Ajustes rápidos

- **Colores de la moto**: `COLORS` al inicio de `moto.js`.
- **Tamaño sobre la tarjeta**: `AR_SCALE` en `index.html`.
- **Tiempos y distancia del despiece**: opciones de `new Exploder(...)` en `moto.js`
  (`distance`, `explodeTime`, `assembleTime`, `holdTime`, `idleTime`).
- **Velocidad de giro**: `spin.rotation.y += dt * 0.35` en `index.html`.
