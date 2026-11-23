/* =========================================================
   common.js – פונקציות משותפות לכל העמודים
   התחברות, הודעות למשתמש, ולידציות, עיצוב טקסטים וחלון אישור
   ========================================================= */

/* ---------- התחברות (session) ---------- */

function getCurrentUser() {
  const userId = localStorage.getItem(SESSION_KEY);
  return userId ? getUserById(userId) : null;
}

function startSession(userId) {
  localStorage.setItem(SESSION_KEY, userId);
}

function logout() {
  localStorage.removeItem(SESSION_KEY);
  window.location.href = 'index.html';
}

// בעמודים שדורשים התחברות: אם אין משתמש מחובר – מעבר לדף ההתחברות
// (אחרי ההתחברות המשתמש מגיע לדף הבית, כמו באפיון)
function requireLogin() {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'index.html';
    return null;
  }
  // מציג את השם הפרטי של המשתמש בכותרת העליונה
  document.querySelectorAll('[data-user-first-name]').forEach(el => {
    el.textContent = user.name.split(' ')[0];
  });
  return user;
}

/* ---------- הודעת טוסט (משוב קצר בתחתית המסך) ---------- */

let toastTimer = null;

function showToast(message, type = 'success') {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.dataset.type = type; // success | error | info
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3200);
}

/* ---------- הודעות שגיאה ליד שדות בטופס ---------- */
// כל שדה עטוף ב-<div class="field"> שבתוכו <p class="field-error">

function setFieldError(input, message) {
  const field = input.closest('.field');
  const errorEl = field && field.querySelector('.field-error');
  input.setAttribute('aria-invalid', 'true');
  if (field) field.classList.add('has-error');
  if (errorEl) errorEl.textContent = message;
}

function clearFieldError(input) {
  const field = input.closest('.field');
  const errorEl = field && field.querySelector('.field-error');
  input.removeAttribute('aria-invalid');
  if (field) field.classList.remove('has-error');
  if (errorEl) errorEl.textContent = '';
}

// מריץ את פונקציית הבדיקה של השדה, מציג/מנקה שגיאה ומחזיר האם תקין
function validateField(input, validator) {
  const message = validator(input.value, input);
  if (message) setFieldError(input, message);
  else clearFieldError(input);
  return !message;
}

// מחבר בדיקה לשדה: בעת יציאה מהשדה, ותיקון "חי" אחרי שכבר הוצגה שגיאה
function attachLiveValidation(input, validator) {
  input.addEventListener('blur', () => validateField(input, validator));
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') validateField(input, validator);
  });
}

/* ---------- פונקציות ולידציה ----------
   כל פונקציה מחזירה מחרוזת עם הודעת שגיאה, או מחרוזת ריקה אם הערך תקין */

const validators = {
  fullName(value) {
    const v = value.trim();
    if (!v) return 'נא להזין שם מלא';
    if (!/^[A-Za-z֐-׿'\-]+(\s+[A-Za-z֐-׿'\-]+)+$/.test(v))
      return 'נא להזין שם פרטי ושם משפחה, באותיות בלבד';
    if (v.length > 40) return 'השם ארוך מדי (עד 40 תווים)';
    return '';
  },

  email(value) {
    const v = value.trim();
    if (!v) return 'נא להזין אימייל';
    if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v)) return 'כתובת האימייל אינה תקינה (לדוגמה: name@gmail.com)';
    return '';
  },

  // טלפון נייד ישראלי: 05X ואחריו 7 ספרות, עם או בלי מקף
  phone(value) {
    const digits = value.replace(/[\s-]/g, '');
    if (!digits) return 'נא להזין מספר טלפון';
    if (!/^05\d{8}$/.test(digits)) return 'מספר נייד צריך להתחיל ב-05 ולהכיל 10 ספרות';
    return '';
  },

  password(value) {
    if (!value) return 'נא להזין סיסמה';
    if (value.length < 8) return 'הסיסמה צריכה להכיל לפחות 8 תווים';
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'הסיסמה צריכה להכיל גם אותיות באנגלית וגם ספרות';
    return '';
  }
};

// מאחד פורמט טלפון לתצוגה: 0501234567 → 050-1234567
function formatPhone(value) {
  const digits = value.replace(/\D/g, '');
  return digits.length === 10 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : value;
}

/* ---------- עיצוב נתונים לתצוגה ---------- */

function getCategory(id) {
  return CATEGORIES.find(c => c.id === id) || { id, name: id, icon: '•' };
}

function getArea(id) {
  return AREAS.find(a => a.id === id) || { id, name: id, city: '', x: 0, y: 0 };
}

// "2026-11-27" → "יום שישי, 27.11"
function formatDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `יום ${DAY_NAMES[date.getDay()]}, ${d}.${m}`;
}

function getDayOfWeek(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

// "10:00–13:00" כיחידה אחת שלא נשברת בין שורות ולא מתהפכת בעברית
function formatTimeRange(from, to) {
  return `<bdi class="nowrap" dir="ltr">${from}–${to}</bdi>`;
}

function formatPrice(amount) {
  return `${Number(amount).toLocaleString('he-IL')} ₪`;
}

function getDurationLabel(value) {
  const item = DURATIONS.find(d => d.value === Number(value));
  return item ? item.label : `${value} שעות`;
}

// מונע הזרקת HTML כשמציגים טקסט שהמשתמש הקליד בתוך innerHTML
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// ממלא רשימה נפתחת (select) מתוך מערך של {id, name}
function populateSelect(select, items, placeholder) {
  select.innerHTML = '';
  if (placeholder) {
    const option = new Option(placeholder, '');
    option.disabled = true;
    option.selected = true;
    select.appendChild(option);
  }
  items.forEach(item => select.appendChild(new Option(item.name, item.id)));
}

// אווטאר: תמונת הפרופיל אם קיימת, אחרת האות הראשונה של השם
function avatarHtml(user, size = 'md') {
  if (user.photo) {
    return `<img class="avatar avatar-${size}" src="${user.photo}" alt="">`;
  }
  return `<span class="avatar avatar-${size}" aria-hidden="true">${escapeHtml(user.name.charAt(0))}</span>`;
}

/* ---------- כפתור יציאה בתפריט (קיים בכל העמודים הפנימיים) ---------- */

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-action="logout"]').forEach(btn => {
    btn.addEventListener('click', logout);
  });
});
