# PriceBasket

A shopping list app that estimates what a trip will cost from prices you recorded yourself.
Expo (React Native), TypeScript. All data stays on the phone.

## Run it on a phone

1. Install Node.js 22 on your computer and **Expo Go** on the phone. Expo Go must support SDK 58.
2. In this folder:

   ```sh
   npm install
   npx expo start
   ```

3. Scan the QR code with Expo Go. Both devices need the same Wi-Fi. If it cannot connect, use `npx expo start --tunnel`.

## Install it on Android

Every push to `main` builds an APK. On the phone, open
<https://github.com/fgvcurioso/ShoppingHelper/releases/download/android/pricebasket.apk>, then open the file.
Installing a newer build over the old one keeps your data. Uninstalling the app deletes it, so save a backup first.

The APK is signed with React Native's public debug key. That is fine for personal use, but install it only from
this repository, and create a private key before sharing the app more widely.

## Import prices from photos

1. In the app: **Prices → Import from photos → Copy instructions for Claude**.
2. Paste them into a Claude chat with photos of shelf labels, receipts or flyers.
3. Copy the reply and paste it back into the app. Review the prices, then save.

One price per line; `size` and `notes` may be empty. Lines without `|` are ignored.

```
date | store | product | size | price | notes
2026-12-21 | Costco | Yupik cocoa powder | 700 g | 14.49 | no tax
```

`notes` can hold `sale`, `tax`, `no tax` and `check` (highlighted for review).

## How the estimate works

- The expected price is the **latest regular price** at that store. Sale prices are kept in the history, but are used only when nothing else is known.
- An item never priced at a store borrows the cheapest price known elsewhere, so store totals cover the same items.
- An item listed as an amount (`5 L`) is rounded up to whole packages. Items sold by weight are proportional.
- An item listed without an amount counts **packages**, whatever their size. To compare a 4 L milk with an 8 L one fairly, list `8 L milk`.
- Tax is added only to products marked taxable.

## Layout

| Path | Contents |
| --- | --- |
| `src/core` | Pure logic: types, units, text parser, estimates, state changes, backup validation |
| `src/platform` | Storage (SQLite on phone, localStorage on web) and backup files |
| `src/store.ts` | App state, saved after every change |
| `src/ui` | Theme and shared components |
| `app` | Screens (expo-router) |
| `tests` | Unit tests for `src/core` |

```sh
npm test
npm run typecheck
```
