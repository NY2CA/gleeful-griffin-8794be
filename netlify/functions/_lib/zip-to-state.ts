// Wave 17.22 · ZIP3 -> US state abbreviation + full name
// Covers 50 states + DC. ZIP3 is near-perfect for state assignment
// (border exceptions are <0.1% of ZIPs and all involve small towns).
// Returns null for unknown ZIP3 (territories, military, PO-box ranges).

const ZIP3_TO_ABBR: Record<string, string> = (() => {
  const m: Record<string, string> = {};
  const add = (lo: number, hi: number, abbr: string) => {
    for (let i = lo; i <= hi; i++) m[String(i).padStart(3, '0')] = abbr;
  };
  // Alphabetical by state
  add(350, 369, 'AL');
  add(995, 999, 'AK');
  add(850, 860, 'AZ'); add(863, 865, 'AZ');
  add(716, 729, 'AR');
  add(900, 908, 'CA'); add(910, 928, 'CA'); add(930, 961, 'CA');
  add(800, 816, 'CO');
  add(60, 69, 'CT');
  add(197, 199, 'DE');
  add(200, 205, 'DC');
  add(320, 349, 'FL'); add(342, 342, 'FL');
  add(300, 319, 'GA'); add(398, 399, 'GA');
  add(967, 968, 'HI');
  add(832, 838, 'ID');
  add(600, 629, 'IL');
  add(460, 479, 'IN');
  add(500, 528, 'IA');
  add(660, 679, 'KS');
  add(400, 427, 'KY');
  add(700, 715, 'LA');
  add(39, 49, 'ME');
  add(206, 219, 'MD');
  add(10, 27, 'MA');
  add(480, 499, 'MI');
  add(550, 567, 'MN');
  add(386, 397, 'MS');
  add(630, 658, 'MO');
  add(590, 599, 'MT');
  add(680, 693, 'NE');
  add(889, 898, 'NV');
  add(30, 38, 'NH');
  add(70, 89, 'NJ');
  add(870, 884, 'NM');
  add(100, 149, 'NY');
  add(270, 289, 'NC');
  add(580, 588, 'ND');
  add(430, 458, 'OH');
  add(730, 749, 'OK');
  add(970, 979, 'OR');
  add(150, 196, 'PA');
  add(28, 29, 'RI');
  add(290, 299, 'SC');
  add(570, 577, 'SD');
  add(370, 385, 'TN');
  add(750, 799, 'TX'); add(885, 885, 'TX');
  add(840, 847, 'UT');
  add(50, 59, 'VT');
  add(201, 201, 'VA'); add(220, 246, 'VA');
  add(980, 994, 'WA');
  add(247, 268, 'WV');
  add(530, 549, 'WI');
  add(820, 831, 'WY');
  return m;
})();

const ABBR_TO_NAME: Record<string, string> = {
  AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California',
  CO:'Colorado', CT:'Connecticut', DE:'Delaware', DC:'District of Columbia',
  FL:'Florida', GA:'Georgia', HI:'Hawaii', ID:'Idaho', IL:'Illinois',
  IN:'Indiana', IA:'Iowa', KS:'Kansas', KY:'Kentucky', LA:'Louisiana',
  ME:'Maine', MD:'Maryland', MA:'Massachusetts', MI:'Michigan', MN:'Minnesota',
  MS:'Mississippi', MO:'Missouri', MT:'Montana', NE:'Nebraska', NV:'Nevada',
  NH:'New Hampshire', NJ:'New Jersey', NM:'New Mexico', NY:'New York',
  NC:'North Carolina', ND:'North Dakota', OH:'Ohio', OK:'Oklahoma',
  OR:'Oregon', PA:'Pennsylvania', RI:'Rhode Island', SC:'South Carolina',
  SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah', VT:'Vermont',
  VA:'Virginia', WA:'Washington', WV:'West Virginia', WI:'Wisconsin',
  WY:'Wyoming',
};

export function zipToStateAbbr(zip: string): string | null {
  if (!zip || zip.length < 3) return null;
  return ZIP3_TO_ABBR[zip.slice(0, 3)] || null;
}

export function zipToStateName(zip: string): string | null {
  const a = zipToStateAbbr(zip);
  return a ? ABBR_TO_NAME[a] || null : null;
}

export function stateAbbrToName(a: string): string | null {
  return ABBR_TO_NAME[a] || null;
}
