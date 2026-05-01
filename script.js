const playersInput = document.getElementById("playersInput");
const tournamentNameInput = document.getElementById("tournamentName");
const formatSelect = document.getElementById("formatSelect");
const swissRoundsWrap = document.getElementById("swissRoundsWrap");
const swissRoundsInput = document.getElementById("swissRounds");
const generateBtn = document.getElementById("generateBtn");
const resetBtn = document.getElementById("resetBtn");
const authBtn = document.getElementById("authBtn");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const exitFullscreenBtn = document.getElementById("exitFullscreenBtn");
const fullscreenZoomControls = document.getElementById("fullscreenZoomControls");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomResetBtn = document.getElementById("zoomResetBtn");
const zoomInBtn = document.getElementById("zoomInBtn");
const captureBtn = document.getElementById("captureBtn");
const bracketRoot = document.getElementById("bracketRoot");
const titlePreview = document.getElementById("titlePreview");
const championBanner = document.getElementById("championBanner");
const bestOfPanel = document.getElementById("bestOfPanel");
const bestOfEditor = document.getElementById("bestOfEditor");
const passwordModal = document.getElementById("passwordModal");
const passwordInput = document.getElementById("passwordInput");
const passwordCancelBtn = document.getElementById("passwordCancelBtn");
const passwordSubmitBtn = document.getElementById("passwordSubmitBtn");

const BYE = "BYE";
const THEME_STORAGE_KEY = "masatenisi-theme";
const AUTH_HASH_STORAGE_KEY = "masatenisi-auth-hash";
const DEFAULT_PASSWORD = "Masa2026#";

const state = {
  mode: "single",
  rounds: [],
  doubleData: null,
  doubleMeeting: null,
  players: [],
  swissTotalRounds: 3,
  tournamentName: "Turnuva Bracketi",
  fullscreen: false,
  fullscreenZoom: 1,
  isUnlocked: false,
  bestOfByRound: [],
};

const seedPlayers = [
  "Ali",
  "Ayşe",
  "Mehmet",
  "Zeynep",
  "Can",
  "Ece",
  "Deniz",
  "Mert",
];

playersInput.value = seedPlayers.join("\n");
updateFormatControls();

function simpleHash(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function ensureStoredPasswordHash() {
  const existing = localStorage.getItem(AUTH_HASH_STORAGE_KEY);
  if (existing) {
    return existing;
  }

  const initialHash = simpleHash(DEFAULT_PASSWORD);
  localStorage.setItem(AUTH_HASH_STORAGE_KEY, initialHash);
  return initialHash;
}

const PASSWORD_HASH = ensureStoredPasswordHash();

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark-theme", isDark);
  themeToggleBtn.textContent = isDark ? "Aydinlik Mod" : "Dark Mod";
}

function loadTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  applyTheme(saved === "dark" ? "dark" : "light");
}

loadTheme();

function updateLockUI() {
  authBtn.textContent = state.isUnlocked ? "Kilitle" : "Kilidi Ac";

  tournamentNameInput.disabled = !state.isUnlocked;
  playersInput.disabled = !state.isUnlocked;
  formatSelect.disabled = !state.isUnlocked;
  swissRoundsInput.disabled = !state.isUnlocked;
  generateBtn.disabled = !state.isUnlocked;
  resetBtn.disabled = !state.isUnlocked;

  const boInputs = bestOfEditor.querySelectorAll(".bestof-input");
  boInputs.forEach((input) => {
    input.disabled = !state.isUnlocked;
  });
}

function requireUnlocked() {
  if (state.isUnlocked) {
    return true;
  }
  alert("Degisiklik icin kilidi ac.");
  return false;
}

function requestPassword() {
  return new Promise((resolve) => {
    passwordInput.value = "";
    passwordModal.classList.remove("hidden");
    passwordInput.focus();

    let done = false;

    const cleanup = (value) => {
      if (done) {
        return;
      }
      done = true;
      passwordModal.classList.add("hidden");
      passwordCancelBtn.removeEventListener("click", onCancel);
      passwordSubmitBtn.removeEventListener("click", onSubmit);
      passwordInput.removeEventListener("keydown", onKeyDown);
      passwordModal.removeEventListener("click", onBackdrop);
      resolve(value);
    };

    const onCancel = () => cleanup(null);
    const onSubmit = () => cleanup(passwordInput.value || "");
    const onKeyDown = (event) => {
      if (event.key === "Enter") {
        onSubmit();
      } else if (event.key === "Escape") {
        onCancel();
      }
    };
    const onBackdrop = (event) => {
      if (event.target === passwordModal) {
        onCancel();
      }
    };

    passwordCancelBtn.addEventListener("click", onCancel);
    passwordSubmitBtn.addEventListener("click", onSubmit);
    passwordInput.addEventListener("keydown", onKeyDown);
    passwordModal.addEventListener("click", onBackdrop);
  });
}

function nextPowerOfTwo(value) {
  let power = 1;
  while (power < value) {
    power *= 2;
  }
  return power;
}

function shuffleArray(list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getRoundTitle(roundIndex, totalRounds) {
  if (roundIndex === totalRounds - 1) {
    return "Final";
  }
  if (roundIndex === totalRounds - 2) {
    return "Yarı Final";
  }
  if (roundIndex === totalRounds - 3) {
    return "Çeyrek Final";
  }
  return `${roundIndex + 1}. Tur`;
}

function defaultBestOfForRound(roundIndex, totalRounds) {
  if (totalRounds <= 1) {
    return 7;
  }
  if (roundIndex === totalRounds - 1) {
    return 7;
  }
  return 5;
}

function normalizeBestOf(value, fallback = 5) {
  let num = Number.parseInt(value, 10);
  if (!Number.isFinite(num) || Number.isNaN(num)) {
    num = fallback;
  }
  num = Math.max(1, Math.min(13, num));
  if (num % 2 === 0) {
    num = Math.min(13, num + 1);
  }
  return num;
}

function syncBestOfWithRounds() {
  const totalRounds = state.rounds.length;
  if (!totalRounds) {
    state.bestOfByRound = [];
    return;
  }

  if (state.bestOfByRound.length > totalRounds) {
    state.bestOfByRound = state.bestOfByRound.slice(0, totalRounds);
  }

  for (let i = state.bestOfByRound.length; i < totalRounds; i += 1) {
    state.bestOfByRound.push(defaultBestOfForRound(i, totalRounds));
  }
}

function getBestOf(roundIndex) {
  return state.bestOfByRound[roundIndex] || defaultBestOfForRound(roundIndex, state.rounds.length);
}

function parsePlayers(rawInput) {
  return rawInput
    .split("\n")
    .map((name) => name.trim())
    .filter(Boolean);
}

function normalizeSinglePlayers(names) {
  if (names.length < 2) {
    return null;
  }

  const capped = names.slice(0, 32);
  const size = nextPowerOfTwo(capped.length);
  const trimmed = capped.slice();
  while (trimmed.length < size) {
    trimmed.push(BYE);
  }

  return trimmed;
}

function normalizeLeagueOrSwissPlayers(names) {
  if (names.length < 2) {
    return null;
  }
  return names.slice(0, 32);
}

function createEmptyMatch() {
  return {
    players: [
      { name: "", score: "", source: null },
      { name: "", score: "", source: null },
    ],
    winnerIndex: null,
  };
}

function createSourcedMatch(sourceA, sourceB) {
  const match = createEmptyMatch();
  match.players[0].source = sourceA || null;
  match.players[1].source = sourceB || null;
  return match;
}

function buildBracket(names) {
  const totalRounds = Math.log2(names.length);
  const rounds = [];

  for (let round = 0; round < totalRounds; round += 1) {
    const matchCount = names.length / 2 ** (round + 1);
    rounds.push(Array.from({ length: matchCount }, createEmptyMatch));
  }

  rounds[0].forEach((match, matchIndex) => {
    match.players[0].name = names[matchIndex * 2];
    match.players[1].name = names[matchIndex * 2 + 1];
  });

  state.rounds = rounds;
  state.players = names.filter((name) => name !== BYE);
  cascadeAll();
}

function buildPlayInBracket(names) {
  const players = names.filter((name) => name !== BYE);
  const n = players.length;
  const mainSize = 2 ** Math.floor(Math.log2(n));
  const extras = n - mainSize;

  if (extras <= 0) {
    buildBracket(players);
    return;
  }

  const rounds = [];
  const playInMatches = extras;
  const playInPlayerCount = playInMatches * 2;
  const playInNames = players.slice(0, playInPlayerCount);
  const directNames = players.slice(playInPlayerCount);

  const round0 = Array.from({ length: playInMatches }, createEmptyMatch);
  round0.forEach((match, index) => {
    match.players[0].name = playInNames[index * 2] || "";
    match.players[1].name = playInNames[index * 2 + 1] || "";
  });
  rounds.push(round0);

  const mainRoundMatchCount = mainSize / 2;
  const round1 = Array.from({ length: mainRoundMatchCount }, createEmptyMatch);
  let directIndex = 0;

  round1.forEach((match, index) => {
    if (index < playInMatches) {
      match.players[0].source = { roundIndex: 0, matchIndex: index };
      match.players[1].name = directNames[directIndex] || "";
      directIndex += 1;
      return;
    }

    match.players[0].name = directNames[directIndex] || "";
    directIndex += 1;
    match.players[1].name = directNames[directIndex] || "";
    directIndex += 1;
  });
  rounds.push(round1);

  let previousMatchCount = mainRoundMatchCount;
  let previousRoundIndex = 1;

  while (previousMatchCount > 1) {
    const nextMatchCount = previousMatchCount / 2;
    const nextRound = Array.from({ length: nextMatchCount }, createEmptyMatch);

    nextRound.forEach((match, index) => {
      match.players[0].source = { roundIndex: previousRoundIndex, matchIndex: index * 2 };
      match.players[1].source = { roundIndex: previousRoundIndex, matchIndex: index * 2 + 1 };
    });

    rounds.push(nextRound);
    previousRoundIndex += 1;
    previousMatchCount = nextMatchCount;
  }

  state.rounds = rounds;
  state.doubleData = null;
  state.players = players.slice();
  cascadeFromSources();
}

function buildDoubleElimination(names) {
  const entrants = names.slice();
  const size = entrants.length;
  const upperRounds = [];
  const upperTotalRounds = Math.log2(size);

  for (let round = 0; round < upperTotalRounds; round += 1) {
    const matchCount = size / 2 ** (round + 1);
    upperRounds.push(Array.from({ length: matchCount }, createEmptyMatch));
  }

  upperRounds[0].forEach((match, matchIndex) => {
    match.players[0].name = entrants[matchIndex * 2] || "";
    match.players[1].name = entrants[matchIndex * 2 + 1] || "";
  });

  for (let round = 1; round < upperRounds.length; round += 1) {
    upperRounds[round].forEach((match, matchIndex) => {
      match.players[0].source = {
        track: "upper",
        roundIndex: round - 1,
        matchIndex: matchIndex * 2,
        outcome: "winner",
      };
      match.players[1].source = {
        track: "upper",
        roundIndex: round - 1,
        matchIndex: matchIndex * 2 + 1,
        outcome: "winner",
      };
    });
  }

  const lowerRounds = [];
  const losersOfUpper = (roundIndex) =>
    upperRounds[roundIndex].map((_, matchIndex) => ({
      track: "upper",
      roundIndex,
      matchIndex,
      outcome: "loser",
    }));

  const winnersOfLower = (roundIndex) =>
    lowerRounds[roundIndex].map((_, matchIndex) => ({
      track: "lower",
      roundIndex,
      matchIndex,
      outcome: "winner",
    }));

  const pairSourcesToRound = (sources) => {
    const matches = [];
    for (let i = 0; i + 1 < sources.length; i += 2) {
      const match = createSourcedMatch(sources[i], sources[i + 1]);
      matches.push(match);
    }
    return matches;
  };

  let lowerChampionSource = null;

  if (upperTotalRounds >= 2) {
    lowerRounds.push(pairSourcesToRound(losersOfUpper(0)));
    let currentLowerWinners = winnersOfLower(0);

    for (let upperRound = 1; upperRound < upperTotalRounds - 1; upperRound += 1) {
      const currentUpperLosers = losersOfUpper(upperRound);
      const mixSources = [];

      for (let i = 0; i < currentUpperLosers.length; i += 1) {
        mixSources.push(currentLowerWinners[i]);
        mixSources.push(currentUpperLosers[i]);
      }

      lowerRounds.push(pairSourcesToRound(mixSources));
      currentLowerWinners = winnersOfLower(lowerRounds.length - 1);

      if (currentLowerWinners.length > 1) {
        lowerRounds.push(pairSourcesToRound(currentLowerWinners));
        currentLowerWinners = winnersOfLower(lowerRounds.length - 1);
      }
    }

    const upperFinalLoserSource = {
      track: "upper",
      roundIndex: upperTotalRounds - 1,
      matchIndex: 0,
      outcome: "loser",
    };

    const lowerFinal = createSourcedMatch(currentLowerWinners[0], upperFinalLoserSource);
    lowerRounds.push([lowerFinal]);
    lowerChampionSource = {
      track: "lower",
      roundIndex: lowerRounds.length - 1,
      matchIndex: 0,
      outcome: "winner",
    };
  } else {
    lowerChampionSource = {
      track: "upper",
      roundIndex: 0,
      matchIndex: 0,
      outcome: "loser",
    };
  }

  const grandFinal = createSourcedMatch(
    {
      track: "upper",
      roundIndex: upperRounds.length - 1,
      matchIndex: 0,
      outcome: "winner",
    },
    lowerChampionSource
  );

  state.rounds = [];
  state.doubleData = {
    upperRounds,
    lowerRounds,
  };
  state.doubleMeeting = grandFinal;
  state.players = entrants.filter((name) => name !== BYE);
  cascadeDoubleElimination();
}

function getMatchOutcomeName(match, outcome) {
  if (!match || match.winnerIndex === null) {
    return "";
  }

  if (outcome === "winner") {
    return match.players[match.winnerIndex].name;
  }
  return match.players[1 - match.winnerIndex].name;
}

function getSourcePlayerName(source) {
  if (!source || !state.doubleData) {
    return "";
  }

  if (source.track === "upper") {
    const match =
      state.doubleData.upperRounds[source.roundIndex] &&
      state.doubleData.upperRounds[source.roundIndex][source.matchIndex];
    return getMatchOutcomeName(match, source.outcome);
  }

  if (source.track === "lower") {
    const match =
      state.doubleData.lowerRounds[source.roundIndex] &&
      state.doubleData.lowerRounds[source.roundIndex][source.matchIndex];
    return getMatchOutcomeName(match, source.outcome);
  }

  return "";
}

function getMeetingPlayerName(side) {
  if (!state.doubleMeeting) {
    return "";
  }

  const source = side === 0 ? state.doubleMeeting.players[0].source : state.doubleMeeting.players[1].source;
  if (!source) {
    return "";
  }
  return getSourcePlayerName(source);
}

function applyByeAutoWinnersOnRound(round) {
  round.forEach((match) => {
    const [a, b] = match.players;
    if (match.winnerIndex !== null) {
      return;
    }

    if (a.name === BYE && b.name && b.name !== BYE) {
      match.winnerIndex = 1;
    } else if (b.name === BYE && a.name && a.name !== BYE) {
      match.winnerIndex = 0;
    }
  });
}

function updateRoundBySources(round) {
  round.forEach((match) => {
    match.players.forEach((player) => {
      if (!player.source) {
        return;
      }

      const nextName = getSourcePlayerName(player.source);
      if (player.name !== nextName) {
        player.score = "";
      }
      player.name = nextName;
    });

    const winnerName =
      match.winnerIndex === null ? "" : match.players[match.winnerIndex].name;
    if (
      !winnerName ||
      (winnerName !== match.players[0].name && winnerName !== match.players[1].name)
    ) {
      match.winnerIndex = null;
    }
  });

  applyByeAutoWinnersOnRound(round);
}

function cascadeDoubleElimination() {
  if (!state.doubleData) {
    return;
  }

  state.doubleData.upperRounds.forEach((round) => {
    updateRoundBySources(round);
  });

  state.doubleData.lowerRounds.forEach((round) => {
    updateRoundBySources(round);
  });

  if (state.doubleMeeting) {
    state.doubleMeeting.players[0].name = getMeetingPlayerName(0);
    state.doubleMeeting.players[1].name = getMeetingPlayerName(1);

    if (
      state.doubleMeeting.winnerIndex !== null &&
      state.doubleMeeting.players[state.doubleMeeting.winnerIndex].name !==
        getMeetingPlayerName(state.doubleMeeting.winnerIndex)
    ) {
      state.doubleMeeting.winnerIndex = null;
    }

    applyByeAutoWinnersOnRound([state.doubleMeeting]);
  }
}

function getWinnerName(roundIndex, matchIndex) {
  const match = state.rounds[roundIndex][matchIndex];
  if (match.winnerIndex === null) {
    return "";
  }
  return match.players[match.winnerIndex].name;
}

function applyByeAutoWinners(roundIndex) {
  state.rounds[roundIndex].forEach((match) => {
    const [a, b] = match.players;

    if (match.winnerIndex !== null) {
      return;
    }

    if (a.name === BYE && b.name && b.name !== BYE) {
      match.winnerIndex = 1;
    } else if (b.name === BYE && a.name && a.name !== BYE) {
      match.winnerIndex = 0;
    }
  });
}

function cascadeAll() {
  for (let roundIndex = 0; roundIndex < state.rounds.length; roundIndex += 1) {
    applyByeAutoWinners(roundIndex);

    const nextRound = state.rounds[roundIndex + 1];
    if (!nextRound) {
      continue;
    }

    nextRound.forEach((match, matchIndex) => {
      const prevA = getWinnerName(roundIndex, matchIndex * 2);
      const prevB = getWinnerName(roundIndex, matchIndex * 2 + 1);

      const originalA = match.players[0].name;
      const originalB = match.players[1].name;

      match.players[0].name = prevA;
      match.players[1].name = prevB;

      if (originalA !== prevA) {
        match.players[0].score = "";
      }

      if (originalB !== prevB) {
        match.players[1].score = "";
      }

      const winnerName =
        match.winnerIndex === null ? "" : match.players[match.winnerIndex].name;

      if (!winnerName || (winnerName !== prevA && winnerName !== prevB)) {
        match.winnerIndex = null;
      }
    });
  }
}

function cascadeFromSources() {
  for (let roundIndex = 0; roundIndex < state.rounds.length; roundIndex += 1) {
    const round = state.rounds[roundIndex];
    round.forEach((match) => {
      match.players.forEach((player) => {
        if (!player.source) {
          return;
        }

        const winnerName = getWinnerName(player.source.roundIndex, player.source.matchIndex);
        if (player.name !== winnerName) {
          player.score = "";
        }
        player.name = winnerName;
      });

      const winnerName =
        match.winnerIndex === null ? "" : match.players[match.winnerIndex].name;

      if (
        !winnerName ||
        (winnerName !== match.players[0].name && winnerName !== match.players[1].name)
      ) {
        match.winnerIndex = null;
      }
    });

    applyByeAutoWinners(roundIndex);
  }
}

function onPickWinner(roundIndex, matchIndex, playerIndex) {
  if (!state.isUnlocked) {
    return;
  }

  const match = state.rounds[roundIndex][matchIndex];
  const player = match.players[playerIndex];

  if (!player.name || player.name === BYE) {
    return;
  }

  match.winnerIndex = playerIndex;
  if (state.mode === "playin") {
    cascadeFromSources();
  } else {
    cascadeAll();
  }
  render();
}

function onPickWinnerDouble(track, roundIndex, matchIndex, playerIndex) {
  if (!state.isUnlocked || !state.doubleData) {
    return;
  }

  let match = null;
  if (track === "upper") {
    match = state.doubleData.upperRounds[roundIndex][matchIndex];
  } else if (track === "lower") {
    match = state.doubleData.lowerRounds[roundIndex][matchIndex];
  } else {
    match = state.doubleMeeting;
  }

  if (!match) {
    return;
  }

  const player = match.players[playerIndex];
  if (!player.name || player.name === BYE) {
    return;
  }

  match.winnerIndex = playerIndex;
  cascadeDoubleElimination();
  render();
}

function isRoundComplete(round) {
  return round.every((match) => match.winnerIndex !== null);
}

function standingsFromRounds(players, rounds, mode) {
  const map = new Map(
    players.map((name) => [name, { name, played: 0, wins: 0, losses: 0, points: 0 }])
  );

  rounds.forEach((round) => {
    round.forEach((match) => {
      if (match.winnerIndex === null) {
        return;
      }
      const winner = match.players[match.winnerIndex].name;
      const loser = match.players[1 - match.winnerIndex].name;
      if (!map.has(winner) || !map.has(loser)) {
        return;
      }

      const winnerRow = map.get(winner);
      const loserRow = map.get(loser);
      winnerRow.played += 1;
      loserRow.played += 1;
      winnerRow.wins += 1;
      loserRow.losses += 1;
      winnerRow.points += mode === "roundrobin" ? 3 : 1;
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    if (b.points !== a.points) {
      return b.points - a.points;
    }
    if (b.wins !== a.wins) {
      return b.wins - a.wins;
    }
    return a.name.localeCompare(b.name, "tr");
  });
}

function getPlayedPairs(rounds) {
  const played = new Set();
  rounds.forEach((round) => {
    round.forEach((match) => {
      const a = match.players[0].name;
      const b = match.players[1].name;
      if (!a || !b || a === BYE || b === BYE) {
        return;
      }
      const key = [a, b].sort((x, y) => x.localeCompare(y, "tr")).join("|");
      played.add(key);
    });
  });
  return played;
}

function createSwissRound(players, roundsSoFar) {
  const standings = standingsFromRounds(players, roundsSoFar, "swiss");
  const playedPairs = getPlayedPairs(roundsSoFar);
  const pool = standings.map((entry) => entry.name);

  if (pool.length % 2 === 1) {
    pool.push(BYE);
  }

  const matches = [];

  while (pool.length) {
    const first = pool.shift();
    let pairIndex = pool.findIndex((candidate) => {
      if (first === BYE || candidate === BYE) {
        return true;
      }
      const key = [first, candidate]
        .sort((x, y) => x.localeCompare(y, "tr"))
        .join("|");
      return !playedPairs.has(key);
    });

    if (pairIndex < 0) {
      pairIndex = 0;
    }

    const second = pool.splice(pairIndex, 1)[0];
    const match = {
      players: [
        { name: first || "", score: "" },
        { name: second || "", score: "" },
      ],
      winnerIndex: null,
    };

    if (match.players[0].name === BYE && match.players[1].name && match.players[1].name !== BYE) {
      match.winnerIndex = 1;
    } else if (
      match.players[1].name === BYE &&
      match.players[0].name &&
      match.players[0].name !== BYE
    ) {
      match.winnerIndex = 0;
    }

    matches.push(match);
  }

  return matches;
}

function buildSwiss(players, roundCount) {
  state.players = players.slice();
  state.swissTotalRounds = roundCount;
  state.rounds = [createSwissRound(state.players, [])];
  if (isRoundComplete(state.rounds[0])) {
    advanceSwissAfterRound(0);
  }
}

function advanceSwissAfterRound(changedRound) {
  state.rounds = state.rounds.slice(0, changedRound + 1);

  for (let index = changedRound; index < state.swissTotalRounds - 1; index += 1) {
    if (!state.rounds[index] || !isRoundComplete(state.rounds[index])) {
      break;
    }

    const roundsSoFar = state.rounds.slice(0, index + 1);
    state.rounds[index + 1] = createSwissRound(state.players, roundsSoFar);
  }
}

function buildRoundRobinRounds(players) {
  const roster = players.slice();
  if (roster.length % 2 === 1) {
    roster.push(BYE);
  }

  const rounds = [];
  let rotating = roster.slice();
  const totalRounds = rotating.length - 1;

  for (let roundIndex = 0; roundIndex < totalRounds; roundIndex += 1) {
    const matches = [];
    for (let i = 0; i < rotating.length / 2; i += 1) {
      const a = rotating[i];
      const b = rotating[rotating.length - 1 - i];
      if (a === BYE || b === BYE) {
        continue;
      }
      matches.push({
        players: [
          { name: a, score: "" },
          { name: b, score: "" },
        ],
        winnerIndex: null,
      });
    }

    rounds.push(matches);
    rotating = [
      rotating[0],
      rotating[rotating.length - 1],
      ...rotating.slice(1, rotating.length - 1),
    ];
  }

  return rounds;
}

function buildRoundRobin(players) {
  state.players = players.slice();
  state.rounds = buildRoundRobinRounds(state.players);
}

function onPickWinnerGeneric(roundIndex, matchIndex, playerIndex) {
  if (!state.isUnlocked) {
    return;
  }

  if (state.mode === "single" || state.mode === "playin") {
    onPickWinner(roundIndex, matchIndex, playerIndex);
    return;
  }

  if (state.mode === "double") {
    const meeting = state.doubleMeeting;
    if (meeting && meeting.winnerIndex !== null) {
      const champion = meeting.players[meeting.winnerIndex].name;
      if (champion && champion !== BYE) {
        championBanner.textContent = `Sampiyon: ${champion}`;
        championBanner.classList.remove("hidden");
      }
    }
    return;
  }

  const match = state.rounds[roundIndex][matchIndex];
  const player = match.players[playerIndex];
  if (!player.name || player.name === BYE) {
    return;
  }

  match.winnerIndex = playerIndex;

  if (state.mode === "swiss") {
    advanceSwissAfterRound(roundIndex);
  }

  render();
}

function onScoreChange(roundIndex, matchIndex, playerIndex, value) {
  if (!state.isUnlocked) {
    return;
  }

  let match = null;
  if (state.mode === "double" && state.doubleData) {
    // For double mode score inputs are rendered from dedicated sections and call this
    // function only for grand final (0,0). Other tracks handle score assignment inline.
    match = state.doubleData.grandFinal;
  } else {
    match = state.rounds[roundIndex][matchIndex];
  }

  if (!match) {
    return;
  }

  match.players[playerIndex].score = value.replace(/[^0-9]/g, "").slice(0, 2);
}

function renderChampion() {
  championBanner.classList.add("hidden");
  championBanner.textContent = "";

  if (!state.rounds.length) {
    return;
  }

  if (state.mode === "single" || state.mode === "playin") {
    const finalRoundIndex = state.rounds.length - 1;
    const finalMatch = state.rounds[finalRoundIndex][0];
    if (finalMatch && finalMatch.winnerIndex !== null) {
      const champion = finalMatch.players[finalMatch.winnerIndex].name;
      if (champion && champion !== BYE) {
        championBanner.textContent = `Sampiyon: ${champion}`;
        championBanner.classList.remove("hidden");
      }
    }
    return;
  }

  const allDone = state.rounds.every(isRoundComplete);
  if (!allDone) {
    return;
  }

  const standings = standingsFromRounds(state.players, state.rounds, state.mode);
  const leader = standings[0];
  if (leader) {
    championBanner.textContent = `Lider: ${leader.name} (${leader.points} puan)`;
    championBanner.classList.remove("hidden");
  }
}

function getRoundLabel(roundIndex, totalRounds) {
  if (state.mode === "single") {
    return getRoundTitle(roundIndex, totalRounds);
  }
  if (state.mode === "playin") {
    if (roundIndex === 0) {
      return "On Eleme";
    }
    return getRoundTitle(roundIndex - 1, totalRounds - 1);
  }
  if (state.mode === "double") {
    return `DE Tur ${roundIndex + 1}`;
  }
  if (state.mode === "swiss") {
    return `Isvicre Tur ${roundIndex + 1}`;
  }
  return `Lig Hafta ${roundIndex + 1}`;
}

function renderBestOfEditor() {
  if (state.mode === "double") {
    bestOfPanel.classList.add("hidden");
    bestOfEditor.innerHTML = "";
    return;
  }

  if (!state.rounds.length) {
    bestOfPanel.classList.add("hidden");
    bestOfEditor.innerHTML = "";
    return;
  }

  bestOfPanel.classList.remove("hidden");
  let html = "";

  state.rounds.forEach((_, roundIndex) => {
    const label = getRoundLabel(roundIndex, state.rounds.length);
    const bo = getBestOf(roundIndex);
    const disabled = state.isUnlocked ? "" : "disabled";
    html +=
      `<div class="bestof-row">` +
      `<div class="bestof-label">${label}</div>` +
      `<input class="bestof-input" data-round-index="${roundIndex}" type="number" min="1" max="13" step="2" value="${bo}" ${disabled} />` +
      `</div>`;
  });

  bestOfEditor.innerHTML = html;
}

function renderStandingsIfNeeded() {
  if (
    state.mode === "single" ||
    state.mode === "playin" ||
    state.mode === "double" ||
    !state.players.length
  ) {
    return;
  }

  const standings = standingsFromRounds(state.players, state.rounds, state.mode);
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";

  let rows = "";
  standings.forEach((row, index) => {
    rows += `<tr><td>${index + 1}</td><td>${row.name}</td><td>${row.played}</td><td>${row.wins}</td><td>${row.losses}</td><td>${row.points}</td></tr>`;
  });

  wrap.innerHTML =
    '<table class="standings-table"><thead><tr><th>#</th><th>Oyuncu</th><th>O</th><th>G</th><th>M</th><th>P</th></tr></thead><tbody>' +
    rows +
    "</tbody></table>";

  bracketRoot.appendChild(wrap);
}

function layoutSingleRounds(grid) {
  const rounds = Array.from(grid.querySelectorAll(".round"));
  if (!rounds.length) {
    return;
  }

  const firstMatch = rounds[0].querySelector(".match");
  const baseMatchHeight = firstMatch ? firstMatch.getBoundingClientRect().height : 84;
  const baseGap = 12;

  rounds.forEach((roundEl, roundIndex) => {
    const matchesWrap = roundEl.querySelector(".round-matches");
    if (!matchesWrap) {
      return;
    }

    const factor = 2 ** roundIndex;
    const gap = Math.max(10, baseGap * factor);
    const topOffset = Math.max(0, ((baseMatchHeight + baseGap) * (factor - 1)) / 2);

    matchesWrap.style.gap = `${gap}px`;
    matchesWrap.style.paddingTop = `${topOffset}px`;
  });
}

function drawSingleConnectors(grid) {
  const oldLayer = grid.querySelector(".connector-layer");
  if (oldLayer) {
    oldLayer.remove();
  }

  const rounds = Array.from(grid.querySelectorAll(".round"));
  if (rounds.length < 2) {
    return;
  }

  const svgNS = "http://www.w3.org/2000/svg";
  const layer = document.createElementNS(svgNS, "svg");
  layer.setAttribute("class", "connector-layer");
  layer.setAttribute("width", String(grid.scrollWidth));
  layer.setAttribute("height", String(grid.scrollHeight));
  layer.setAttribute("viewBox", `0 0 ${grid.scrollWidth} ${grid.scrollHeight}`);

  const defs = document.createElementNS(svgNS, "defs");
  const marker = document.createElementNS(svgNS, "marker");
  marker.setAttribute("id", "arrow-head");
  marker.setAttribute("markerWidth", "8");
  marker.setAttribute("markerHeight", "6");
  marker.setAttribute("refX", "7");
  marker.setAttribute("refY", "3");
  marker.setAttribute("orient", "auto");
  const arrow = document.createElementNS(svgNS, "path");
  arrow.setAttribute("d", "M0,0 L8,3 L0,6 Z");
  arrow.setAttribute("fill", "currentColor");
  marker.appendChild(arrow);
  defs.appendChild(marker);
  layer.appendChild(defs);

  const gridRect = grid.getBoundingClientRect();

  for (let roundIndex = 0; roundIndex < rounds.length - 1; roundIndex += 1) {
    const currentMatches = Array.from(rounds[roundIndex].querySelectorAll(".match"));
    const nextMatches = Array.from(rounds[roundIndex + 1].querySelectorAll(".match"));

    currentMatches.forEach((fromMatch, fromIndex) => {
      const targetIndexBySource = (state.rounds[roundIndex + 1] || []).findIndex((nextMatch) =>
        nextMatch.players.some(
          (player) =>
            player.source &&
            player.source.roundIndex === roundIndex &&
            player.source.matchIndex === fromIndex
        )
      );

      const targetIndex = targetIndexBySource >= 0 ? targetIndexBySource : Math.floor(fromIndex / 2);
      const toMatch = nextMatches[targetIndex];
      if (!toMatch) {
        return;
      }

      const fromRect = fromMatch.getBoundingClientRect();
      const toRect = toMatch.getBoundingClientRect();

      const x1 = fromRect.right - gridRect.left;
      const y1 = fromRect.top - gridRect.top + fromRect.height / 2;
      const x4 = toRect.left - gridRect.left;
      const y4 = toRect.top - gridRect.top + toRect.height / 2;
      const midX = x1 + (x4 - x1) * 0.55;

      const path = document.createElementNS(svgNS, "path");
      path.setAttribute("class", "connector-path");
      path.setAttribute("d", `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y4} L ${x4 - 8} ${y4}`);
      path.setAttribute("marker-end", "url(#arrow-head)");
      layer.appendChild(path);
    });
  }

  grid.appendChild(layer);
}

function renderDoubleBracketSection(sectionTitle, rounds, track) {
  const section = document.createElement("div");
  section.className = "double-section";

  const header = document.createElement("div");
  header.className = "double-section-title";
  header.textContent = sectionTitle;
  section.appendChild(header);

  const grid = document.createElement("div");
  grid.className = "bracket-grid";

  rounds.forEach((round, roundIndex) => {
    const roundEl = document.createElement("div");
    roundEl.className = "round";

    const titleEl = document.createElement("div");
    titleEl.className = "round-title";
    titleEl.textContent = `${sectionTitle} ${roundIndex + 1}`;
    roundEl.appendChild(titleEl);

    const matchesWrap = document.createElement("div");
    matchesWrap.className = "round-matches";

    round.forEach((match, matchIndex) => {
      const matchEl = document.createElement("div");
      matchEl.className = "match";

      match.players.forEach((player, playerIndex) => {
        const row = document.createElement("div");
        row.className = "player-row";

        const button = document.createElement("button");
        button.className = "player-btn";
        button.type = "button";
        button.textContent = player.name || "Bekleniyor";

        if (!player.name || player.name === BYE || !state.isUnlocked) {
          button.classList.add("disabled");
          button.disabled = true;
        }

        if (match.winnerIndex === playerIndex) {
          button.classList.add("winner");
        }

        button.addEventListener("click", () =>
          onPickWinnerDouble(track, roundIndex, matchIndex, playerIndex)
        );

        const scoreInput = document.createElement("input");
        scoreInput.className = "score";
        scoreInput.type = "text";
        scoreInput.inputMode = "numeric";
        scoreInput.placeholder = "Skor";
        scoreInput.value = player.score;
        scoreInput.disabled = !player.name || player.name === BYE || !state.isUnlocked;
        scoreInput.addEventListener("input", (event) => {
          if (!state.isUnlocked) {
            return;
          }
          match.players[playerIndex].score = (event.target.value || "")
            .replace(/[^0-9]/g, "")
            .slice(0, 2);
        });

        row.appendChild(button);
        row.appendChild(scoreInput);
        matchEl.appendChild(row);
      });

      matchesWrap.appendChild(matchEl);
    });

    roundEl.appendChild(matchesWrap);
    grid.appendChild(roundEl);
  });

  section.appendChild(grid);
  return section;
}

function renderDoubleElimination() {
  bracketRoot.innerHTML = "";

  if (!state.doubleData) {
    return;
  }

  const host = document.createElement("div");
  host.className = "double-host";

  host.appendChild(renderDoubleBracketSection("Upper", state.doubleData.upperRounds, "upper"));
  host.appendChild(renderDoubleBracketSection("Lower", state.doubleData.lowerRounds, "lower"));

  const mergeSection = document.createElement("div");
  mergeSection.className = "double-section";

  const mergeTitle = document.createElement("div");
  mergeTitle.className = "double-section-title";
  mergeTitle.textContent = "Upper + Lower Bulusma Noktasi";
  mergeSection.appendChild(mergeTitle);

  const mergeGrid = document.createElement("div");
  mergeGrid.className = "bracket-grid";

  const mergeRound = document.createElement("div");
  mergeRound.className = "round";
  const mergeWrap = document.createElement("div");
  mergeWrap.className = "round-matches";
  const mergeMatch = document.createElement("div");
  mergeMatch.className = "match";

  const buildRow = (player, playerIndex) => {
    const row = document.createElement("div");
    row.className = "player-row";

    const button = document.createElement("button");
    button.className = "player-btn";
    button.type = "button";
    button.textContent = player.name || "Bekleniyor";
    if (!player.name || player.name === BYE || !state.isUnlocked) {
      button.classList.add("disabled");
      button.disabled = true;
    }
    if (state.doubleMeeting && state.doubleMeeting.winnerIndex === playerIndex) {
      button.classList.add("winner");
    }
    button.addEventListener("click", () => onPickWinnerDouble("grand", 0, 0, playerIndex));

    const scoreInput = document.createElement("input");
    scoreInput.className = "score";
    scoreInput.type = "text";
    scoreInput.inputMode = "numeric";
    scoreInput.placeholder = "Skor";
    scoreInput.value = player.score;
    scoreInput.disabled = !player.name || player.name === BYE || !state.isUnlocked;
    scoreInput.addEventListener("input", (event) => {
      if (!state.isUnlocked || !state.doubleMeeting) {
        return;
      }
      state.doubleMeeting.players[playerIndex].score = (event.target.value || "")
        .replace(/[^0-9]/g, "")
        .slice(0, 2);
    });

    row.appendChild(button);
    row.appendChild(scoreInput);
    return row;
  };

  if (state.doubleMeeting) {
    mergeMatch.appendChild(buildRow(state.doubleMeeting.players[0], 0));
    mergeMatch.appendChild(buildRow(state.doubleMeeting.players[1], 1));
  }

  mergeWrap.appendChild(mergeMatch);
  mergeRound.appendChild(mergeWrap);
  mergeGrid.appendChild(mergeRound);
  mergeSection.appendChild(mergeGrid);
  host.appendChild(mergeSection);

  bracketRoot.appendChild(host);
  renderBestOfEditor();
  renderChampion();
}

function render() {
  if (state.mode === "double") {
    renderDoubleElimination();
    return;
  }

  if (!state.rounds.length) {
    bracketRoot.innerHTML =
      '<div class="empty-state">Bracketi görmek için soldan oyuncuları girip oluştur.</div>';
    renderBestOfEditor();
    renderChampion();
    return;
  }

  syncBestOfWithRounds();

  const totalRounds = state.rounds.length;
  const grid = document.createElement("div");
  grid.className = "bracket-grid";

  state.rounds.forEach((round, roundIndex) => {
    const roundEl = document.createElement("div");
    roundEl.className = "round";

    const titleEl = document.createElement("div");
    titleEl.className = "round-title";
    titleEl.textContent = `${getRoundLabel(roundIndex, totalRounds)} • BO${getBestOf(roundIndex)}`;
    roundEl.appendChild(titleEl);

    const matchesWrap = document.createElement("div");
    matchesWrap.className = "round-matches";

    round.forEach((match, matchIndex) => {
      const matchEl = document.createElement("div");
      matchEl.className = "match";
      matchEl.dataset.roundIndex = String(roundIndex);
      matchEl.dataset.matchIndex = String(matchIndex);

      match.players.forEach((player, playerIndex) => {
        const row = document.createElement("div");
        row.className = "player-row";

        const button = document.createElement("button");
        button.className = "player-btn";
        button.type = "button";
        button.textContent = player.name || "Bekleniyor";

        if (!player.name || player.name === BYE) {
          button.classList.add("disabled");
          button.disabled = true;
        }

        if (!state.isUnlocked) {
          button.disabled = true;
        }

        if (match.winnerIndex === playerIndex) {
          button.classList.add("winner");
        }

        button.addEventListener("click", () =>
          onPickWinnerGeneric(roundIndex, matchIndex, playerIndex)
        );

        const scoreInput = document.createElement("input");
        scoreInput.className = "score";
        scoreInput.type = "text";
        scoreInput.inputMode = "numeric";
        scoreInput.placeholder = "Skor";
        scoreInput.value = player.score;
        scoreInput.disabled = !player.name || player.name === BYE;
        if (!state.isUnlocked) {
          scoreInput.disabled = true;
        }
        scoreInput.addEventListener("input", (event) =>
          onScoreChange(
            roundIndex,
            matchIndex,
            playerIndex,
            event.target.value || ""
          )
        );

        row.appendChild(button);
        row.appendChild(scoreInput);
        matchEl.appendChild(row);
      });

      matchesWrap.appendChild(matchEl);
    });

    roundEl.appendChild(matchesWrap);

    grid.appendChild(roundEl);
  });

  bracketRoot.innerHTML = "";
  bracketRoot.appendChild(grid);

  if (state.mode === "single") {
    layoutSingleRounds(grid);
  }

  if (state.mode === "single" || state.mode === "playin") {
    drawSingleConnectors(grid);
  }

  renderBestOfEditor();
  renderStandingsIfNeeded();
  renderChampion();

  if (state.fullscreen) {
    requestAnimationFrame(fitBracketToFullscreen);
  }
}

function clearFullscreenTransform() {
  const grid = bracketRoot.querySelector(".bracket-grid");
  if (!grid) {
    return;
  }
  grid.style.transform = "none";
  grid.style.zoom = "1";
  grid.style.transformOrigin = "top left";
}

function setFullscreenZoom(value) {
  const clamped = Math.max(0.5, Math.min(2.5, value));
  state.fullscreenZoom = clamped;
  zoomResetBtn.textContent = `${Math.round(clamped * 100)}%`;
  if (state.fullscreen) {
    requestAnimationFrame(fitBracketToFullscreen);
  }
}

function fitBracketToFullscreen() {
  if (!state.fullscreen) {
    return;
  }

  const grid = bracketRoot.querySelector(".bracket-grid");
  if (!grid) {
    return;
  }

  grid.style.transform = "none";
  grid.style.zoom = "1";
  grid.style.transformOrigin = "top left";

  const availableWidth = Math.max(1, bracketRoot.clientWidth - 28);
  const availableHeight = Math.max(1, bracketRoot.clientHeight - 28);
  const contentWidth = Math.max(1, grid.scrollWidth);
  const contentHeight = Math.max(1, grid.scrollHeight);
  const fitScale = Math.min(1, availableWidth / contentWidth, availableHeight / contentHeight);
  const totalScale = fitScale * state.fullscreenZoom;

  // zoom keeps scroll area usable while enlarging in fullscreen mode.
  grid.style.zoom = String(totalScale);
  grid.style.transform = "none";
}

function enterFullscreenBracket() {
  if (!state.rounds.length) {
    alert("Once bracket olustur.");
    return;
  }

  state.fullscreen = true;
  document.body.classList.add("fullscreen-mode");
  exitFullscreenBtn.classList.remove("hidden");
  fullscreenZoomControls.classList.remove("hidden");
  setFullscreenZoom(state.fullscreenZoom);
  requestAnimationFrame(fitBracketToFullscreen);

  if (document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

function exitFullscreenBracket() {
  state.fullscreen = false;
  document.body.classList.remove("fullscreen-mode");
  exitFullscreenBtn.classList.add("hidden");
  fullscreenZoomControls.classList.add("hidden");
  clearFullscreenTransform();

  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

function updateFormatControls() {
  const isSwiss = formatSelect.value === "swiss";
  swissRoundsWrap.classList.toggle("hidden", !isSwiss);
}

generateBtn.addEventListener("click", () => {
  if (!requireUnlocked()) {
    return;
  }

  const parsedNames = parsePlayers(playersInput.value);
  const shuffledNames = shuffleArray(parsedNames);
  state.mode = formatSelect.value;

  let names = null;
  if (state.mode === "single") {
    names = normalizeSinglePlayers(shuffledNames);
  } else if (state.mode === "playin") {
    names = normalizeLeagueOrSwissPlayers(shuffledNames);
  } else if (state.mode === "double") {
    names = normalizeSinglePlayers(shuffledNames);
  } else {
    names = normalizeLeagueOrSwissPlayers(shuffledNames);
  }

  if (!names) {
    alert("Lütfen en az 2 oyuncu gir.");
    return;
  }

  state.tournamentName = tournamentNameInput.value.trim() || "Turnuva Bracketi";
  titlePreview.textContent = state.tournamentName;

  if (state.mode === "single") {
    buildBracket(names);
  } else if (state.mode === "playin") {
    buildPlayInBracket(names);
  } else if (state.mode === "double") {
    buildDoubleElimination(names);
  } else if (state.mode === "swiss") {
    const roundsLimit = Math.max(
      1,
      Math.min(9, Number.parseInt(swissRoundsInput.value || "3", 10) || 3)
    );
    buildSwiss(names, roundsLimit);
  } else {
    buildRoundRobin(names);
  }

  render();
});

resetBtn.addEventListener("click", () => {
  if (!requireUnlocked()) {
    return;
  }

  state.rounds = [];
  state.doubleData = null;
  state.doubleMeeting = null;
  state.players = [];
  state.mode = formatSelect.value;
  tournamentNameInput.value = "";
  titlePreview.textContent = "Turnuva Bracketi";
  render();
});

formatSelect.addEventListener("change", () => {
  updateFormatControls();
});

bestOfEditor.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) {
    return;
  }

  if (!target.classList.contains("bestof-input")) {
    return;
  }

  if (!requireUnlocked()) {
    render();
    return;
  }

  const roundIndex = Number.parseInt(target.dataset.roundIndex || "-1", 10);
  if (!Number.isFinite(roundIndex) || roundIndex < 0 || roundIndex >= state.rounds.length) {
    return;
  }

  const current = getBestOf(roundIndex);
  const normalized = normalizeBestOf(target.value, current);
  state.bestOfByRound[roundIndex] = normalized;
  render();
});

authBtn.addEventListener("click", async () => {
  if (state.isUnlocked) {
    state.isUnlocked = false;
    updateLockUI();
    render();
    return;
  }

  const input = await requestPassword();
  if (input === null) {
    return;
  }

  if (simpleHash(input) === PASSWORD_HASH) {
    state.isUnlocked = true;
    updateLockUI();
    render();
    return;
  }

  alert("Sifre yanlis.");
});

themeToggleBtn.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("dark-theme") ? "light" : "dark";
  applyTheme(nextTheme);
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
});

fullscreenBtn.addEventListener("click", () => {
  if (state.fullscreen) {
    exitFullscreenBracket();
    return;
  }
  enterFullscreenBracket();
});

exitFullscreenBtn.addEventListener("click", () => {
  exitFullscreenBracket();
});

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && state.fullscreen) {
    exitFullscreenBracket();
    return;
  }

  if (state.fullscreen) {
    requestAnimationFrame(fitBracketToFullscreen);
  }
});

window.addEventListener("resize", () => {
  if (state.fullscreen) {
    requestAnimationFrame(fitBracketToFullscreen);
  }
});

zoomInBtn.addEventListener("click", () => {
  setFullscreenZoom(state.fullscreenZoom + 0.15);
});

zoomOutBtn.addEventListener("click", () => {
  setFullscreenZoom(state.fullscreenZoom - 0.15);
});

zoomResetBtn.addEventListener("click", () => {
  setFullscreenZoom(1);
});

bracketRoot.addEventListener(
  "wheel",
  (event) => {
    if (!state.fullscreen || !event.ctrlKey) {
      return;
    }

    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.08 : -0.08;
    setFullscreenZoom(state.fullscreenZoom + delta);
  },
  { passive: false }
);

captureBtn.addEventListener("click", async () => {
  if (typeof html2canvas !== "function") {
    alert("Ekran goruntusu kutuphanesi yuklenemedi.");
    return;
  }

  const target = document.querySelector(".bracket-area");
  if (!target) {
    return;
  }

  const originalLabel = captureBtn.textContent;
  captureBtn.disabled = true;
  captureBtn.textContent = "Hazirlaniyor...";

  try {
    const captureWidth = Math.max(target.scrollWidth, target.clientWidth);
    const canvas = await html2canvas(target, {
      scale: 2,
      useCORS: true,
      backgroundColor: null,
      width: captureWidth,
      windowWidth: captureWidth,
      onclone: (doc) => {
        const cloneRoot = doc.getElementById("bracketRoot");
        if (cloneRoot) {
          cloneRoot.style.overflow = "visible";
        }

        const cloneArea = doc.querySelector(".bracket-area");
        if (cloneArea) {
          cloneArea.style.overflow = "visible";
        }
      },
    });

    const safeTitle = (state.tournamentName || "turnuva")
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 40);

    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${safeTitle || "turnuva"}-bracket.png`;
    link.click();
  } catch (error) {
    alert("Ekran goruntusu alinirken hata olustu.");
  } finally {
    captureBtn.disabled = false;
    captureBtn.textContent = originalLabel;
  }
});

updateLockUI();
render();
