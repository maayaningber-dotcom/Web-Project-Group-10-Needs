/* =========================================================
   data.js – נתוני דמה ו"שרת מדומה"
   ---------------------------------------------------------
   בחלק ב' אין צד שרת, ולכן כל הנתונים נשמרים ב-localStorage
   של הדפדפן. הפונקציות בקובץ הזה ממלאות את התפקיד שהשרת
   ובסיס הנתונים ימלאו בחלק ג' (שליפה, שמירה ועדכון).
   ========================================================= */

const STORAGE_KEY = 'needs-db-v1';
const SESSION_KEY = 'needs-session';

/* ---------- רשימות קבועות ---------- */

// אזורים: x / y הם קואורדינטות בק"מ על רשת מדומה, לחישוב מרחק בין אזורים
const AREAS = [
  { id: 'bs-a',    name: "באר שבע – שכונה א'",   city: 'באר שבע', x: 3.0, y: 4.0 },
  { id: 'bs-b',    name: "באר שבע – שכונה ב'",   city: 'באר שבע', x: 2.0, y: 3.0 },
  { id: 'bs-g',    name: "באר שבע – שכונה ג'",   city: 'באר שבע', x: 4.0, y: 2.5 },
  { id: 'bs-d',    name: "באר שבע – שכונה ד'",   city: 'באר שבע', x: 5.0, y: 5.5 },
  { id: 'bs-h',    name: "באר שבע – שכונה ה'",   city: 'באר שבע', x: 1.5, y: 5.0 },
  { id: 'bs-v',    name: "באר שבע – שכונה ו'",   city: 'באר שבע', x: 2.5, y: 6.5 },
  { id: 'bs-t',    name: "באר שבע – שכונה ט'",   city: 'באר שבע', x: 0.5, y: 3.5 },
  { id: 'bs-old',  name: 'באר שבע – העיר העתיקה', city: 'באר שבע', x: 3.0, y: 1.5 },
  { id: 'bs-ramot', name: 'באר שבע – רמות',       city: 'באר שבע', x: 7.5, y: 3.5 },
  { id: 'bs-nz',   name: 'באר שבע – נווה זאב',    city: 'באר שבע', x: 0.0, y: 6.0 },
  { id: 'omer',    name: 'עומר',                  city: 'עומר',    x: 10.5, y: 4.0 },
  { id: 'lehavim', name: 'להבים',                 city: 'להבים',   x: 1.0, y: 15.0 }
];

// קטגוריות: defaultRange משמש כטווח מחיר כשאין מספיק משימות דומות
const CATEGORIES = [
  { id: 'assembly', name: 'הרכבת רהיטים',    icon: '🔧', defaultRange: [120, 250] },
  { id: 'moving',   name: 'הובלות קטנות',    icon: '📦', defaultRange: [150, 350] },
  { id: 'mounting', name: 'תלייה והתקנה',    icon: '🔩', defaultRange: [80, 200] },
  { id: 'tech',     name: 'עזרה טכנולוגית',  icon: '💻', defaultRange: [60, 150] },
  { id: 'garden',   name: 'גינון',           icon: '🌿', defaultRange: [100, 250] },
  { id: 'cleaning', name: 'ניקיון וסידור',   icon: '🧹', defaultRange: [100, 220] }
];

const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

const DURATIONS = [
  { value: 1, label: 'עד שעה' },
  { value: 2, label: 'כ-2 שעות' },
  { value: 3, label: 'כ-3 שעות' },
  { value: 4, label: 'כ-4 שעות' },
  { value: 6, label: 'חצי יום' },
  { value: 8, label: 'יום שלם' }
];

/* ---------- עזרי תאריכים לבניית נתוני הדמה ---------- */

// תאריך בפורמט YYYY-MM-DD לפי שעון מקומי
function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// היום הקרוב (החל ממחר) שנופל ביום בשבוע dayOfWeek (0 = ראשון)
function nextWeekday(dayOfWeek, extraWeeks = 0) {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  while (date.getDay() !== dayOfWeek) date.setDate(date.getDate() + 1);
  date.setDate(date.getDate() + extraWeeks * 7);
  return toISODate(date);
}

function daysAgo(n) {
  const date = new Date();
  date.setDate(date.getDate() - n);
  return toISODate(date);
}

/* ---------- נתוני הדמה ההתחלתיים ---------- */

function createSeedData() {
  const users = [
    { id: 'u1', name: 'יואב כהן',   email: 'yoav@needs.co.il',  phone: '050-1234567', password: 'Needs2026',
      bio: 'סטודנט להנדסה, טוב בהרכבות ובמחשבים.', photo: '',
      prefs: { area: 'bs-d', radius: 5, skills: ['assembly', 'tech'], days: [2, 4, 5], from: '08:00', to: '18:00' } },
    { id: 'u2', name: 'דנה לוי',    email: 'dana@needs.co.il',  phone: '052-7654321', password: 'Needs2026',
      bio: '', photo: '', prefs: null },
    { id: 'u3', name: 'נועה ברק',   email: 'noa@needs.co.il',   phone: '054-3322110', password: 'Needs2026',
      bio: 'אוהבת סדר וארגון.', photo: '',
      prefs: { area: 'bs-b', radius: 6, skills: ['assembly', 'moving', 'cleaning'], days: [0, 1, 3, 5], from: '09:00', to: '20:00' } },
    { id: 'u4', name: 'עומר שטרן',  email: 'omer@needs.co.il',  phone: '053-9988776', password: 'Needs2026',
      bio: 'יש לי רכב מסחרי קטן.', photo: '',
      prefs: { area: 'bs-ramot', radius: 10, skills: ['moving', 'assembly', 'mounting'], days: [0, 1, 2, 3, 4, 5], from: '07:00', to: '19:00' } },
    { id: 'u5', name: 'מיכל אברהם', email: 'michal@needs.co.il', phone: '050-5566778', password: 'Needs2026',
      bio: '', photo: '', prefs: null },
    { id: 'u6', name: 'איתי גולן',  email: 'itai@needs.co.il',  phone: '058-4433221', password: 'Needs2026',
      bio: 'גנן חובב.', photo: '',
      prefs: { area: 'bs-old', radius: 4, skills: ['garden', 'moving'], days: [1, 3, 5], from: '07:00', to: '13:00' } }
  ];

  // פונקציית עזר קצרה ליצירת משימה
  const task = (id, ownerId, title, category, area, date, from, to, duration, reward, description, extra = {}) => ({
    id, ownerId, title, category, area, date, from, to, duration, reward, description,
    status: 'open', assignedTo: null, createdAt: Date.now() - Math.floor(Math.random() * 5e8), ...extra
  });

  const tasks = [
    // משימות פתוחות של משתמשים אחרים – מופיעות בפיד של יואב (אם מתאימות לו)
    task('t1', 'u2', 'הרכבת ארון 3 דלתות', 'assembly', 'bs-b', nextWeekday(5), '10:00', '14:00', 3, 200,
      'ארון איקאה חדש בקרטונים, ההוראות אצלי. צריך מברגה – אם יש לך, מעולה.'),
    task('t2', 'u3', 'הגדרת ראוטר ומדפסת אלחוטית', 'tech', 'bs-v', nextWeekday(2), '16:00', '18:00', 2, 120,
      'עברתי דירה וצריך לחבר ראוטר חדש, להגדיר רשת ולחבר מדפסת HP למחשב ולטלפונים.'),
    task('t3', 'u4', 'הרכבת מיטת קומותיים', 'assembly', 'bs-ramot', nextWeekday(4), '09:00', '12:00', 3, 180,
      'מיטת קומותיים מעץ לחדר ילדים. כל החלקים והברגים קיימים.'),
    task('t4', 'u2', 'התקנת אפליקציות בטלפון לסבתא', 'tech', 'bs-d', nextWeekday(4), '11:00', '12:00', 1, 80,
      'להתקין וואטסאפ, זום ואפליקציית קופת חולים, ולהסביר לה בסבלנות איך משתמשים.'),
    task('t5', 'u5', 'הרכבת שולחן כתיבה', 'assembly', 'omer', nextWeekday(5), '09:00', '11:00', 2, 150,
      'שולחן כתיבה עם מגירות. הבית בעומר, יש חניה.'),
    task('t6', 'u6', 'הרכבת כוורת ומדפים', 'assembly', 'bs-t', nextWeekday(2), '13:00', '16:00', 3, 150,
      'כוורת 4x4 ועוד שני מדפים קטנים. אפשר לעבוד בשקט, אני בעבודה.'),
    task('t7', 'u3', 'הסבר ושחזור גיבוי מחשב נייד', 'tech', 'bs-a', nextWeekday(2, 1), '10:00', '12:00', 2, 140,
      'המחשב איטי מאוד. רוצה לגבות קבצים, לאפס אותו ולהחזיר את הקבצים.'),
    task('t8', 'u5', 'שיעור עזרה באקסל', 'tech', 'bs-h', nextWeekday(0), '18:00', '19:30', 2, 100,
      'צריכה עזרה בבניית טבלת תקציב ביתי עם נוסחאות.'),
    task('t9', 'u6', 'הובלת מקרר קטן', 'moving', 'bs-old', nextWeekday(1), '08:00', '10:00', 2, 250,
      'מקרר קטן מקומה 2 (יש מעלית) לדירה ברמות. צריך רכב מתאים.'),
    task('t10', 'u2', 'תליית 3 מדפים וטלוויזיה', 'mounting', 'bs-d', nextWeekday(5, 1), '12:00', '15:00', 3, 220,
      'קיר בטון. המדפים והמתקן לטלוויזיה כבר אצלי.'),
    task('t11', 'u4', 'גיזום גדר חיה בחצר', 'garden', 'bs-g', nextWeekday(3), '07:00', '10:00', 3, 180,
      'גדר חיה באורך 10 מטר. יש מזמרה ושקיות.'),
    task('t12', 'u5', 'סידור ומיון מחסן', 'cleaning', 'bs-a', nextWeekday(1), '09:00', '13:00', 4, 200,
      'מחסן קטן עם הרבה קרטונים. צריך עזרה במיון ובהורדה לפח.'),

    // משימות של יואב עצמו – מופיעות אצלו ב"הצרכים שלי"
    task('t20', 'u1', 'הובלת ספה לדירה חדשה', 'moving', 'bs-d', nextWeekday(0, 1), '10:00', '13:00', 3, 300,
      'ספה תלת-מושבית משכונה ד\' לשכונה ו\'. צריך שני אנשים ורכב מתאים.'),
    task('t21', 'u1', 'תליית טלוויזיה על הקיר', 'mounting', 'bs-d', nextWeekday(3), '17:00', '19:00', 2, 150,
      'טלוויזיה 55 אינץ\', המתקן כבר נקנה.', { status: 'assigned', assignedTo: 'u4' }),

    // משימות שיואב כבר הביע בהן עניין – מופיעות אצלו ב"משימות שהבעתי בהן עניין"
    task('t30', 'u2', 'הרכבת שידת מגירות', 'assembly', 'bs-b', nextWeekday(5), '15:00', '17:00', 2, 160,
      'שידה עם 6 מגירות.', { status: 'assigned', assignedTo: 'u1' }),
    task('t31', 'u5', 'התקנת מצלמת אבטחה ביתית', 'tech', 'bs-a', nextWeekday(2), '10:00', '12:00', 2, 130,
      'מצלמת WiFi שצריך לחבר לאפליקציה.', { status: 'assigned', assignedTo: 'u3' }),
    task('t32', 'u6', 'הרכבת מזנון לסלון', 'assembly', 'bs-g', nextWeekday(4, 1), '09:00', '12:00', 3, 190,
      'מזנון ארוך עם דלתות זכוכית.')
  ];

  // משימות שהושלמו בעבר – לא מוצגות בפיד, אבל משמשות לחישוב "טווח מחיר מקובל"
  const history = [
    ['assembly', 'bs-a', 180], ['assembly', 'bs-g', 220], ['assembly', 'bs-h', 150], ['assembly', 'bs-v', 240],
    ['assembly', 'bs-ramot', 200], ['assembly', 'omer', 260], ['moving', 'bs-b', 300], ['moving', 'bs-d', 250],
    ['moving', 'bs-t', 350], ['mounting', 'bs-a', 120], ['mounting', 'bs-v', 160], ['mounting', 'bs-ramot', 180],
    ['tech', 'bs-d', 90], ['tech', 'bs-b', 110], ['tech', 'bs-old', 70], ['tech', 'bs-ramot', 130],
    ['garden', 'bs-h', 200], ['garden', 'omer', 180], ['cleaning', 'bs-g', 150], ['cleaning', 'bs-nz', 180]
  ];
  history.forEach(([category, area, reward], i) => {
    const date = daysAgo(10 + i);
    tasks.push(task(`h${i + 1}`, 'u2', 'משימה שהושלמה', category, area, date, '10:00', '12:00', 2, reward, '',
      { status: 'done', assignedTo: 'u3' }));
  });

  // החלטות "מעוניין" / "דלג"
  const decisions = [
    // מתעניינים במשימה של יואב (t20)
    { userId: 'u3', taskId: 't20', decision: 'interested' },
    { userId: 'u4', taskId: 't20', decision: 'interested' },
    { userId: 'u6', taskId: 't20', decision: 'interested' },
    { userId: 'u4', taskId: 't21', decision: 'interested' },
    // ההחלטות של יואב עצמו
    { userId: 'u1', taskId: 't30', decision: 'interested' },
    { userId: 'u1', taskId: 't31', decision: 'interested' },
    { userId: 'u1', taskId: 't32', decision: 'interested' },
    { userId: 'u3', taskId: 't30', decision: 'interested' },
    { userId: 'u3', taskId: 't31', decision: 'interested' }
  ];

  return { users, tasks, decisions };
}

/* ---------- שכבת הגישה לנתונים ("השרת המדומה") ---------- */

function getDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.warn('לא ניתן לקרוא את הנתונים השמורים, טוען נתוני דמה מחדש', err);
  }
  const seed = createSeedData();
  saveDb(seed);
  return seed;
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    // למשל כשנגמר המקום (תמונת פרופיל גדולה מדי)
    console.error('שמירת הנתונים נכשלה', err);
    throw new Error('השמירה נכשלה – ייתכן שהקובץ גדול מדי.');
  }
}

function generateId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* --- משתמשים --- */

function getUserById(id) {
  return getDb().users.find(u => u.id === id) || null;
}

function findUserByEmail(email) {
  const target = email.trim().toLowerCase();
  return getDb().users.find(u => u.email.toLowerCase() === target) || null;
}

function createUser({ name, email, phone, password }) {
  const db = getDb();
  const user = {
    id: generateId('u'), name, email: email.toLowerCase(), phone, password,
    bio: '', photo: '', prefs: null
  };
  db.users.push(user);
  saveDb(db);
  return user;
}

function updateUser(id, changes) {
  const db = getDb();
  const user = db.users.find(u => u.id === id);
  if (!user) return null;
  Object.assign(user, changes);
  saveDb(db);
  return user;
}

/* --- משימות --- */

function getTaskById(id) {
  return getDb().tasks.find(t => t.id === id) || null;
}

function createTask(ownerId, data) {
  const db = getDb();
  const newTask = { ...data, id: generateId('t'), ownerId, status: 'open', assignedTo: null, createdAt: Date.now() };
  db.tasks.push(newTask);
  saveDb(db);
  return newTask;
}

function updateTask(id, changes) {
  const db = getDb();
  const target = db.tasks.find(t => t.id === id);
  if (!target) return null;
  Object.assign(target, changes);
  saveDb(db);
  return target;
}

/* --- החלטות (סוויפ) --- */

function saveDecision(userId, taskId, decision) {
  const db = getDb();
  // אם כבר קיימת החלטה – מעדכנים אותה במקום להוסיף כפילות
  const existing = db.decisions.find(d => d.userId === userId && d.taskId === taskId);
  if (existing) existing.decision = decision;
  else db.decisions.push({ userId, taskId, decision });
  saveDb(db);
}

function getInterestedUserIds(taskId) {
  return getDb().decisions
    .filter(d => d.taskId === taskId && d.decision === 'interested')
    .map(d => d.userId);
}
