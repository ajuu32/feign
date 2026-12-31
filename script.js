import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getDatabase, ref, onValue, set } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyB3vlNTE3z6WOlu9rB_-7jQ49AGV4CZhEI",
  authDomain: "feign-36b02.firebaseapp.com",
  databaseURL: "https://feign-36b02-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "feign-36b02",
  storageBucket: "feign-36b02.firebasestorage.app",
  messagingSenderId: "796834805265",
  appId: "1:796834805265:web:aa20afaf1131f08e8423b0"
};import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getDatabase, ref, onValue, set } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyB3vlNTE3z6WOlu9rB_-7jQ49AGV4CZhEI",
  authDomain: "feign-36b02.firebaseapp.com",
  databaseURL: "https://feign-36b02-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "feign-36b02",
  storageBucket: "feign-36b02.firebasestorage.app",
  messagingSenderId: "796834805265",
  appId: "1:796834805265:web:aa20afaf1131f08e8423b0"
};

const firebaseApp = initializeApp(firebaseConfig);
const database = getDatabase(firebaseApp);
const sharedDataRef = ref(database, "feignStats");

(() => {
"use strict";

const KEY = "feignStatsV2";
const $ = id => document.getElementById(id);
const uid = () => crypto.randomUUID
  ? crypto.randomUUID()
  : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);

const ROLES = {
  緑: ["挑発者", "ねずみ", "トラッパー", "インベ", "ルック", "ポリス", "トラッカー", "バカ", "ドクター"],
  赤: ["挑発者", "ねずみ", "トラッパー", "インベ", "ルック", "ポリス", "トラッカー", "ブレイマー", "クリーナー"],
  青: ["シーフ", "ボマー", "シリキラ", "サバイバー", "ゴースト", "魔術師"]
};

const blank = () => ({ players: [], setups: [], results: [] });

let data = blank();
let selectedSetup = "";
let currentMatch = 1;
let editingResultId = null;

function persist() {
  set(sharedDataRef, data)
    .then(() => renderAll())
    .catch(error => {
      console.error("Firebase保存エラー:", error);
      alert("Firebaseへの保存に失敗しました。ネット接続とFirebaseの設定を確認してください。");
    });
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function optionList(items, selected = "", first = "選択してください") {
  return `<option value="">${first}</option>` + items.map(value =>
    `<option value="${esc(value)}" ${String(value) === String(selected) ? "selected" : ""}>${esc(value)}</option>`
  ).join("");
}

function playerNames() {
  return data.players.map(p => p.name);
}

function getSetup(id) {
  return data.setups.find(s => s.id === id);
}

function getResult(id) {
  return data.results.find(r => r.id === id);
}

function rosterFor(setup, matchNo) {
  const segment = setup.segments.find(s =>
    matchNo >= s.start && matchNo <= s.end
  );
  return segment ? segment.players : [];
}

/* 日付 */

function initDates() {
  const now = new Date();

  $("year").value = now.getFullYear();

  $("month").innerHTML = optionList(
    Array.from({ length: 12 }, (_, i) => i + 1),
    now.getMonth() + 1,
    "月"
  );

  $("day").innerHTML = optionList(
    Array.from({ length: 31 }, (_, i) => i + 1),
    now.getDate(),
    "日"
  );
}

/* プレイヤー登録 */

function addPlayer() {
  const name = $("newPlayerName").value.trim();

  if (!name) {
    alert("プレイヤー名を入力してください");
    return;
  }

  if (data.players.length >= 50) {
    alert("登録できるプレイヤーは最大50人です");
    return;
  }

  if (playerNames().includes(name)) {
    alert("同じ名前は登録できません");
    return;
  }

  data.players.push({ id: uid(), name });
  $("newPlayerName").value = "";
  persist();
}

function renderPlayers() {
  $("playerList").innerHTML = data.players.length
    ? data.players.map(p => `
      <div class="player-row">
        <input data-rename="${p.id}" value="${esc(p.name)}">
        <button class="small danger" data-delplayer="${p.id}">削除</button>
      </div>
    `).join("")
    : '<div class="empty">プレイヤーが登録されていません</div>';
}

function renamePlayer(id, input) {
  const player = data.players.find(p => p.id === id);
  if (!player) return;

  const oldName = player.name;
  const newName = input.value.trim();

  if (
    !newName ||
    data.players.some(p => p.id !== id && p.name === newName)
  ) {
    alert("空欄または重複した名前には変更できません");
    input.value = oldName;
    return;
  }

  player.name = newName;

  data.setups.forEach(setup => {
    setup.segments.forEach(segment => {
      segment.players = segment.players.map(name =>
        name === oldName ? newName : name
      );
    });
  });

  data.results.forEach(result => {
    (result.players || []).forEach(p => {
      if (p.name === oldName) p.name = newName;
    });

    result.blueWinners = (result.blueWinners || []).map(name =>
      name === oldName ? newName : name
    );

    result.ghostVictims = (result.ghostVictims || []).map(name =>
      name === oldName ? newName : name
    );
  });

  persist();
}

function deletePlayer(id) {
  const player = data.players.find(p => p.id === id);
  if (!player) return;

  if (!confirm(`${player.name}を削除しますか？試合記録からも削除されます`)) {
    return;
  }

  data.players = data.players.filter(p => p.id !== id);

  data.setups.forEach(setup => {
    setup.segments.forEach(segment => {
      segment.players = segment.players.filter(name => name !== player.name);
    });
  });

  data.results.forEach(result => {
    result.players = (result.players || []).filter(p => p.name !== player.name);
    result.blueWinners = (result.blueWinners || []).filter(name => name !== player.name);
    result.ghostVictims = (result.ghostVictims || []).filter(name => name !== player.name);
  });

  persist();
}

/* 試合設定 */

function renderChangePositions() {
  const matchCount = Math.max(1, Math.min(100, Number($("matchCount").value) || 1));
  const changeCount = Math.max(0, Math.min(20, Number($("changeCount").value) || 0));

  $("changePositions").innerHTML = changeCount
    ? `
      <h3>参加者変更位置</h3>
      <p class="muted">変更する試合の前後を選択してください</p>
      ${Array.from({ length: changeCount }, (_, i) => `
        <label>変更位置 ${i + 1}
          <select class="change-position" data-index="${i}">
            ${optionList(
              Array.from(
                { length: Math.max(0, matchCount - 1) },
                (_, j) => `${j + 1}→${j + 2}`
              ),
              "",
              "変更位置を選択"
            )}
          </select>
        </label>
      `).join("")}
    `
    : '<p class="muted">参加者変更なし</p>';

  document.querySelectorAll(".change-position").forEach(el => {
    el.addEventListener("change", renderLineupEditor);
  });

  renderLineupEditor();
}

function selectedChangeNumbers() {
  return [...document.querySelectorAll(".change-position")]
    .map(el => el.value);
}

function renderLineupEditor() {
  const matchCount = Math.max(1, Number($("matchCount").value) || 1);
  const positions = selectedChangeNumbers();

  if (positions.some(value => !value)) {
    $("lineupEditor").innerHTML =
      '<p class="muted">参加者変更位置を選択してください</p>';
    return;
  }

  if (new Set(positions).size !== positions.length) {
    $("lineupEditor").innerHTML =
      '<p class="muted">変更位置が重複しています</p>';
    return;
  }

  const sorted = positions
    .map(value => Number(value.split("→")[1]))
    .sort((a, b) => a - b);

  const ends = [...sorted.map(n => n - 1), matchCount];

  $("lineupEditor").innerHTML = `
    <div class="segment">
      <h3>最初の参加者（1〜${ends[0]}試合目）</h3>

      <label>参加人数
        <select id="initialCount">
          ${optionList(
            Array.from({ length: data.players.length }, (_, i) => i + 1),
            "",
            "人数を選択"
          )}
        </select>
      </label>

      <div id="initialPlayers" class="lineup"></div>
    </div>

    ${sorted.map((newStart, i) => `
      <div class="segment">
        <h3>参加者変更：${newStart - 1}→${newStart}</h3>
        <p class="muted">${newStart}〜${ends[i + 1]}試合目の参加者</p>

        <div class="change-grid">
          <label>減る人数
            <select class="leave-count" data-index="${i}">
              ${optionList(
                Array.from({ length: 51 }, (_, j) => j),
                0,
                "人数"
              )}
            </select>
          </label>

          <label>増える人数
            <select class="join-count" data-index="${i}">
              ${optionList(
                Array.from({ length: 51 }, (_, j) => j),
                0,
                "人数"
              )}
            </select>
          </label>
        </div>

        <div id="leavePlayers${i}"></div>
        <div id="joinPlayers${i}"></div>
      </div>
    `).join("")}
  `;

  $("initialCount").addEventListener("change", renderInitialPlayers);

  document.querySelectorAll(".leave-count").forEach(el => {
    el.addEventListener("change", () =>
      renderChangePeople(Number(el.dataset.index))
    );
  });

  document.querySelectorAll(".join-count").forEach(el => {
    el.addEventListener("change", () =>
      renderChangePeople(Number(el.dataset.index))
    );
  });
}

function renderInitialPlayers() {
  const count = Number($("initialCount").value) || 0;

  $("initialPlayers").innerHTML = Array.from({ length: count }, (_, i) => `
    <label>参加者 ${i + 1}
      <select class="initial-player">
        ${optionList(playerNames())}
      </select>
    </label>
  `).join("");

  addDuplicateCheck(".initial-player");
}

function addDuplicateCheck(selector) {
  document.querySelectorAll(selector).forEach(el => {
    el.addEventListener("change", () => {
      const values = [...document.querySelectorAll(selector)]
        .map(x => x.value)
        .filter(Boolean);

      if (new Set(values).size !== values.length) {
        alert("同じプレイヤーを重複して選択できません");
        el.value = "";
      }
    });
  });
}

function renderChangePeople(index) {
  const leaveCount =
    Number(document.querySelector(`.leave-count[data-index="${index}"]`).value) || 0;

  const joinCount =
    Number(document.querySelector(`.join-count[data-index="${index}"]`).value) || 0;

  $("leavePlayers" + index).innerHTML = leaveCount
    ? `
      <h4>減るプレイヤー</h4>
      ${Array.from({ length: leaveCount }, (_, i) => `
        <label>退出 ${i + 1}
          <select class="leave-player" data-change="${index}">
            ${optionList(playerNames())}
          </select>
        </label>
      `).join("")}
    `
    : "";

  $("joinPlayers" + index).innerHTML = joinCount
    ? `
      <h4>増えるプレイヤー</h4>
      ${Array.from({ length: joinCount }, (_, i) => `
        <label>参加 ${i + 1}
          <select class="join-player" data-change="${index}">
            ${optionList(playerNames())}
          </select>
        </label>
      `).join("")}
    `
    : "";

  addDuplicateCheck(`.leave-player[data-change="${index}"]`);
  addDuplicateCheck(`.join-player[data-change="${index}"]`);
}

function createSetup() {
  try {
    const matchCount = Number($("matchCount").value);
    const changeCount = Number($("changeCount").value);

    if (!matchCount || matchCount < 1 || matchCount > 100) {
      throw Error("試合数を1以上で入力してください");
    }

    const positions = selectedChangeNumbers();

    if (positions.length !== changeCount || positions.some(value => !value)) {
      throw Error("参加者変更位置をすべて選択してください");
    }

    if (new Set(positions).size !== positions.length) {
      throw Error("参加者変更位置が重複しています");
    }

    const first = [...document.querySelectorAll(".initial-player")]
      .map(el => el.value);

    if (!first.length || first.some(value => !value)) {
      throw Error("1試合目の参加者をすべて選択してください");
    }

    if (new Set(first).size !== first.length) {
      throw Error("参加者が重複しています");
    }

    let current = [...first];

    const sortedPositions = positions
      .map(value => Number(value.split("→")[1]))
      .sort((a, b) => a - b);

    const segments = [];
    let start = 1;

    for (const newStart of sortedPositions) {
      segments.push({
        start,
        end: newStart - 1,
        players: [...current]
      });

      const positionText = `${newStart - 1}→${newStart}`;
      const positionIndex = positions.indexOf(positionText);

      const leave = [
        ...document.querySelectorAll(
          `.leave-player[data-change="${positionIndex}"]`
        )
      ].map(el => el.value);

      const join = [
        ...document.querySelectorAll(
          `.join-player[data-change="${positionIndex}"]`
        )
      ].map(el => el.value);

      if (leave.some(value => !value)) {
        throw Error(`${positionText}の減る人を選択してください`);
      }

      if (join.some(value => !value)) {
        throw Error(`${positionText}の増える人を選択してください`);
      }

      if (
        new Set(leave).size !== leave.length ||
        new Set(join).size !== join.length
      ) {
        throw Error("重複しています。");
      }

      if (leave.some(name => !current.includes(name))) {
        throw Error(`${positionText}の退出者に、現在参加していない人がいます。`);
      }

      if (join.some(name => current.includes(name))) {
        throw Error(`${positionText}の参加者に、すでに参加している人がいます。`);
      }

      current = current.filter(name => !leave.includes(name));
      current.push(...join);

      if (new Set(current).size !== current.length) {
        throw Error("変更後の参加者が重複しています");
      }

      start = newStart;
    }

    segments.push({
      start,
      end: matchCount,
      players: [...current]
    });

    const date =
      `${$("year").value}-${String($("month").value).padStart(2, "0")}-${String($("day").value).padStart(2, "0")}`;

    data.setups.push({
      id: uid(),
      date,
      matches: matchCount,
      segments
    });

    persist();
    alert("試合設定を登録しました");

  } catch (error) {
    alert(error.message);
  }
}

function renderSetups() {
  $("setupList").innerHTML = data.setups.length
    ? data.setups.map(setup => `
      <div class="setup-card">
        <b>${esc(setup.date)}・${setup.matches}試合</b>
        <p>
          ${setup.segments.map(segment =>
            `<span class="badge">${segment.start}〜${segment.end}試合目</span>`
          ).join("")}
        </p>
        <button class="small danger" data-delsetup="${setup.id}">
          設定を削除
        </button>
      </div>
    `).join("")
    : '<div class="empty">試合設定はまだありません</div>';
}

/* 結果入力 */

function resultSetupChanged() {
  selectedSetup = $("resultSetup").value;
  currentMatch = 1;
  editingResultId = null;
  renderResultPage();
}

function renderResultPage() {
  const old = selectedSetup;

  $("resultSetup").innerHTML =
    '<option value="">試合設定を選択</option>' +
    data.setups.map(setup => `
      <option value="${setup.id}">
        ${esc(setup.date)}（${setup.matches}試合）
      </option>
    `).join("");

  selectedSetup = getSetup(old) ? old : "";
  $("resultSetup").value = selectedSetup;

  renderResultEditor();
  renderResultList();
}

function renderResultEditor() {
  const setup = getSetup(selectedSetup);
  const holder = $("resultEditor");

  if (!setup) {
    holder.innerHTML = '<p class="empty">試合設定を選択してください</p>';
    return;
  }

  const result = editingResultId ? getResult(editingResultId) : null;

  if (!result) {
    const completed = new Set(
      data.results
        .filter(r => r.setupId === setup.id)
        .map(r => r.matchNo)
    );

    currentMatch = 1;

    while (
      currentMatch <= setup.matches &&
      completed.has(currentMatch)
    ) {
      currentMatch++;
    }
  }

  if (!result && currentMatch > setup.matches) {
    holder.innerHTML = '<p class="success">すべての試合が登録済みです</p>';
    return;
  }

  const matchNo = result ? result.matchNo : currentMatch;

  const roster = result
    ? result.players.map(p => p.name)
    : rosterFor(setup, matchNo);

  const oldPlayers = result?.players || [];

  holder.innerHTML = `
    <h3>${matchNo}試合目 ${result ? "（編集）" : ""}</h3>
    <p class="muted">参加者：${roster.map(esc).join("、")}</p>

    <div id="roleEditor">
      ${roster.map((name, i) => {
        const old = oldPlayers.find(p => p.name === name) || {};

        return `
          <div class="role-row">
            <b>${esc(name)}</b>

            <select class="faction" data-index="${i}">
              ${optionList(["緑", "赤", "青"], old.faction)}
            </select>

            <select class="role" data-index="${i}">
              ${optionList(ROLES[old.faction] || [], old.role)}
            </select>
          </div>
        `;
      }).join("")}
    </div>

    <h3>陣営の勝敗</h3>

    <div class="inline">
      <label>緑陣営
        <select id="greenWin">
          <option value="">未選択</option>
          <option value="1" ${result?.greenWin ? "selected" : ""}>○ 勝利</option>
          <option value="0" ${result && !result.greenWin ? "selected" : ""}>× 敗北</option>
        </select>
      </label>

      <label>赤陣営
        <select id="redWin">
          <option value="">未選択</option>
          <option value="1" ${result?.redWin ? "selected" : ""}>○ 勝利</option>
          <option value="0" ${result && !result.redWin ? "selected" : ""}>× 敗北</option>
        </select>
      </label>
    </div>

    <h3>青陣営の勝者</h3>
    <div id="blueWinners" class="checklist"></div>

    <div id="ghostArea"></div>

    <div class="actions">
      <button id="saveResult" class="primary">
        ${result ? "変更を保存" : "この試合を登録して次へ"}
      </button>
      ${result ? '<button id="cancelEdit">編集をやめる</button>' : ""}
    </div>
  `;

  document.querySelectorAll(".faction").forEach(el => {
    el.addEventListener("change", () => {
      const index = Number(el.dataset.index);
      const role = document.querySelector(`.role[data-index="${index}"]`);

      role.innerHTML = optionList(ROLES[el.value] || []);
      updateWinnerUI(result);
    });
  });

  document.querySelectorAll(".role").forEach(el => {
    el.addEventListener("change", () => updateWinnerUI(result));
  });

  updateWinnerUI(result);

  $("saveResult").addEventListener("click", saveResult);

  if (result) {
    $("cancelEdit").addEventListener("click", () => {
      editingResultId = null;
      renderResultEditor();
    });
  }
}

function getSelectedPlayers() {
  return [...document.querySelectorAll(".role-row")].map(row => ({
    name: row.querySelector("b").textContent,
    faction: row.querySelector(".faction").value,
    role: row.querySelector(".role").value
  }));
}

function updateWinnerUI(oldResult = null) {
  const players = getSelectedPlayers();

  const currentlyCheckedBlue = [
    ...document.querySelectorAll(".blue-win:checked")
  ].map(el => el.value);

  const oldBlue = currentlyCheckedBlue.length
    ? currentlyCheckedBlue
    : (oldResult?.blueWinners || []);

  const oldVictims = [
    ...document.querySelectorAll(".ghost-victim")
  ].map(el => el.value);

  const blue = players.filter(p => p.faction === "青");

  $("blueWinners").innerHTML = blue.length
    ? blue.map(p => `
      <label>
        <input type="checkbox" class="blue-win"
          value="${esc(p.name)}"
          ${oldBlue.includes(p.name) ? "checked" : ""}>
        ${esc(p.name)}（${esc(p.role || "役職未選択")}）
      </label>
    `).join("")
    : '<p class="muted">青陣営の参加者はいません</p>';

  document.querySelectorAll(".blue-win").forEach(el => {
    el.addEventListener("change", () => updateGhostUI(oldVictims));
  });

  updateGhostUI(oldVictims);
}

function updateGhostUI(oldVictims = []) {
  const players = getSelectedPlayers();

  const blueWinners = [
    ...document.querySelectorAll(".blue-win:checked")
  ].map(el => el.value);

  const ghosts = players.filter(p =>
    p.role === "ゴースト" &&
    p.faction === "青" &&
    blueWinners.includes(p.name)
  );

  $("ghostArea").innerHTML = ghosts.length
    ? `
      <h3>ゴーストの道連れ先</h3>
      ${ghosts.map((ghost, index) => `
        <label>
          ${esc(ghost.name)}の道連れ先
          <select class="ghost-victim" data-ghost="${esc(ghost.name)}">
            ${optionList(
              [
                "なし",
                ...players
                  .filter(p => p.name !== ghost.name)
                  .map(p => p.name)
              ],
              oldVictims[index] || "なし",
              "選択してください"
            )}
          </select>
        </label>
      `).join("")}
    `
    : "";

  document.querySelectorAll(".ghost-victim").forEach(el => {
    el.addEventListener("change", () => {
      const values = [...document.querySelectorAll(".ghost-victim")]
        .map(x => x.value)
        .filter(v => v && v !== "なし");

      if (new Set(values).size !== values.length) {
        alert("道連れ先は重複できません");
        el.value = "なし";
      }
    });
  });
}

function saveResult() {
  const setup = getSetup(selectedSetup);

  if (!setup) {
    alert("試合設定を選択してください");
    return;
  }

  const players = getSelectedPlayers();

  if (!players.length || players.some(p => !p.faction || !p.role)) {
    alert("全員の陣営と役職を選択してください");
    return;
  }

  if ($("greenWin").value === "" || $("redWin").value === "") {
    alert("緑・赤陣営の勝敗を選択してください");
    return;
  }

  if ($("greenWin").value === "1" && $("redWin").value === "1") {
    alert("緑・赤の両方を勝利にはできません");
    return;
  }

  const blueWinners = [
    ...document.querySelectorAll(".blue-win:checked")
  ].map(el => el.value);

  const ghostVictims = [
    ...document.querySelectorAll(".ghost-victim")
  ].map(el => el.value)
    .filter(value => value && value !== "なし");

  const matchNo = editingResultId
    ? getResult(editingResultId).matchNo
    : currentMatch;

  const resultData = {
    id: editingResultId || uid(),
    setupId: setup.id,
    matchNo,
    players,
    greenWin: $("greenWin").value === "1",
    redWin: $("redWin").value === "1",
    blueWinners,
    ghostVictims
  };

  if (editingResultId) {
    const index = data.results.findIndex(r => r.id === editingResultId);
    data.results[index] = resultData;
    editingResultId = null;
    alert("試合結果を変更しました");
  } else {
    data.results.push(resultData);
    currentMatch++;
    alert("試合結果を登録しました");
  }

  persist();
}

/* 勝敗判定 */

function isWinner(result, player) {
  const victims = result.ghostVictims || [];
  const blueWinners = result.blueWinners || [];

  // 道連れにされたプレイヤーは敗北
  if (victims.includes(player.name)) {
    return false;
  }

  // 青陣営の勝者にチェックがついていれば勝利
  // 緑・赤陣営の勝敗よりも先に判定する
  if (
    player.faction === "青" &&
    blueWinners.includes(player.name)
  ) {
    return true;
  }

  // 緑陣営の勝利
  if (result.greenWin) {
    return player.faction === "緑";
  }

  // 赤陣営の勝利
  if (result.redWin) {
    return player.faction === "赤";
  }

  return false;
}

/* 登録済み結果 */

function renderResultList() {
  const results = data.results
    .filter(r => r.setupId === selectedSetup)
    .sort((a, b) => a.matchNo - b.matchNo);

  $("resultList").innerHTML = results.length
    ? results.map(result => `
      <div class="result-card">
        <b>${result.matchNo}試合目</b>

        <p class="muted">
          緑 ${result.greenWin ? "○" : "×"} ／
          赤 ${result.redWin ? "○" : "×"}
        </p>

        <p class="muted">
          青の勝者：${(result.blueWinners || []).map(esc).join("、") || "なし"}
        </p>

        <p class="muted">
          道連れ：${(result.ghostVictims || []).map(esc).join("、") || "なし"}
        </p>

        <div class="actions">
          <button class="small" data-editresult="${result.id}">編集</button>
          <button class="small danger" data-delresult="${result.id}">削除</button>
        </div>
      </div>
    `).join("")
    : '<div class="empty">登録済みの結果はありません</div>';
}

/* 統計 */

function stats() {
  const allNames = new Set(data.players.map(p => p.name));

  data.results.forEach(result => {
    (result.players || []).forEach(p => allNames.add(p.name));
  });

  const rows = [...allNames].map(name => {
    const records = data.results.map(result => {
      const player = (result.players || []).find(p => p.name === name);

      return player
        ? { result, player, win: isWinner(result, player) }
        : null;
    }).filter(Boolean);

    const played = records.length;
    const wins = records.filter(x => x.win).length;
    const losses = played - wins;
    const rate = played ? wins / played * 100 : 0;

    const faction = {};

    ["緑", "赤", "青"].forEach(f => {
      const list = records.filter(x => x.player.faction === f);
      const factionWins = list.filter(x => x.win).length;

      faction[f] = {
        count: list.length,
        wins: factionWins,
        rate: list.length ? factionWins / list.length * 100 : null
      };
    });

    const roleNames = [...new Set(records.map(x => x.player.role))];

    const roles = roleNames.map(role => {
      const list = records.filter(x => x.player.role === role);
      const roleWins = list.filter(x => x.win).length;

      return `${esc(role)}：${(roleWins / list.length * 100).toFixed(1)}%`;
    });

    return {
      name,
      played,
      wins,
      losses,
      rate,
      faction,
      roles
    };
  });

  $("statsTable").innerHTML = rows.length
    ? `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>プレイヤー</th>
              <th>試合数</th>
              <th>シンプル勝率</th>
              <th>緑勝率</th>
              <th>赤勝率</th>
              <th>青勝率</th>
              <th>勝利数</th>
              <th>敗北数</th>
              <th>緑選出率</th>
              <th>赤選出率</th>
              <th>青選出率</th>
              <th>役職別勝率</th>
            </tr>
          </thead>

          <tbody>
            ${rows.map(x => `
              <tr>
                <td>${esc(x.name)}</td>
                <td>${x.played}</td>
                <td>${x.rate.toFixed(1)}%</td>
                <td>${x.faction.緑.rate === null ? "—" : x.faction.緑.rate.toFixed(1) + "%"}</td>
                <td>${x.faction.赤.rate === null ? "—" : x.faction.赤.rate.toFixed(1) + "%"}</td>
                <td>${x.faction.青.rate === null ? "—" : x.faction.青.rate.toFixed(1) + "%"}</td>
                <td>${x.wins}</td>
                <td>${x.losses}</td>
                <td>${x.played ? (x.faction.緑.count / x.played * 100).toFixed(1) : "0.0"}%</td>
                <td>${x.played ? (x.faction.赤.count / x.played * 100).toFixed(1) : "0.0"}%</td>
                <td>${x.played ? (x.faction.青.count / x.played * 100).toFixed(1) : "0.0"}%</td>
                <td>${x.roles.join("<br>") || "—"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `
    : '<div class="empty">統計データがありません</div>';
}

/* 画面更新 */

function renderAll() {
  renderPlayers();
  renderSetups();
  renderResultPage();
  stats();
}

/* タブ切り替え */

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(el =>
      el.classList.remove("active")
    );

    document.querySelectorAll(".page").forEach(el =>
      el.classList.remove("active")
    );

    button.classList.add("active");
    $(button.dataset.page).classList.add("active");

    if (button.dataset.page === "resultPage") {
      renderResultPage();
    }

    if (button.dataset.page === "statsPage") {
      stats();
    }
  });
});

/* イベント */

$("addPlayer").addEventListener("click", addPlayer);

$("newPlayerName").addEventListener("keydown", event => {
  if (event.key === "Enter") addPlayer();
});

$("matchCount").addEventListener("change", renderChangePositions);
$("changeCount").addEventListener("change", renderChangePositions);
$("createSetup").addEventListener("click", createSetup);
$("resultSetup").addEventListener("change", resultSetupChanged);

document.addEventListener("change", event => {
  if (event.target.dataset.rename) {
    renamePlayer(event.target.dataset.rename, event.target);
  }
});

document.addEventListener("click", event => {
  if (event.target.dataset.delplayer) {
    deletePlayer(event.target.dataset.delplayer);
  }

  if (event.target.dataset.delsetup) {
    const id = event.target.dataset.delsetup;
    const setup = getSetup(id);

    if (
      !setup ||
      !confirm(`${setup.date}の試合設定と結果を削除しますか？`)
    ) {
      return;
    }

    data.setups = data.setups.filter(s => s.id !== id);
    data.results = data.results.filter(r => r.setupId !== id);

    if (selectedSetup === id) {
      selectedSetup = "";
    }

    persist();
  }

  if (event.target.dataset.editresult) {
    editingResultId = event.target.dataset.editresult;
    renderResultEditor();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (event.target.dataset.delresult) {
    const id = event.target.dataset.delresult;
    const result = getResult(id);

    if (
      !result ||
      !confirm(`${result.matchNo}試合目の結果を削除しますか？`)
    ) {
      return;
    }

    data.results = data.results.filter(r => r.id !== id);
    editingResultId = null;
    persist();
  }
});

/* 起動 */

initDates();
renderChangePositions();

// Firebaseの共有データを読み込み、更新があれば全員の画面に反映する
onValue(sharedDataRef, snapshot => {
  const shared = snapshot.val();
  data = shared
    ? { ...blank(), ...shared }
    : blank();
  renderAll();
}, error => {
  console.error("Firebase読み込みエラー:", error);
  alert("Firebaseからデータを読み込めません。Realtime Databaseのルールやネット接続を確認してください。");
});

})();

const firebaseApp = initializeApp(firebaseConfig);
const database = getDatabase(firebaseApp);
const sharedDataRef = ref(database, "feignStats");

(() => {
"use strict";

const $ = id => document.getElementById(id);
const uid = () => crypto.randomUUID
  ? crypto.randomUUID()
  : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);

const ROLES = {
  緑: ["挑発者", "ねずみ", "トラッパー", "インベ", "ルック", "ポリス", "トラッカー", "バカ", "ドクター"],
  赤: ["挑発者", "ねずみ", "トラッパー", "インベ", "ルック", "ポリス", "トラッカー", "ブレイマー", "クリーナー"],
  青: ["シーフ", "ボマー", "シリキラ", "サバイバー", "ゴースト", "魔術師"]
};

const blank = () => ({ players: [], setups: [], results: [] });
let data = blank();
let selectedSetup = "";
let currentMatch = 1;
let editingResultId = null;

function persist() {
  set(sharedDataRef, data)
    .then(() => renderAll())
    .catch(error => {
      console.error("Firebase保存エラー:", error);
      alert("Firebaseへの保存に失敗しました。ネット接続とFirebaseの設定を確認してください。");
    });
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function optionList(items, selected = "", first = "選択してください") {
  return `<option value="">${first}</option>` + items.map(value =>
    `<option value="${esc(value)}" ${String(value) === String(selected) ? "selected" : ""}>${esc(value)}</option>`
  ).join("");
}

function playerNames() {
  return data.players.map(p => p.name);
}

function getSetup(id) {
  return data.setups.find(s => s.id === id);
}

function getResult(id) {
  return data.results.find(r => r.id === id);
}

/* 試合開始時の参加者を取得。新規入力なら直前の登録結果のメンバーを引き継ぐ */
function rosterForMatch(setup, matchNo) {
  const previous = data.results
    .filter(r => r.setupId === setup.id && r.matchNo < matchNo)
    .sort((a, b) => b.matchNo - a.matchNo)[0];

  if (previous && Array.isArray(previous.players)) {
    return previous.players.map(p => p.name);
  }

  const segment = (setup.segments || []).find(s =>
    matchNo >= s.start && matchNo <= s.end
  );

  return segment ? [...segment.players] : [];
}

/* 日付 */
function initDates() {
  const now = new Date();
  $("year").value = now.getFullYear();
  $("month").innerHTML = optionList(Array.from({ length: 12 }, (_, i) => i + 1), now.getMonth() + 1, "月");
  $("day").innerHTML = optionList(Array.from({ length: 31 }, (_, i) => i + 1), now.getDate(), "日");
}

/* プレイヤー登録（設定ページ） */
function addPlayer() {
  const name = $("newPlayerName").value.trim();

  if (!name) return alert("プレイヤー名を入力してください。");
  if (data.players.length >= 50) return alert("登録できるプレイヤーは最大50人です。");
  if (playerNames().includes(name)) return alert("同じ名前は登録できません。");

  data.players.push({ id: uid(), name });
  $("newPlayerName").value = "";
  persist();
}

function renderPlayers() {
  $("playerList").innerHTML = data.players.length
    ? data.players.map(p => `
      <div class="player-row">
        <input data-rename="${p.id}" value="${esc(p.name)}">
        <button class="small danger" data-delplayer="${p.id}">削除</button>
      </div>`).join("")
    : '<div class="empty">プレイヤーが登録されていません。</div>';
}

function renamePlayer(id, input) {
  const player = data.players.find(p => p.id === id);
  if (!player) return;

  const oldName = player.name;
  const newName = input.value.trim();

  if (!newName || data.players.some(p => p.id !== id && p.name === newName)) {
    alert("空欄または重複した名前には変更できません。");
    input.value = oldName;
    return;
  }

  player.name = newName;

  data.setups.forEach(setup => {
    (setup.segments || []).forEach(segment => {
      segment.players = segment.players.map(name => name === oldName ? newName : name);
    });
  });

  data.results.forEach(result => {
    (result.players || []).forEach(p => {
      if (p.name === oldName) p.name = newName;
    });
    result.blueWinners = (result.blueWinners || []).map(name => name === oldName ? newName : name);
    result.ghostVictims = (result.ghostVictims || []).map(name => name === oldName ? newName : name);
    result.leavePlayers = (result.leavePlayers || []).map(name => name === oldName ? newName : name);
    result.joinPlayers = (result.joinPlayers || []).map(name => name === oldName ? newName : name);
  });

  persist();
}

function deletePlayer(id) {
  const player = data.players.find(p => p.id === id);
  if (!player) return;

  if (!confirm(`${player.name}を削除しますか？試合記録からも削除されます。`)) return;

  data.players = data.players.filter(p => p.id !== id);

  data.setups.forEach(setup => {
    (setup.segments || []).forEach(segment => {
      segment.players = segment.players.filter(name => name !== player.name);
    });
  });

  data.results.forEach(result => {
    result.players = (result.players || []).filter(p => p.name !== player.name);
    result.blueWinners = (result.blueWinners || []).filter(name => name !== player.name);
    result.ghostVictims = (result.ghostVictims || []).filter(name => name !== player.name);
    result.leavePlayers = (result.leavePlayers || []).filter(name => name !== player.name);
    result.joinPlayers = (result.joinPlayers || []).filter(name => name !== player.name);
  });

  persist();
}

/* 試合設定 */
function renderInitialPlayers() {
  const count = Number($("initialCount").value) || 0;

  $("initialPlayers").innerHTML = Array.from({ length: count }, (_, i) => `
    <label>最初の参加者 ${i + 1}
      <select class="initial-player">${optionList(playerNames())}</select>
    </label>`).join("");

  addDuplicateCheck(".initial-player");
}

function addDuplicateCheck(selector) {
  document.querySelectorAll(selector).forEach(el => {
    el.addEventListener("change", () => {
      const values = [...document.querySelectorAll(selector)].map(x => x.value).filter(Boolean);

      if (new Set(values).size !== values.length) {
        alert("同じプレイヤーを重複して選択できません。");
        el.value = "";
      }
    });
  });
}

function createSetup() {
  const first = [...document.querySelectorAll(".initial-player")].map(el => el.value);

  if (!first.length || first.some(v => !v)) {
    alert("最初の参加者をすべて選択してください。");
    return;
  }

  if (new Set(first).size !== first.length) {
    alert("最初の参加者が重複しています。");
    return;
  }

  const date = `${$("year").value}-${String($("month").value).padStart(2, "0")}-${String($("day").value).padStart(2, "0")}`;

  data.setups.push({
    id: uid(),
    date,
    matches: null,
    finished: false,
    finishedAtMatch: null,
    segments: [{ start: 1, end: 9999, players: [...first] }]
  });

  persist();
  alert("試合設定を登録しました。");
}

function renderSetups() {
  $("setupList").innerHTML = data.setups.length
    ? data.setups.map(setup => `
      <div class="setup-card">
        <b>${esc(setup.date)}・${setup.finished ? `${setup.finishedAtMatch}試合で終了` : "試合数未定"}</b>
        <p><span class="badge">${setup.finished ? `1〜${setup.finishedAtMatch}試合目` : "試合継続中"}</span></p>
        <p class="muted">最初の参加者：${esc((setup.segments?.[0]?.players || []).join("、"))}</p>
        <button class="small danger" data-delsetup="${setup.id}">設定を削除</button>
      </div>`).join("")
    : '<div class="empty">試合設定はまだありません。</div>';
}

/* 結果入力 */
function resultSetupChanged() {
  selectedSetup = $("resultSetup").value;
  currentMatch = 1;
  editingResultId = null;
  renderResultPage();
}

function renderResultPage() {
  const old = selectedSetup;

  $("resultSetup").innerHTML = '<option value="">試合設定を選択</option>' +
    data.setups.map(setup =>
      `<option value="${setup.id}">${esc(setup.date)}（${setup.finished ? `${setup.finishedAtMatch}試合で終了` : "試合数未定"}）</option>`
    ).join("");

  selectedSetup = getSetup(old) ? old : "";
  $("resultSetup").value = selectedSetup;

  renderResultEditor();
  renderResultList();
}

function renderResultEditor() {
  const setup = getSetup(selectedSetup);
  const holder = $("resultEditor");

  if (!setup) {
    holder.innerHTML = '<p class="empty">試合設定を選択してください。</p>';
    return;
  }

  const result = editingResultId ? getResult(editingResultId) : null;

  if (!result) {
    const completed = new Set(
      data.results.filter(r => r.setupId === setup.id).map(r => r.matchNo)
    );

    currentMatch = 1;
    while (completed.has(currentMatch)) currentMatch++;
  }

  if (!result && setup.finished && currentMatch > setup.finishedAtMatch) {
    holder.innerHTML = `<p class="success">この試合設定は${setup.finishedAtMatch}試合目で終了しました。</p>`;
    return;
  }

  const matchNo = result ? result.matchNo : currentMatch;
  const roster = result ? result.players.map(p => p.name) : rosterForMatch(setup, matchNo);
  const oldPlayers = result?.players || [];
  const canChange = matchNo >= 2;
  const changeOn = result ? !!result.memberChange : false;
  const leaveCount = result ? (result.leavePlayers || []).length : 0;
  const joinCount = result ? (result.joinPlayers || []).length : 0;

  holder.innerHTML = `
    <h3>${matchNo}試合目 ${result ? "（編集）" : ""}</h3>
    ${canChange ? `
      <div class="change-panel">
        <b>メンバー変更</b>
        <div class="inline">
          <label class="checkline"><input type="radio" name="memberChange" value="no" ${!changeOn ? "checked" : ""}>変更なし</label>
          <label class="checkline"><input type="radio" name="memberChange" value="yes" ${changeOn ? "checked" : ""}>変更あり</label>
        </div>
        <div id="memberChangeFields" ${changeOn ? "" : "hidden"}>
          <div class="change-grid">
            <label>減る人数<select id="leaveCount">${optionList(Array.from({length: roster.length + 1}, (_, i) => i), leaveCount, "人数")}</select></label>
            <label>増える人数<select id="joinCount">${optionList(Array.from({length: data.players.length + 1}, (_, i) => i), joinCount, "人数")}</select></label>
          </div>
          <div id="leavePlayers"></div>
          <div id="joinPlayers"></div>
        </div>
      </div>` : '<p class="muted">1試合目は最初の参加者で入力します。</p>'}

    <p class="muted">参加者：<span id="rosterPreview">${roster.map(esc).join("、")}</span></p>

    <div id="roleEditor">
      ${roster.map((name, i) => {
        const old = oldPlayers.find(p => p.name === name) || {};
        return `<div class="role-row">
          <b>${esc(name)}</b>
          <select class="faction" data-index="${i}">${optionList(["緑", "赤", "青"], old.faction)}</select>
          <select class="role" data-index="${i}">${optionList(ROLES[old.faction] || [], old.role)}</select>
        </div>`;
      }).join("")}
    </div>

    <h3>陣営の勝敗</h3>
    <div class="inline">
      <label>緑陣営<select id="greenWin"><option value="">未選択</option><option value="1" ${result?.greenWin ? "selected" : ""}>○ 勝利</option><option value="0" ${result && !result.greenWin ? "selected" : ""}>× 敗北</option></select></label>
      <label>赤陣営<select id="redWin"><option value="">未選択</option><option value="1" ${result?.redWin ? "selected" : ""}>○ 勝利</option><option value="0" ${result && !result.redWin ? "selected" : ""}>× 敗北</option></select></label>
    </div>

    <h3>青陣営の勝者</h3>
    <div id="blueWinners" class="checklist"></div>
    <div id="ghostArea"></div>

    ${!result ? `
      <h3>登録後の進み方</h3>
      <div class="inline decision-options">
        <label class="checkline"><input type="radio" name="afterSave" value="next" checked>次の試合へ進む</label>
        <label class="checkline"><input type="radio" name="afterSave" value="finish">これで終了！</label>
      </div>` : ""}

    <div class="actions">
      <button id="saveResult" class="primary">${result ? "変更を保存" : "決定して登録"}</button>
      ${result ? '<button id="cancelEdit">編集をやめる</button>' : ""}
    </div>`;

  if (canChange) {
    document.querySelectorAll('input[name="memberChange"]').forEach(el => {
      el.addEventListener("change", renderMemberChangeFields);
    });

    $("leaveCount").addEventListener("change", renderMemberChangeFields);
    $("joinCount").addEventListener("change", renderMemberChangeFields);
    renderMemberChangeFields();
  }

  document.querySelectorAll(".faction").forEach(el => {
    el.addEventListener("change", () => {
      const index = Number(el.dataset.index);
      const role = document.querySelector(`.role[data-index="${index}"]`);
      role.innerHTML = optionList(ROLES[el.value] || []);
      updateWinnerUI(result);
    });
  });

  document.querySelectorAll(".role").forEach(el => {
    el.addEventListener("change", () => updateWinnerUI(result));
  });

  updateWinnerUI(result);

  $("saveResult").addEventListener("click", () => {
    const finishAfterSave =
      !result && document.querySelector('input[name="afterSave"]:checked')?.value === "finish";

    if (finishAfterSave && !confirm("この試合を最終試合として登録し、試合設定を終了しますか？")) return;

    saveResult(finishAfterSave);
  });

  if (result) {
    $("cancelEdit").addEventListener("click", () => {
      editingResultId = null;
      renderResultEditor();
    });
  }
}

/* メンバー変更欄。退出は現在の参加者、加入は登録済みで現在不参加の人 */
function renderMemberChangeFields() {
  const yes = document.querySelector('input[name="memberChange"]:checked')?.value === "yes";
  $("memberChangeFields").hidden = !yes;

  if (!yes) {
    $("leavePlayers").innerHTML = "";
    $("joinPlayers").innerHTML = "";
    updateRosterPreview();
    return;
  }

  const leaveCount = Number($("leaveCount").value) || 0;
  const joinCount = Number($("joinCount").value) || 0;
  const currentRoster = getEditorRoster();

  const selectedLeave = [...document.querySelectorAll(".leave-player")].map(el => el.value);
  const selectedJoin = [...document.querySelectorAll(".join-player")].map(el => el.value);

  $("leavePlayers").innerHTML = leaveCount
    ? `<h4>減るプレイヤー</h4>` + Array.from({length: leaveCount}, (_, i) => `
      <label>退出 ${i + 1}<select class="leave-player">${optionList(currentRoster, selectedLeave[i] || "", "退出する人")}</select></label>`
    ).join("")
    : "";

  const eligibleJoin = playerNames().filter(name => !currentRoster.includes(name));

  $("joinPlayers").innerHTML = joinCount
    ? `<h4>増えるプレイヤー</h4>` + Array.from({length: joinCount}, (_, i) => `
      <label>参加 ${i + 1}<select class="join-player">${optionList(eligibleJoin, selectedJoin[i] || "", "参加する人")}</select></label>`
    ).join("")
    : "";

  addDuplicateCheck(".leave-player");
  addDuplicateCheck(".join-player");

  document.querySelectorAll(".leave-player, .join-player").forEach(el => {
    el.addEventListener("change", updateRosterPreview);
  });

  updateRosterPreview();
}

function getEditorRoster() {
  const setup = getSetup(selectedSetup);
  const result = editingResultId ? getResult(editingResultId) : null;
  const matchNo = result ? result.matchNo : currentMatch;

  return result
    ? result.players.map(p => p.name)
    : rosterForMatch(setup, matchNo);
}

function getChangedRoster() {
  const base = getEditorRoster();
  const yes = document.querySelector('input[name="memberChange"]:checked')?.value === "yes";

  if (!yes) return base;

  const leave = [...document.querySelectorAll(".leave-player")].map(el => el.value).filter(Boolean);
  const join = [...document.querySelectorAll(".join-player")].map(el => el.value).filter(Boolean);

  return [...base.filter(name => !leave.includes(name)), ...join];
}

function updateRosterPreview() {
  const preview = $("rosterPreview");
  if (preview) preview.textContent = getChangedRoster().join("、");
}

/* 参加者変更で役職入力欄の人数も変わるため、選択変更時に編集欄を作り直す */
function rebuildRolesForChangedRoster() {
  const result = editingResultId ? getResult(editingResultId) : null;
  const roster = getChangedRoster();
  const oldPlayers = result?.players || [];

  $("roleEditor").innerHTML = roster.map((name, i) => {
    const old = oldPlayers.find(p => p.name === name) || {};

    return `<div class="role-row"><b>${esc(name)}</b>
      <select class="faction" data-index="${i}">${optionList(["緑", "赤", "青"], old.faction)}</select>
      <select class="role" data-index="${i}">${optionList(ROLES[old.faction] || [], old.role)}</select>
    </div>`;
  }).join("");

  document.querySelectorAll(".faction").forEach(el => {
    el.addEventListener("change", () => {
      const index = Number(el.dataset.index);
      document.querySelector(`.role[data-index="${index}"]`).innerHTML = optionList(ROLES[el.value] || []);
      updateWinnerUI(result);
    });
  });

  document.querySelectorAll(".role").forEach(el => {
    el.addEventListener("change", () => updateWinnerUI(result));
  });

  updateWinnerUI(result);
}

function getSelectedPlayers() {
  return [...document.querySelectorAll(".role-row")].map(row => ({
    name: row.querySelector("b").textContent,
    faction: row.querySelector(".faction").value,
    role: row.querySelector(".role").value
  }));
}

function updateWinnerUI(oldResult = null) {
  const players = getSelectedPlayers();
  const currentlyCheckedBlue = [...document.querySelectorAll(".blue-win:checked")].map(el => el.value);
  const oldBlue = currentlyCheckedBlue.length ? currentlyCheckedBlue : (oldResult?.blueWinners || []);
  const oldVictims = [...document.querySelectorAll(".ghost-victim")].map(el => el.value);
  const blue = players.filter(p => p.faction === "青");

  $("blueWinners").innerHTML = blue.length
    ? blue.map(p => `
      <label><input type="checkbox" class="blue-win" value="${esc(p.name)}" ${oldBlue.includes(p.name) ? "checked" : ""}>
        ${esc(p.name)}（${esc(p.role || "役職未選択")}）</label>`).join("")
    : '<p class="muted">青陣営の参加者はいません。</p>';

  document.querySelectorAll(".blue-win").forEach(el => {
    el.addEventListener("change", () => updateGhostUI(oldVictims));
  });

  updateGhostUI(oldVictims);
}

function updateGhostUI(oldVictims = []) {
  const players = getSelectedPlayers();
  const blueWinners = [...document.querySelectorAll(".blue-win:checked")].map(el => el.value);
  const ghosts = players.filter(p => p.role === "ゴースト" && p.faction === "青" && blueWinners.includes(p.name));

  $("ghostArea").innerHTML = ghosts.length
    ? `<h3>ゴーストの道連れ先</h3>` + ghosts.map((ghost, index) => `
      <label>${esc(ghost.name)}の道連れ先
        <select class="ghost-victim" data-ghost="${esc(ghost.name)}">${optionList(["なし", ...players.filter(p => p.name !== ghost.name).map(p => p.name)], oldVictims[index] || "なし", "選択してください")}</select>
      </label>`).join("")
    : "";

  document.querySelectorAll(".ghost-victim").forEach(el => {
    el.addEventListener("change", () => {
      const values = [...document.querySelectorAll(".ghost-victim")].map(x => x.value).filter(v => v && v !== "なし");

      if (new Set(values).size !== values.length) {
        alert("道連れ先は重複できません。");
        el.value = "なし";
      }
    });
  });
}

function saveResult(finishAfterSave = false) {
  const setup = getSetup(selectedSetup);

  if (!setup) return alert("試合設定を選択してください。");
  if (setup.finished && !editingResultId) return alert("この試合設定はすでに終了しています。");

  const matchNo = editingResultId ? getResult(editingResultId).matchNo : currentMatch;
  const changeYes = matchNo >= 2 && document.querySelector('input[name="memberChange"]:checked')?.value === "yes";
  const baseRoster = getEditorRoster();

  let leavePlayers = [];
  let joinPlayers = [];
  let roster = baseRoster;

  if (changeYes) {
    leavePlayers = [...document.querySelectorAll(".leave-player")].map(el => el.value);
    joinPlayers = [...document.querySelectorAll(".join-player")].map(el => el.value);

    const leaveCount = Number($("leaveCount").value) || 0;
    const joinCount = Number($("joinCount").value) || 0;

    if (leavePlayers.length !== leaveCount || leavePlayers.some(v => !v)) {
      return alert("減るプレイヤーをすべて選択してください。");
    }

    if (joinPlayers.length !== joinCount || joinPlayers.some(v => !v)) {
      return alert("増えるプレイヤーをすべて選択してください。");
    }

    if (new Set(leavePlayers).size !== leavePlayers.length || new Set(joinPlayers).size !== joinPlayers.length) {
      return alert("同じプレイヤーを重複して選択できません。");
    }

    if (leavePlayers.some(name => !baseRoster.includes(name))) {
      return alert("減るプレイヤーは現在の参加者から選んでください。");
    }

    if (joinPlayers.some(name => baseRoster.includes(name))) {
      return alert("増えるプレイヤーは現在参加していない人から選んでください。");
    }

    roster = [...baseRoster.filter(name => !leavePlayers.includes(name)), ...joinPlayers];

    if (!roster.length) return alert("変更後の参加者が0人になっています。");
  }

  const players = getSelectedPlayers();

  if (!players.length || players.some(p => !p.faction || !p.role)) {
    return alert("全員の陣営と役職を選択してください。");
  }

  if (players.map(p => p.name).join("|") !== roster.join("|")) {
    return alert("参加者の役職欄が変更内容と一致しません。変更欄を確認してください。");
  }

  if ($("greenWin").value === "" || $("redWin").value === "") {
    return alert("緑・赤陣営の勝敗を選択してください。");
  }

  if ($("greenWin").value === "1" && $("redWin").value === "1") {
    return alert("緑・赤の両方を勝利にはできません。");
  }

  const blueWinners = [...document.querySelectorAll(".blue-win:checked")].map(el => el.value);
  const ghostVictims = [...document.querySelectorAll(".ghost-victim")].map(el => el.value).filter(v => v && v !== "なし");

  const resultData = {
    id: editingResultId || uid(),
    setupId: setup.id,
    matchNo,
    players,
    greenWin: $("greenWin").value === "1",
    redWin: $("redWin").value === "1",
    blueWinners,
    ghostVictims,
    memberChange: changeYes,
    leavePlayers,
    joinPlayers
  };

  if (editingResultId) {
    const index = data.results.findIndex(r => r.id === editingResultId);
    data.results[index] = resultData;
    editingResultId = null;
    alert("試合結果を変更しました。");
  } else {
    data.results.push(resultData);
    currentMatch++;

    if (finishAfterSave) {
      setup.finished = true;
      setup.finishedAtMatch = matchNo;
      alert(`${matchNo}試合目を最終試合として登録し、試合設定を終了しました。`);
    } else {
      alert("試合結果を登録しました。");
    }
  }

  persist();
}

/* 勝敗判定 */
function isWinner(result, player) {
  const victims = result.ghostVictims || [];
  const blueWinners = result.blueWinners || [];

  if (victims.includes(player.name)) return false;
  if (player.faction === "青" && blueWinners.includes(player.name)) return true;
  if (result.greenWin) return player.faction === "緑";
  if (result.redWin) return player.faction === "赤";

  return false;
}

/* 登録済み結果 */
function renderResultList() {
  const results = data.results
    .filter(r => r.setupId === selectedSetup)
    .sort((a, b) => a.matchNo - b.matchNo);

  $("resultList").innerHTML = results.length
    ? results.map(result => `
      <div class="result-card">
        <b>${result.matchNo}試合目</b>
        <p class="muted">参加者：${(result.players || []).map(p => esc(p.name)).join("、")}</p>
        <p class="muted">メンバー変更：${result.memberChange ? "あり" : "なし"}</p>
        <p class="muted">緑 ${result.greenWin ? "○" : "×"} ／ 赤 ${result.redWin ? "○" : "×"}</p>
        <p class="muted">青の勝者：${(result.blueWinners || []).map(esc).join("、") || "なし"}</p>
        <p class="muted">道連れ：${(result.ghostVictims || []).map(esc).join("、") || "なし"}</p>
        <div class="actions">
          <button class="small" data-editresult="${result.id}">編集</button>
          <button class="small danger" data-delresult="${result.id}">削除</button>
        </div>
      </div>`).join("")
    : '<div class="empty">登録済みの結果はありません。</div>';
}

/* 統計 */
function stats() {
  const allNames = new Set(data.players.map(p => p.name));
  data.results.forEach(result => (result.players || []).forEach(p => allNames.add(p.name)));

  const rows = [...allNames].map(name => {
    const records = data.results.map(result => {
      const player = (result.players || []).find(p => p.name === name);
      return player ? { result, player, win: isWinner(result, player) } : null;
    }).filter(Boolean);

    const played = records.length;
    const wins = records.filter(x => x.win).length;
    const losses = played - wins;
    const rate = played ? wins / played * 100 : 0;

    const faction = {};

    ["緑", "赤", "青"].forEach(f => {
      const list = records.filter(x => x.player.faction === f);
      const factionWins = list.filter(x => x.win).length;

      faction[f] = {
        count: list.length,
        wins: factionWins,
        rate: list.length ? factionWins / list.length * 100 : null
      };
    });

    const roleNames = [...new Set(records.map(x => x.player.role))];

    const roles = roleNames.map(role => {
      const list = records.filter(x => x.player.role === role);
      const roleWins = list.filter(x => x.win).length;
      return `${esc(role)}：${(roleWins / list.length * 100).toFixed(1)}%`;
    });

    return { name, played, wins, losses, rate, faction, roles };
  });

  $("statsTable").innerHTML = rows.length ? `
    <div class="table-wrap"><table>
      <thead><tr>
        <th>プレイヤー</th><th>試合数</th><th>シンプル勝率</th>
        <th>緑勝率</th><th>赤勝率</th><th>青勝率</th>
        <th>勝利数</th><th>敗北数</th><th>緑選出率</th>
        <th>赤選出率</th><th>青選出率</th><th>役職別勝率</th>
      </tr></thead>
      <tbody>${rows.map(x => `<tr>
        <td>${esc(x.name)}</td>
        <td>${x.played}</td>
        <td>${x.rate.toFixed(1)}%</td>
        <td>${x.faction.緑.rate === null ? "—" : x.faction.緑.rate.toFixed(1) + "%"}</td>
        <td>${x.faction.赤.rate === null ? "—" : x.faction.赤.rate.toFixed(1) + "%"}</td>
        <td>${x.faction.青.rate === null ? "—" : x.faction.青.rate.toFixed(1) + "%"}</td>
        <td>${x.wins}</td>
        <td>${x.losses}</td>
        <td>${x.played ? (x.faction.緑.count / x.played * 100).toFixed(1) : "0.0"}%</td>
        <td>${x.played ? (x.faction.赤.count / x.played * 100).toFixed(1) : "0.0"}%</td>
        <td>${x.played ? (x.faction.青.count / x.played * 100).toFixed(1) : "0.0"}%</td>
        <td>${x.roles.join("<br>") || "—"}</td>
      </tr>`).join("")}</tbody>
    </table></div>`
    : '<div class="empty">統計データがありません。</div>';
}

function renderAll() {
  renderPlayers();
  renderInitialPlayers();
  renderSetups();
  renderResultPage();
  stats();
}

/* タブ切り替え */
document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(el => el.classList.remove("active"));
    document.querySelectorAll(".page").forEach(el => el.classList.remove("active"));

    button.classList.add("active");
    $(button.dataset.page).classList.add("active");

    if (button.dataset.page === "resultPage") renderResultPage();
    if (button.dataset.page === "statsPage") stats();
  });
});

/* イベント */
$("addPlayer").addEventListener("click", addPlayer);
$("newPlayerName").addEventListener("keydown", event => {
  if (event.key === "Enter") addPlayer();
});

$("initialCount").addEventListener("change", renderInitialPlayers);
$("createSetup").addEventListener("click", createSetup);

document.addEventListener("change", event => {
  if (event.target.dataset.rename) renamePlayer(event.target.dataset.rename, event.target);
});

document.addEventListener("click", event => {
  if (event.target.dataset.delplayer) deletePlayer(event.target.dataset.delplayer);

  if (event.target.dataset.delsetup) {
    const id = event.target.dataset.delsetup;
    const setup = getSetup(id);

    if (!setup || !confirm(`${setup.date}の試合設定と結果を削除しますか？`)) return;

    data.setups = data.setups.filter(s => s.id !== id);
    data.results = data.results.filter(r => r.setupId !== id);

    if (selectedSetup === id) selectedSetup = "";

    persist();
  }

  if (event.target.dataset.editresult) {
    editingResultId = event.target.dataset.editresult;
    renderResultEditor();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (event.target.dataset.delresult) {
    const id = event.target.dataset.delresult;
    const result = getResult(id);

    if (!result || !confirm(`${result.matchNo}試合目の結果を削除しますか？`)) return;

    data.results = data.results.filter(r => r.id !== id);
    editingResultId = null;
    persist();
  }
});

$("resultSetup").addEventListener("change", resultSetupChanged);

/* 起動 */
initDates();

$("initialCount").innerHTML = optionList(
  Array.from({length: 50}, (_, i) => i + 1),
  "",
  "人数"
);

renderInitialPlayers();

onValue(sharedDataRef, snapshot => {
  const shared = snapshot.val();
  data = shared ? { ...blank(), ...shared } : blank();
  renderAll();
}, error => {
  console.error("Firebase読み込みエラー:", error);
  alert("Firebaseからデータを読み込めません。Realtime Databaseのルールやネット接続を確認してください。");
});
})();
