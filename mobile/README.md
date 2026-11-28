# Affin Connect Mobile (Android & iOS)

Native React Native (Expo) mobile application for the **Affin Connect** marketplace, located inside `/mobile` alongside the existing React + Vite web app and Express/Vercel backend.

- **Android package:** `com.affinconnect.app`
- **iOS bundle identifier:** `com.affinconnect.app`
- **Navigation:** Expo Router with bottom tabs (**Home**, **Discover Shops**, **Cart**, **More**) plus native stack routes for Shop Details, real-time Buyer–Seller Chat (`trade_chats`), Messages Inbox, Auth, Seller Portal, and Create/Edit Shop Profile.
- **Styling:** NativeWind (Tailwind CSS for React Native) matching Affin Connect's warm alabaster light editorial theme (`#F3F6F4` canvas, `#FCFDFC` ivory cards, `#0F4C44` deep teal, `#047857` emerald).
- **Backend & Data Reuse:** Connects directly to the existing deployed Affin Connect API (`/api/shops`, `/api/shops/me`, `/api/shops/:shopId`, etc.) and the shared Firebase Auth & Firestore database (`shops`, `products`, `users`, `orders`, `trade_chats`).

---

## 1. Prerequisites

- **Node.js** 20+ and **npm**
- **Expo Go** installed on your physical Android or iOS device (for instant local previews)
- **EAS CLI** (`npm install -g eas-cli`) and an Expo account (for native Android APK/AAB and iOS IPA builds)

---

## 2. Environment Configuration

Create `mobile/.env` from `mobile/.env.example` and populate your Firebase Web SDK credentials and API URL:

```bash
cd mobile
cp .env.example .env
```

Required variables in `mobile/.env`:

```env
EXPO_PUBLIC_API_BASE_URL=https://affin-connect.vercel.app
EXPO_PUBLIC_FIREBASE_API_KEY=your-firebase-web-api-key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-gcp-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
EXPO_PUBLIC_FIREBASE_APP_ID=your-firebase-app-id
EXPO_PUBLIC_FIREBASE_DATABASE_ID=ai-studio-bcec819d-4eea-4847-b776-a2071d5399a2
```

> **Local backend testing:** If running the root Express server locally on port 3000, set `EXPO_PUBLIC_API_BASE_URL` to your computer's LAN IP (for example `http://192.168.1.25:3000`) instead of `localhost` so a physical phone running Expo Go can reach it.

---

## 3. Install Dependencies

```bash
cd mobile
npm install
```

---

## 4. Run Locally with Expo Go

Start the Expo development server:

```bash
cd mobile
npx expo start
```

- **Android (Expo Go):** Open the Expo Go app and scan the terminal QR code, or run `npm run android` if an Android emulator is running.
- **iOS (Expo Go):** Scan the QR code with the iOS Camera app to launch in Expo Go, or run `npm run ios` on macOS with Xcode Simulator.
- **Clear Metro cache (if env vars or Tailwind classes change):**

```bash
npx expo start --clear
```

---

## 5. Typecheck & Unit Tests

```bash
cd mobile
npm run lint
npm test
```

---

## 6. Build Native Android & iOS Binaries with EAS Build

Install EAS CLI and authenticate with your Expo account:

```bash
npm install -g eas-cli
eas login
```

Initialize or link your EAS project inside `/mobile`:

```bash
cd mobile
eas build:configure
```

Configure the same `EXPO_PUBLIC_*` environment variables as EAS environment variables/secrets (for example via the Expo dashboard or `eas env:create`) before building.

### Android Builds

- **Internal installable APK (testing on Android phones):**

```bash
cd mobile
eas build --platform android --profile preview
```

- **Google Play Store App Bundle (AAB):**

```bash
cd mobile
eas build --platform android --profile production
```

### iOS Builds

- **TestFlight / App Store IPA (requires an Apple Developer account):**

```bash
cd mobile
eas build --platform ios --profile production
```

- **Build both Android and iOS together:**

```bash
cd mobile
eas build --platform all --profile production
```

### Submit to App Stores (Optional)

```bash
cd mobile
eas submit --platform android
eas submit --platform ios
```
