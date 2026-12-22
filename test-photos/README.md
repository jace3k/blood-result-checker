# Real test photos

Put real photos of printed results here to measure accuracy on them. This is
medical data: git ignores everything in this folder except this file. Photos
stay on your computer; the scripts never send them anywhere.

## Photos

- JPEG, PNG or WebP. Convert HEIC (the iPhone default) to JPEG first.
- Use the original file. Messengers shrink photos and ruin small print.
- Cover or crop out name, PESEL and other personal details if you can.
- Name them `<report>-<conditions>.jpg`, in lower case without spaces:
  `a-flat.jpg`, `a-tilt.jpg`, `b-shadow.jpg`, `b-fold.jpg`. Photos of the same
  sheet share the first part. Do not use a patient's name.

Useful conditions: flat, tilt, angle, shadow, fold, dim, blur. Several photos
of 3-5 different sheets say more than many photos of one.

## Correct values: `expected.json`

Create `test-photos/expected.json`, with one entry per photo:

```json
{
  "a-flat.jpg": {
    "WBC": "6,42",
    "RBC": "4,85",
    "HGB": "14,1",
    "NRBC#": null,
    "ranges": { "WBC": "4,0-10,0", "HCT": "40-52", "NRBC%": "0" }
  }
}
```

- Copy values from the paper, not from the app.
- Write them as text, exactly as printed: decimal comma, all digits (`"4,80"`,
  not `"4,8"`).
- `null` means the report does not contain this parameter.
- A parameter you leave out is not checked.
- `ranges` (optional) holds the reference ranges, without spaces.
- Names: `WBC` `RBC` `HGB` `HCT` `MCV` `MCH` `MCHC` `RDW-CV` `RDW-SD` `NRBC#`
  `NRBC%` `PLT` `PCT` `MPV` `PDW` `P-LCC` `P-LCR`

## Run

```sh
npm run accuracy -- photos            # results and errors
npm run accuracy -- photos --debug    # also saves cell crops to .debug/
npm run tune -- photos                # compares OCR settings
```

Tuning parameters are in `src/pipeline/config.ts`.
