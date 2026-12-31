# Yantra Command (Stage 1 v1.1) — Browser-Only Deploy Steps

Zero CLI required. Deploy directly from your MacBook, iPad, or Pixel 10 Fold browser in ~3 minutes.

## 1. Upload to GitHub (`Project-Yantra/command`)
1. Unzip `command-stage1-v1.1.zip` on your device.
2. Open `https://github.com/Project-Yantra/command` in your browser.
3. Click **Add file → Upload files**.
4. Drag **all files and folders inside** `command-stage1-v1.1/` (including `.github`, `public`, `src`, `package.json`, `index.html`, etc.) into the upload area.
5. Commit directly to `main` with message: `Stage 1 v1.1 kickoff with emblem and About modal`.

## 2. Enable GitHub Pages (Automatic CI/CD)
1. In your repo, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Open the **Actions** tab — `Yantra Command CI & Deploy Pages` will run automatically:
   - TypeScript typecheck (`npm run typecheck`)
   - Sutra Dhyan typography guardrail
   - Vite production build (`VITE_BASE_PATH=/command/`)
   - Deploy to `https://project-yantra.github.io/command/`

## 3. Optional: Instant Netlify Preview
1. Log in to `app.netlify.com` → **Add new site → Import an existing project → GitHub**.
2. Select `Project-Yantra/command`. Netlify reads `netlify.toml` automatically (`npm run build`, publish `dist`).

## 4. Install on Pixel 10 Fold
1. Open the live HTTPS URL in Chrome on your Pixel 10 Fold.
2. Tap the **⋮ menu → Add to Home screen / Install app**.
3. Test **Folded Cover Screen** (one-handed Rambler capture + SDK pill tray) and **Unfolded Inner Display** (dual-pane cockpit + 9-tile SDK drawer).
