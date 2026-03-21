/**
 * AAROGYA — Firebase Auth + Firestore Integration
 * login.js — handles sign-up, sign-in, Google auth, password reset
 */

/* ─── Firebase Config ─────────────────────────────────── */
const firebaseConfig = {
  apiKey:            "AIzaSyAWiD0IdloS31bXS9j8erG2k1nGn9qbc9Q",
  authDomain:        "aarogya-45341.firebaseapp.com",
  projectId:         "aarogya-45341",
  storageBucket:     "aarogya-45341.firebasestorage.app",
  messagingSenderId: "209885635296",
  appId:             "1:209885635296:web:24cd3be2577d1aa9aca685",
  measurementId:     "G-46199CJV8W"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db   = firebase.firestore();

/* ─── Utility: Toast ──────────────────────────────────── */
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg, type = 'info') {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.className = `toast toast-${type} show`;
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 4000);
}

function setLoading(btn, loading) {
  btn.disabled = loading;
  btn.dataset.og = btn.dataset.og || btn.textContent;
  btn.textContent = loading ? 'Please wait…' : btn.dataset.og;
}

/* ─── Panel Toggle ────────────────────────────────────── */
const signUpButton = document.getElementById('signUp');
const signInButton = document.getElementById('signIn');
const container    = document.getElementById('auth-container');

signUpButton.addEventListener('click', () => container.classList.add('right-panel-active'));
signInButton.addEventListener('click', () => container.classList.remove('right-panel-active'));

/* ─── SIGN UP ─────────────────────────────────────────── */
document.getElementById('signup-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name  = document.getElementById('su-name').value.trim();
  const email = document.getElementById('su-email').value.trim();
  const pwd   = document.getElementById('su-pwd').value;
  const btn   = document.getElementById('signup-btn');

  if (!name) { showToast('Please enter your full name.', 'error'); return; }
  if (pwd.length < 6) { showToast('Password must be at least 6 characters.', 'error'); return; }

  setLoading(btn, true);
  try {
    // 1. Create Firebase Auth user
    const cred = await auth.createUserWithEmailAndPassword(email, pwd);
    const uid  = cred.user.uid;

    // 2. Update display name in Auth
    await cred.user.updateProfile({ displayName: name });

    // 3. Save user profile to Firestore
    await db.collection('users').doc(uid).set({
      uid,
      name,
      email,
      createdAt:  firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt:  firebase.firestore.FieldValue.serverTimestamp(),
      photoURL:   '',
      phone:      '',
      dob:        '',
      gender:     '',
      skinScans:  0,
      eyeScans:   0,
      oralScans:  0,
    });

    showToast('Account created! Redirecting…', 'success');
    setTimeout(() => window.location.href = 'dashboard.html', 1200);
  } catch (err) {
    showToast(friendlyError(err.code), 'error');
    setLoading(btn, false);
  }
});

/* ─── SIGN IN ─────────────────────────────────────────── */
document.getElementById('signin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('si-email').value.trim();
  const pwd   = document.getElementById('si-pwd').value;
  const btn   = document.getElementById('signin-btn');

  setLoading(btn, true);
  try {
    await auth.signInWithEmailAndPassword(email, pwd);
    showToast('Welcome back! Redirecting…', 'success');
    setTimeout(() => window.location.href = 'dashboard.html', 1000);
  } catch (err) {
    showToast(friendlyError(err.code), 'error');
    setLoading(btn, false);
  }
});

/* ─── GOOGLE AUTH ─────────────────────────────────────── */
const googleProvider = new firebase.auth.GoogleAuthProvider();

async function googleAuth() {
  try {
    const result = await auth.signInWithPopup(googleProvider);
    const user   = result.user;
    const uid    = user.uid;

    // For new Google users, create their Firestore profile
    const docRef  = db.collection('users').doc(uid);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      await docRef.set({
        uid,
        name:       user.displayName || 'Aarogya User',
        email:      user.email,
        photoURL:   user.photoURL || '',
        createdAt:  firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt:  firebase.firestore.FieldValue.serverTimestamp(),
        phone:      '',
        dob:        '',
        gender:     '',
        skinScans:  0,
        eyeScans:   0,
        oralScans:  0,
      });
    }

    showToast('Signed in with Google! Redirecting…', 'success');
    setTimeout(() => window.location.href = 'dashboard.html', 1000);
  } catch (err) {
    showToast(friendlyError(err.code), 'error');
  }
}

document.getElementById('google-signin').addEventListener('click', (e) => { e.preventDefault(); googleAuth(); });
document.getElementById('google-signup').addEventListener('click', (e) => { e.preventDefault(); googleAuth(); });

/* ─── FORGOT PASSWORD ─────────────────────────────────── */
document.getElementById('forgot-link').addEventListener('click', async (e) => {
  e.preventDefault();
  const email = document.getElementById('si-email').value.trim();
  if (!email) { showToast('Enter your email above first.', 'error'); return; }
  try {
    await auth.sendPasswordResetEmail(email);
    showToast('Password reset email sent! Check your inbox.', 'success');
  } catch (err) {
    showToast(friendlyError(err.code), 'error');
  }
});

/* ─── AUTH STATE: redirect if already logged in ───────── */
auth.onAuthStateChanged((user) => {
  if (user) {
    window.location.href = 'dashboard.html';
  }
});

/* ─── Error Messages ──────────────────────────────────── */
function friendlyError(code) {
  const map = {
    'auth/email-already-in-use':    'That email is already registered. Please sign in.',
    'auth/invalid-email':           'Invalid email address.',
    'auth/weak-password':           'Password must be at least 6 characters.',
    'auth/user-not-found':          'No account found with this email.',
    'auth/wrong-password':          'Incorrect password. Try again.',
    'auth/too-many-requests':       'Too many attempts. Please try again later.',
    'auth/network-request-failed':  'Network error. Check your connection.',
    'auth/popup-closed-by-user':    'Sign-in popup was closed.',
    'auth/invalid-credential':      'Invalid email or password.',
  };
  return map[code] || 'Something went wrong. Please try again.';
}

/* ─── Background Particles ────────────────────────────── */
const particlesContainer = document.getElementById('particles');
for (let i = 0; i < 40; i++) {
  const p = document.createElement('div');
  p.style.cssText = `
    position:absolute;
    width:${Math.random()*4+2}px;
    height:${Math.random()*4+2}px;
    background:rgba(0,212,255,0.15);
    border-radius:50%;
    left:${Math.random()*100}vw;
    top:${Math.random()*100}vh;
  `;
  const dur = (Math.random()*20+10)*1000;
  const del = Math.random()*5*1000;
  p.animate([
    { transform:'translateY(0) scale(1)', opacity:0.2 },
    { transform:`translateY(-${Math.random()*200+100}px) translateX(${Math.random()*100-50}px) scale(1.5)`, opacity:0 }
  ], { duration:dur, delay:del, iterations:Infinity, easing:'linear' });
  particlesContainer.appendChild(p);
}
