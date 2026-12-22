# How results are explained

The app gives general information, not a diagnosis.

- A value is judged only by the range printed on the same report, which the user
  confirms. Without a range it is "not assessed".
- Within range but no further from a limit than a tenth of the range's width
  counts as "close to a limit". This is a choice made for this app. The verdict
  stays the same. No lower side where the range starts at zero.
- The rules are in `src/insights/assess.ts`, the texts in
  `src/insights/texts.ts` (combinations) and `details.ts` (each value, both sides).
- "Contact a doctor today" is a cautious limit chosen for this app, relative to
  the printed range: HGB below 0.65 × lower or above 1.2 × upper limit, WBC 0.5
  and 2.5, PLT 0.35 and 2.2. It does not come from a guideline.
- No text has been checked by a doctor yet. Have one review them before offering
  the app to others. Software that interprets results may also count as a medical
  device under EU law (MDR).

## Sources

- Low haemoglobin and cell size: MedlinePlus on
  [anemia](https://medlineplus.gov/anemia.html),
  [MCV](https://medlineplus.gov/lab-tests/mcv-mean-corpuscular-volume/) and
  [red cell indices](https://medlineplus.gov/lab-tests/red-blood-cell-rbc-indices/)
- Haematocrit: [MedlinePlus](https://medlineplus.gov/lab-tests/hematocrit-test/)
- RDW: [MedlinePlus](https://medlineplus.gov/lab-tests/rdw-red-cell-distribution-width/),
  [Cleveland Clinic](https://my.clevelandclinic.org/health/diagnostics/22980-rdw-blood-test)
- MCHC: [Healthline](https://www.healthline.com/health/high-mchc),
  [Wikipedia](https://en.wikipedia.org/wiki/Mean_corpuscular_hemoglobin_concentration)
- Platelet indices: [MLO](https://www.mlo-online.com/continuing-education/article/53069909/platelet-indices-underappreciated-diagnostic-prognostic-tool)
- White cells: [MedlinePlus](https://medlineplus.gov/lab-tests/white-blood-count-wbc/),
  [NHS](https://www.nhs.uk/conditions/low-white-blood-cell-count/),
  [Cleveland Clinic](https://my.clevelandclinic.org/health/diseases/17706-low-white-blood-cell-count)
- Platelets: [MSD Manual](https://www.merckmanuals.com/professional/hematology/thrombocytopenia-and-platelet-dysfunction/overview-of-platelet-disorders),
  [StatPearls](https://www.ncbi.nlm.nih.gov/sites/books/NBK542208/),
  [Mayo Clinic](https://www.mayoclinic.org/diseases-conditions/thrombocytopenia/symptoms-causes/syc-20378293)
- Blood counts in Polish: [Medycyna Praktyczna](https://www.mp.pl/pacjent/badania_zabiegi/99884,morfologia-krwi)
