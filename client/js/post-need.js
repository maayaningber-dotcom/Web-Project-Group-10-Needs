/* =========================================================
   post-need.js – פרסום צורך (וגם עריכה של צורך קיים)
   ========================================================= */

const MAX_DAYS_AHEAD = 60;      // אפשר לפרסם משימה עד חודשיים קדימה
const LOW_REWARD_FACTOR = 0.8;  // מתחת ל-80% מתחתית הטווח – מציגים אזהרה רכה

let currentUser = null;
let editingTask = null; // במצב עריכה – המשימה שעורכים

document.addEventListener('DOMContentLoaded', () => {
  currentUser = requireLogin();
  if (!currentUser) return;

  const form = document.getElementById('need-form');
  populateSelect(form.category, CATEGORIES.map(c => ({ id: c.id, name: `${c.icon} ${c.name}` })), 'בחרו קטגוריה');
  populateSelect(form.area, AREAS, 'בחרו אזור');
  populateSelect(form.duration, DURATIONS.map(d => ({ id: d.value, name: d.label })), 'בחרו משך');

  // לא מאפשרים לבחור בלוח השנה תאריך שעבר או רחוק מדי
  form.date.min = toISODate(new Date());
  form.date.max = toISODate(addDays(new Date(), MAX_DAYS_AHEAD));

  // ברירת מחדל: האזור מתוך העדפות המשתמש, אם הגדיר
  if (currentUser.prefs) form.area.value = currentUser.prefs.area;

  loadTaskForEditing(form);
  setupValidation(form);
  setupDynamicUi(form);
  form.addEventListener('submit', handleSubmit);
});

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/* ---------- מצב עריכה (post-need.html?edit=ID) ---------- */

function loadTaskForEditing(form) {
  const editId = new URLSearchParams(window.location.search).get('edit');
  if (!editId) return;

  const task = getTaskById(editId);
  // אפשר לערוך רק משימה שלי שעדיין פתוחה (לפי האפיון)
  if (!task || task.ownerId !== currentUser.id || task.status !== 'open') {
    showToast('לא ניתן לערוך את המשימה הזו', 'error');
    setTimeout(() => { window.location.href = 'my-area.html'; }, 1200);
    return;
  }

  editingTask = task;
  document.getElementById('page-title').textContent = 'עריכת צורך';
  document.getElementById('page-subtitle').textContent = 'אחרי השמירה המשימה המעודכנת תוצג למתעניינים חדשים.';
  document.getElementById('submit-btn').textContent = 'שמירת שינויים';
  document.getElementById('cancel-edit').hidden = false;
  document.title = 'Needs – עריכת צורך';

  ['title', 'category', 'area', 'description', 'date', 'from', 'to', 'duration', 'reward'].forEach(name => {
    form[name].value = task[name];
  });
}

/* ---------- בדיקות תקינות לכל שדה ---------- */

function getFieldValidators(form) {
  return {
    title: value => {
      const v = value.trim();
      if (!v) return 'נא להזין כותרת';
      if (v.length < 4) return 'הכותרת קצרה מדי – לפחות 4 תווים';
      if (!/[A-Za-z֐-׿]/.test(v)) return 'הכותרת צריכה לכלול מילים, לא רק מספרים או סימנים';
      return '';
    },
    category: value => (value ? '' : 'נא לבחור קטגוריה'),
    area: value => (value ? '' : 'נא לבחור אזור'),
    description: value => {
      const length = value.trim().length;
      if (!length) return 'נא לתאר מה צריך לעשות';
      if (length < 15) return `התיאור קצר מדי – לפחות 15 תווים (כרגע ${length})`;
      return '';
    },
    date: value => {
      if (!value) return 'נא לבחור תאריך';
      const today = toISODate(new Date());
      if (value < today) return 'התאריך כבר עבר';
      if (value > form.date.max) return `אפשר לפרסם משימה עד ${MAX_DAYS_AHEAD} יום קדימה`;
      return '';
    },
    // שדה השעות בודק את שני הקלטים יחד
    from: () => {
      const from = form.from.value;
      const to = form.to.value;
      if (!from || !to) return 'נא למלא שעת התחלה ושעת סיום';
      if (from >= to) return 'שעת הסיום צריכה להיות אחרי שעת ההתחלה';
      return '';
    },
    duration: value => {
      if (!value) return 'נא לבחור משך משוער';
      // בדיקת היגיון: המשך לא יכול להיות ארוך מחלון הזמן שהוגדר
      const windowHours = timeToMinutes(form.to.value) - timeToMinutes(form.from.value);
      if (form.from.value && form.to.value && Number(value) * 60 > windowHours + 30)
        return 'המשך המשוער ארוך מטווח השעות שבחרת';
      return '';
    },
    reward: value => {
      const v = value.trim();
      if (!v) return 'נא להזין תגמול';
      if (!/^\d+$/.test(v)) return 'התגמול צריך להיות מספר שלם בשקלים, בלי סימנים';
      const amount = Number(v);
      if (amount < 20) return 'התגמול המינימלי הוא 20 ₪';
      if (amount > 5000) return 'התגמול המקסימלי הוא 5,000 ₪';
      return '';
    }
  };
}

function timeToMinutes(time) {
  if (!time) return 0;
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function setupValidation(form) {
  const rules = getFieldValidators(form);
  Object.entries(rules).forEach(([name, rule]) => attachLiveValidation(form[name], rule));
  // שינוי בשעת הסיום בודק מחדש את שדה השעות
  form.to.addEventListener('change', () => validateField(form.from, rules.from));
}

/* ---------- ממשק דינמי: מונה תווים וטווח מחיר ---------- */

function setupDynamicUi(form) {
  const counter = document.getElementById('desc-count');
  const updateCounter = () => {
    const length = form.description.value.length;
    counter.textContent = length;
    counter.parentElement.classList.toggle('is-near-limit', length > 450);
  };
  form.description.addEventListener('input', updateCounter);
  updateCounter();

  // טווח המחיר מתעדכן כשמשנים קטגוריה או אזור, והסמן זז כשמקלידים תגמול
  form.category.addEventListener('change', () => updatePricePanel(form));
  form.area.addEventListener('change', () => updatePricePanel(form));
  form.reward.addEventListener('input', () => updatePricePanel(form));
  updatePricePanel(form);
}

function updatePricePanel(form) {
  const content = document.getElementById('price-content');
  const warning = document.getElementById('reward-warning');
  const categoryId = form.category.value;
  const areaId = form.area.value;

  if (!categoryId) {
    content.innerHTML = '<p class="price-placeholder">בחרו קטגוריה ואזור כדי לראות כמה משלמים בדרך כלל על משימות דומות.</p>';
    warning.hidden = true;
    return;
  }

  const range = getPriceRange(categoryId, areaId);
  const category = getCategory(categoryId);
  const areaName = areaId ? getArea(areaId).city : '';
  const basis = range.count > 0
    ? `מבוסס על ${range.count} משימות דומות`
    : 'הערכה כללית – עדיין אין מספיק משימות דומות';

  content.innerHTML = `
    <p class="price-context">${category.name} ${areaName ? '· ' + areaName : ''}</p>
    <p class="price-range">${range.min}–${range.max} ₪</p>
    <p class="price-basis">${basis}</p>`;

  // אזהרה רכה אם התגמול נמוך משמעותית מהטווח – לא מונעת פרסום
  const reward = Number(form.reward.value);
  const isLow = reward > 0 && reward < range.min * LOW_REWARD_FACTOR;
  warning.hidden = !isLow;
  warning.textContent = `התגמול נמוך משמעותית מהמקובל (${range.min}–${range.max} ₪). ייתכן שפחות אנשים יתעניינו.`;
}

/* ---------- שליחת הטופס ---------- */

function handleSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const rules = getFieldValidators(form);

  // בודקים את כל השדות ומציגים את כל השגיאות, ואז עוברים לשדה השגוי הראשון
  let firstInvalid = null;
  Object.entries(rules).forEach(([name, rule]) => {
    if (!validateField(form[name], rule) && !firstInvalid) firstInvalid = form[name];
  });
  if (firstInvalid) {
    firstInvalid.focus();
    showToast('יש לתקן את השדות המסומנים באדום', 'error');
    return;
  }

  const data = {
    title: form.title.value.trim(),
    category: form.category.value,
    area: form.area.value,
    description: form.description.value.trim(),
    date: form.date.value,
    from: form.from.value,
    to: form.to.value,
    duration: Number(form.duration.value),
    reward: Number(form.reward.value)
  };

  let taskId;
  if (editingTask) {
    updateTask(editingTask.id, data);
    taskId = editingTask.id;
    showToast('השינויים נשמרו ✓');
  } else {
    taskId = createTask(currentUser.id, data).id;
    showToast('הצורך פורסם! מעבירים אותך לאזור שלך…');
  }

  document.getElementById('submit-btn').disabled = true; // מונע שליחה כפולה
  setTimeout(() => {
    window.location.href = `my-area.html?highlight=${encodeURIComponent(taskId)}`;
  }, 1100);
}
