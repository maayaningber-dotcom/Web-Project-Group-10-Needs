/* =========================================================
   login.js – דף נחיתה: מעבר בין לשוניות, התחברות והרשמה
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  // משתמש שכבר מחובר עובר ישר לדף הבית
  if (getCurrentUser()) {
    window.location.href = 'home.html';
    return;
  }
  setupTabs();
  setupLoginForm();
  setupRegisterForm();
});

/* ---------- לשוניות התחברות / הרשמה ---------- */

function setupTabs() {
  const loginTab = document.getElementById('tab-login');
  const registerTab = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  function showTab(name) {
    const isLogin = name === 'login';
    loginTab.setAttribute('aria-selected', String(isLogin));
    registerTab.setAttribute('aria-selected', String(!isLogin));
    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;
  }

  loginTab.addEventListener('click', () => showTab('login'));
  registerTab.addEventListener('click', () => showTab('register'));
  document.querySelectorAll('[data-switch-to]').forEach(btn => {
    btn.addEventListener('click', () => showTab(btn.dataset.switchTo));
  });
}

/* ---------- התחברות ---------- */

function setupLoginForm() {
  const form = document.getElementById('login-form');
  const email = document.getElementById('login-email');
  const password = document.getElementById('login-password');
  const formError = document.getElementById('login-error');
  const checkPassword = value => (value ? '' : 'נא להזין סיסמה');

  attachLiveValidation(email, validators.email);
  attachLiveValidation(password, checkPassword);

  // מילוי פרטי משתמש הדמו (נלקחים מנתוני הדמה ב-data.js)
  document.getElementById('fill-demo').addEventListener('click', () => {
    const demoUser = createSeedData().users[0];
    email.value = demoUser.email;
    password.value = demoUser.password;
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    formError.textContent = '';

    const emailOk = validateField(email, validators.email);
    const passwordOk = validateField(password, checkPassword);
    if (!emailOk || !passwordOk) return;

    const user = findUserByEmail(email.value);
    if (!user || user.password !== password.value) {
      formError.textContent = 'האימייל או הסיסמה שגויים. נסו שוב.';
      return;
    }

    startSession(user.id);
    window.location.href = 'home.html';
  });
}

/* ---------- הרשמה ---------- */

function setupRegisterForm() {
  const form = document.getElementById('register-form');
  const name = document.getElementById('reg-name');
  const email = document.getElementById('reg-email');
  const phone = document.getElementById('reg-phone');
  const password = document.getElementById('reg-password');

  // בנוסף לבדיקת הפורמט – בודקים שהאימייל עוד לא רשום
  const checkEmail = value => {
    const error = validators.email(value);
    if (error) return error;
    return findUserByEmail(value) ? 'האימייל הזה כבר רשום. אפשר להתחבר' : '';
  };

  attachLiveValidation(name, validators.fullName);
  attachLiveValidation(email, checkEmail);
  attachLiveValidation(phone, validators.phone);
  attachLiveValidation(password, validators.password);

  form.addEventListener('submit', event => {
    event.preventDefault();

    // בודקים את כל השדות כדי להציג את כל השגיאות יחד
    const nameOk = validateField(name, validators.fullName);
    const emailOk = validateField(email, checkEmail);
    const phoneOk = validateField(phone, validators.phone);
    const passwordOk = validateField(password, validators.password);
    if (!nameOk || !emailOk || !phoneOk || !passwordOk) return;

    const user = createUser({
      name: name.value.trim(),
      email: email.value.trim(),
      phone: formatPhone(phone.value),
      password: password.value
    });
    startSession(user.id);
    showToast('נרשמת בהצלחה! מעבירים אותך לדף הבית…');
    setTimeout(() => { window.location.href = 'home.html'; }, 1000);
  });
}
