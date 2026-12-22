# EDU MASTER — Complete Source Code Export (`SRC/`)

**Application Name:** EDU MASTER  
**Tagline:** LEARN. PRACTICE. SUCCEED.  
**Developer:** Made by Kaushik  
**Android Package Name:** `com.kaushik.edumaster`  

## Folder Structure

```text
SRC/
├── android/          # Complete Android Studio / Gradle project (Java, XML layouts, Manifest, Resources, Assets)
│   ├── app/src/main/java/com/kaushik/edumaster/MainActivity.java
│   ├── app/src/main/AndroidManifest.xml
│   ├── app/src/main/res/layout/activity_main.xml
│   ├── app/src/main/res/values/ (strings.xml, styles.xml, ic_launcher_background.xml)
│   ├── app/src/main/res/xml/ (config.xml, file_paths.xml)
│   ├── app/src/main/res/mipmap-* & drawable-* (App icons & splash screens)
│   ├── app/src/main/assets/public/ (Compiled web app assets bundled into APK)
│   ├── build.gradle, settings.gradle, variables.gradle, gradle.properties
│   └── gradlew, gradlew.bat, gradle/wrapper/
├── web-src/          # Complete React + TypeScript + Tailwind CSS frontend source
│   ├── src/          # All components, contexts, hooks, types, lib, and image assets
│   ├── public/       # PWA icons (SVG, PNG 192/512/maskable, apple-touch-icon)
│   ├── index.html, package.json, tsconfig.json, vite.config.ts
│   ├── capacitor.config.json, metadata.json
├── server/           # Backend Express server & environment template
│   ├── server.ts
│   └── .env.example
├── firebase/         # Firebase schema, indexes, security rules, and project config
│   ├── firebase.json
│   ├── firestore.rules
│   ├── firestore.indexes.json
│   ├── storage.rules
│   ├── firebase-blueprint.json
│   ├── firebase-applet-config.json
│   └── security_spec.md
└── ci-cd/            # Automated GitHub Actions APK build workflow & guide
    ├── build-android-apk.yml
    └── ANDROID_APK_GUIDE.md
```

## Android Studio में कैसे खोलें (How to Open in Android Studio)

1. ZIP को Extract करें।
2. Android Studio खोलें → **Open** पर क्लिक करें।
3. **`android/`** (या `SRC/android/`) फोल्डर चुनें और **Gradle Sync** होने दें।
4. **Build → Build Bundle(s) / APK(s) → Build APK(s)** दबाएँ।

## Web + Capacitor से दोबारा Sync करने के लिए

```bash
npm install
npm run build
npx cap sync android
npx cap open android
```

> **Note:** Private secrets (जैसे `RAZORPAY_KEY_SECRET`, `GEMINI_API_KEY`) सुरक्षा के कारण export में शामिल नहीं किए गए हैं। कृपया इन्हें `.env.example` के अनुसार अपने server environment में सेट करें।
