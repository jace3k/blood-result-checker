# Blood result checker

Reads printed blood counts (morfologia krwi) with a phone camera, entirely on
the device. It copies printed values. It does not interpret them or give
medical advice.

Point the camera at the table and hold still, or use a photo. The app reads the
values, flags doubtful ones, and saves them in the browser after you confirm
them. It works offline after the first load. Polish and English.

Deployment: [DEPLOY.md](DEPLOY.md).

```sh
npm install
npm run dev           # app on http://localhost:5173
npm run build && npm run preview

npm test
npm run generate      # recreate test-synthetic/ (made-up values)
npm run accuracy      # measure test-synthetic/ and test-photos/ separately
npm run accuracy -- synthetic --only fold --verbose --debug
npm run tune          # compare OCR settings on cut-out cells
npm run icons         # redraw the app icons
npm run build && npm run test:browser   # app in Chromium, simulated camera
```

## Trying it on a phone

Browsers allow the camera only on `localhost` or over HTTPS.

- **Android, by USB:** turn on USB debugging, run `npm run dev`, open
  `chrome://inspect` in Chrome on the computer, choose "Port forwarding", add
  `5173` -> `localhost:5173`, then open `http://localhost:5173` on the phone.
- **Any phone, by Wi-Fi:** run `npm run dev:phone` and open the "Network"
  address on the phone. The certificate is self-made, so accept the warning.
  Under WSL2 the address is reachable only with mirrored networking
  (`networkingMode=mirrored` in `.wslconfig`) or a port forward in Windows.

Synthetic results do not prove real-world accuracy. See
[test-photos/README.md](test-photos/README.md) for adding real photos.

- `src/app/` is the user interface; OCR runs in a worker
- `src/pipeline/` runs unchanged in Node and in browsers
- `src/pipeline/config.ts` holds every tuning parameter
- `scripts/` generates, measures and tunes
