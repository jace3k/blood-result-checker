/**
 * What each value measures and what its lower and upper side can mean, in both
 * languages. Same rules as in texts.ts. The `near` texts are shown for results
 * that are still within the range, so they must not sound like a problem.
 */
import type { Language } from '../app/i18n.ts';
import type { Param } from '../pipeline/params.ts';

export interface Side {
  /** What a result beyond this limit can mean. */
  beyond: string;
  /** What to know or do when the result is within range but close to it. */
  near: string;
}

export interface Detail {
  about: string;
  /** Null where a result cannot be too low. */
  low: Side | null;
  high: Side;
}

const enPlatelets = 'On its own this means little. Look at the platelet count (PLT) first.';
const enRdw: Omit<Detail, 'about'> = {
  low: {
    beyond: 'The cells are very similar in size. This is not considered a problem.',
    near: 'Your red cells are very even in size. There is nothing to do about it.',
  },
  high: {
    beyond: 'The cells differ in size more than usual. Common reasons are too little iron, vitamin B12 or folate, recent bleeding, or recovery after treating a shortage.',
    near: 'Uneven cell size can come before other signs of low iron, B12 or folate. Eat varied sources of all three, and compare this number with your next test.',
  },
};
const enNrbc: Omit<Detail, 'about'> = {
  low: null,
  high: {
    beyond: 'The body may be making blood in a hurry, for example after heavy bleeding or during a serious illness. In adults a doctor should see this result.',
    near: 'A trace is still within your lab’s range. Mention it at your next visit.',
  },
};
const enLarge: Omit<Detail, 'about'> = {
  low: { beyond: 'There are few large platelets. With a normal platelet count this rarely matters.', near: enPlatelets },
  high: { beyond: 'There are many large, usually young platelets. This can happen when the body replaces used-up platelets faster.', near: enPlatelets },
};

const en: Record<Param, Detail> = {
  WBC: {
    about: 'Counts all white cells, which defend the body against infections. The number changes from day to day and even within one day.',
    low: {
      beyond: 'Often a passing effect of a viral infection. Some medicines, a B12 or folate shortage and autoimmune diseases can also cause it.',
      near: 'Many healthy people always have a count like this. If you have just had a viral infection, it often rises again by itself. Compare it with earlier results.',
    },
    high: {
      beyond: 'Usually a reaction to an infection, inflammation, stress or hard exercise. Smoking, pregnancy and steroid medicines raise it too.',
      near: 'A cold, stress, exercise before the test or smoking can be enough to raise it this far. Next time, take the test rested and healthy to compare.',
    },
  },
  RBC: {
    about: 'Counts the red cells, which carry oxygen. It is read together with haemoglobin and cell size.',
    low: {
      beyond: 'Can go with anaemia: from too little iron, B12 or folate, from bleeding, or from kidney disease. In pregnancy the blood is naturally more diluted.',
      near: 'Haemoglobin (HGB) tells more than this number. If that is well within range, simply compare both with your next test.',
    },
    high: {
      beyond: 'Often a lack of fluids before the test. Smoking, high altitude, sleep apnoea and lung disease raise it too. Many small cells can be an inherited trait.',
      near: 'You may have drunk too little before the test. Next time drink water as usual that morning, unless your lab says otherwise.',
    },
  },
  HGB: {
    about: 'The protein in red cells that carries oxygen from the lungs to the whole body. It is the main number for recognising anaemia.',
    low: {
      beyond: 'This is called anaemia. The most common reason is too little iron. Others are a B12 or folate shortage, bleeding, long-lasting illness and pregnancy.',
      near: 'Iron stores can run low before haemoglobin falls below the limit. Eat iron-rich food with vitamin C. If you are often tired or have heavy periods, ask your doctor about a ferritin test.',
    },
    high: {
      beyond: 'The blood is thicker than usual: often from a lack of fluids, also from smoking, high altitude, sleep apnoea or lung disease.',
      near: 'Drink enough, also on the day before a test. If you smoke, it is a likely reason, and stopping helps.',
    },
  },
  HCT: {
    about: 'Shows what share of the blood is red cells. The rest is mostly plasma, so the amount of fluid in the body changes it.',
    low: {
      beyond: 'Usually goes with low haemoglobin and has the same causes. It also falls in pregnancy and after receiving a lot of fluid.',
      near: 'Look at haemoglobin (HGB) next to it. If both are near their lower limits, iron-rich food and a comparison with your next test make sense.',
    },
    high: {
      beyond: 'Most often a lack of fluids. Smoking, high altitude, sleep apnoea and lung disease can also raise it.',
      near: 'Even mild dehydration can raise it this far. Drink regularly through the day, more in hot weather and when you exercise.',
    },
  },
  MCV: {
    about: 'The average size of a red cell. It helps to find the cause when haemoglobin is low.',
    low: {
      beyond: 'Small cells most often mean too little iron. In some families they are an inherited trait, such as thalassaemia.',
      near: 'Cells get smaller when iron runs low. Eat iron-rich food, and drink tea and coffee between meals. If the number keeps falling from test to test, ask about ferritin.',
    },
    high: {
      beyond: 'Large cells often come from regular alcohol or too little B12 or folate. Thyroid or liver problems and some medicines can do the same.',
      near: 'Alcohol and a low intake of B12 or folate push it up. Drink less alcohol, eat leafy greens, and make sure you get B12, especially on a plant-based diet.',
    },
  },
  MCH: {
    about: 'The average amount of haemoglobin in one red cell. It usually rises and falls together with cell size (MCV).',
    low: {
      beyond: 'The cells hold little haemoglobin. The usual reason is too little iron, less often an inherited trait such as thalassaemia.',
      near: 'It can be an early hint of falling iron stores, above all if cell size (MCV) is near its lower limit too. Eat iron-rich food and compare it with your next test.',
    },
    high: {
      beyond: 'Larger cells hold more haemoglobin, so the reasons are the same as for a high MCV: alcohol, too little B12 or folate, thyroid or liver problems.',
      near: 'Check cell size (MCV). If it is near its upper limit too, less alcohol and enough B12 and folate can help.',
    },
  },
  MCHC: {
    about: 'Shows how densely haemoglobin is packed in red cells. It changes little, so labs also use it to check the sample.',
    low: {
      beyond: 'The cells are paler than usual, most often because of too little iron.',
      near: 'Alone it says little. If haemoglobin or cell size is near the lower limit too, iron is worth a closer look.',
    },
    high: {
      beyond: 'Often an effect of the sample, such as cells clumping in the cold or damaged cells. Rarely the cause is a condition in which red cells are round or break down early.',
      near: 'Usually it means nothing, and the way the sample was handled can shift it. There is nothing to do about it.',
    },
  },
  'RDW-CV': { about: 'Shows how much red cells differ in size, as a percentage of their average size.', ...enRdw },
  'RDW-SD': { about: 'Shows how much red cells differ in size, measured directly in femtolitres. RDW-CV describes the same thing as a percentage.', ...enRdw },
  'NRBC#': { about: 'Counts immature red cells that still have a nucleus. In healthy adults they stay in the bone marrow, so the result is usually zero.', ...enNrbc },
  'NRBC%': { about: 'Compares the number of immature red cells with white cells. In healthy adults it is usually zero.', ...enNrbc },
  PLT: {
    about: 'Counts platelets, which stop bleeding by closing damaged spots in blood vessels.',
    low: {
      beyond: 'Sometimes platelets only clumped in the tube. Real reasons include viral infections, medicines, alcohol, liver disease and pregnancy.',
      near: 'Many healthy people have a count like this, and it is enough for clotting. Limit alcohol, and compare the number with earlier results. A steady fall is worth showing to a doctor.',
    },
    high: {
      beyond: 'Most often a reaction to an infection, inflammation, surgery or low iron. Rarely the bone marrow makes too many.',
      near: 'A recent infection, an injury or low iron can raise it. Compare it with a test taken a few weeks after you recover.',
    },
  },
  PCT: {
    about: 'Shows what share of the blood is platelets. It is calculated from their number and size. This is not procalcitonin, which has the same abbreviation.',
    low: { beyond: 'There are few platelets, or they are small. The platelet count (PLT) tells more.', near: enPlatelets },
    high: { beyond: 'There are many platelets, or they are large. The platelet count (PLT) tells more.', near: enPlatelets },
  },
  MPV: {
    about: 'The average size of a platelet. Young platelets are usually larger. The result also depends on how the lab measured the sample.',
    low: {
      beyond: 'Platelets are small, which can mean that fewer new ones are being made. With a normal platelet count this rarely matters.',
      near: enPlatelets,
    },
    high: {
      beyond: 'Platelets are large, often because the body is making new ones faster. With a normal platelet count this rarely matters.',
      near: enPlatelets,
    },
  },
  PDW: {
    about: 'Shows how much platelets differ in size.',
    low: { beyond: 'Platelets are very similar in size. This is not considered a problem.', near: 'Your platelets are very even in size. There is nothing to do about it.' },
    high: { beyond: 'Small and large platelets are mixed, for example when new ones are being made faster.', near: enPlatelets },
  },
  'P-LCC': { about: 'Counts platelets that are larger than usual.', ...enLarge },
  'P-LCR': { about: 'Shows what share of all platelets is larger than usual.', ...enLarge },
};

const plPlatelets = 'Sam ten wynik niewiele mówi. Najpierw spójrz na liczbę płytek (PLT).';
const plRdw: Omit<Detail, 'about'> = {
  low: {
    beyond: 'Krwinki mają bardzo podobną wielkość. Nie uznaje się tego za problem.',
    near: 'Twoje czerwone krwinki są bardzo równe. Nie trzeba nic z tym robić.',
  },
  high: {
    beyond: 'Krwinki różnią się wielkością bardziej niż zwykle. Częste przyczyny to niedobór żelaza, witaminy B12 lub folianów, niedawne krwawienie albo powrót do zdrowia po leczeniu niedoboru.',
    near: 'Nierówna wielkość krwinek może wyprzedzać inne oznaki niedoboru żelaza, B12 lub folianów. Zadbaj o różne źródła tych składników i porównaj tę liczbę z następnym badaniem.',
  },
};
const plNrbc: Omit<Detail, 'about'> = {
  low: null,
  high: {
    beyond: 'Organizm może wytwarzać krew w pośpiechu, na przykład po dużym krwawieniu lub w ciężkiej chorobie. U dorosłych taki wynik powinien zobaczyć lekarz.',
    near: 'Śladowa ilość nadal mieści się w normie laboratorium. Wspomnij o tym przy najbliższej wizycie.',
  },
};
const plLarge: Omit<Detail, 'about'> = {
  low: { beyond: 'Dużych płytek jest niewiele. Przy prawidłowej liczbie płytek rzadko ma to znaczenie.', near: plPlatelets },
  high: { beyond: 'Jest wiele dużych, zwykle młodych płytek. Bywa tak, gdy organizm szybciej uzupełnia zużyte płytki.', near: plPlatelets },
};

const pl: Record<Param, Detail> = {
  WBC: {
    about: 'Liczba wszystkich białych krwinek, które bronią organizm przed zakażeniami. Zmienia się z dnia na dzień, a nawet w ciągu dnia.',
    low: {
      beyond: 'Często to przejściowy skutek infekcji wirusowej. Przyczyną bywają też niektóre leki, niedobór B12 lub folianów i choroby autoimmunologiczne.',
      near: 'Wiele zdrowych osób ma stale taki wynik. Po niedawnej infekcji wirusowej często sam wraca do wyższego poziomu. Porównaj go z wcześniejszymi badaniami.',
    },
    high: {
      beyond: 'Zwykle to reakcja na infekcję, stan zapalny, stres lub duży wysiłek. Podnoszą go też palenie, ciąża i leki sterydowe.',
      near: 'Do takiego wzrostu może wystarczyć przeziębienie, stres, wysiłek przed badaniem lub palenie. Następnym razem zbadaj się w dobrym zdrowiu i po odpoczynku, aby porównać.',
    },
  },
  RBC: {
    about: 'Liczba czerwonych krwinek, które przenoszą tlen. Ocenia się ją razem z hemoglobiną i wielkością krwinek.',
    low: {
      beyond: 'Może towarzyszyć niedokrwistości: z niedoboru żelaza, B12 lub folianów, po krwawieniu albo w chorobie nerek. W ciąży krew jest naturalnie bardziej rozcieńczona.',
      near: 'Więcej mówi hemoglobina (HGB). Jeśli jest wyraźnie w normie, po prostu porównaj obie liczby z następnym badaniem.',
    },
    high: {
      beyond: 'Często to skutek małej ilości płynów przed badaniem. Podnoszą ją też palenie, duża wysokość, bezdech senny i choroby płuc. Duża liczba małych krwinek bywa cechą wrodzoną.',
      near: 'Możliwe, że przed badaniem było za mało płynów. Następnym razem pij rano wodę jak zwykle, chyba że laboratorium zaleci inaczej.',
    },
  },
  HGB: {
    about: 'Białko w czerwonych krwinkach, które przenosi tlen z płuc do całego ciała. To najważniejsza liczba przy rozpoznawaniu niedokrwistości.',
    low: {
      beyond: 'To niedokrwistość, czyli anemia. Najczęstszą przyczyną jest niedobór żelaza. Inne to niedobór B12 lub folianów, krwawienie, przewlekła choroba i ciąża.',
      near: 'Zapasy żelaza mogą się kończyć, zanim hemoglobina spadnie poniżej normy. Jedz produkty bogate w żelazo razem z witaminą C. Przy częstym zmęczeniu lub obfitych miesiączkach zapytaj lekarza o badanie ferrytyny.',
    },
    high: {
      beyond: 'Krew jest gęstsza niż zwykle: często z powodu małej ilości płynów, ale też palenia, dużej wysokości, bezdechu sennego lub chorób płuc.',
      near: 'Pij wystarczająco dużo, także dzień przed badaniem. Jeśli palisz, to prawdopodobna przyczyna, a rzucenie palenia pomaga.',
    },
  },
  HCT: {
    about: 'Pokazuje, jaką część krwi stanowią czerwone krwinki. Reszta to głównie osocze, dlatego wynik zależy od ilości płynów w organizmie.',
    low: {
      beyond: 'Zwykle idzie w parze z niską hemoglobiną i ma te same przyczyny. Spada też w ciąży i po podaniu dużej ilości płynów.',
      near: 'Spójrz też na hemoglobinę (HGB). Jeśli obie liczby są przy dolnej granicy, warto jeść produkty bogate w żelazo i porównać wyniki z następnym badaniem.',
    },
    high: {
      beyond: 'Najczęściej to skutek małej ilości płynów. Podnoszą go też palenie, duża wysokość, bezdech senny i choroby płuc.',
      near: 'Do takiego wzrostu wystarczy nawet lekkie odwodnienie. Pij regularnie w ciągu dnia, a więcej w upał i przy wysiłku.',
    },
  },
  MCV: {
    about: 'Średnia wielkość czerwonej krwinki. Pomaga znaleźć przyczynę, gdy hemoglobina jest niska.',
    low: {
      beyond: 'Małe krwinki najczęściej oznaczają niedobór żelaza. W niektórych rodzinach to cecha wrodzona, na przykład talasemia.',
      near: 'Krwinki maleją, gdy brakuje żelaza. Jedz produkty bogate w żelazo, a herbatę i kawę pij między posiłkami. Jeśli liczba spada z badania na badanie, zapytaj o ferrytynę.',
    },
    high: {
      beyond: 'Duże krwinki to często skutek regularnego picia alkoholu albo niedoboru B12 lub folianów. Podobnie działają choroby tarczycy lub wątroby i niektóre leki.',
      near: 'W górę przesuwają ją alkohol oraz mała ilość B12 lub folianów w diecie. Ogranicz alkohol, jedz zielone warzywa liściaste i zadbaj o B12, zwłaszcza na diecie roślinnej.',
    },
  },
  MCH: {
    about: 'Średnia ilość hemoglobiny w jednej krwince. Zwykle rośnie i spada razem z wielkością krwinek (MCV).',
    low: {
      beyond: 'W krwinkach jest mało hemoglobiny. Zwykłą przyczyną jest niedobór żelaza, rzadziej cecha wrodzona, na przykład talasemia.',
      near: 'To może być wczesna wskazówka, że zapasy żelaza maleją, zwłaszcza gdy MCV też jest przy dolnej granicy. Jedz produkty bogate w żelazo i porównaj wynik z następnym badaniem.',
    },
    high: {
      beyond: 'Większe krwinki mieszczą więcej hemoglobiny, więc przyczyny są takie jak przy wysokim MCV: alkohol, niedobór B12 lub folianów, choroby tarczycy lub wątroby.',
      near: 'Sprawdź wielkość krwinek (MCV). Jeśli też jest przy górnej granicy, może pomóc mniej alkoholu oraz wystarczająca ilość B12 i folianów.',
    },
  },
  MCHC: {
    about: 'Pokazuje, jak gęsto hemoglobina jest upakowana w krwinkach. Zmienia się niewiele, więc laboratoria sprawdzają nią też jakość próbki.',
    low: {
      beyond: 'Krwinki są bledsze niż zwykle, najczęściej z powodu niedoboru żelaza.',
      near: 'Sam ten wynik niewiele mówi. Jeśli hemoglobina lub wielkość krwinek też jest przy dolnej granicy, warto przyjrzeć się żelazu.',
    },
    high: {
      beyond: 'Często to efekt próbki: krwinki zlepiły się na zimnie lub uległy uszkodzeniu. Rzadko przyczyną jest choroba, w której krwinki są kuliste lub zbyt szybko się rozpadają.',
      near: 'Zwykle nic to nie znaczy, a wynik może przesunąć sam sposób przechowania próbki. Nie trzeba nic z tym robić.',
    },
  },
  'RDW-CV': { about: 'Pokazuje, jak bardzo czerwone krwinki różnią się wielkością, jako procent ich średniej wielkości.', ...plRdw },
  'RDW-SD': { about: 'Pokazuje, jak bardzo czerwone krwinki różnią się wielkością, mierzone wprost w femtolitrach. RDW-CV opisuje to samo w procentach.', ...plRdw },
  'NRBC#': { about: 'Liczba niedojrzałych czerwonych krwinek, które mają jeszcze jądro. U zdrowych dorosłych pozostają w szpiku, więc wynik to zwykle zero.', ...plNrbc },
  'NRBC%': { about: 'Porównuje liczbę niedojrzałych czerwonych krwinek z liczbą białych. U zdrowych dorosłych to zwykle zero.', ...plNrbc },
  PLT: {
    about: 'Liczba płytek krwi, które tamują krwawienie, zamykając uszkodzone miejsca w naczyniach.',
    low: {
      beyond: 'Czasem płytki tylko zlepiły się w probówce. Prawdziwe przyczyny to między innymi infekcje wirusowe, leki, alkohol, choroby wątroby i ciąża.',
      near: 'Wiele zdrowych osób ma taki wynik i wystarcza on do krzepnięcia. Ogranicz alkohol i porównaj liczbę z wcześniejszymi badaniami. Stały spadek warto pokazać lekarzowi.',
    },
    high: {
      beyond: 'Najczęściej to reakcja na infekcję, stan zapalny, operację lub niedobór żelaza. Rzadko szpik wytwarza ich za dużo.',
      near: 'Podnieść ją może niedawna infekcja, uraz lub niedobór żelaza. Porównaj ją z badaniem zrobionym kilka tygodni po wyzdrowieniu.',
    },
  },
  PCT: {
    about: 'Pokazuje, jaką część krwi stanowią płytki. Oblicza się ją z ich liczby i wielkości. To nie prokalcytonina, która ma ten sam skrót.',
    low: { beyond: 'Płytek jest mało lub są małe. Więcej mówi liczba płytek (PLT).', near: plPlatelets },
    high: { beyond: 'Płytek jest dużo lub są duże. Więcej mówi liczba płytek (PLT).', near: plPlatelets },
  },
  MPV: {
    about: 'Średnia wielkość płytki. Młode płytki są zwykle większe. Wynik zależy też od tego, jak laboratorium zmierzyło próbkę.',
    low: {
      beyond: 'Płytki są małe, co może oznaczać, że powstaje mniej nowych. Przy prawidłowej liczbie płytek rzadko ma to znaczenie.',
      near: plPlatelets,
    },
    high: {
      beyond: 'Płytki są duże, często dlatego, że organizm szybciej tworzy nowe. Przy prawidłowej liczbie płytek rzadko ma to znaczenie.',
      near: plPlatelets,
    },
  },
  PDW: {
    about: 'Pokazuje, jak bardzo płytki różnią się wielkością.',
    low: { beyond: 'Płytki mają bardzo podobną wielkość. Nie uznaje się tego za problem.', near: 'Twoje płytki są bardzo równe. Nie trzeba nic z tym robić.' },
    high: { beyond: 'Małe płytki mieszają się z dużymi, na przykład gdy nowe powstają szybciej.', near: plPlatelets },
  },
  'P-LCC': { about: 'Liczba płytek większych niż zwykle.', ...plLarge },
  'P-LCR': { about: 'Pokazuje, jaką część wszystkich płytek stanowią te większe niż zwykle.', ...plLarge },
};

export const details: Record<Language, Record<Param, Detail>> = { en, pl };
