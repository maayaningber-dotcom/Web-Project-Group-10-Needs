/* =========================================================
   home.js – דף הבית: העדפות חיפוש, פיד משימות ו"מעוניין"/"דלג"
   ========================================================= */

const SWIPE_DISTANCE = 100; // כמה פיקסלים צריך לגרור כדי שזה ייחשב החלטה

let currentUser = null;
let feedTasks = []; // המשימות שנשארו בפיד, ממוינות לפי התאמה
let isDeciding = false; // true בזמן אנימציית היציאה של הכרטיס – חוסם החלטה נוספת

document.addEventListener('DOMContentLoaded', () => {
  currentUser = requireLogin();
  if (!currentUser) return;

  buildPrefsForm();

  document.getElementById('prefs-form').addEventListener('submit', handlePrefsSubmit);
  document.getElementById('interested-btn').addEventListener('click', () => decide('interested'));
  document.getElementById('skip-btn').addEventListener('click', () => decide('skip'));
  document.getElementById('open-prefs').addEventListener('click', openPrefs);
  document.getElementById('close-prefs').addEventListener('click', closePrefs);
  document.getElementById('prefs-overlay').addEventListener('click', closePrefs);

  if (currentUser.prefs) {
    fillPrefsForm(currentUser.prefs);
    loadFeed();
  } else {
    // פעם ראשונה: מבקשים להגדיר העדפות לפני שמציגים משימות
    document.getElementById('first-time-notice').hidden = false;
    showMessage('בואו נמצא לך משימות',
      'הגדירו אזור, תחומים וזמינות בחלונית ההעדפות, ונציג משימות שמתאימות לכם.');
    openPrefs();
  }
});

/* =========================================================
   העדפות חיפוש
   ========================================================= */

// בונה את האפשרויות בטופס מתוך הרשימות שב-data.js
function buildPrefsForm() {
  populateSelect(document.getElementById('pref-area'), AREAS, 'בחרו אזור');

  let skillsHtml = '';
  CATEGORIES.forEach(c => {
    skillsHtml += `<label class="chip"><input type="checkbox" name="skills" value="${c.id}"><span>${c.icon} ${c.name}</span></label>`;
  });
  document.getElementById('pref-skills').innerHTML = skillsHtml;

  let daysHtml = '';
  DAY_NAMES.forEach((day, i) => {
    daysHtml += `<label class="chip"><input type="checkbox" name="days" value="${i}"><span>${day}</span></label>`;
  });
  document.getElementById('pref-days').innerHTML = daysHtml;

  // מציג את מספר הק"מ ליד הסליידר בזמן שמזיזים אותו
  const radius = document.getElementById('pref-radius');
  radius.addEventListener('input', () => {
    document.getElementById('radius-output').textContent = radius.value;
  });
}

function fillPrefsForm(prefs) {
  const form = document.getElementById('prefs-form');
  form.area.value = prefs.area;
  form.radius.value = prefs.radius;
  document.getElementById('radius-output').textContent = prefs.radius;
  form.querySelectorAll('[name="skills"]').forEach(cb => {
    cb.checked = prefs.skills.includes(cb.value);
  });
  form.querySelectorAll('[name="days"]').forEach(cb => {
    cb.checked = prefs.days.includes(Number(cb.value));
  });
  form.from.value = prefs.from;
  form.to.value = prefs.to;
}

// מחזיר את הערכים של כל הצ'קבוקסים המסומנים בשם מסוים
function getCheckedValues(form, name) {
  const values = [];
  form.querySelectorAll(`[name="${name}"]:checked`).forEach(cb => values.push(cb.value));
  return values;
}

function handlePrefsSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const prefs = {
    area: form.area.value,
    radius: Number(form.radius.value),
    skills: getCheckedValues(form, 'skills'),
    days: getCheckedValues(form, 'days').map(Number),
    from: form.from.value,
    to: form.to.value
  };

  // ולידציה: אזור, לפחות תחום אחד ויום אחד, ושעת סיום אחרי שעת התחלה
  const areaOk = validateField(form.area, () => (prefs.area ? '' : 'נא לבחור אזור'));
  const skillsOk = validateField(document.getElementById('pref-skills'),
    () => (prefs.skills.length > 0 ? '' : 'נא לבחור לפחות תחום אחד'));
  const daysOk = validateField(document.getElementById('pref-days'),
    () => (prefs.days.length > 0 ? '' : 'נא לבחור לפחות יום אחד'));
  const hoursOk = validateField(form.from, () => {
    if (!prefs.from || !prefs.to) return 'נא למלא שעת התחלה ושעת סיום';
    if (prefs.from >= prefs.to) return 'שעת הסיום צריכה להיות אחרי שעת ההתחלה';
    return '';
  });

  if (!areaOk || !skillsOk || !daysOk || !hoursOk) {
    openPrefs(); // בטלפון – כדי שהשגיאות יהיו גלויות
    showToast('יש לתקן את השדות המסומנים', 'error');
    return;
  }

  currentUser = updateUser(currentUser.id, { prefs: prefs });
  document.getElementById('first-time-notice').hidden = true;
  loadFeed();
  closePrefs();
  showToast(`ההעדפות נשמרו · נמצאו ${feedTasks.length} משימות מתאימות`, 'info');
}

/* חלונית ההעדפות בטלפון נפתחת מהצד (ב-CSS). במחשב היא תמיד גלויה. */
function openPrefs() {
  document.getElementById('prefs-panel').classList.add('is-open');
  document.getElementById('prefs-overlay').hidden = false;
}

function closePrefs() {
  document.getElementById('prefs-panel').classList.remove('is-open');
  document.getElementById('prefs-overlay').hidden = true;
}

/* =========================================================
   פיד המשימות
   ========================================================= */

function loadFeed() {
  feedTasks = getMatchingTasks(currentUser.id, currentUser.prefs);
  showCurrentTask();
}

// מציג את המשימה הראשונה ברשימה, או הודעה אם הרשימה ריקה
function showCurrentTask() {
  const counter = document.getElementById('feed-count');
  const buttons = document.getElementById('decision-buttons');
  const hint = document.getElementById('swipe-hint');

  if (feedTasks.length === 0) {
    counter.textContent = '';
    buttons.hidden = true;
    hint.hidden = true;
    showNoTasksMessage();
    return;
  }

  counter.textContent = feedTasks.length === 1 ? 'נשארה משימה אחת' : `נשארו ${feedTasks.length} משימות`;
  buttons.hidden = false;
  hint.hidden = false;

  const stack = document.getElementById('card-stack');
  stack.classList.toggle('has-more', feedTasks.length > 1);
  stack.innerHTML = buildCardHtml(feedTasks[0]);

  const card = stack.querySelector('.task-card');
  card.querySelector('.details-toggle').addEventListener('click', toggleDetails);
  enableSwipe(card);
}

function buildCardHtml(item) {
  const task = item.task;
  const category = getCategory(task.category);
  const area = getArea(task.area);
  const owner = getUserById(task.ownerId);
  const distanceText = item.distance < 0.5 ? 'באזור שלך' : `${item.distance} ק"מ ממך`;

  let reasonsHtml = '';
  item.reasons.forEach(reason => {
    reasonsHtml += `<span class="tag tag-green">${reason}</span>`;
  });

  return `
    <article class="task-card">
      <div class="task-card-top">
        <span class="tag">${category.icon} ${category.name}</span>
        <span class="tag tag-blue match-score">${item.score}% התאמה</span>
      </div>

      <h2 class="task-title">${escapeHtml(task.title)}</h2>

      <ul class="task-meta">
        <li>📍 ${area.name} · <strong>${distanceText}</strong></li>
        <li>📅 ${formatDate(task.date)} · ${formatTimeRange(task.from, task.to)} · ${getDurationLabel(task.duration)}</li>
        <li class="task-reward">💰 ${formatPrice(task.reward)}</li>
      </ul>

      <div class="reasons">${reasonsHtml}</div>

      <button type="button" class="btn-link details-toggle">לתיאור המלא</button>
      <div class="task-details" id="task-details" hidden>
        <p>${escapeHtml(task.description || 'לא נוסף תיאור.')}</p>
        <p class="task-owner">פורסם על ידי ${owner ? escapeHtml(owner.name.split(' ')[0]) : 'משתמש'} · הטלפון ייחשף אם תיבחרו</p>
      </div>
    </article>`;
}

function toggleDetails(event) {
  const button = event.currentTarget;
  const details = document.getElementById('task-details');
  details.hidden = !details.hidden;
  button.textContent = details.hidden ? 'לתיאור המלא' : 'הסתרת התיאור';
}

function showMessage(title, text) {
  const stack = document.getElementById('card-stack');
  stack.classList.remove('has-more');
  stack.innerHTML = `
    <div class="empty-state">
      <h2>${title}</h2>
      <p>${text}</p>
    </div>`;
}

/* כשאין משימות מתאימות – הודעה עם הצעה להגדיל רדיוס או להוסיף תחומים (כמו באפיון) */
function showNoTasksMessage() {
  showMessage('אין כרגע משימות מתאימות',
    'אפשר להרחיב את החיפוש: להגדיל את הרדיוס או להוסיף תחומים וימים.');

  const actions = document.createElement('div');
  actions.className = 'empty-actions';

  if (currentUser.prefs.radius < 20) {
    const newRadius = Math.min(20, currentUser.prefs.radius + 5);
    const radiusBtn = document.createElement('button');
    radiusBtn.type = 'button';
    radiusBtn.className = 'btn btn-primary';
    radiusBtn.textContent = `הגדלת הרדיוס ל-${newRadius} ק"מ`;
    radiusBtn.addEventListener('click', () => expandRadius(newRadius));
    actions.appendChild(radiusBtn);
  }

  const prefsBtn = document.createElement('button');
  prefsBtn.type = 'button';
  prefsBtn.className = 'btn btn-outline';
  prefsBtn.textContent = 'שינוי העדפות';
  prefsBtn.addEventListener('click', openPrefs);
  actions.appendChild(prefsBtn);

  document.querySelector('.empty-state').appendChild(actions);
}

function expandRadius(newRadius) {
  const prefs = { ...currentUser.prefs, radius: newRadius };
  currentUser = updateUser(currentUser.id, { prefs: prefs });
  fillPrefsForm(prefs);
  loadFeed();
  showToast(`הרדיוס עודכן ל-${newRadius} ק"מ`, 'info');
}

/* =========================================================
   החלטה: מעוניין / דלג
   ========================================================= */

function decide(decision) {
  // בזמן האנימציה feedTasks[0] כבר מצביע על המשימה הבאה,
  // ולכן לחיצה נוספת הייתה נשמרת על משימה שהמשתמש עוד לא ראה
  if (isDeciding || feedTasks.length === 0) return;
  isDeciding = true;

  const task = feedTasks[0].task;
  saveDecision(currentUser.id, task.id, decision); // "שליחה לשרת"
  if (decision === 'interested') showToast('פנייתך נשלחה למפרסם ✓');

  // הכרטיס זז ימינה (מעוניין) או שמאלה (דלג) ונעלם, ואז מוצגת המשימה הבאה
  const card = document.querySelector('.task-card');
  card.classList.add(decision === 'interested' ? 'out-right' : 'out-left');
  feedTasks.shift(); // מוציאים את המשימה מהרשימה
  setTimeout(() => {
    isDeciding = false;
    showCurrentTask();
  }, 300);
}

/* ---------- החלקה (סוויפ) בטלפון ובעכבר ---------- */

function enableSwipe(card) {
  let startX = null;

  card.addEventListener('pointerdown', event => {
    if (event.target.closest('button')) return; // לחיצה על כפתור אינה גרירה
    startX = event.clientX;
  });

  card.addEventListener('pointermove', event => {
    if (startX === null) return;
    const moved = event.clientX - startX;
    card.style.transform = `translateX(${moved}px) rotate(${moved / 20}deg)`;
  });

  card.addEventListener('pointerup', event => {
    if (startX === null) return;
    const moved = event.clientX - startX;
    startX = null;
    card.style.transform = '';
    if (moved > SWIPE_DISTANCE) decide('interested');
    else if (moved < -SWIPE_DISTANCE) decide('skip');
  });

  card.addEventListener('pointerleave', () => {
    startX = null;
    card.style.transform = '';
  });
}
