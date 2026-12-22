# EDU MASTER — Android APK Build Guide

**Application Name:** EDU MASTER  
**Package ID:** `com.kaushik.edumaster`  
**Developer:** Made by Kaushik  

Because this web environment does not include Java or the Android SDK, the `.apk` file is compiled outside the browser sandbox. Everything is already configured with **Capacitor** and an automated **GitHub Actions** workflow.

---

## Option 1: Build Your APK Automatically on GitHub (Easiest — No Android Studio)

1. Push/sync this project to a GitHub repository.
2. Open your repository on GitHub → click the **Actions** tab.
3. Select **Build EDU MASTER Android APK** and click **Run workflow** (it also runs automatically on every push to `main`).
4. Wait ~3–4 minutes for the build to finish.
5. Under **Artifacts**, download **`EDU-MASTER-Android-APK`** and unzip it to get **`EDU-MASTER-debug.apk`**.
6. Transfer the APK to your Android phone and install it (allow "Install unknown apps" if prompted).

---

## Option 2: Instant APK via PWABuilder (Zero Code)

1. Publish this app so you have a public `https://` URL.
2. Open [https://www.pwabuilder.com](https://www.pwabuilder.com) and paste your published URL.
3. Click **Package for Stores** → **Android** → set Package ID to **`com.kaushik.edumaster`**.
4. Download the generated APK / AAB package directly.

---

## Option 3: Build Locally with Android Studio (Play Store Signed Release)

```bash
npm install
npm run build
npx cap add android   # only needed once if android/ does not exist yet
npx cap sync android
npx cap open android
```

In Android Studio:
- For testing APK: **Build → Build Bundle(s) / APK(s) → Build APK(s)**
- For Google Play Store: **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)**

---

## Important Note for Google Sign-In & API Endpoints inside an APK

- Add your Android app (`com.kaushik.edumaster`) and its **SHA-1 fingerprint** in **Firebase Console → Project Settings** so Google Sign-In works smoothly inside the APK.
- Note that backend `/api/*` routes (Razorpay checkout verification and `/api/tests/evaluate`) require your hosted server URL when running as a packaged standalone APK. Set your live published server URL as the base URL if you enable paid Razorpay checkouts inside the native APK.
