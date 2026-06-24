import { GROUPS, GROUP_LETTERS, GROUP_MATCH_PAIRS, normalizeName } from './data.js';

const SOURCE_URL = 'https://raw.githubusercontent.com/openfootball/worldcup.json/master/2026/worldcup.json';

const KNOWN_TEAMS = new Set(Object.values(GROUPS).flat());

export async function fetchLive() {
  const res = await fetch(SOURCE_URL, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// Convert the openfootball JSON into:
//  realGroup: { 'A-3': 'left' | 'right' | 'draw' }  (overrides for played group matches)
//  realKoByPair: { 'TeamA|TeamB' (sorted): 'TeamA' }  (winner of the played KO match)
//  realScores: { 'A-3': '2-0', ... }  display labels
//  matchCount: number of played matches
export function ingest(json) {
  const realGroup = {};
  const realScores = {};
  const realKoByPair = {};
  let matchCount = 0;
  for (const m of (json?.matches ?? [])) {
    if (!m.score?.ft) continue;
    const t1 = normalizeName(m.team1);
    const t2 = normalizeName(m.team2);
    const [s1, s2] = m.score.ft;
    matchCount++;

    // Group match?
    if (m.group?.startsWith('Group ')) {
      const letter = m.group.split(' ')[1];
      const teams = GROUPS[letter];
      if (!teams) continue;
      const i = teams.indexOf(t1);
      const j = teams.indexOf(t2);
      if (i < 0 || j < 0) continue;
      const idx = GROUP_MATCH_PAIRS.findIndex(([a, b]) =>
        (a === i && b === j) || (a === j && b === i)
      );
      if (idx < 0) continue;
      const [a, b] = GROUP_MATCH_PAIRS[idx];
      const ourLeft = teams[a], ourRight = teams[b];
      // Score in our left/right order
      const leftScore  = ourLeft  === t1 ? s1 : s2;
      const rightScore = ourRight === t1 ? s1 : s2;
      let result;
      if (s1 === s2) result = 'draw';
      else if ((s1 > s2 && t1 === ourLeft) || (s2 > s1 && t2 === ourLeft)) result = 'left';
      else result = 'right';
      realGroup[`${letter}-${idx}`] = result;
      realScores[`${letter}-${idx}`] = `${leftScore}-${rightScore}`;
      continue;
    }

    // Knockout — skip placeholder pairings like 2A vs W73
    if (!KNOWN_TEAMS.has(t1) || !KNOWN_TEAMS.has(t2)) continue;
    if (s1 === s2) continue; // KO can't truly draw in our data; skip if no winner
    const winner = s1 > s2 ? t1 : t2;
    const key = [t1, t2].sort().join('|');
    realKoByPair[key] = winner;
  }
  return { realGroup, realScores, realKoByPair, matchCount };
}

export const koPairKey = (a, b) => [a, b].sort().join('|');
