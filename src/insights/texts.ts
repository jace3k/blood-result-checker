/**
 * Explanations in both languages. Facts follow MedlinePlus, NHS, MSD Manuals
 * and Medycyna Praktyczna (sources in docs/insights.md). Rules for edits:
 * say "often", never "you have"; no doses; no supplement without a test first.
 */
import type { Language } from '../app/i18n.ts';
import type { Param } from '../pipeline/params.ts';
import type { FindingKey, GroupKey } from './assess.ts';

export interface FindingText {
  title: string;
  /** What it means and what commonly causes it. */
  why: string;
  /** Things to do, most useful first. */
  todo: string[];
  /** Symptoms that should not wait. */
  alarm?: string;
}

export interface GroupText { name: string; role: string; ok: string; keep: string }

export interface InsightTexts {
  findings: Record<FindingKey, FindingText>;
  groups: Record<GroupKey, GroupText>;
  params: Record<Param, string>;
  moreUrl: string;
}

const en: InsightTexts = {
  moreUrl: 'https://medlineplus.gov/ency/article/003642.htm',
  groups: {
    red: {
      name: 'Red blood cells', role: 'carry oxygen around the body',
      ok: 'The amount, size and haemoglobin content of your red cells are within the lab’s ranges. This does not point to anaemia.',
      keep: 'To support them: iron from meat, fish, pulses and leafy greens, vitamin B12 from animal products or fortified food, and folate from vegetables.',
    },
    white: {
      name: 'White blood cells', role: 'fight infections',
      ok: 'The total number of white cells is within the lab’s range. There is no general sign of a strong infection or of a shortage.',
      keep: 'To support them: enough sleep, regular exercise, recommended vaccinations and no smoking.',
    },
    platelets: {
      name: 'Platelets', role: 'help blood to clot',
      ok: 'The number and size of your platelets are within the lab’s ranges, which is what normal clotting needs.',
      keep: 'To support them: little alcohol, and care with painkillers such as aspirin or ibuprofen unless a doctor recommends them.',
    },
  },
  findings: {
    anemiaSmall: {
      title: 'Low haemoglobin, small red cells',
      why: 'The blood carries less oxygen than usual, which can cause tiredness, paleness or getting out of breath. With small cells the most common reason is too little iron: from heavy periods, a diet low in iron, poor absorption or slow bleeding in the gut. Less often it is an inherited trait such as thalassaemia.',
      todo: [
        'Book a visit with your doctor and ask about a ferritin (iron stores) test.',
        'Eat iron-rich food: red meat, fish, lentils, beans, leafy greens. Vitamin C with the meal helps absorption, tea and coffee reduce it.',
        'Do not start iron tablets before the test. They can hide the cause, and too much iron is harmful.',
      ],
      alarm: 'Get help at once for chest pain, fainting, breathlessness at rest, or black or bloody stools.',
    },
    anemiaLarge: {
      title: 'Low haemoglobin, large red cells',
      why: 'The blood carries less oxygen than usual, which can cause tiredness or paleness. With large cells a common reason is too little vitamin B12 or folate. Alcohol, liver or thyroid problems and some medicines can do the same.',
      todo: [
        'Book a visit with your doctor and ask about vitamin B12 and folate tests.',
        'If you eat little or no animal food, or take metformin or stomach-acid medicines, mention it. They can lower B12.',
        'Cut down on alcohol and eat more leafy greens and pulses.',
        'Do not take folic acid on your own before B12 is tested. It can hide a B12 shortage.',
      ],
      alarm: 'Get help at once for chest pain, fainting or breathlessness at rest. See a doctor soon if you have numbness or tingling in hands or feet.',
    },
    anemia: {
      title: 'Low haemoglobin',
      why: 'The blood carries less oxygen than usual, which can cause tiredness, paleness or getting out of breath. Common causes are an early iron shortage, recent bleeding, a long-lasting illness or inflammation, kidney problems and pregnancy.',
      todo: [
        'Book a visit with your doctor to look for the cause. The next test is often ferritin.',
        'Mention heavy periods, recent illness or surgery, and all medicines you take.',
        'Do not start iron tablets before the test.',
      ],
      alarm: 'Get help at once for chest pain, fainting, breathlessness at rest, or black or bloody stools.',
    },
    redHigh: {
      title: 'High haemoglobin',
      why: 'The blood is thicker than usual. Often it is simply a lack of fluids before the test. Other common reasons are smoking, living at high altitude, sleep apnoea and lung disease. Rarely the bone marrow makes too many cells.',
      todo: [
        'Drink normally for a few days and ask your doctor about repeating the test.',
        'If you smoke, this is one more good reason to stop.',
        'Tell your doctor if you snore heavily, are sleepy during the day, or take testosterone.',
      ],
      alarm: 'Get help at once for chest pain, sudden breathlessness, a swollen painful leg, or sudden trouble with speech, vision or strength.',
    },
    smallCells: {
      title: 'Small red cells, haemoglobin still fine',
      why: 'Cells often get smaller before haemoglobin drops, so this can be an early sign of low iron. In some families small cells are an inherited, usually harmless trait.',
      todo: [
        'Ask your doctor about a ferritin (iron stores) test.',
        'Eat iron-rich food together with vitamin C, and keep tea and coffee between meals.',
        'Do not start iron tablets before the test.',
      ],
    },
    largeCells: {
      title: 'Large red cells, haemoglobin still fine',
      why: 'Common reasons are regular alcohol, too little vitamin B12 or folate, thyroid or liver problems and some medicines.',
      todo: [
        'Ask your doctor whether to test vitamin B12, folate, thyroid and liver.',
        'Cut down on alcohol. The cells usually return to normal size within a few months.',
        'Eat leafy greens and pulses, and make sure you have a source of B12.',
      ],
    },
    redIndices: {
      title: 'A detail outside the range, haemoglobin fine',
      why: 'Haemoglobin and cell size are fine, and those matter most. A single detail slightly outside the range is common and often means little. An uneven cell size (RDW) can sometimes be an early sign of low iron, B12 or folate.',
      todo: [
        'Mention it at your next visit.',
        'Compare it with earlier results. A steady change matters more than one number.',
      ],
    },
    redUnclear: {
      title: 'Outside the range, but the picture is incomplete',
      why: 'Haemoglobin (HGB) and cell size (MCV) matter most here, and at least one of them has no value or range. Without both, the app cannot say what this may mean.',
      todo: [
        'Check HGB and MCV on the printout. The lab usually marks results outside the range.',
        'Show the whole result to your doctor.',
      ],
    },
    nrbc: {
      title: 'Immature red cells found',
      why: 'In adults these cells normally stay in the bone marrow. They can appear when the body makes blood in a hurry, for example after heavy bleeding or during a serious illness. In newborns they are normal.',
      todo: ['Show the result to your doctor in the next few days, even if you feel well.'],
    },
    whiteLow: {
      title: 'Low white cell count',
      why: 'A recent viral infection is a common and passing reason. Some medicines, a B12 or folate shortage and autoimmune diseases can also lower the count. For some people a slightly low count is normal.',
      todo: [
        'Ask your doctor about repeating the test, together with a differential count that shows the types of white cells.',
        'List all medicines you take, including those without a prescription. Do not stop any on your own.',
      ],
      alarm: 'With a fever of 38 °C or more, contact a doctor the same day. During chemotherapy, go to hospital.',
    },
    whiteHigh: {
      title: 'High white cell count',
      why: 'Usually the body is reacting to something: an infection, inflammation, an injury, stress or hard exercise shortly before the test. Smoking, pregnancy and steroid medicines raise it too. Blood diseases are a rare cause.',
      todo: [
        'If you have been ill, repeat the test after you recover, as your doctor advises.',
        'If you feel well, ask your doctor about a differential count that shows the types of white cells.',
        'If you smoke, stopping can bring the count down.',
      ],
      alarm: 'See a doctor promptly for a high fever, or for night sweats, weight loss or swollen glands that do not go away.',
    },
    plateletsLow: {
      title: 'Low platelet count',
      why: 'Sometimes it is only an effect of the tube: platelets clump together and the machine counts too few. Real causes include viral infections, medicines, alcohol, liver disease, pregnancy and immune reactions.',
      todo: [
        'Ask your doctor about repeating the test, if needed in a tube with citrate, which prevents clumping.',
        'Until then avoid aspirin and ibuprofen, unless a doctor prescribed them to you.',
        'Limit alcohol, and be careful with contact sports.',
      ],
      alarm: 'Get help at once for bleeding that does not stop, blood in urine or stools, a severe headache, or many new bruises or tiny red dots on the skin.',
    },
    plateletsHigh: {
      title: 'High platelet count',
      why: 'Most often it is a reaction to an infection, inflammation, surgery or low iron, and it passes once the cause does. Rarely the bone marrow makes too many.',
      todo: [
        'Ask your doctor about repeating the test in a few weeks, and about a ferritin (iron stores) test.',
        'Mention recent infections, operations and long-lasting inflammation.',
      ],
      alarm: 'Get help at once for chest pain, a swollen painful leg, or sudden trouble with speech, vision or strength.',
    },
    plateletIndices: {
      title: 'A detail outside the range, platelet count fine',
      why: 'These numbers describe the size of platelets. With a normal platelet count, a change in them alone rarely means anything, and they depend on how long the sample waited in the lab.',
      todo: ['Nothing special to do. Mention it at your next visit.'],
    },
    plateletsUnclear: {
      title: 'Outside the range, but the platelet count is missing',
      why: 'These numbers describe the size of platelets. They mean little without the platelet count (PLT), which has no value or range here.',
      todo: ['Check PLT on the printout and show the whole result to your doctor.'],
    },
  },
  params: {
    WBC: 'all white cells together', RBC: 'number of red cells', HGB: 'haemoglobin, the protein that carries oxygen',
    HCT: 'haematocrit, the share of red cells in blood', MCV: 'average size of a red cell',
    MCH: 'haemoglobin in one red cell', MCHC: 'concentration of haemoglobin in red cells',
    'RDW-CV': 'how much red cells differ in size (%)', 'RDW-SD': 'how much red cells differ in size (fl)',
    'NRBC#': 'immature red cells, number', 'NRBC%': 'immature red cells, share', PLT: 'number of platelets',
    PCT: 'share of platelets in blood', MPV: 'average size of a platelet', PDW: 'how much platelets differ in size',
    'P-LCC': 'large platelets, number', 'P-LCR': 'large platelets, share',
  },
};

const pl: InsightTexts = {
  moreUrl: 'https://www.mp.pl/pacjent/badania_zabiegi/99884,morfologia-krwi',
  groups: {
    red: {
      name: 'Czerwone krwinki', role: 'roznoszą tlen po organizmie',
      ok: 'Liczba, wielkość i zawartość hemoglobiny w czerwonych krwinkach mieszczą się w normach laboratorium. Nic tu nie wskazuje na niedokrwistość.',
      keep: 'Co im służy: żelazo z mięsa, ryb, strączków i zielonych warzyw liściastych, witamina B12 z produktów zwierzęcych lub wzbogacanych oraz foliany z warzyw.',
    },
    white: {
      name: 'Białe krwinki', role: 'bronią przed zakażeniami',
      ok: 'Łączna liczba białych krwinek mieści się w normie laboratorium. Nie widać ogólnych oznak silnej infekcji ani ich niedoboru.',
      keep: 'Co im służy: dość snu, regularny ruch, zalecane szczepienia i niepalenie.',
    },
    platelets: {
      name: 'Płytki krwi', role: 'pomagają krwi krzepnąć',
      ok: 'Liczba i wielkość płytek mieszczą się w normach laboratorium, a tego potrzeba do prawidłowego krzepnięcia.',
      keep: 'Co im służy: mało alkoholu i ostrożność z lekami takimi jak aspiryna czy ibuprofen, jeśli nie zalecił ich lekarz.',
    },
  },
  findings: {
    anemiaSmall: {
      title: 'Niska hemoglobina, małe krwinki',
      why: 'Krew przenosi mniej tlenu niż zwykle, co może powodować zmęczenie, bladość lub zadyszkę. Przy małych krwinkach najczęstszą przyczyną jest niedobór żelaza: z powodu obfitych miesiączek, diety ubogiej w żelazo, słabego wchłaniania lub powolnego krwawienia z przewodu pokarmowego. Rzadziej jest to cecha wrodzona, na przykład talasemia.',
      todo: [
        'Umów wizytę u lekarza i zapytaj o badanie ferrytyny (zapasów żelaza).',
        'Jedz produkty bogate w żelazo: czerwone mięso, ryby, soczewicę, fasolę, zielone warzywa liściaste. Witamina C w posiłku ułatwia wchłanianie, a herbata i kawa je utrudniają.',
        'Nie zaczynaj brać żelaza przed badaniem. Może ukryć przyczynę, a jego nadmiar szkodzi.',
      ],
      alarm: 'Natychmiast szukaj pomocy przy bólu w klatce piersiowej, omdleniu, duszności w spoczynku albo czarnym lub krwistym stolcu.',
    },
    anemiaLarge: {
      title: 'Niska hemoglobina, duże krwinki',
      why: 'Krew przenosi mniej tlenu niż zwykle, co może powodować zmęczenie lub bladość. Przy dużych krwinkach częstą przyczyną jest niedobór witaminy B12 lub folianów. Podobnie działają alkohol, choroby wątroby lub tarczycy i niektóre leki.',
      todo: [
        'Umów wizytę u lekarza i zapytaj o badanie witaminy B12 i folianów.',
        'Powiedz, jeśli jesz mało produktów zwierzęcych albo bierzesz metforminę lub leki zmniejszające wydzielanie kwasu żołądkowego. Mogą obniżać poziom B12.',
        'Ogranicz alkohol, jedz więcej zielonych warzyw liściastych i strączków.',
        'Nie bierz samodzielnie kwasu foliowego przed zbadaniem B12. Może ukryć jej niedobór.',
      ],
      alarm: 'Natychmiast szukaj pomocy przy bólu w klatce piersiowej, omdleniu lub duszności w spoczynku. Przy drętwieniu lub mrowieniu dłoni albo stóp szybko zgłoś się do lekarza.',
    },
    anemia: {
      title: 'Niska hemoglobina',
      why: 'Krew przenosi mniej tlenu niż zwykle, co może powodować zmęczenie, bladość lub zadyszkę. Częste przyczyny to początek niedoboru żelaza, niedawne krwawienie, przewlekła choroba lub stan zapalny, choroby nerek i ciąża.',
      todo: [
        'Umów wizytę u lekarza, aby znaleźć przyczynę. Kolejnym badaniem jest często ferrytyna.',
        'Powiedz o obfitych miesiączkach, niedawnych chorobach lub operacjach i o wszystkich przyjmowanych lekach.',
        'Nie zaczynaj brać żelaza przed badaniem.',
      ],
      alarm: 'Natychmiast szukaj pomocy przy bólu w klatce piersiowej, omdleniu, duszności w spoczynku albo czarnym lub krwistym stolcu.',
    },
    redHigh: {
      title: 'Wysoka hemoglobina',
      why: 'Krew jest gęstsza niż zwykle. Często to po prostu skutek małej ilości płynów przed badaniem. Inne częste przyczyny to palenie, życie na dużej wysokości, bezdech senny i choroby płuc. Rzadko szpik wytwarza za dużo krwinek.',
      todo: [
        'Przez kilka dni pij normalną ilość płynów i zapytaj lekarza o powtórzenie badania.',
        'Jeśli palisz, to kolejny dobry powód, by przestać.',
        'Powiedz lekarzowi, jeśli głośno chrapiesz, odczuwasz senność w dzień lub przyjmujesz testosteron.',
      ],
      alarm: 'Natychmiast szukaj pomocy przy bólu w klatce piersiowej, nagłej duszności, bolesnym obrzęku nogi albo nagłych zaburzeniach mowy, widzenia lub siły.',
    },
    smallCells: {
      title: 'Małe krwinki, hemoglobina jeszcze w porządku',
      why: 'Krwinki często maleją, zanim spadnie hemoglobina, więc może to być wczesny znak niedoboru żelaza. W niektórych rodzinach małe krwinki są cechą wrodzoną, zwykle nieszkodliwą.',
      todo: [
        'Zapytaj lekarza o badanie ferrytyny (zapasów żelaza).',
        'Jedz produkty bogate w żelazo razem z witaminą C, a herbatę i kawę pij między posiłkami.',
        'Nie zaczynaj brać żelaza przed badaniem.',
      ],
    },
    largeCells: {
      title: 'Duże krwinki, hemoglobina jeszcze w porządku',
      why: 'Częste przyczyny to regularne picie alkoholu, niedobór witaminy B12 lub folianów, choroby tarczycy lub wątroby i niektóre leki.',
      todo: [
        'Zapytaj lekarza, czy zbadać witaminę B12, foliany, tarczycę i wątrobę.',
        'Ogranicz alkohol. Krwinki zwykle wracają do normalnej wielkości w ciągu kilku miesięcy.',
        'Jedz zielone warzywa liściaste i strączki oraz zadbaj o źródło B12.',
      ],
    },
    redIndices: {
      title: 'Szczegół poza normą, hemoglobina w porządku',
      why: 'Hemoglobina i wielkość krwinek są w porządku, a to one znaczą najwięcej. Pojedynczy wskaźnik nieco poza normą zdarza się często i zwykle niewiele znaczy. Nierówna wielkość krwinek (RDW) bywa wczesnym znakiem niedoboru żelaza, B12 lub folianów.',
      todo: [
        'Wspomnij o tym przy najbliższej wizycie.',
        'Porównaj z wcześniejszymi wynikami. Stała zmiana znaczy więcej niż jedna liczba.',
      ],
    },
    redUnclear: {
      title: 'Poza normą, ale obraz jest niepełny',
      why: 'Najważniejsze są tu hemoglobina (HGB) i wielkość krwinek (MCV), a co najmniej jednej z nich brakuje wartości lub normy. Bez obu aplikacja nie powie, co to może znaczyć.',
      todo: [
        'Sprawdź HGB i MCV na wydruku. Laboratorium zwykle oznacza wyniki poza normą.',
        'Pokaż cały wynik lekarzowi.',
      ],
    },
    nrbc: {
      title: 'Obecne niedojrzałe czerwone krwinki',
      why: 'U dorosłych te komórki zwykle nie opuszczają szpiku. Mogą się pojawić, gdy organizm szybko wytwarza krew, na przykład po dużym krwawieniu lub w ciężkiej chorobie. U noworodków są normalne.',
      todo: ['Pokaż wynik lekarzowi w ciągu najbliższych dni, nawet jeśli czujesz się dobrze.'],
    },
    whiteLow: {
      title: 'Mało białych krwinek',
      why: 'Częstą i przejściową przyczyną jest niedawna infekcja wirusowa. Liczbę białych krwinek obniżają też niektóre leki, niedobór B12 lub folianów i choroby autoimmunologiczne. U części osób nieco niższy wynik jest normalny.',
      todo: [
        'Zapytaj lekarza o powtórzenie badania z rozmazem, który pokazuje rodzaje białych krwinek.',
        'Spisz wszystkie przyjmowane leki, także te bez recepty. Nie odstawiaj ich samodzielnie.',
      ],
      alarm: 'Przy gorączce 38 °C lub wyższej skontaktuj się z lekarzem tego samego dnia. W trakcie chemioterapii jedź do szpitala.',
    },
    whiteHigh: {
      title: 'Dużo białych krwinek',
      why: 'Zwykle organizm na coś reaguje: na infekcję, stan zapalny, uraz, stres lub duży wysiłek tuż przed badaniem. Podnoszą je też palenie, ciąża i leki sterydowe. Choroby krwi są rzadką przyczyną.',
      todo: [
        'Jeśli to był czas choroby, powtórz badanie po wyzdrowieniu, zgodnie z zaleceniem lekarza.',
        'Jeśli czujesz się dobrze, zapytaj lekarza o rozmaz, który pokazuje rodzaje białych krwinek.',
        'Jeśli palisz, rzucenie palenia może obniżyć ten wynik.',
      ],
      alarm: 'Szybko zgłoś się do lekarza przy wysokiej gorączce albo gdy nie mijają nocne poty, chudnięcie lub powiększone węzły chłonne.',
    },
    plateletsLow: {
      title: 'Mało płytek krwi',
      why: 'Czasem to tylko efekt probówki: płytki się zlepiają i aparat liczy ich za mało. Prawdziwe przyczyny to między innymi infekcje wirusowe, leki, alkohol, choroby wątroby, ciąża i reakcje odpornościowe.',
      todo: [
        'Zapytaj lekarza o powtórzenie badania, w razie potrzeby w probówce z cytrynianem, który zapobiega zlepianiu.',
        'Do tego czasu unikaj aspiryny i ibuprofenu, chyba że przepisał je lekarz.',
        'Ogranicz alkohol i uważaj przy sportach kontaktowych.',
      ],
      alarm: 'Natychmiast szukaj pomocy przy krwawieniu, które nie ustaje, krwi w moczu lub stolcu, silnym bólu głowy albo wielu nowych siniakach lub drobnych czerwonych kropkach na skórze.',
    },
    plateletsHigh: {
      title: 'Dużo płytek krwi',
      why: 'Najczęściej to reakcja na infekcję, stan zapalny, operację lub niedobór żelaza i mija razem z przyczyną. Rzadko szpik wytwarza ich za dużo.',
      todo: [
        'Zapytaj lekarza o powtórzenie badania za kilka tygodni i o badanie ferrytyny (zapasów żelaza).',
        'Powiedz o niedawnych infekcjach, operacjach i przewlekłych stanach zapalnych.',
      ],
      alarm: 'Natychmiast szukaj pomocy przy bólu w klatce piersiowej, bolesnym obrzęku nogi albo nagłych zaburzeniach mowy, widzenia lub siły.',
    },
    plateletIndices: {
      title: 'Szczegół poza normą, liczba płytek w porządku',
      why: 'Te liczby opisują wielkość płytek. Przy prawidłowej liczbie płytek sama ich zmiana rzadko coś znaczy, a na wynik wpływa też to, jak długo próbka czekała w laboratorium.',
      todo: ['Nie musisz nic robić. Wspomnij o tym przy najbliższej wizycie.'],
    },
    plateletsUnclear: {
      title: 'Poza normą, ale brakuje liczby płytek',
      why: 'Te liczby opisują wielkość płytek. Niewiele mówią bez liczby płytek (PLT), która nie ma tu wartości lub normy.',
      todo: ['Sprawdź PLT na wydruku i pokaż cały wynik lekarzowi.'],
    },
  },
  params: {
    WBC: 'wszystkie białe krwinki', RBC: 'liczba czerwonych krwinek', HGB: 'hemoglobina, białko przenoszące tlen',
    HCT: 'hematokryt, udział czerwonych krwinek we krwi', MCV: 'średnia wielkość czerwonej krwinki',
    MCH: 'ilość hemoglobiny w jednej krwince', MCHC: 'stężenie hemoglobiny w krwinkach',
    'RDW-CV': 'zróżnicowanie wielkości krwinek (%)', 'RDW-SD': 'zróżnicowanie wielkości krwinek (fl)',
    'NRBC#': 'niedojrzałe czerwone krwinki, liczba', 'NRBC%': 'niedojrzałe czerwone krwinki, udział', PLT: 'liczba płytek krwi',
    PCT: 'udział płytek we krwi', MPV: 'średnia wielkość płytki', PDW: 'zróżnicowanie wielkości płytek',
    'P-LCC': 'duże płytki, liczba', 'P-LCR': 'duże płytki, udział',
  },
};

export const insightTexts: Record<Language, InsightTexts> = { en, pl };
