/* =========================================================
   profile.js – פרופיל: תמונה, פרטים אישיים, סיסמה ויציאה
   ========================================================= */

const MAX_PHOTO_SIZE = 1024 * 1024; // 1MB
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

let currentUser = null;
let newPhoto = null; // תמונה שנבחרה ועוד לא נשמרה ('' = הסרת התמונה)

document.addEventListener('DOMContentLoaded', () => {
  currentUser = requireLogin();
  if (!currentUser) return;

  fillProfileForm();
  setupProfileForm();
  setupPhotoUpload();
  setupPasswordForm();
});

/* ---------- פרטים אישיים ---------- */

function fillProfileForm() {
  const form = document.getElementById('profile-form');
  form.name.value = currentUser.name;
  form.email.value = currentUser.email;
  form.phone.value = currentUser.phone;
  form.bio.value = currentUser.bio || '';
  newPhoto = null;
  showAvatar(currentUser.photo);
  updateBioCounter();
}

// אימייל: פורמט תקין, ולא שייך למשתמש אחר (מותר להשאיר את האימייל שלי)
function checkProfileEmail(value) {
  const error = validators.email(value);
  if (error) return error;
  const owner = findUserByEmail(value);
  if (owner && owner.id !== currentUser.id) return 'האימייל הזה כבר שייך למשתמש אחר';
  return '';
}

function setupProfileForm() {
  const form = document.getElementById('profile-form');

  attachLiveValidation(form.name, validators.fullName);
  attachLiveValidation(form.email, checkProfileEmail);
  attachLiveValidation(form.phone, validators.phone);
  form.bio.addEventListener('input', updateBioCounter);

  form.addEventListener('submit', event => {
    event.preventDefault();

    const nameOk = validateField(form.name, validators.fullName);
    const emailOk = validateField(form.email, checkProfileEmail);
    const phoneOk = validateField(form.phone, validators.phone);
    if (!nameOk || !emailOk || !phoneOk) return;

    const changes = {
      name: form.name.value.trim(),
      email: form.email.value.trim().toLowerCase(),
      phone: formatPhone(form.phone.value),
      bio: form.bio.value.trim()
    };
    if (newPhoto !== null) changes.photo = newPhoto;

    try {
      currentUser = updateUser(currentUser.id, changes);
    } catch (err) {
      showToast(err.message, 'error'); // למשל תמונה גדולה מדי לאחסון
      return;
    }

    fillProfileForm();
    document.querySelector('[data-user-first-name]').textContent = currentUser.name.split(' ')[0];
    showToast('הפרטים נשמרו בהצלחה ✓');
  });
}

function updateBioCounter() {
  document.getElementById('bio-count').textContent = document.getElementById('profile-bio').value.length;
}

/* ---------- תמונת פרופיל ---------- */

function showAvatar(photo) {
  const userForPreview = { name: currentUser.name, photo: photo };
  document.getElementById('avatar-preview').innerHTML = avatarHtml(userForPreview, 'lg');
  document.getElementById('remove-photo').hidden = !photo;
}

function setupPhotoUpload() {
  const input = document.getElementById('photo-input');
  const error = document.getElementById('photo-error');

  input.addEventListener('change', () => {
    const file = input.files[0];
    error.textContent = '';
    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      error.textContent = 'יש לבחור תמונה מסוג JPG, PNG או WEBP';
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      error.textContent = 'התמונה גדולה מדי. הגודל המקסימלי הוא 1MB';
      return;
    }

    // קריאת הקובץ כטקסט (Data URL) כדי להציג ולשמור אותו בלי שרת
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      newPhoto = reader.result;
      showAvatar(newPhoto);
      showToast('התמונה תישמר אחרי לחיצה על "שמירה"', 'info');
    });
    reader.readAsDataURL(file);
  });

  document.getElementById('remove-photo').addEventListener('click', () => {
    newPhoto = '';
    showAvatar('');
  });
}

/* ---------- שינוי סיסמה ---------- */

function setupPasswordForm() {
  const form = document.getElementById('password-form');

  const checkCurrent = value => {
    if (!value) return 'נא להזין את הסיסמה הנוכחית';
    return value === currentUser.password ? '' : 'הסיסמה הנוכחית שגויה';
  };
  const checkNew = value => {
    const error = validators.password(value);
    if (error) return error;
    return value === form.current.value ? 'הסיסמה החדשה זהה לסיסמה הנוכחית' : '';
  };
  const checkConfirm = value => (value === form.next.value ? '' : 'הסיסמאות אינן תואמות');

  form.addEventListener('submit', event => {
    event.preventDefault();

    const currentOk = validateField(form.current, checkCurrent);
    const newOk = validateField(form.next, checkNew);
    const confirmOk = validateField(form.confirm, checkConfirm);
    if (!currentOk || !newOk || !confirmOk) return;

    currentUser = updateUser(currentUser.id, { password: form.next.value });
    form.reset();
    showToast('הסיסמה עודכנה ✓');
  });
}
