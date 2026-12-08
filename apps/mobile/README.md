# Slightly Heroic — Client

The mobile game client for **Slightly Heroic**, built with [Expo](https://expo.dev) (React Native, TypeScript).

The backend lives in the sibling repo `slightly-heroic-api`.

## Requirements

- Node.js 20+ (22 LTS recommended)
- The [Expo Go](https://expo.dev/go) app on a phone, or an Android emulator / iOS simulator

## Getting started

```bash
npm install
npm start          # start the Expo dev server, then scan the QR code with Expo Go
```

Other scripts:

```bash
npm run android    # open on an Android device/emulator
npm run ios        # open on iOS (macOS only)
npm run web        # run in the browser (needs web deps: npx expo install react-dom react-native-web)
npx tsc --noEmit   # typecheck
```

Add packages with `npx expo install <package>` so versions stay compatible with the Expo SDK.

## Project layout

```
App.tsx      root component
index.ts     entry point
app.json     Expo app config
assets/      icons and splash images
```
