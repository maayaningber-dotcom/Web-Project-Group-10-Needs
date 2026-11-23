/* =========================================================
   my-area.js – האזור שלי: הצרכים שפרסמתי והמשימות שהבעתי בהן עניין
   ========================================================= */

let currentUser = null;

// אחרי פרסום צורך מגיעים לכאן עם ?highlight=ID כדי להדגיש את המשימה החדשה
const highlightId = new URLSearchParams(window.location.search).get('highlight');

// תוויות הסטטוס מנקודת המבט של המפרסם
const OWNER_STATUS = {
  open:      { label: 'פתוחה', className: 'tag' },
  assigned:  { label: 'נבחר נותן שירות', className: 'tag tag-blue' },
  done:      { label: 'הושלמה', className: 'tag tag-green' },
  cancelled: { label: 'בוטלה', className: 'tag tag-red' }
};

document.addEventListener('DOMContentLoaded', () => {
  currentUser = requireLogin();
  if (!currentUser) return;

  document.getElementById('tab-needs').addEventListener('click', () => showTab('needs'));
  document.getElementById('tab-interested').addEventListener('click', () => showTab('interested'));

  // האזנה אחת לכל הרשימה, במקום לכל כפתור בנפרד
  document.getElementById('needs-list').addEventListener('click', handleNeedsListClick);

  renderMyNeeds();
  renderInterested();
});

function showTab(name) {
  const isNeeds = name === 'needs';
  document.getElementById('tab-needs').setAttribute('aria-selected', String(isNeeds));
  document.getElementById('tab-interested').setAttribute('aria-selected', String(!isNeeds));
  document.getElementById('panel-needs').hidden = !isNeeds;
  document.getElementById('panel-interested').hidden = isNeeds;
}

/* =========================================================
   לשונית "הצרכים שלי"
   ========================================================= */

function renderMyNeeds() {
  const list = document.getElementById('needs-list');
  const myTasks = getDb().tasks.filter(t => t.ownerId === currentUser.id);
  myTasks.sort((a, b) => b.createdAt - a.createdAt); // החדשה ביותר למעלה

  document.getElementById('count-needs').textContent = myTasks.length;

  if (myTasks.length === 0) {
    list.innerHTML = `
      <div class="empty-list">
        <h2>עוד לא פרסמת צורך</h2>
        <p>יש משימה קטנה שצריך עזרה בה? מפרסמים בדקה.</p>
        <a class="btn btn-primary" href="post-need.html">לפרסום צורך</a>
      </div>`;
    return;
  }

  let html = '';
  myTasks.forEach(task => { html += buildNeedHtml(task); });
  list.innerHTML = html;
}

function buildNeedHtml(task) {
  const status = OWNER_STATUS[task.status];
  const highlightClass = task.id === highlightId ? ' is-new' : '';
  let body = '';

  if (task.status === 'open') {
    // משימה פתוחה: רשימת מתעניינים, עריכה וביטול
    const applicants = getApplicants(task);
    let applicantsHtml = '';
    applicants.forEach(a => { applicantsHtml += buildApplicantHtml(a); });

    body = `
      <div class="item-actions">
        <button type="button" class="applicants-toggle" data-action="toggle" ${applicants.length ? '' : 'disabled'}>
          ${applicants.length ? applicants.length + ' מתעניינים ▾' : 'עדיין אין מתעניינים'}
        </button>
        <span class="spacer"></span>
        <a class="btn btn-outline btn-sm" href="post-need.html?edit=${task.id}">עריכה</a>
        <button type="button" class="btn btn-secondary btn-sm" data-action="cancel">ביטול משימה</button>
      </div>
      <ul class="applicants" hidden>${applicantsHtml}</ul>`;
  } else if (task.status === 'assigned' || task.status === 'done') {
    // נבחר נותן שירות: מציגים את הטלפון שלו
    const helper = getUserById(task.assignedTo);
    body = `
      <div class="assigned-box">
        ${avatarHtml(helper, 'sm')}
        <span>נותן השירות: <strong>${escapeHtml(helper.name)}</strong></span>
        <span>טלפון: <a href="tel:${helper.phone}" dir="ltr">${helper.phone}</a></span>
        <span class="spacer"></span>
        ${task.status === 'assigned'
          ? '<button type="button" class="btn btn-success btn-sm" data-action="complete">סמן כהושלמה</button>'
          : ''}
      </div>`;
  }

  return `
    <article class="item${highlightClass}" data-task-id="${task.id}">
      <div class="item-main">
        <div>
          <h2 class="item-title">${escapeHtml(task.title)}</h2>
          <p class="item-meta">${taskMetaText(task)}</p>
        </div>
        <span class="${status.className}">${status.label}</span>
      </div>
      ${body}
    </article>`;
}

// המתעניינים במשימה, ממוינים לפי ציון ההתאמה
function getApplicants(task) {
  const applicants = [];
  getInterestedUserIds(task.id).forEach(userId => {
    const user = getUserById(userId);
    if (user) applicants.push({ user: user, score: getApplicantScore(user, task) });
  });
  applicants.sort((a, b) => b.score - a.score);
  return applicants;
}

function buildApplicantHtml(applicant) {
  const user = applicant.user;
  let skills = 'עוד לא הגדיר/ה תחומים';
  if (user.prefs) skills = user.prefs.skills.map(id => getCategory(id).name).join(', ');

  return `
    <li class="applicant">
      ${avatarHtml(user, 'sm')}
      <div class="applicant-info">
        <strong>${escapeHtml(user.name)}</strong>
        <span>${skills}</span>
      </div>
      <span class="tag tag-blue">${applicant.score}%</span>
      <button type="button" class="btn btn-outline btn-sm" data-action="choose" data-user-id="${user.id}">בחר</button>
    </li>`;
}

function taskMetaText(task) {
  const category = getCategory(task.category);
  return `${category.icon} ${category.name} · ${formatDate(task.date)} · ${formatTimeRange(task.from, task.to)} · <strong>${formatPrice(task.reward)}</strong>`;
}

/* ---------- פעולות על משימה ---------- */

function handleNeedsListClick(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;

  const item = button.closest('.item');
  const task = getTaskById(item.dataset.taskId);
  const action = button.dataset.action;

  if (action === 'toggle') {
    // פתיחה/סגירה של רשימת המתעניינים
    const applicantsList = item.querySelector('.applicants');
    applicantsList.hidden = !applicantsList.hidden;
  }

  if (action === 'choose') {
    const helper = getUserById(button.dataset.userId);
    const ok = confirm(`לבחור ב${helper.name} למשימה "${task.title}"?\nאחרי הבחירה מספרי הטלפון שלכם ייחשפו זה לזה, והמשימה לא תהיה ניתנת לעריכה.`);
    if (!ok) return;
    updateTask(task.id, { status: 'assigned', assignedTo: helper.id });
    showToast(`בחרת ב${helper.name}! אפשר ליצור קשר בטלפון ${helper.phone}`);
    renderMyNeeds();
  }

  if (action === 'cancel') {
    if (!confirm(`לבטל את המשימה "${task.title}"?`)) return;
    updateTask(task.id, { status: 'cancelled' });
    showToast('המשימה בוטלה', 'info');
    renderMyNeeds();
  }

  if (action === 'complete') {
    updateTask(task.id, { status: 'done' });
    showToast('המשימה סומנה כהושלמה ✓');
    renderMyNeeds();
  }
}

/* =========================================================
   לשונית "משימות שהבעתי בהן עניין"
   ========================================================= */

function renderInterested() {
  const list = document.getElementById('interested-list');
  const db = getDb();

  const interestedIds = db.decisions
    .filter(d => d.userId === currentUser.id && d.decision === 'interested')
    .map(d => d.taskId);
  const tasks = db.tasks.filter(t => interestedIds.includes(t.id));

  document.getElementById('count-interested').textContent = tasks.length;

  if (tasks.length === 0) {
    list.innerHTML = `
      <div class="empty-list">
        <h2>עוד לא הבעת עניין באף משימה</h2>
        <p>בדף הבית מחכות לך משימות שמתאימות לך.</p>
        <a class="btn btn-primary" href="home.html">למשימות בשבילי</a>
      </div>`;
    return;
  }

  let html = '';
  tasks.forEach(task => { html += buildInterestedHtml(task); });
  list.innerHTML = html;
}

// הסטטוס מנקודת המבט של מי שהביע עניין
function getHelperStatus(task) {
  if (task.status === 'cancelled') return { label: 'בוטלה על ידי המפרסם', className: 'tag tag-red' };
  if (task.status === 'open') return { label: 'ממתין לבחירה', className: 'tag' };
  if (task.assignedTo !== currentUser.id) return { label: 'נבחר נותן שירות אחר', className: 'tag tag-gray' };
  if (task.status === 'done') return { label: 'הושלמה', className: 'tag tag-green' };
  return { label: 'נבחרת! 🎉', className: 'tag tag-green', chosen: true };
}

function buildInterestedHtml(task) {
  const status = getHelperStatus(task);
  const owner = getUserById(task.ownerId);

  // הטלפון של המפרסם נחשף רק אם נבחרתי
  let contact = '';
  if (status.chosen) {
    contact = `
      <div class="assigned-box chosen">
        ${avatarHtml(owner, 'sm')}
        <span>המפרסם/ת: <strong>${escapeHtml(owner.name)}</strong></span>
        <span>טלפון: <a href="tel:${owner.phone}" dir="ltr">${owner.phone}</a></span>
      </div>`;
  }

  return `
    <article class="item${status.chosen ? ' is-chosen' : ''}">
      <div class="item-main">
        <div>
          <h2 class="item-title">${escapeHtml(task.title)}</h2>
          <p class="item-meta">${taskMetaText(task)} · 📍 ${getArea(task.area).name}</p>
        </div>
        <span class="${status.className}">${status.label}</span>
      </div>
      ${contact}
    </article>`;
}
