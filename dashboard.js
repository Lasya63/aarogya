/**
 * AAROGYA — Dashboard JS
 * Firebase Auth guard + Firestore profile read/write
 * Section navigation, upload zone wiring, sign-out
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

/* ─── DOM Refs ────────────────────────────────────────── */
const sidebar        = document.getElementById('sidebar');
const sidebarToggle  = document.getElementById('sidebar-toggle');
const mobileMenuBtn  = document.getElementById('mobile-menu-btn');
const navItems       = document.querySelectorAll('.nav-item');
const sections       = document.querySelectorAll('.section');
const topbarTitle    = document.getElementById('topbar-title');
const topbarGreeting = document.getElementById('topbar-greeting');
const userAvatar     = document.getElementById('user-avatar');
const signoutBtn     = document.getElementById('signout-btn');
const dashToast      = document.getElementById('dash-toast');

/* ─── Toast ───────────────────────────────────────────── */
let toastTimer = null;
function showToast(msg, type='info') {
  clearTimeout(toastTimer);
  dashToast.textContent = msg;
  dashToast.className = `dash-toast show ${type}`;
  toastTimer = setTimeout(() => dashToast.classList.remove('show'), 3500);
}

/* ─── SIDEBAR TOGGLE ──────────────────────────────────── */
sidebarToggle.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
mobileMenuBtn.addEventListener('click', () => sidebar.classList.toggle('mobile-open'));

// Close mobile sidebar on outside click
document.addEventListener('click', (e) => {
  if (sidebar.classList.contains('mobile-open') &&
      !sidebar.contains(e.target) &&
      e.target !== mobileMenuBtn) {
    sidebar.classList.remove('mobile-open');
  }
});

/* ─── SECTION NAVIGATION ──────────────────────────────── */
function switchSection(name) {
  navItems.forEach(n => n.classList.toggle('active', n.dataset.section === name));
  sections.forEach(s => s.classList.toggle('active', s.id === `section-${name}`));
  topbarTitle.textContent = name.charAt(0).toUpperCase() + name.slice(1);
  // Close mobile sidebar
  sidebar.classList.remove('mobile-open');
}

navItems.forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    switchSection(item.dataset.section);
  });
});

// Overview stat-cards → navigate to section
document.querySelectorAll('.stat-card[data-goto]').forEach(card => {
  card.addEventListener('click', () => switchSection(card.dataset.goto));
});

/* ─── AUTH GUARD + USER DATA ────────────────────────────  */
let currentUser = null;
let userProfile = {};

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    // Not logged in → back to login
    window.location.href = 'login.html';
    return;
  }
  currentUser = user;

  // Set topbar avatar/greeting
  const initial = (user.displayName || user.email || '?')[0].toUpperCase();
  userAvatar.textContent     = initial;
  topbarGreeting.textContent = `Hi, ${(user.displayName || user.email).split(' ')[0]}`;

  // Set welcome name in Overview
  document.getElementById('welcome-name').textContent =
    `Welcome, ${user.displayName || user.email.split('@')[0]}`;

  // Load Firestore profile
  await loadProfile(user.uid);
});

/* ─── LOAD PROFILE FROM FIRESTORE ─────────────────────── */
async function loadProfile(uid) {
  try {
    const doc = await db.collection('users').doc(uid).get();
    if (doc.exists) {
      userProfile = doc.data();
      populateProfile(userProfile);
    } else {
      // Profile doc missing — create it
      const newProfile = {
        uid,
        name:      currentUser.displayName || '',
        email:     currentUser.email,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        phone:'', dob:'', gender:'', photoURL:'',
        skinScans:0, eyeScans:0, oralScans:0,
      };
      await db.collection('users').doc(uid).set(newProfile);
      userProfile = newProfile;
      populateProfile(newProfile);
    }
  } catch (err) {
    console.error('Error loading profile:', err);
    showToast('Could not load profile data.', 'error');
  }
}

function populateProfile(data) {
  // Overview cards
  document.getElementById('skin-count').textContent  = data.skinScans  || 0;
  document.getElementById('eye-count').textContent   = data.eyeScans   || 0;
  document.getElementById('oral-count').textContent  = data.oralScans  || 0;
  document.getElementById('overview-profile-name').textContent = data.name || '—';

  // Profile section avatar card
  const initial = (data.name || data.email || '?')[0].toUpperCase();
  document.getElementById('profile-avatar-big').textContent = initial;
  document.getElementById('profile-name-big').textContent   = data.name  || 'No name set';
  document.getElementById('profile-email-big').textContent  = data.email || '';

  // Member since
  if (data.createdAt && data.createdAt.toDate) {
    const d = data.createdAt.toDate();
    document.getElementById('profile-member-since').textContent =
      `Member since ${d.toLocaleDateString('en-IN', { month:'long', year:'numeric' })}`;
  }

  // Form fields
  document.getElementById('pf-name').value   = data.name   || '';
  document.getElementById('pf-email').value  = data.email  || '';
  document.getElementById('pf-phone').value  = data.phone  || '';
  document.getElementById('pf-dob').value    = data.dob    || '';
  document.getElementById('pf-gender').value = data.gender || '';

  // Profile stats
  document.getElementById('ps-skin').textContent  = data.skinScans  || 0;
  document.getElementById('ps-eye').textContent   = data.eyeScans   || 0;
  document.getElementById('ps-oral').textContent  = data.oralScans  || 0;

  // Topbar
  userAvatar.textContent     = initial;
  topbarGreeting.textContent = `Hi, ${(data.name || data.email || '').split(' ')[0]}`;
  document.getElementById('welcome-name').textContent = `Welcome, ${data.name || data.email.split('@')[0]}`;
}

/* ─── SAVE PROFILE ────────────────────────────────────── */
document.getElementById('profile-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const btn = document.getElementById('save-profile-btn');
  btn.disabled = true;
  btn.textContent = 'Saving…';

  const updates = {
    name:      document.getElementById('pf-name').value.trim(),
    phone:     document.getElementById('pf-phone').value.trim(),
    dob:       document.getElementById('pf-dob').value,
    gender:    document.getElementById('pf-gender').value,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    // Update Firestore
    await db.collection('users').doc(currentUser.uid).update(updates);
    // Update Firebase Auth display name
    await currentUser.updateProfile({ displayName: updates.name });

    // Refresh local
    userProfile = { ...userProfile, ...updates };
    populateProfile(userProfile);
    showToast('Profile saved successfully!', 'success');
  } catch (err) {
    console.error('Save error:', err);
    showToast('Could not save profile. Try again.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Changes';
  }
});

/* ─── SIGN OUT ────────────────────────────────────────── */
signoutBtn.addEventListener('click', async () => {
  try {
    await auth.signOut();
    window.location.href = 'landing.html';
  } catch (err) {
    showToast('Sign-out failed. Try again.', 'error');
  }
});

/* ─── UPLOAD ZONES (UI only — AI coming soon) ─────────── */
function wireUploadZone(zoneId, inputId) {
  const zone  = document.getElementById(zoneId);
  const input = document.getElementById(inputId);

  zone.addEventListener('click', () => input.click());

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.style.borderColor = 'var(--teal)';
    zone.style.background  = 'rgba(0,229,204,0.06)';
  });

  zone.addEventListener('dragleave', () => {
    zone.style.borderColor = '';
    zone.style.background  = '';
  });

  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.style.borderColor = '';
    zone.style.background  = '';
    const files = e.dataTransfer.files;
    if (files.length) handleUploadedFile(files[0], zoneId);
  });

  input.addEventListener('change', () => {
    if (input.files.length) handleUploadedFile(input.files[0], zoneId);
  });
}

function handleUploadedFile(file, zoneId) {
  if (!file.type.startsWith('image/')) {
    showToast('Please upload an image file.', 'error');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showToast('File too large. Max 10MB.', 'error');
    return;
  }
  // Show preview in zone
  const zone = document.getElementById(zoneId);
  const reader = new FileReader();
  reader.onload = (e) => {
    zone.innerHTML = `
      <img src="${e.target.result}" style="max-height:180px;border-radius:10px;object-fit:contain;" />
      <p style="margin-top:0.8rem;color:var(--teal);font-weight:600;">✓ ${file.name}</p>
      <span class="upload-hint">AI analysis available soon</span>
    `;
  };
  reader.readAsDataURL(file);
  showToast(`Image loaded. AI model coming soon!`, 'info');
}

wireUploadZone('skin-upload-zone', 'skin-file');
wireUploadZone('eye-upload-zone',  'eye-file');
wireUploadZone('oral-upload-zone', 'oral-file');
