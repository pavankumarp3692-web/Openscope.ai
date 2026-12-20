# OpenScope — free PWA + Android wrapper

This package adds installable Progressive Web App (PWA) support and a Capacitor Android wrapper to the supplied OpenScope website.

## What is included

- PWA manifest, install metadata, app icons, and service worker.
- Offline shell caching for the page and static assets. Search and AI writing still need an internet connection.
- Capacitor configuration for an Android app named OpenScope (`com.openscope.app`).
- Render Blueprint for a free Node.js web service.
- Existing OpenScope server, frontend, and tests retained.

## Part A — deploy the website for free

1. Create a GitHub account and a **new private or public repository**.
2. Upload the contents of this ZIP to the repository root (not the ZIP file itself).
3. Create a Render account at https://render.com and choose **New → Blueprint** or **New → Web Service**.
4. Connect the GitHub repository. If using Web Service manually, select Node, set build command to `npm install`, start command to `npm start`, and choose the Free instance.
5. Deploy. Render gives you an HTTPS address such as `https://openscope-xxxx.onrender.com`.
6. Test `https://YOUR-SERVICE.onrender.com/health`; it should return JSON with `"ok":true`.
7. Open the website URL in Chrome on Android. Use Chrome menu → **Install app** (or **Add to Home screen**) → **Install**.

The free Render service may sleep when idle and take a little time to wake. Free hosting limits and availability can change. Do not use a personal/custom domain unless you already have one; the Render URL is sufficient.

### AI writing configuration

The existing `/api/write` route only works when `MANUS_API_URL` and `MANUS_API_KEY` are set. Add both as private environment variables in Render's service settings. Never put the API key in `public/`, the PWA, Capacitor config, GitHub, or the APK. Wikimedia information and media search use Wikimedia's public APIs and do not require a private key.

## Part B — build a real Android APK for free

A real APK can be built with free Android Studio, but the normal Capacitor build process requires a Windows, macOS, or Linux computer. The PWA installation above works directly from an Android phone without Android Studio.

1. Install Node.js 22 or later and Android Studio on a computer. In Android Studio, install the Android SDK and accept the SDK licenses.
2. Deploy OpenScope first using Part A. Copy your Render HTTPS URL.
3. Edit `capacitor.config.ts`: replace `https://YOUR-OPENSCOPE-SERVICE.onrender.com` with your real Render URL. Keep `https://`.
4. From the project root, run:

   ```bash
   npm install
   npx cap add android
   npx cap sync android
   npx cap open android
   ```

5. In Android Studio, wait for Gradle sync. Select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
6. The debug APK is normally created at `android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to your phone and install it. Android may ask you to allow installs from that file manager/browser.
7. For a shareable release build, use **Build → Generate Signed Bundle / APK → APK**. Create and securely back up your signing keystore. Losing it can prevent you from updating the same app later.

The APK uses the hosted HTTPS website so the backend remains online and API secrets stay server-side. It is not a fully offline app. The server must be deployed and reachable.

## Build the APK from GitHub Actions (no Android Studio on your phone)

This repository includes `.github/workflows/build-android.yml` to build a debug APK on GitHub-hosted runners.

1. Push the extracted project contents to a GitHub repository.
2. Deploy the website using Part A and copy the Render HTTPS URL.
3. In GitHub, open **Settings → Secrets and variables → Actions → Variables → New repository variable**. Set the name to `OPENSCOPE_SERVER_URL` and the value to your Render URL (for example `https://openscope-xxxx.onrender.com`). Do not add a trailing slash.
4. Open the repository's **Actions** tab, choose **Build OpenScope Android APK**, tap **Run workflow**, and wait for the job to finish.
5. Open the completed workflow run, scroll to **Artifacts**, and download `OpenScope-debug-apk`. Extract it and install `app-debug.apk` on your Android phone.

GitHub-hosted Actions usage is free within the account's included limits; public repositories generally have more generous free availability. If GitHub requires billing or minutes for your account, use the local Android Studio method above instead. This workflow builds a debug APK for personal installation/testing, not a Play Store release.

## Update workflow

After changing website files, commit/push them to GitHub and let Render redeploy. For changes to Capacitor settings, run `npx cap sync android` and rebuild in Android Studio.

## Troubleshooting

- **AI writing says not configured:** set `MANUS_API_URL` and `MANUS_API_KEY` in Render environment settings, then redeploy.
- **APK shows a placeholder or cannot connect:** make sure `capacitor.config.ts` contains the real deployed HTTPS URL, then run `npx cap sync android` and rebuild.
- **PWA install option missing:** open the HTTPS Render URL in Chrome, reload after deployment, and check that `/manifest.webmanifest`, `/sw.js`, and both icon URLs load. PWA installation requires HTTPS (localhost is the exception).
- **Search works but first load is slow:** the free hosting instance may have been asleep; wait for it to wake and retry.

## Security notes

Keep all provider secrets in Render environment variables. Do not add them to source code or client-side JavaScript. The Android package contains only the URL of your public server.
