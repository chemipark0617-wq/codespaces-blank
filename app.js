const STORAGE_KEY = "ohdapnote.entries.v1";
const COMPLETED_KEY = `ohdapnote.completed.${localDate(-((new Date().getDay() + 6) % 7))}`;
const seedEntries = [
  {
    id: "seed-1",
    question: "정규화 과정에서 부분 함수 종속을 제거하는 단계는?",
    answer: "제2정규형(2NF)입니다. 기본키가 복합키일 때 기본키의 일부에만 종속되는 속성을 분리해 부분 함수 종속을 제거합니다.",
    subject: "데이터베이스",
    exam: "정보처리기사",
    difficulty: "보통",
    date: localDate(-1),
    status: "review",
  },
  {
    id: "seed-2",
    question: "OSI 7계층 중 종단 간 신뢰성 있는 데이터 전송을 담당하는 계층은?",
    answer: "전송 계층(Transport Layer)입니다. TCP와 UDP가 동작하며, 종단 간 연결 및 데이터 흐름을 제어합니다.",
    subject: "네트워크",
    exam: "정보처리기사",
    difficulty: "쉬움",
    date: localDate(-2),
    status: "review",
  },
  {
    id: "seed-3",
    question: "소프트웨어 테스트에서 경계값 분석은 어떤 테스트 기법에 해당할까요?",
    answer: "블랙박스 테스트 기법입니다. 입력값의 경계에서 오류가 자주 발생한다는 점에 착안해 경계값 전후를 집중적으로 검사합니다.",
    subject: "소프트웨어공학",
    exam: "정보처리기사",
    difficulty: "어려움",
    date: localDate(-3),
    status: "review",
  },
];

function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const timezoneOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 10);
}

function loadEntries() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seedEntries));
      return [...seedEntries];
    }
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error("저장된 오답 데이터가 배열이 아닙니다.");
    return parsed;
  } catch (error) {
    console.error("오답 데이터를 불러오지 못했습니다.", error);
    return [...seedEntries];
  }
}

let entries = loadEntries();
let activeView = "dashboard";
let reviewQueue = [];
let reviewIndex = 0;
let reviewRevealed = false;
let toastTimer;

const $ = (selector) => document.querySelector(selector);
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));
const dateLabel = (date) => {
  if (!date) return "-";
  const [year, month, day] = date.split("-");
  return `${year}.${month}.${day}`;
};
const todayLabel = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric", month: "long", day: "numeric", weekday: "long",
}).format(new Date());

$("#today-date").textContent = todayLabel;

function saveEntries() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (error) {
    console.error("오답 데이터를 저장하지 못했습니다.", error);
    showToast("저장에 실패했어요. 브라우저 저장 공간을 확인해주세요.");
    return false;
  }
  render();
  return true;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function updateStats() {
  const mastered = entries.filter((entry) => entry.status === "mastered").length;
  const review = entries.length - mastered;
  $("#stat-total").innerHTML = `${entries.length}<span>개</span>`;
  $("#stat-review").innerHTML = `${review}<span>개</span>`;
  $("#stat-mastered").innerHTML = `${mastered}<span>개</span>`;
  $("#sidebar-count").textContent = entries.length;
  $("#all-count").textContent = entries.length;
  const completed = Number(localStorage.getItem(COMPLETED_KEY) || 0);
  const weekly = Math.min(completed, 20);
  $("#weekly-progress").textContent = weekly;
  $("#weekly-bar").style.width = `${weekly / 20 * 100}%`;
  $("#stat-streak").innerHTML = `${completed > 0 ? 1 : 0}<span>일</span>`;
}

function renderDashboard() {
  const pending = entries.filter((entry) => entry.status !== "mastered");
  $("#today-count").textContent = pending.length;
  $("#today-list").innerHTML = pending.length
    ? pending.slice(0, 3).map((entry, index) => `
      <div class="today-item">
        <div class="subject-mark ${["", "blue", "peach"][index % 3]}">${escapeHTML(entry.subject.slice(0, 1))}</div>
        <div class="today-item-info"><strong>${escapeHTML(entry.question)}</strong><span>${escapeHTML(entry.subject)} · ${escapeHTML(entry.exam || "자격증")} · ${dateLabel(entry.date)}</span></div>
        <span class="mini-tag">${entry.difficulty === "어려움" ? "어려움" : "복습"}</span>
      </div>`).join("")
    : '<div class="empty-inline">복습할 오답이 없어요. 새 오답을 기록해보세요!</div>';

  const subjects = [...new Set(entries.map((entry) => entry.subject))];
  $("#category-list").innerHTML = subjects.length
    ? subjects.slice(0, 4).map((subject) => {
      const total = entries.filter((entry) => entry.subject === subject).length;
      const mastered = entries.filter((entry) => entry.subject === subject && entry.status === "mastered").length;
      const percent = total ? Math.round(mastered / total * 100) : 0;
      return `<div class="category-row"><div class="category-row-top"><span>${escapeHTML(subject)}</span><span>${mastered}/${total} 이해 완료</span></div><div class="category-track"><span style="width:${percent}%"></span></div></div>`;
    }).join("")
    : '<div class="category-empty">오답을 기록하면 과목별 현황을 볼 수 있어요.</div>';

  const recent = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  $("#recent-table").innerHTML = recent.length
    ? recent.map((entry) => `<tr>
      <td title="${escapeHTML(entry.question)}">${escapeHTML(entry.question)}</td>
      <td>${escapeHTML(entry.subject)}</td><td>${dateLabel(entry.date)}</td>
      <td><span class="status-pill ${entry.status === "mastered" ? "mastered" : ""}">${entry.status === "mastered" ? "이해 완료" : "복습 필요"}</span></td>
      <td><button class="table-action" data-edit="${escapeHTML(entry.id)}" aria-label="오답 수정">···</button></td>
    </tr>`).join("")
    : '<tr><td colspan="5" class="empty-inline">아직 기록한 오답이 없어요.</td></tr>';
}

function renderMistakes() {
  const query = $("#search-input").value.trim().toLocaleLowerCase();
  const subject = $("#subject-filter").value;
  const status = $("#status-filter").value;
  const filtered = [...entries].filter((entry) => {
    const matchesText = `${entry.question} ${entry.answer} ${entry.subject} ${entry.exam || ""}`.toLocaleLowerCase().includes(query);
    return matchesText && (subject === "all" || entry.subject === subject) && (status === "all" || entry.status === status);
  }).sort((a, b) => b.date.localeCompare(a.date));

  $("#mistake-grid").innerHTML = filtered.length ? filtered.map((entry) => `
    <article class="mistake-card">
      <div class="mistake-meta">
        <span class="subject-chip">${escapeHTML(entry.subject)}</span>
        <span class="exam-label">${escapeHTML(entry.exam || "자격증")}</span>
        <span class="difficulty-label">${escapeHTML(entry.difficulty || "보통")}</span>
      </div>
      <h3>${escapeHTML(entry.question)}</h3>
      <p class="mistake-answer">${escapeHTML(entry.answer)}</p>
      <div class="mistake-card-footer">
        <span class="mistake-date">${dateLabel(entry.date)} · <span class="status-pill ${entry.status === "mastered" ? "mastered" : ""}">${entry.status === "mastered" ? "이해 완료" : "복습 필요"}</span></span>
        <div class="card-actions">
          <button data-edit="${escapeHTML(entry.id)}">수정</button>
          <button class="delete-button" data-delete="${escapeHTML(entry.id)}">삭제</button>
        </div>
      </div>
    </article>`).join("") : `
      <div class="empty-state"><div class="empty-emoji">${entries.length ? "🔎" : "📝"}</div>
        <strong>${entries.length ? "검색 결과가 없어요" : "아직 기록한 오답이 없어요"}</strong>
        <p>${entries.length ? "검색어나 필터를 바꿔 다시 찾아보세요." : "틀린 문제를 기록하고 나만의 오답노트를 만들어봐요."}</p>
        ${entries.length ? "" : '<button class="primary-button" data-add-from-empty>＋ 오답 기록하기</button>'}
      </div>`;
}

function renderReview() {
  const content = $("#review-content");
  const pending = reviewQueue.filter((id) => entries.some((entry) => entry.id === id));
  if (!pending.length || reviewIndex >= pending.length) {
    content.innerHTML = `<div class="review-empty">
      <div class="empty-emoji">${entries.some((entry) => entry.status !== "mastered") ? "🎉" : "🌷"}</div>
      <h2>${entries.some((entry) => entry.status !== "mastered") ? "오늘 복습을 모두 마쳤어요!" : "복습할 오답이 없어요"}</h2>
      <p>${entries.some((entry) => entry.status !== "mastered") ? "꾸준히 기억을 꺼내본 오늘, 정말 잘했어요." : "새로운 오답을 기록하면 여기에서 복습할 수 있어요."}</p>
      <button class="primary-button" data-go="dashboard">${entries.some((entry) => entry.status !== "mastered") ? "대시보드로 돌아가기" : "대시보드 보기"}</button>
    </div>`;
    return;
  }
  const entry = entries.find((item) => item.id === pending[reviewIndex]);
  const progress = Math.round((reviewIndex / pending.length) * 100);
  content.innerHTML = `<div class="review-session">
    <div class="review-progress-row"><span>오늘의 복습</span><span>${reviewIndex + 1} / ${pending.length}</span></div>
    <div class="review-progress-track"><span style="width:${progress}%"></span></div>
    <article class="review-card">
      <div class="review-card-meta"><span class="subject-chip">${escapeHTML(entry.subject)}</span><span class="review-question-label">QUESTION ${String(reviewIndex + 1).padStart(2, "0")}</span></div>
      <h2>${escapeHTML(entry.question)}</h2>
      <p class="review-hint">정답을 떠올려본 다음, 아래 버튼을 눌러 확인해보세요.</p>
      ${reviewRevealed ? `<div class="review-answer"><div class="review-answer-label">✦ 정답 및 해설</div><p>${escapeHTML(entry.answer)}</p></div>
        <div class="review-actions"><button class="secondary-button" data-review-again>다시 복습할게요</button><button class="primary-button" data-review-mastered>이제 알겠어요 ✓</button></div>`
        : '<button class="reveal-button" data-reveal>정답 확인하기 <span aria-hidden="true">↓</span></button>'}
    </article>
  </div>`;
}

function updateSubjectOptions() {
  const subjects = [...new Set(entries.map((entry) => entry.subject))].sort();
  const current = $("#subject-filter").value;
  $("#subject-filter").innerHTML = '<option value="all">모든 과목</option>' + subjects.map((subject) => `<option value="${escapeHTML(subject)}">${escapeHTML(subject)}</option>`).join("");
  if (subjects.includes(current)) $("#subject-filter").value = current;
  $("#subject-options").innerHTML = subjects.map((subject) => `<option value="${escapeHTML(subject)}"></option>`).join("");
}

function render() {
  updateStats();
  updateSubjectOptions();
  renderDashboard();
  renderMistakes();
  if (activeView === "review") renderReview();
}

function goTo(view) {
  activeView = view;
  document.querySelectorAll(".page-view").forEach((section) => section.classList.add("hidden"));
  $(`#${view}-view`).classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  $("#breadcrumb-current").textContent = ({ dashboard: "대시보드", mistakes: "전체 오답", review: "오늘의 복습" })[view];
  if (view === "review") {
    reviewQueue = entries.filter((entry) => entry.status !== "mastered").map((entry) => entry.id);
    reviewIndex = 0;
    reviewRevealed = false;
    renderReview();
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openDialog(entry) {
  const form = $("#mistake-form");
  form.reset();
  $("#mistake-id").value = entry?.id || "";
  $("#modal-title").textContent = entry ? "오답 수정하기" : "오답 기록하기";
  $("#question-input").value = entry?.question || "";
  $("#answer-input").value = entry?.answer || "";
  $("#subject-input").value = entry?.subject || "";
  $("#exam-input").value = entry?.exam || "";
  $("#difficulty-input").value = entry?.difficulty || "보통";
  $("#date-input").value = entry?.date || localDate();
  $("#mistake-dialog").showModal();
  $("#question-input").focus();
}

function incrementCompleted() {
  try {
    localStorage.setItem(COMPLETED_KEY, String(Number(localStorage.getItem(COMPLETED_KEY) || 0) + 1));
  } catch (error) {
    console.error("복습 기록을 저장하지 못했습니다.", error);
  }
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.dataset.view) goTo(target.dataset.view);
  if (target.dataset.go) goTo(target.dataset.go);
  if (target.id === "add-mistake" || target.id === "add-mistake-list" || target.id === "quick-add" || target.hasAttribute("data-add-from-empty")) openDialog();
  if (target.id === "close-modal" || target.id === "cancel-modal") $("#mistake-dialog").close();
  if (target.dataset.edit) {
    const entry = entries.find((item) => item.id === target.dataset.edit);
    if (entry) openDialog(entry);
  }
  if (target.dataset.delete) {
    const entry = entries.find((item) => item.id === target.dataset.delete);
    if (entry && window.confirm("이 오답을 삭제할까요?")) {
      entries = entries.filter((item) => item.id !== entry.id);
      saveEntries();
      showToast("오답을 삭제했어요.");
    }
  }
  if (target.hasAttribute("data-reveal")) {
    reviewRevealed = true;
    renderReview();
  }
  if (target.hasAttribute("data-review-again") || target.hasAttribute("data-review-mastered")) {
    const currentId = reviewQueue[reviewIndex];
    if (target.hasAttribute("data-review-mastered")) {
      entries = entries.map((entry) => entry.id === currentId ? { ...entry, status: "mastered" } : entry);
      saveEntries();
      showToast("잘했어요! 이해 완료로 표시했어요.");
    } else {
      incrementCompleted();
      render();
      showToast("좋아요, 다음에 다시 확인해봐요.");
    }
    reviewIndex += 1;
    reviewRevealed = false;
    renderReview();
  }
});

$("#mistake-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const id = $("#mistake-id").value;
  const existing = entries.find((entry) => entry.id === id);
  const entry = {
    id: id || (crypto.randomUUID ? crypto.randomUUID() : `entry-${Date.now()}`),
    question: $("#question-input").value.trim(),
    answer: $("#answer-input").value.trim(),
    subject: $("#subject-input").value.trim(),
    exam: $("#exam-input").value.trim(),
    difficulty: $("#difficulty-input").value,
    date: $("#date-input").value || localDate(),
    status: existing?.status || "review",
  };
  if (!entry.question || !entry.answer || !entry.subject) return;
  entries = existing ? entries.map((item) => item.id === id ? entry : item) : [entry, ...entries];
  if (saveEntries()) {
    $("#mistake-dialog").close();
    showToast(existing ? "오답을 수정했어요." : "오답을 기록했어요.");
  }
});

$("#search-input").addEventListener("input", renderMistakes);
$("#subject-filter").addEventListener("change", renderMistakes);
$("#status-filter").addEventListener("change", renderMistakes);
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) && activeView === "mistakes") {
    event.preventDefault();
    $("#search-input").focus();
  }
  if (event.key === "Escape" && $("#mistake-dialog").open) $("#mistake-dialog").close();
});

render();
