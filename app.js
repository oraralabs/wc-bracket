import {
  GROUPS, GROUP_LETTERS, GROUP_MATCH_PAIRS,
  COUNTRY_CODES, TEAM_SHORT,
  R32, R16, QF, SF, FINAL,
} from './data.js';
import { fetchLive, ingest, koPairKey } from './live.js';

// ---------- State ----------
const STORAGE_KEY = 'wc2026-bracket-v2';
const state = load() ?? {
  groupResults: {},   // user picks: 'A-0' -> 'left' | 'right' | 'draw'
  koPicks: {},        // user picks: matchId -> 'a' | 'b'
};
state.live = state.live ?? { realGroup: {}, realScores: {}, realKoByPair: {}, lastSync: null, matchCount: 0, error: null };

function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); }
  catch { return null; }
}

// ---------- Flags ----------
function flagFor(team) {
  const code = COUNTRY_CODES[team];
  if (!code) return `<span class="flag-fallback">${TEAM_SHORT[team] ?? '?'}</span>`;
  const codePoints = [...code.toUpperCase()].map(c => 0x1F1A5 + c.charCodeAt(0));
  return `<span class="flag">${String.fromCodePoint(...codePoints)}</span>`;
}

// ---------- Helpers: real-vs-pick resolution ----------
function effectiveGroupResult(key) {
  return state.live.realGroup[key] ?? state.groupResults[key];
}
function isGroupLocked(key) {
  return state.live.realGroup[key] != null;
}

// ---------- Group standings ----------
function computeStandings(letter) {
  const teams = GROUPS[letter];
  const stats = teams.map(name => ({
    name, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0,
  }));
  GROUP_MATCH_PAIRS.forEach(([i, j], idx) => {
    const key = `${letter}-${idx}`;
    const result = effectiveGroupResult(key);
    if (!result) return;
    stats[i].P++; stats[j].P++;
    const realScore = state.live.realScores[key]; // e.g. '2-0' in left-right order
    let leftFor = 0, rightFor = 0;
    if (realScore) {
      const [a, b] = realScore.split('-').map(Number);
      leftFor = a; rightFor = b;
    } else {
      // assume 1-0 if user predicted a win, 0-0 if draw
      if (result === 'left')  { leftFor = 1; rightFor = 0; }
      if (result === 'right') { leftFor = 0; rightFor = 1; }
    }
    stats[i].GF += leftFor;  stats[i].GA += rightFor;
    stats[j].GF += rightFor; stats[j].GA += leftFor;
    if (result === 'draw') {
      stats[i].D++; stats[j].D++;
      stats[i].Pts++; stats[j].Pts++;
    } else if (result === 'left') {
      stats[i].W++; stats[j].L++; stats[i].Pts += 3;
    } else {
      stats[j].W++; stats[i].L++; stats[j].Pts += 3;
    }
  });
  stats.forEach(s => s.GD = s.GF - s.GA);
  stats.sort((a, b) =>
    b.Pts - a.Pts ||
    b.GD - a.GD ||
    b.GF - a.GF ||
    a.name.localeCompare(b.name)
  );
  return stats;
}

function allStandings() {
  const out = {};
  GROUP_LETTERS.forEach(l => out[l] = computeStandings(l));
  return out;
}

function rankedThirds(standings) {
  const thirds = GROUP_LETTERS.map(l => ({ group: l, ...standings[l][2] }));
  thirds.sort((a, b) =>
    b.Pts - a.Pts || b.GD - a.GD || b.GF - a.GF || a.name.localeCompare(b.name)
  );
  return thirds;
}

function groupIsComplete(letter) {
  return GROUP_MATCH_PAIRS.every((_, idx) => effectiveGroupResult(`${letter}-${idx}`) != null);
}

// ---------- Knockout resolution ----------
function buildBracket() {
  const standings = allStandings();
  const thirds = rankedThirds(standings);
  const top8Thirds = thirds.slice(0, 8);
  const allGroupsDone = GROUP_LETTERS.every(groupIsComplete);

  const thirdAssignedToSlot = {};
  if (allGroupsDone) {
    const used = new Set();
    R32.forEach(m => {
      [['a', m.a], ['b', m.b]].forEach(([side, sl]) => {
        if (sl.type !== 'third') return;
        let pick = top8Thirds.find(t => sl.from.includes(t.group) && !used.has(t.group));
        if (!pick) pick = top8Thirds.find(t => !used.has(t.group));
        if (pick) {
          used.add(pick.group);
          thirdAssignedToSlot[`${m.id}-${side}`] = pick.name;
        }
      });
    });
  }

  function resolveSlot(slot, sideKey, matchId) {
    if (slot.type === 'winner')   return groupIsComplete(slot.group) ? standings[slot.group][0].name : null;
    if (slot.type === 'runnerUp') return groupIsComplete(slot.group) ? standings[slot.group][1].name : null;
    if (slot.type === 'third')    return thirdAssignedToSlot[`${matchId}-${sideKey}`] ?? null;
    return null;
  }

  // Effective winner: real result if both teams known & played in reality, else user pick.
  function effectiveWinner(id, teamA, teamB) {
    if (teamA && teamB) {
      const k = koPairKey(teamA, teamB);
      const realWinner = state.live.realKoByPair[k];
      if (realWinner) {
        return { side: realWinner === teamA ? 'a' : 'b', locked: true };
      }
    }
    const pick = state.koPicks[id];
    if (!pick) return { side: null, locked: false };
    return { side: pick, locked: false };
  }

  const results = {};
  function pickName(id) {
    const r = results[id];
    if (!r || !r.choice) return null;
    return r.choice === 'a' ? r.teamA : r.teamB;
  }

  R32.forEach(m => {
    const teamA = resolveSlot(m.a, 'a', m.id);
    const teamB = resolveSlot(m.b, 'b', m.id);
    const ew = effectiveWinner(m.id, teamA, teamB);
    results[m.id] = { teamA, teamB, choice: ew.side, locked: ew.locked, slotA: m.a, slotB: m.b };
  });
  [...R16, ...QF, ...SF, FINAL].forEach(m => {
    const teamA = pickName(m.a);
    const teamB = pickName(m.b);
    const ew = effectiveWinner(m.id, teamA, teamB);
    results[m.id] = { teamA, teamB, choice: ew.side, locked: ew.locked, fromA: m.a, fromB: m.b };
  });
  return { standings, thirds, top8Thirds, results };
}

// ---------- Rendering ----------
const $ = sel => document.querySelector(sel);
const LOCK_ICON = '<span class="lock" title="Actual result">●</span>';

function renderGroups() {
  const grid = $('#groups-grid');
  const standings = allStandings();
  grid.innerHTML = GROUP_LETTERS.map(letter => {
    const teams = GROUPS[letter];
    const st = standings[letter];

    const matchesHtml = GROUP_MATCH_PAIRS.map(([i, j], idx) => {
      const key = `${letter}-${idx}`;
      const r = effectiveGroupResult(key);
      const locked = isGroupLocked(key);
      const score = state.live.realScores[key];
      const left = teams[i], right = teams[j];
      const lc = r === 'left' ? 'win' : r === 'right' ? 'lose' : r === 'draw' ? 'draw' : '';
      const rc = r === 'right' ? 'win' : r === 'left' ? 'lose' : r === 'draw' ? 'draw' : '';
      const scoreLabel = score ? `<span class="score">${score}</span>` : '<span class="vs">v</span>';
      return `
        <div class="gmatch ${locked ? 'locked' : ''}">
          <span class="side ${lc}" data-group="${letter}" data-match="${idx}" data-side="left">
            ${flagFor(left)}<span>${left}</span>
          </span>
          ${scoreLabel}
          <span class="side right ${rc}" data-group="${letter}" data-match="${idx}" data-side="right">
            <span>${right}</span>${flagFor(right)}
          </span>
        </div>`;
    }).join('');

    const standingsHtml = st.map((row, idx) => `
      <tr class="pos-${idx + 1}" data-team="${row.name}">
        <td class="team-cell">${flagFor(row.name)}<span>${row.name}</span></td>
        <td class="num">${row.P}</td>
        <td class="num">${row.W}</td>
        <td class="num">${row.D}</td>
        <td class="num">${row.L}</td>
        <td class="num">${row.GD > 0 ? '+' : ''}${row.GD}</td>
        <td class="num"><b>${row.Pts}</b></td>
      </tr>`).join('');

    return `
      <div class="group-card">
        <h3>Group ${letter}</h3>
        <table class="standings">
          <thead><tr><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead>
          <tbody>${standingsHtml}</tbody>
        </table>
        <div class="group-matches">${matchesHtml}</div>
      </div>`;
  }).join('');
}

function renderThirds() {
  const standings = allStandings();
  const thirds = rankedThirds(standings);
  const allDone = GROUP_LETTERS.every(groupIsComplete);
  $('#thirds-list').innerHTML = thirds.map((t, idx) => `
    <div class="third-item ${allDone && idx < 8 ? 'advances' : ''}" data-team="${t.name}">
      <span class="rank">${idx + 1}</span>
      ${flagFor(t.name)}
      <span>${t.name}</span>
      <span class="group-tag">${t.group}</span>
    </div>`).join('');
}

function describeSlot(slot) {
  if (slot.type === 'winner')   return `Winner ${slot.group}`;
  if (slot.type === 'runnerUp') return `Runner-up ${slot.group}`;
  if (slot.type === 'third')    return `3rd ${slot.from.join('/')}`;
  return '';
}

function renderBracket() {
  const { results } = buildBracket();

  function matchCard(m, opts = {}) {
    const r = results[m.id];
    const choice = r.choice;
    const tA = r.teamA, tB = r.teamB;
    const aClass = !tA ? 'empty' : choice === 'a' ? 'win' : choice === 'b' ? 'lose' : '';
    const bClass = !tB ? 'empty' : choice === 'b' ? 'win' : choice === 'a' ? 'lose' : '';
    const aLabel = tA ?? (r.slotA ? describeSlot(r.slotA) : `Winner M${r.fromA}`);
    const bLabel = tB ?? (r.slotB ? describeSlot(r.slotB) : `Winner M${r.fromB}`);
    const lockedCls = r.locked ? 'locked' : '';
    return `
      <div class="match-card ${opts.final ? 'final-card' : ''} ${lockedCls}">
        ${opts.final ? `<h5>Final</h5>` : ''}
        <div class="match-side ${aClass}" data-match="${m.id}" data-side="a" data-team="${tA ?? ''}">
          ${tA ? flagFor(tA) : ''}
          <span class="team-name">${aLabel}</span>
          ${r.locked && choice === 'a' ? LOCK_ICON : ''}
        </div>
        <div class="match-side ${bClass}" data-match="${m.id}" data-side="b" data-team="${tB ?? ''}">
          ${tB ? flagFor(tB) : ''}
          <span class="team-name">${bLabel}</span>
          ${r.locked && choice === 'b' ? LOCK_ICON : ''}
        </div>
      </div>`;
  }

  const col = (title, items) => `<div class="round-col"><h4>${title}</h4>${items}</div>`;

  $('#bracket').innerHTML = [
    col('Round of 32',  R32.map(m => matchCard(m)).join('')),
    col('Round of 16',  R16.map(m => matchCard(m)).join('')),
    col('Quarterfinals', QF.map(m => matchCard(m)).join('')),
    col('Semifinals',    SF.map(m => matchCard(m)).join('')),
    col('Final',         matchCard(FINAL, { final: true })),
  ].join('');
}

function renderSyncStatus() {
  const el = $('#sync-status');
  if (!el) return;
  const { lastSync, matchCount, error } = state.live;
  if (error) {
    el.innerHTML = `<span class="sync-err">Sync failed: ${error}</span>`;
    return;
  }
  if (!lastSync) {
    el.innerHTML = `<span class="sync-dim">Not yet synced</span>`;
    return;
  }
  const mins = Math.max(0, Math.round((Date.now() - lastSync) / 60000));
  const when = mins < 1 ? 'just now' : mins === 1 ? '1 min ago' : `${mins} min ago`;
  el.innerHTML = `<span class="sync-dim">Synced ${when} • ${matchCount} matches played</span>`;
}

function render() {
  renderGroups();
  renderThirds();
  renderBracket();
  renderSyncStatus();
  save();
}

// ---------- Sync ----------
let syncing = false;
async function sync() {
  if (syncing) return;
  syncing = true;
  const btn = $('#sync-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Syncing…'; }
  try {
    const json = await fetchLive();
    const live = ingest(json);
    state.live = { ...live, lastSync: Date.now(), error: null };
  } catch (e) {
    state.live = { ...state.live, error: e.message };
  } finally {
    syncing = false;
    if (btn) { btn.disabled = false; btn.textContent = 'Sync now'; }
    render();
  }
}

// ---------- Interaction ----------
document.addEventListener('click', e => {
  // group-match pick
  const gside = e.target.closest('.gmatch .side');
  if (gside) {
    const letter = gside.dataset.group;
    const idx = +gside.dataset.match;
    const key = `${letter}-${idx}`;
    if (isGroupLocked(key)) return; // real result locks the row
    const side = gside.dataset.side;
    const current = state.groupResults[key];
    if (!current) state.groupResults[key] = side;
    else if (current === side) state.groupResults[key] = 'draw';
    else if (current === 'draw') delete state.groupResults[key];
    else state.groupResults[key] = side;
    render();
    return;
  }
  // KO pick
  const mside = e.target.closest('.match-side');
  if (mside && !mside.classList.contains('empty')) {
    const id = +mside.dataset.match;
    const card = mside.closest('.match-card');
    if (card?.classList.contains('locked')) return;
    const side = mside.dataset.side;
    if (state.koPicks[id] === side) {
      delete state.koPicks[id];
      clearDownstream(id);
    } else {
      state.koPicks[id] = side;
      clearDownstream(id);
    }
    render();
  }
});

function clearDownstream(id) {
  const next = nextMatchesOf(id);
  next.forEach(nid => {
    if (state.koPicks[nid] == null) return;
    delete state.koPicks[nid];
    clearDownstream(nid);
  });
}
function nextMatchesOf(id) {
  return [...R16, ...QF, ...SF, FINAL]
    .filter(m => m.a === id || m.b === id).map(m => m.id);
}

// hover path highlight
let hoveredTeam = null;
document.addEventListener('mouseover', e => {
  const el = e.target.closest('[data-team]');
  const team = el?.dataset.team;
  if (!team || team === hoveredTeam) return;
  hoveredTeam = team;
  applyHighlight(team);
});
document.addEventListener('mouseout', e => {
  if (!e.relatedTarget || !e.relatedTarget.closest?.('[data-team]')) {
    if (hoveredTeam) { hoveredTeam = null; clearHighlight(); }
  }
});
function applyHighlight(team) {
  clearHighlight();
  document.querySelectorAll('.match-side').forEach(el => {
    if (el.dataset.team === team) el.classList.add('path-team');
    else el.classList.add('path-dim');
  });
}
function clearHighlight() {
  document.querySelectorAll('.path-team, .path-dim').forEach(el => {
    el.classList.remove('path-team', 'path-dim');
  });
}

// ---------- Top bar buttons ----------
$('#reset-btn').addEventListener('click', () => {
  if (!confirm('Reset all picks? (Real results stay locked.)')) return;
  state.groupResults = {};
  state.koPicks = {};
  render();
});
$('#autofill-btn').addEventListener('click', () => {
  GROUP_LETTERS.forEach(l => {
    GROUP_MATCH_PAIRS.forEach((_, idx) => {
      const r = Math.random();
      state.groupResults[`${l}-${idx}`] = r < 0.45 ? 'left' : r < 0.9 ? 'right' : 'draw';
    });
  });
  state.koPicks = {};
  for (const round of [R32, R16, QF, SF, [FINAL]]) {
    render();
    const { results } = buildBracket();
    round.forEach(m => {
      const r = results[m.id];
      if (r.teamA && r.teamB && !r.locked) {
        state.koPicks[m.id] = Math.random() < 0.5 ? 'a' : 'b';
      }
    });
  }
  render();
});
$('#sync-btn').addEventListener('click', sync);

// ---------- Boot ----------
render();
sync();
// Refresh status label every minute so "synced X min ago" stays accurate
setInterval(renderSyncStatus, 60_000);
// Re-fetch live data every 5 minutes
setInterval(sync, 5 * 60_000);
