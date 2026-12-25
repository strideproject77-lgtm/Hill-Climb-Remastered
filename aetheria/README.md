# Aetheria: Realms Unbound

Aetheria is a new, independent anime-fantasy open-world action RPG project. It is inspired by the broad idea of exploring a large archipelago and mastering supernatural abilities, but uses original world regions, names, power identities, art direction and implementation.

## Current playable foundation

- A large 12,000 × 9,000 world space with six separated island regions.
- Smooth camera-follow exploration, keyboard controls and a mobile virtual joystick.
- Four original elemental ability types with distinct costs, ranges, cooldowns and damage.
- Targeted projectile combat against roaming world guardians.
- Region discovery, level progression, vitality and regenerating essence HUD.
- Responsive browser interface with mobile safe-area handling.

This is the first playable foundation, not a claim that the complete online RPG is finished. Multiplayer, persistence, quests, inventory, full enemy AI, art assets, audio and the expanded world remain planned implementation work.

## Run on the web

Requirements: Node.js 22 or newer.

```sh
cd aetheria
npm install
npm test
npm run dev
```

Vite prints the local URL. Build a static web release with `npm run build`; output is in `dist/`.

## Android

```sh
cd aetheria
npm install
npm run build
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

The GitHub Actions Android workflow performs this on every push to this branch and uploads the debug APK artifact.

## iOS

```sh
cd aetheria
npm install
npm run build
npx cap add ios
npx cap sync ios
```

Open `ios/App/App.xcodeproj` in Xcode to configure signing and archive an installable IPA. The GitHub Actions macOS workflow also performs an unsigned iPhone-device compile as a build verification; an unsigned app is not directly installable. Codemagic's `aetheria-ios-ipa` workflow is configured for Ad Hoc signing and requires the matching Apple signing certificate and provisioning profile to be added to the Codemagic team.

## Targets

- Web: Vite static build / GitHub Pages.
- Android: Capacitor native shell, Android Gradle build.
- iOS: Capacitor native shell, Xcode device build and Codemagic signed IPA.

All targets use the same game source under `src/`.
