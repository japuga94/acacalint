# Cómo subir ASEDIO INTEGRAL a GitHub y publicarlo

Esta guía explica cómo pasar el juego a un repositorio de GitHub y obtener un enlace público
(`https://japuga94.github.io/asedio-integral/`) para el apartado de **Anexos** del proyecto ACA.

> El juego es 100 % estático (HTML, CSS y JavaScript). **No necesita** Node, npm, compilación ni base
> de datos: GitHub Pages lo sirve tal cual.

---

## 0. Qué se debe subir

Sube **el contenido** de la carpeta `asedio-integral`, no la carpeta contenedora. En la raíz del
repositorio deben quedar:

```
index.html
style.css
README.md
SUBIR_A_GITHUB.md
js/
  core.js
  render.js
  game.js
```

Si `index.html` queda dentro de otra carpeta (por ejemplo `asedio-integral/asedio-integral/index.html`),
GitHub Pages no lo encontrará en la URL principal.

---

## Opción A — Desde la web de GitHub (sin instalar nada)

1. Crea una cuenta en <https://github.com> e inicia sesión.
2. Pulsa **+ → New repository**.
3. Nombre: `asedio-integral`. Visibilidad: **Public**. No marques “Add a README file”.
4. Pulsa **Create repository**.
5. En la página del repositorio vacío, pulsa **uploading an existing file**.
6. Arrastra **todos los archivos y la carpeta `js`** de `C:\OPENCODE-PROYECTO\asedio-integral`.
   - Mantén la carpeta `js` con sus tres archivos dentro.
7. Escribe un mensaje de commit, por ejemplo `Asedio Integral: 4 jugadores y vista 3D`, y pulsa
   **Commit changes**.
8. Ve a **Settings → Pages** (menú lateral).
9. En **Build and deployment → Source** elige **Deploy from a branch**.
10. En **Branch** elige **main** y carpeta **/(root)**. Pulsa **Save**.
11. Espera 1–2 minutos y recarga **Settings → Pages**. Allí aparecerá el enlace:
    `https://japuga94.github.io/asedio-integral/`.
12. Abre el enlace en una ventana de incógnito para comprobar que funciona sin tu sesión.

---

## Opción B — Con Git desde la terminal (recomendada para actualizar)

La carpeta del proyecto ya viene con un repositorio Git local y los archivos preparados. Solo falta
configurar tu identidad, hacer el primer commit y conectarla con tu repositorio de GitHub.

### 1. Crea el repositorio vacío en GitHub

1. Entra a <https://github.com/new>.
2. Nombre: `asedio-integral`.
3. Visibilidad: **Public**.
4. **No** agregues README, .gitignore ni licencia (para evitar conflictos).
5. Pulsa **Create repository** y copia la URL, por ejemplo:
   `https://github.com/japuga94/asedio-integral.git`.

### 2. Conecta y sube desde PowerShell

```powershell
cd C:\OPENCODE-PROYECTO\asedio-integral

# Identidad (usa el mismo correo de tu cuenta de GitHub)
git config user.name "Tu Nombre"
git config user.email "tu-correo@ejemplo.com"

# Primer commit (los archivos ya están preparados)
git commit -m "Asedio Integral: 4 jugadores y vista 3D"

# Conexión y subida
git remote add origin https://github.com/japuga94/asedio-integral.git
git branch -M main
git push -u origin main
```

Si el remoto ya existía y quieres cambiarlo:

```powershell
git remote set-url origin https://github.com/japuga94/asedio-integral.git
git push -u origin main
```

La primera vez, Git abrirá el navegador para autenticarte con tu cuenta de GitHub
(Git Credential Manager). Acepta y vuelve a ejecutar el `push` si hace falta.

### 3. Activa GitHub Pages

1. En el repositorio: **Settings → Pages**.
2. **Source:** *Deploy from a branch*.
3. **Branch:** `main` · **Folder:** `/(root)` → **Save**.
4. Espera 1–2 minutos. El enlace aparece en esa misma página.

### 4. Actualizar el juego más adelante

Cada vez que cambies un archivo:

```powershell
cd C:\OPENCODE-PROYECTO\asedio-integral
git add .
git commit -m "Descripción del cambio"
git push
```

GitHub Pages se actualiza solo en 1–2 minutos.

---

## Opción C — Netlify Drop (más rápido, sin comandos)

1. Entra a <https://app.netlify.com/drop>.
2. Arrastra la carpeta `asedio-integral` completa.
3. Copia el enlace que aparece (algo como `https://nombre-random.netlify.app`).
4. Úsalo en los anexos si prefieres no configurar GitHub Pages.

---

## Cómo comprobar que quedó bien

- Abre el enlace público en **incógnito**.
- Debe aparecer la pantalla **ASEDIO INTEGRAL** con los botones de 4 jugadores, 2 jugadores y CPU.
- Entra a una partida y verifica que se ven las naves, el botón **Vista: 3D** y el radar.
- Abre la consola del navegador (F12). No debe haber errores en rojo.
- Prueba en el celular: las 4 tarjetas deben acomodarse en 2×2.

---

## Problemas frecuentes

| Problema | Causa / solución |
|---|---|
| La URL muestra **404** | Espera 1–2 minutos; confirma que `index.html` está en la raíz y que Pages usa `main / (root)`. |
| Se ve la página sin estilos | Falta `style.css` o la carpeta `js` no se subió completa. |
| “Vista 3D” o el juego no responde | Revisa que `js/core.js`, `js/render.js` y `js/game.js` existan y conserven ese orden en `index.html`. |
| GitHub pide usuario y contraseña | Usa el navegador de Git Credential Manager o un **Personal Access Token** como contraseña. |
| Pages no aparece en Settings | El repositorio debe ser **público** en el plan gratuito. |
| Cambié archivos y no se ven | Haz `git push` y espera; luego recarga con `Ctrl + F5`. |

---

## Enlace para el documento ACA

Cuando tengas la URL, agrégala en **Anexos** así:

> Anexo A. Juego *Asedio Integral*. Disponible en `https://japuga94.github.io/asedio-integral/`

Y en el video, muestra la misma URL o un código QR generado a partir de ella.
