# RERA Saathi Android companion

Kotlin WebView shell for the agentic website (Open Agentic Web spec §7 mobile
extension): loads the published site (with its in-browser agent runtime), adds
native bottom navigation (Check / Assistant / Receipts deep links + Share), and
exposes one narrow JS bridge (`window.ReraSaathi.share/openExternal`). The app
holds no credentials — LLM keys stay in the WebView's origin storage, managed
by the site's runtime settings.

## Build

```bash
./gradlew assembleDebug     # SITE_URL = http://10.0.2.2:8090/ (emulator -> host dev server)
./gradlew assembleRelease   # SITE_URL = https://vipulgote1999.github.io/rera-saathi/
```

Requires JDK 17 + Android SDK 35. Gradle wrapper 9.4.1 / AGP 9.2.1 (AGP 9 has
built-in Kotlin support — no separate Kotlin plugin).

## Test

```bash
emulator -avd <your-avd> -no-window &
adb install -r app/build/outputs/apk/debug/app-debug.apk
maestro test ../maestro/android-app.yaml
```

The Maestro flow asserts the native shell (bottom-nav labels + taps); WebView
DOM text is not exposed in the Android hierarchy, so web-content assertions
live in the Chromium flows (`../maestro/web-*.yaml`). A rendered emulator
screenshot is at `../docs/shots/android-app.png`.

## Signing a release (for distribution outside this repo)

`assembleRelease` produces an unsigned APK. To sign with your own keystore
(keep it secret — never commit `*.jks`/`*.keystore`; both are gitignored):

```bash
keytool -genkeypair -keystore release.jks -alias rera -keyalg RSA -keysize 2048 \
  -validity 10000 -dname "CN=<your name>, O=<org>, C=IN"
$ANDROID_HOME/build-tools/36.0.0/apksigner sign \
  --ks release.jks --ks-key-alias rera \
  --out app-release-signed.apk app/build/outputs/apk/release/app-release-unsigned.apk
$ANDROID_HOME/build-tools/36.0.0/apksigner verify --print-certs app-release-signed.apk
```

Signing was verified end-to-end (2026-12-13) using a throwaway test keystore
(outside the repo); `apksigner verify` printed the signer certificate.
