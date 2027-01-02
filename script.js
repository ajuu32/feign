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
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const sharedDataRef = ref(db, "feignStats");

(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const uid = () => crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

  const blank = () => ({
    players: [],
    setups: [],
    results: []
  });

  const ROLES = {
    緑: [
      "挑発者",
      "ねずみ",
      "トラッパー",
      "インベ",
      "ルック",
      "ポリス",
      "トラッカー",
      "バカ",
      "ドクター"
    ],

    赤: [
      "挑発者",
      "ねずみ",
      "トラッパー",
      "インベ",
      "ルック",
      "ポリス",
      "トラッカー",
      "ブレイマー",
      "クリーナー"
    ],

    青: [
      "シーフ",
      "ボマー",
      "シリキラ",
      "サバイバー",
      "ゴースト",
      "魔術師"
    ]
  };

  let data = blank();
  let selectedSetup = "";
  let currentMatch = 1;
  let editingResultId = null;

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  function optionList(
    items,
    selected = "",
    first = "選択してください"
  ) {
    return `<option value="">${first}</option>` +
      items.map(value =>
        `<option value="${esc(value)}" ${
          String(value) === String(selected)
            ? "selected"
            : ""
        }>${esc(value)}</option>`
      ).join("");
  }

  function persist() {
    set(sharedDataRef, data).catch(error => {
      console.error("Firebase保存エラー:", error);

      alert(
        "Firebaseへの保存に失敗しました。ネット接続とFirebaseの設定を確認してください。"
      );
    });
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

  function resultsFor(setupId) {
    return data.results
      .filter(r => r.setupId === setupId)
      .sort((a, b) => a.matchNo - b.matchNo);
  }

  function resultForMatch(setupId, matchNo) {
    return data.results.find(r =>
      r.setupId === setupId &&
      Number(r.matchNo) === Number(matchNo)
    );
  }

  function initialRoster(setup) {
    if (Array.isArray(setup.initialPlayers)) {
      return [...setup.initialPlayers];
    }

    const first = (setup.segments || []).find(s =>
      Number(s.start) === 1
    );

    return first ? [...first.players] : [];
  }

  function rosterBefore(setup, matchNo) {
    if (matchNo <= 1) {
      return initialRoster(setup);
    }

    const previous = resultForMatch(
      setup.id,
      matchNo - 1
    );

    if (previous) {
      return (previous.players || []).map(p => p.name);
    }

    const segment = (setup.segments || []).find(s =>
      matchNo >= s.start &&
      matchNo <= s.end
    );

    return segment
      ? [...segment.players]
      : initialRoster(setup);
  }

  function nextMatchNumber(setup) {
    const completed = new Set(
      resultsFor(setup.id).map(r => Number(r.matchNo))
    );

    let n = 1;

    while (completed.has(n)) {
      n++;
    }

    return n;
  }

  function isSetupFinished(setup) {
    return resultsFor(setup.id).some(
      r => r.isFinal === true
    );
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
      return alert("プレイヤー名を入力してください");
    }

    if (data.players.length >= 50) {
      return alert("登録できるプレイヤーは最大50人です");
    }

    if (playerNames().includes(name)) {
      return alert("同じ名前は登録できません");
    }

    data.players.push({
      id: uid(),
      name
    });

    $("newPlayerName").value = "";

    persist();
    renderPlayers();
    renderInitialPlayers();
  }

  function renderPlayers() {
    $("playerList").innerHTML = data.players.length
      ? data.players.map(p => `
        <div class="player-row">
          <input
            data-rename="${p.id}"
            value="${esc(p.name)}"
          >

          <button
            class="small danger"
            data-delplayer="${p.id}"
          >
            削除
          </button>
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
      data.players.some(p =>
        p.id !== id && p.name === newName
      )
    ) {
      alert("空欄または重複した名前には変更できません");
      input.value = oldName;
      return;
    }

    player.name = newName;

    data.setups.forEach(setup => {
      setup.initialPlayers =
        (setup.initialPlayers || []).map(n =>
          n === oldName ? newName : n
        );

      (setup.segments || []).forEach(segment => {
        segment.players = (segment.players || []).map(n =>
          n === oldName ? newName : n
        );
      });
    });

    data.results.forEach(result => {
      (result.players || []).forEach(p => {
        if (p.name === oldName) {
          p.name = newName;
        }
      });

      result.blueWinners =
        (result.blueWinners || []).map(n =>
          n === oldName ? newName : n
        );

      result.ghostVictims =
        (result.ghostVictims || []).map(n =>
          n === oldName ? newName : n
        );

      if (result.ghostVictimsByGhost) {
        const mapped = {};

        Object.entries(result.ghostVictimsByGhost)
          .forEach(([ghost, victim]) => {
            mapped[
              ghost === oldName ? newName : ghost
            ] = victim === oldName ? newName : victim;
          });

        result.ghostVictimsByGhost = mapped;
      }

      if (result.memberChange) {
        result.memberChange.leave =
          (result.memberChange.leave || []).map(n =>
            n === oldName ? newName : n
          );

        result.memberChange.join =
          (result.memberChange.join || []).map(n =>
            n === oldName ? newName : n
          );
      }
    });

    persist();
    renderAll();
  }

  function deletePlayer(id) {
    const player = data.players.find(p => p.id === id);

    if (!player) return;

    if (!confirm(
      `${player.name}を削除しますか？試合記録からも削除されます`
    )) {
      return;
    }

    const name = player.name;

    data.players = data.players.filter(p => p.id !== id);

    data.setups.forEach(setup => {
      setup.initialPlayers =
        (setup.initialPlayers || []).filter(n => n !== name);

      (setup.segments || []).forEach(segment => {
        segment.players =
          (segment.players || []).filter(n => n !== name);
      });
    });

    data.results.forEach(result => {
      result.players =
        (result.players || []).filter(p => p.name !== name);

      result.blueWinners =
        (result.blueWinners || []).filter(n => n !== name);

      result.ghostVictims =
        (result.ghostVictims || []).filter(n => n !== name);

      if (result.ghostVictimsByGhost) {
        delete result.ghostVictimsByGhost[name];

        Object.keys(result.ghostVictimsByGhost).forEach(k => {
          if (result.ghostVictimsByGhost[k] === name) {
            result.ghostVictimsByGhost[k] = "なし";
          }
        });
      }

      if (result.memberChange) {
        result.memberChange.leave =
          (result.memberChange.leave || []).filter(n => n !== name);

        result.memberChange.join =
          (result.memberChange.join || []).filter(n => n !== name);
      }
    });

    persist();
    renderAll();
  }

  /* 試合設定：初回の人数は10・11・12人 */

  function renderInitialPlayers() {
    const count = Number($("initialCount").value) || 0;

    const old = [
      ...document.querySelectorAll(".initial-player")
    ].map(el => el.value);

    if (!count) {
      $("initialPlayers").innerHTML = "";
      return;
    }

    if (data.players.length < count) {
      $("initialPlayers").innerHTML = `
        <p class="hint">
          プレイヤーが${count}人必要です。
          現在${data.players.length}人なので、
          「その他」から登録してください。
        </p>
      `;
      return;
    }

    $("initialPlayers").innerHTML =
      Array.from({ length: count }, (_, i) => `
        <label>
          参加者 ${i + 1}
          <select class="initial-player">
            ${optionList(playerNames(), old[i] || "")}
          </select>
        </label>
      `).join("");

    addDuplicateCheck(".initial-player");
  }

  function addDuplicateCheck(selector) {
    document.querySelectorAll(selector).forEach(el => {
      el.addEventListener("change", () => {
        const values = [
          ...document.querySelectorAll(selector)
        ]
          .map(x => x.value)
          .filter(Boolean);

        if (new Set(values).size !== values.length) {
          alert("同じプレイヤーを重複して選択できません");
          el.value = "";
        }
      });
    });
  }

  function createSetup() {
    const count = Number($("initialCount").value);

    if (![10, 11, 12].includes(count)) {
      return alert(
        "最初の参加人数を10人・11人・12人から選択してください"
      );
    }

    const names = [
      ...document.querySelectorAll(".initial-player")
    ].map(el => el.value);

    if (
      names.length !== count ||
      names.some(n => !n)
    ) {
      return alert("最初の参加者をすべて選択してください");
    }

    if (new Set(names).size !== names.length) {
      return alert("参加者が重複しています");
    }

    const year = $("year").value;
    const month = $("month").value;
    const day = $("day").value;

    if (!year || !month || !day) {
      return alert("日付をすべて選択してください");
    }

    const date =
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    data.setups.push({
      id: uid(),
      date,
      initialCount: count,
      initialPlayers: names,
      matches: 0,
      segments: [
        {
          start: 1,
          end: 0,
          players: [...names]
        }
      ]
    });

    persist();
    renderAll();

    $("initialCount").value = "";
    $("initialPlayers").innerHTML = "";

    alert("試合設定を登録しました");
  }

  function renderSetups() {
    $("setupList").innerHTML = data.setups.length
      ? data.setups.map(setup => {
        const count = resultsFor(setup.id).length;
        const status = isSetupFinished(setup)
          ? "終了"
          : "進行中";

        return `
          <div class="setup-card">
            <b>${esc(setup.date)}</b>

            <p>
              ${count}試合登録済み ／ ${status}
            </p>

            <p class="muted">
              最初の参加人数：
              ${setup.initialCount || initialRoster(setup).length}人
            </p>

            <button
              class="small danger"
              data-delsetup="${setup.id}"
            >
              設定を削除
            </button>
          </div>
        `;
      }).join("")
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
          ${esc(setup.date)}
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
      holder.innerHTML =
        '<p class="empty">試合設定を選択してください</p>';
      return;
    }

    const result = editingResultId
      ? getResult(editingResultId)
      : null;

    if (isSetupFinished(setup) && !result) {
      holder.innerHTML =
        '<p class="success">この試合設定は最終戦まで登録済みです。</p>';
      return;
    }

    currentMatch = result
      ? Number(result.matchNo)
      : nextMatchNumber(setup);

    const before = rosterBefore(setup, currentMatch);

    const savedChange = result?.memberChange || {
      enabled: false,
      leave: [],
      join: []
    };

    const enabled = result
      ? !!savedChange.enabled
      : false;

    holder.innerHTML = `
      <h3>
        ${currentMatch}試合目
        ${result ? "（編集）" : ""}
      </h3>

      <section class="segment">
        <h4>メンバー変更</h4>

        <label>
          この試合からメンバー変更がありますか？
          <select id="memberChange">
            <option value="no" ${!enabled ? "selected" : ""}>
              なし
            </option>
            <option value="yes" ${enabled ? "selected" : ""}>
              あり
            </option>
          </select>
        </label>

        <div id="memberChangeEditor"></div>
      </section>

      <p class="muted">
        この試合の参加者：
        <span id="rosterText"></span>
      </p>

      <div id="roleEditor"></div>

      <h3>陣営の勝敗</h3>

      <div class="inline">
        <label>
          緑陣営
          <select id="greenWin">
            <option value="">未選択</option>
            <option value="1" ${result?.greenWin ? "selected" : ""}>
              ○ 勝利
            </option>
            <option value="0" ${result && !result.greenWin ? "selected" : ""}>
              × 敗北
            </option>
          </select>
        </label>

        <label>
          赤陣営
          <select id="redWin">
            <option value="">未選択</option>
            <option value="1" ${result?.redWin ? "selected" : ""}>
              ○ 勝利
            </option>
            <option value="0" ${result && !result.redWin ? "selected" : ""}>
              × 敗北
            </option>
          </select>
        </label>
      </div>

      <h3>青陣営の勝者</h3>
      <div id="blueWinners" class="checklist"></div>

      <div id="ghostArea"></div>

      <section class="segment">
        <h4>試合の終了</h4>

        <label>
          この試合が最終戦ですか？
          <select id="isFinal">
            <option value="no" ${!result?.isFinal ? "selected" : ""}>
              いいえ（次の試合あり）
            </option>
            <option value="yes" ${result?.isFinal ? "selected" : ""}>
              はい（これで終了）
            </option>
          </select>
        </label>
      </section>

      <div class="actions">
        <button id="saveResult" class="primary">
          ${result ? "変更を保存" : "この試合を登録して次へ"}
        </button>

        ${result
          ? '<button id="cancelEdit">編集をやめる</button>'
          : ""}
      </div>
    `;

    if (result) {
      renderRoleEditor(result.players, result);
    }

    renderMemberChangeEditor(before, savedChange, result);

    $("memberChange").addEventListener("change", () => {
      const currentResult = editingResultId
        ? getResult(editingResultId)
        : null;

      renderMemberChangeEditor(
        before,
        {
          enabled: $("memberChange").value === "yes",
          leave: [],
          join: []
        },
        currentResult
      );
    });

    $("saveResult").addEventListener("click", saveResult);

    if (result) {
      $("cancelEdit").addEventListener("click", () => {
        editingResultId = null;
        renderResultEditor();
      });
    }
  }

  function renderMemberChangeEditor(before, change, result) {
    const holder = $("memberChangeEditor");
    const yes = $("memberChange").value === "yes";

    if (!yes) {
      holder.innerHTML = "";

      const oldPlayers = result?.players || [];

      const rolePlayers = before.map(name =>
        oldPlayers.find(p => p.name === name) || {
          name,
          faction: "",
          role: ""
        }
      );

      renderRoleEditor(rolePlayers, result);
      return;
    }

    const oldLeave = change.leave || [];
    const oldJoin = change.join || [];

    holder.innerHTML = `
      <div class="change-grid">
        <label>
          減る人数
          <select id="leaveCount">
            ${optionList(
              Array.from(
                { length: before.length + 1 },
                (_, i) => i
              ),
              oldLeave.length,
              "人数"
            )}
          </select>
        </label>

        <label>
          増える人数
          <select id="joinCount">
            ${optionList(
              Array.from(
                {
                  length:
                    data.players.length - before.length + 1
                },
                (_, i) => i
              ),
              oldJoin.length,
              "人数"
            )}
          </select>
        </label>
      </div>

      <div id="leavePeople"></div>
      <div id="joinPeople"></div>
    `;

    function updatePeople() {
      const leaveCount =
        Number($("leaveCount").value) || 0;

      const joinCount =
        Number($("joinCount").value) || 0;

      const leaveNow = [
        ...document.querySelectorAll(".leave-player")
      ].map(el => el.value);

      const joinNow = [
        ...document.querySelectorAll(".join-player")
      ].map(el => el.value);

      $("leavePeople").innerHTML = leaveCount
        ? `
          <h4>減るプレイヤー</h4>

          ${Array.from({ length: leaveCount }, (_, i) => `
            <label>
              退出 ${i + 1}
              <select class="leave-player">
                ${optionList(
                  before,
                  leaveNow[i] || oldLeave[i] || ""
                )}
              </select>
            </label>
          `).join("")}
        `
        : "";

      const availableJoin = playerNames().filter(
        n => !before.includes(n)
      );

      $("joinPeople").innerHTML = joinCount
        ? `
          <h4>増えるプレイヤー</h4>

          ${Array.from({ length: joinCount }, (_, i) => `
            <label>
              参加 ${i + 1}
              <select class="join-player">
                ${optionList(
                  availableJoin,
                  joinNow[i] || oldJoin[i] || ""
                )}
              </select>
            </label>
          `).join("")}
        `
        : "";

      addDuplicateCheck(".leave-player");
      addDuplicateCheck(".join-player");

      renderCurrentRosterPreview(before);

      const leaveEls = [
        ...document.querySelectorAll(".leave-player")
      ];

      leaveEls.forEach(el => {
        el.addEventListener("change", () => {
          const vals = leaveEls
            .map(x => x.value)
            .filter(Boolean);

          if (new Set(vals).size !== vals.length) {
            alert("同じプレイヤーを重複して選択できません");
            el.value = "";
          }

          renderCurrentRosterPreview(before);
        });
      });

      document.querySelectorAll(".join-player").forEach(el => {
        el.addEventListener("change", () => {
          renderCurrentRosterPreview(before);
        });
      });
    }

    $("leaveCount").addEventListener("change", updatePeople);
    $("joinCount").addEventListener("change", updatePeople);

    updatePeople();
  }

  function currentRosterNames(before) {
    if (
      !$("memberChange") ||
      $("memberChange").value !== "yes"
    ) {
      return [...before];
    }

    const leave = [
      ...document.querySelectorAll(".leave-player")
    ]
      .map(el => el.value)
      .filter(Boolean);

    const join = [
      ...document.querySelectorAll(".join-player")
    ]
      .map(el => el.value)
      .filter(Boolean);

    return [
      ...before.filter(n => !leave.includes(n)),
      ...join
    ];
  }

  function renderCurrentRosterPreview(before) {
    const names = currentRosterNames(before);

    const text = $("rosterText");

    if (text) {
      text.textContent = names.join("、") || "未選択";
    }

    const oldPlayers = getSelectedPlayers();

    const oldBlue = [
      ...document.querySelectorAll(".blue-win:checked")
    ].map(el => el.value);

    const oldVictims = {};

    document.querySelectorAll(".ghost-victim").forEach(el => {
      oldVictims[el.dataset.ghost] = el.value;
    });

    const previousResult = editingResultId
      ? getResult(editingResultId)
      : null;

    const preserved = names.map(name =>
      oldPlayers.find(p => p.name === name) || {
        name,
        faction: "",
        role: ""
      }
    );

    renderRoleEditor(
      preserved,
      {
        ...(previousResult || {}),
        blueWinners: oldBlue,
        ghostVictimsByGhost: oldVictims
      }
    );
  }

  function renderRoleEditor(players, result) {
    const holder = $("roleEditor");

    if (!holder) return;

    const names = players.map(p =>
      typeof p === "string" ? p : p.name
    );

    if ($("rosterText")) {
      $("rosterText").textContent = names.join("、") || "未選択";
    }

    holder.innerHTML = names.map((name, i) => {
      const old = players.find(p =>
        typeof p !== "string" &&
        p.name === name
      ) || {};

      return `
        <div class="role-row">
          <b>${esc(name)}</b>

          <select class="faction" data-index="${i}">
            ${optionList(
              ["緑", "赤", "青"],
              old.faction || ""
            )}
          </select>

          <select class="role" data-index="${i}">
            ${optionList(
              ROLES[old.faction] || [],
              old.role || ""
            )}
          </select>
        </div>
      `;
    }).join("");

    document.querySelectorAll(".faction").forEach(el => {
      el.addEventListener("change", () => {
        const index = Number(el.dataset.index);

        const role = document.querySelector(
          `.role[data-index="${index}"]`
        );

        role.innerHTML = optionList(
          ROLES[el.value] || []
        );

        updateWinnerUI(result);
      });
    });

    document.querySelectorAll(".role").forEach(el => {
      el.addEventListener("change", () => {
        updateWinnerUI(result);
      });
    });

    updateWinnerUI(result);
  }

  function getSelectedPlayers() {
    return [
      ...document.querySelectorAll(".role-row")
    ].map(row => ({
      name: row.querySelector("b").textContent,
      faction: row.querySelector(".faction").value,
      role: row.querySelector(".role").value
    }));
  }

  /* ゴーストの道連れ先を名前で管理 */

  function oldGhostMap(oldResult) {
    if (oldResult?.ghostVictimsByGhost) {
      return { ...oldResult.ghostVictimsByGhost };
    }

    const map = {};

    const ghosts = (oldResult?.players || []).filter(p =>
      p.faction === "青" &&
      p.role === "ゴースト" &&
      (oldResult.blueWinners || []).includes(p.name)
    );

    ghosts.forEach((ghost, i) => {
      map[ghost.name] =
        (oldResult.ghostVictims || [])[i] || "なし";
    });

    return map;
  }

  function updateWinnerUI(oldResult = null) {
    const players = getSelectedPlayers();

    const blueCheckboxesExist =
      document.querySelectorAll(".blue-win").length > 0;

    const checked = [
      ...document.querySelectorAll(".blue-win:checked")
    ].map(el => el.value);

    const oldBlue = blueCheckboxesExist
      ? checked
      : (oldResult?.blueWinners || []);

    const blue = players.filter(
      p => p.faction === "青"
    );

    $("blueWinners").innerHTML = blue.length
      ? blue.map(p => `
        <label>
          <input
            type="checkbox"
            class="blue-win"
            value="${esc(p.name)}"
            ${oldBlue.includes(p.name) ? "checked" : ""}
          >

          ${esc(p.name)}（${esc(p.role || "役職未選択")}）
        </label>
      `).join("")
      : '<p class="muted">青陣営の参加者はいません</p>';

    document.querySelectorAll(".blue-win").forEach(el => {
      el.addEventListener("change", () => {
        updateGhostUI(oldGhostMap(oldResult));
      });
    });

    updateGhostUI(oldGhostMap(oldResult));
  }

  function updateGhostUI(victimMap = {}) {
    const players = getSelectedPlayers();

    const blueWinners = [
      ...document.querySelectorAll(".blue-win:checked")
    ].map(el => el.value);

    const ghosts = players.filter(p =>
      p.faction === "青" &&
      p.role === "ゴースト" &&
      blueWinners.includes(p.name)
    );

    $("ghostArea").innerHTML = ghosts.length
      ? `
        <h3>ゴーストの道連れ先</h3>

        ${ghosts.map(ghost => `
          <label>
            ${esc(ghost.name)}の道連れ先

            <select
              class="ghost-victim"
              data-ghost="${esc(ghost.name)}"
            >
              ${optionList(
                [
                  "なし",
                  ...players
                    .filter(p => p.name !== ghost.name)
                    .map(p => p.name)
                ],
                victimMap[ghost.name] || "なし",
                "選択してください"
              )}
            </select>
          </label>
        `).join("")}
      `
      : "";

    document.querySelectorAll(".ghost-victim").forEach(el => {
      el.addEventListener("change", () => {
        const values = [
          ...document.querySelectorAll(".ghost-victim")
        ]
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
      return alert("試合設定を選択してください");
    }

    const players = getSelectedPlayers();

    if (
      !players.length ||
      players.some(p => !p.faction || !p.role)
    ) {
      return alert("全員の陣営と役職を選択してください");
    }

    if (
      $("greenWin").value === "" ||
      $("redWin").value === ""
    ) {
      return alert("緑・赤陣営の勝敗を選択してください");
    }

    if (
      $("greenWin").value === "1" &&
      $("redWin").value === "1"
    ) {
      return alert("緑・赤の両方を勝利にはできません");
    }

    const before = rosterBefore(setup, currentMatch);

    const memberChangeEnabled =
      $("memberChange").value === "yes";

    let leave = [];
    let join = [];

    if (memberChangeEnabled) {
      leave = [
        ...document.querySelectorAll(".leave-player")
      ].map(el => el.value);

      join = [
        ...document.querySelectorAll(".join-player")
      ].map(el => el.value);

      if (
        leave.some(v => !v) ||
        join.some(v => !v)
      ) {
        return alert("メンバー変更の対象をすべて選択してください");
      }

      if (
        new Set(leave).size !== leave.length ||
        new Set(join).size !== join.length
      ) {
        return alert("メンバー変更の選択が重複しています");
      }

      if (leave.some(n => !before.includes(n))) {
        return alert(
          "減るプレイヤーに現在参加していない人がいます"
        );
      }

      if (join.some(n => before.includes(n))) {
        return alert(
          "増えるプレイヤーに現在参加している人がいます"
        );
      }
    }

    const blueWinners = [
      ...document.querySelectorAll(".blue-win:checked")
    ].map(el => el.value);

    const ghostVictimsByGhost = {};

    document.querySelectorAll(".ghost-victim").forEach(el => {
      ghostVictimsByGhost[el.dataset.ghost] =
        el.value || "なし";
    });

    const ghostVictims =
      Object.values(ghostVictimsByGhost)
        .filter(v => v && v !== "なし");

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
      ghostVictims,
      ghostVictimsByGhost,

      memberChange: {
        enabled: memberChangeEnabled,
        leave,
        join
      },

      isFinal: $("isFinal").value === "yes"
    };

    if (editingResultId) {
      const index = data.results.findIndex(
        r => r.id === editingResultId
      );

      data.results[index] = resultData;
      editingResultId = null;

      alert("試合結果を変更しました");
    } else {
      data.results.push(resultData);

      alert(
        resultData.isFinal
          ? "最終戦を登録しました。この試合設定は終了です。"
          : "試合結果を登録しました"
      );
    }

    persist();
    renderAll();
  }

  /* 勝敗判定 */

  function isWinner(result, player) {
    const victims = result.ghostVictimsByGhost
      ? Object.values(result.ghostVictimsByGhost)
          .filter(v => v && v !== "なし")
      : (result.ghostVictims || []);

    const blueWinners = result.blueWinners || [];

    if (victims.includes(player.name)) {
      return false;
    }

    if (
      player.faction === "青" &&
      blueWinners.includes(player.name)
    ) {
      return true;
    }

    if (result.greenWin) {
      return player.faction === "緑";
    }

    if (result.redWin) {
      return player.faction === "赤";
    }

    return false;
  }

  /* 登録済み結果 */

  function renderResultList() {
    const results = resultsFor(selectedSetup);

    $("resultList").innerHTML = results.length
      ? results.map(result => `
        <div class="result-card">
          <b>
            ${result.matchNo}試合目
            ${result.isFinal ? "（最終戦）" : ""}
          </b>

          <p class="muted">
            緑 ${result.greenWin ? "○" : "×"} ／
            赤 ${result.redWin ? "○" : "×"}
          </p>

          <p class="muted">
            青の勝者：
            ${(result.blueWinners || []).map(esc).join("、") || "なし"}
          </p>

          <p class="muted">
            道連れ：
            ${(result.ghostVictims || []).map(esc).join("、") || "なし"}
          </p>

          <p class="muted">
            参加者：
            ${(result.players || []).map(p => esc(p.name)).join("、")}
          </p>

          <div class="actions">
            <button
              class="small"
              data-editresult="${result.id}"
            >
              編集
            </button>

            <button
              class="small danger"
              data-delresult="${result.id}"
            >
              削除
            </button>
          </div>
        </div>
      `).join("")
      : '<div class="empty">登録済みの結果はありません</div>';
  }

  /* 統計：役職別勝率は表示しない */

  function stats() {
    const allNames = new Set(
      data.players.map(p => p.name)
    );

    data.results.forEach(result => {
      (result.players || []).forEach(p => {
        allNames.add(p.name);
      });
    });

    const rows = [...allNames].map(name => {
      const records = data.results.map(result => {
        const player = (result.players || []).find(
          p => p.name === name
        );

        return player
          ? {
              result,
              player,
              win: isWinner(result, player)
            }
          : null;
      }).filter(Boolean);

      const played = records.length;

      const wins = records.filter(
        x => x.win
      ).length;

      const losses = played - wins;

      const rate = played
        ? wins / played * 100
        : 0;

      const faction = {};

      ["緑", "赤", "青"].forEach(f => {
        const list = records.filter(
          x => x.player.faction === f
        );

        const factionWins = list.filter(
          x => x.win
        ).length;

        faction[f] = {
          count: list.length,

          rate: list.length
            ? factionWins / list.length * 100
            : null
        };
      });

      return {
        name,
        played,
        wins,
        losses,
        rate,
        faction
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
              </tr>
            </thead>

            <tbody>
              ${rows.map(x => `
                <tr>
                  <td>${esc(x.name)}</td>
                  <td>${x.played}</td>
                  <td>${x.rate.toFixed(1)}%</td>

                  <td>
                    ${
                      x.faction.緑.rate === null
                        ? "—"
                        : x.faction.緑.rate.toFixed(1) + "%"
                    }
                  </td>

                  <td>
                    ${
                      x.faction.赤.rate === null
                        ? "—"
                        : x.faction.赤.rate.toFixed(1) + "%"
                    }
                  </td>

                  <td>
                    ${
                      x.faction.青.rate === null
                        ? "—"
                        : x.faction.青.rate.toFixed(1) + "%"
                    }
                  </td>

                  <td>${x.wins}</td>
                  <td>${x.losses}</td>

                  <td>
                    ${
                      x.played
                        ? (x.faction.緑.count / x.played * 100).toFixed(1)
                        : "0.0"
                    }%
                  </td>

                  <td>
                    ${
                      x.played
                        ? (x.faction.赤.count / x.played * 100).toFixed(1)
                        : "0.0"
                    }%
                  </td>

                  <td>
                    ${
                      x.played
                        ? (x.faction.青.count / x.played * 100).toFixed(1)
                        : "0.0"
                    }%
                  </td>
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
      document.querySelectorAll(".tab").forEach(el => {
        el.classList.remove("active");
      });

      document.querySelectorAll(".page").forEach(el => {
        el.classList.remove("active");
      });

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

  $("addPlayer").addEventListener(
    "click",
    addPlayer
  );

  $("newPlayerName").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      addPlayer();
    }
  });

  $("initialCount").addEventListener(
    "change",
    renderInitialPlayers
  );

  $("createSetup").addEventListener(
    "click",
    createSetup
  );

  $("resultSetup").addEventListener(
    "change",
    resultSetupChanged
  );

  document.addEventListener("change", event => {
    if (event.target.dataset.rename) {
      renamePlayer(
        event.target.dataset.rename,
        event.target
      );
    }
  });

  document.addEventListener("click", event => {
    const target = event.target;

    if (target.dataset.delplayer) {
      deletePlayer(target.dataset.delplayer);
    }

    if (target.dataset.delsetup) {
      const id = target.dataset.delsetup;
      const setup = getSetup(id);

      if (
        !setup ||
        !confirm(
          `${setup.date}の試合設定と結果を削除しますか？`
        )
      ) {
        return;
      }

      data.setups = data.setups.filter(
        s => s.id !== id
      );

      data.results = data.results.filter(
        r => r.setupId !== id
      );

      if (selectedSetup === id) {
        selectedSetup = "";
      }

      persist();
      renderAll();
    }

    if (target.dataset.editresult) {
      editingResultId = target.dataset.editresult;

      renderResultEditor();

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    }

    if (target.dataset.delresult) {
      const id = target.dataset.delresult;
      const result = getResult(id);

      if (
        !result ||
        !confirm(
          `${result.matchNo}試合目の結果を削除しますか？`
        )
      ) {
        return;
      }

      data.results = data.results.filter(
        r => r.id !== id
      );

      editingResultId = null;

      persist();
      renderAll();
    }
  });

  /* 起動 */

  initDates();
  renderInitialPlayers();
  renderAll();

  onValue(
    sharedDataRef,

    snapshot => {
      const shared = snapshot.val();

      data = shared
        ? { ...blank(), ...shared }
        : blank();

      renderAll();
    },

    error => {
      console.error("Firebase読み込みエラー:", error);

      alert(
        "Firebaseからデータを読み込めません。Realtime Databaseのルールやネット接続を確認してください。"
      );
    }
  );

})();
