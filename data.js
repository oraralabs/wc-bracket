// 2026 FIFA World Cup — final draw (Dec 5, 2025)
export const GROUPS = {
  A: ['Mexico', 'South Africa', 'South Korea', 'Czech Republic'],
  B: ['Canada', 'Bosnia and Herzegovina', 'Qatar', 'Switzerland'],
  C: ['Brazil', 'Morocco', 'Haiti', 'Scotland'],
  D: ['United States', 'Paraguay', 'Australia', 'Türkiye'],
  E: ['Germany', 'Curaçao', 'Ivory Coast', 'Ecuador'],
  F: ['Netherlands', 'Japan', 'Sweden', 'Tunisia'],
  G: ['Belgium', 'Egypt', 'Iran', 'New Zealand'],
  H: ['Spain', 'Cape Verde', 'Saudi Arabia', 'Uruguay'],
  I: ['France', 'Senegal', 'Iraq', 'Norway'],
  J: ['Argentina', 'Algeria', 'Austria', 'Jordan'],
  K: ['Portugal', 'DR Congo', 'Uzbekistan', 'Colombia'],
  L: ['England', 'Croatia', 'Ghana', 'Panama'],
};

export const GROUP_LETTERS = Object.keys(GROUPS);

// openfootball uses slightly different spellings — normalize incoming names.
const NAME_ALIASES = {
  'Bosnia & Herzegovina': 'Bosnia and Herzegovina',
  'Turkey': 'Türkiye',
  'USA': 'United States',
  "Cote d'Ivoire": 'Ivory Coast',
};
export const normalizeName = (name) => NAME_ALIASES[name] ?? name;

// Round-robin match order within a group (4 teams = 6 matches)
export const GROUP_MATCH_PAIRS = [
  [0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2],
];

// Country code → ISO 3166-1 alpha-2 for flag emoji.
// Non-sovereign teams use null and fall back to a 3-letter badge.
export const COUNTRY_CODES = {
  'Mexico': 'MX', 'South Africa': 'ZA', 'South Korea': 'KR', 'Czech Republic': 'CZ',
  'Canada': 'CA', 'Bosnia and Herzegovina': 'BA', 'Qatar': 'QA', 'Switzerland': 'CH',
  'Brazil': 'BR', 'Morocco': 'MA', 'Haiti': 'HT', 'Scotland': null,
  'United States': 'US', 'Paraguay': 'PY', 'Australia': 'AU', 'Türkiye': 'TR',
  'Germany': 'DE', 'Curaçao': 'CW', 'Ivory Coast': 'CI', 'Ecuador': 'EC',
  'Netherlands': 'NL', 'Japan': 'JP', 'Sweden': 'SE', 'Tunisia': 'TN',
  'Belgium': 'BE', 'Egypt': 'EG', 'Iran': 'IR', 'New Zealand': 'NZ',
  'Spain': 'ES', 'Cape Verde': 'CV', 'Saudi Arabia': 'SA', 'Uruguay': 'UY',
  'France': 'FR', 'Senegal': 'SN', 'Iraq': 'IQ', 'Norway': 'NO',
  'Argentina': 'AR', 'Algeria': 'DZ', 'Austria': 'AT', 'Jordan': 'JO',
  'Portugal': 'PT', 'DR Congo': 'CD', 'Uzbekistan': 'UZ', 'Colombia': 'CO',
  'England': null, 'Croatia': 'HR', 'Ghana': 'GH', 'Panama': 'PA',
};

// Short codes for badges/fallback
export const TEAM_SHORT = {
  'Mexico': 'MEX', 'South Africa': 'RSA', 'South Korea': 'KOR', 'Czech Republic': 'CZE',
  'Canada': 'CAN', 'Bosnia and Herzegovina': 'BIH', 'Qatar': 'QAT', 'Switzerland': 'SUI',
  'Brazil': 'BRA', 'Morocco': 'MAR', 'Haiti': 'HAI', 'Scotland': 'SCO',
  'United States': 'USA', 'Paraguay': 'PAR', 'Australia': 'AUS', 'Türkiye': 'TUR',
  'Germany': 'GER', 'Curaçao': 'CUW', 'Ivory Coast': 'CIV', 'Ecuador': 'ECU',
  'Netherlands': 'NED', 'Japan': 'JPN', 'Sweden': 'SWE', 'Tunisia': 'TUN',
  'Belgium': 'BEL', 'Egypt': 'EGY', 'Iran': 'IRN', 'New Zealand': 'NZL',
  'Spain': 'ESP', 'Cape Verde': 'CPV', 'Saudi Arabia': 'KSA', 'Uruguay': 'URU',
  'France': 'FRA', 'Senegal': 'SEN', 'Iraq': 'IRQ', 'Norway': 'NOR',
  'Argentina': 'ARG', 'Algeria': 'ALG', 'Austria': 'AUT', 'Jordan': 'JOR',
  'Portugal': 'POR', 'DR Congo': 'COD', 'Uzbekistan': 'UZB', 'Colombia': 'COL',
  'England': 'ENG', 'Croatia': 'CRO', 'Ghana': 'GHA', 'Panama': 'PAN',
};

// Round of 32 — slot mapping for the 48-team format.
// `winner`/`runnerUp` reference a group letter; `third` lists candidate groups
// (the actual third-placed team is whichever advancing third's group is in this list).
export const R32 = [
  { id: 73, a: { type: 'runnerUp', group: 'A' }, b: { type: 'runnerUp', group: 'B' } },
  { id: 74, a: { type: 'winner',  group: 'E' }, b: { type: 'third', from: ['A','B','C','D','F'] } },
  { id: 75, a: { type: 'winner',  group: 'F' }, b: { type: 'runnerUp', group: 'C' } },
  { id: 76, a: { type: 'winner',  group: 'C' }, b: { type: 'runnerUp', group: 'F' } },
  { id: 77, a: { type: 'winner',  group: 'I' }, b: { type: 'third', from: ['C','D','F','G','H'] } },
  { id: 78, a: { type: 'runnerUp', group: 'E' }, b: { type: 'runnerUp', group: 'I' } },
  { id: 79, a: { type: 'winner',  group: 'A' }, b: { type: 'third', from: ['C','E','F','H','I'] } },
  { id: 80, a: { type: 'winner',  group: 'L' }, b: { type: 'third', from: ['E','H','I','J','K'] } },
  { id: 81, a: { type: 'winner',  group: 'D' }, b: { type: 'third', from: ['B','E','F','I','J'] } },
  { id: 82, a: { type: 'winner',  group: 'G' }, b: { type: 'third', from: ['A','E','H','I','J'] } },
  { id: 83, a: { type: 'runnerUp', group: 'K' }, b: { type: 'runnerUp', group: 'L' } },
  { id: 84, a: { type: 'winner',  group: 'H' }, b: { type: 'runnerUp', group: 'J' } },
  { id: 85, a: { type: 'winner',  group: 'B' }, b: { type: 'third', from: ['E','F','G','I','J'] } },
  { id: 86, a: { type: 'winner',  group: 'J' }, b: { type: 'runnerUp', group: 'H' } },
  { id: 87, a: { type: 'winner',  group: 'K' }, b: { type: 'third', from: ['D','E','I','J','L'] } },
  { id: 88, a: { type: 'runnerUp', group: 'D' }, b: { type: 'runnerUp', group: 'G' } },
];

// Later rounds reference previous match IDs.
export const R16 = [
  { id: 89, a: 74, b: 77 },
  { id: 90, a: 73, b: 75 },
  { id: 91, a: 76, b: 78 },
  { id: 92, a: 79, b: 80 },
  { id: 93, a: 83, b: 84 },
  { id: 94, a: 81, b: 82 },
  { id: 95, a: 86, b: 88 },
  { id: 96, a: 85, b: 87 },
];

export const QF = [
  { id: 97,  a: 89, b: 90 },
  { id: 98,  a: 93, b: 94 },
  { id: 99,  a: 91, b: 92 },
  { id: 100, a: 95, b: 96 },
];

export const SF = [
  { id: 101, a: 97, b: 98 },
  { id: 102, a: 99, b: 100 },
];

export const FINAL = { id: 104, a: 101, b: 102 };
