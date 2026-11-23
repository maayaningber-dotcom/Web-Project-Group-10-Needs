/* =========================================================
   matching.js – השירות המרכזי: התאמה בין משימות לנותני שירות
   ---------------------------------------------------------
   באפיון החישוב הזה מתבצע בשרת. בחלק ב' הוא רץ בדפדפן על
   נתוני הדמה, ובחלק ג' נעביר אותו לצד השרת.
   ========================================================= */

const NEAR_DISTANCE_KM = 3; // עד המרחק הזה המשימה מסומנת "קרוב אליך"

// מרחק בק"מ בין שני אזורים (פיתגורס על הקואורדינטות שב-data.js)
function getDistanceKm(areaIdA, areaIdB) {
  const a = getArea(areaIdA);
  const b = getArea(areaIdB);
  const distance = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
  return Math.round(distance * 10) / 10; // ספרה אחת אחרי הנקודה
}

// האם המשימה ביום ובשעות שבהם המשתמש פנוי
function isAvailableFor(task, prefs) {
  const dayOk = prefs.days.includes(getDayOfWeek(task.date));
  // אפשר להשוות מחרוזות "HH:MM" כי הפורמט שלהן קבוע
  const hoursOk = task.from >= prefs.from && task.to <= prefs.to;
  return dayOk && hoursOk;
}

/* ---------- טווח מחיר מקובל ---------- */

/* מחשב את ממוצע התגמול במשימות דומות (אותה קטגוריה, ואם יש מספיק – אותה עיר),
   ומחזיר טווח של 20% מתחת ומעל הממוצע. אם אין מספיק משימות – טווח ברירת מחדל. */
function getPriceRange(categoryId, areaId) {
  const MIN_TASKS = 3;
  let similar = getDb().tasks.filter(t => t.category === categoryId && t.status !== 'cancelled');

  if (areaId) {
    const city = getArea(areaId).city;
    const sameCity = similar.filter(t => getArea(t.area).city === city);
    if (sameCity.length >= MIN_TASKS) similar = sameCity;
  }

  if (similar.length < MIN_TASKS) {
    const [min, max] = getCategory(categoryId).defaultRange;
    return { min, max, avg: (min + max) / 2, count: 0 };
  }

  let sum = 0;
  similar.forEach(t => { sum += Number(t.reward); });
  const avg = sum / similar.length;
  return {
    min: Math.round((avg * 0.8) / 10) * 10, // מעוגל לעשרות
    max: Math.round((avg * 1.2) / 10) * 10,
    avg,
    count: similar.length
  };
}

/* ---------- ציון התאמה ---------- */

/* ציון התאמה (50–99) למשימה לפי העדפות נותן השירות.
   כמו באפיון, הציון מבוסס על המרחק (עד 30 נקודות) ועל גובה התגמול (עד 19 נקודות).
   מחזיר גם את המרחק ואת הסיבות שמוצגות בכרטיס כתגיות. */
function calculateMatchScore(task, prefs) {
  const distance = getDistanceKm(prefs.area, task.area);

  // ככל שהמשימה קרובה יותר – ציון גבוה יותר (1 = באותו אזור, 0 = בקצה הרדיוס)
  let distanceScore = 1 - distance / prefs.radius;
  if (distanceScore < 0) distanceScore = 0;

  // תגמול ביחס לממוצע: חצי מהממוצע = 0, פי 1.5 מהממוצע ומעלה = 1
  const { avg } = getPriceRange(task.category, task.area);
  let rewardScore = task.reward / avg - 0.5;
  if (rewardScore < 0) rewardScore = 0;
  if (rewardScore > 1) rewardScore = 1;

  const score = Math.round(50 + distanceScore * 30 + rewardScore * 19);

  const reasons = [];
  if (distance <= NEAR_DISTANCE_KM) reasons.push('קרוב אליך');
  if (prefs.days && isAvailableFor(task, prefs)) reasons.push('פנוי בשעות האלה');
  if (task.reward > avg) reasons.push('תגמול מעל הממוצע');

  return { score, distance, reasons };
}

/* ---------- הפיד של דף הבית ---------- */

/* מחזיר את המשימות שמתאימות למשתמש, ממוינות מהמתאימה ביותר.
   נשארות רק משימות: פתוחות, עתידיות, שאינן של המשתמש, שהוא עוד לא החליט עליהן,
   בתחומים שבחר, בזמן שבו הוא פנוי ובתוך הרדיוס. */
function getMatchingTasks(userId, prefs) {
  const db = getDb();
  const today = toISODate(new Date());

  // המשימות שהמשתמש כבר סימן עליהן "מעוניין" או "דלג"
  const decidedTaskIds = db.decisions
    .filter(d => d.userId === userId)
    .map(d => d.taskId);

  const matching = db.tasks.filter(task =>
    task.status === 'open' &&
    task.ownerId !== userId &&
    !decidedTaskIds.includes(task.id) &&
    task.date >= today &&
    prefs.skills.includes(task.category) &&
    isAvailableFor(task, prefs) &&
    getDistanceKm(prefs.area, task.area) <= prefs.radius
  );

  // לכל משימה מוסיפים ציון, ואז ממיינים מהגבוה לנמוך
  const withScores = matching.map(task => {
    const result = calculateMatchScore(task, prefs);
    return { task, score: result.score, distance: result.distance, reasons: result.reasons };
  });
  withScores.sort((a, b) => b.score - a.score);
  return withScores;
}

/* ציון ההתאמה של מתעניין למשימה – מוצג למפרסם ב"האזור שלי".
   אם למתעניין אין העדפות שמורות, משתמשים ברדיוס 10 ק"מ מאזור המשימה. */
function getApplicantScore(applicant, task) {
  const prefs = applicant.prefs || { area: task.area, radius: 10, days: null };
  return calculateMatchScore(task, prefs).score;
}
