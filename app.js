// Liahona app: capture, filing, explore/search, note detail, and the private
// cloud record. Notes live in localStorage first and are copied to Firestore
// (users/{uid}/impressions/{id}) when Brandon is signed in.
import {
  auth, db, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut,
  collection, doc, setDoc, deleteDoc, getDocs, query, orderBy, serverTimestamp, writeBatch,
} from "./firebase.js";
import {corpusToNotes} from "./corpus.mjs";
import {classify} from "./classify.mjs";

const ALLOWED = "brandonjeppson7@gmail.com";
const CLOUD_SYNC = 'Saved to your private cloud record';
const DEVICE_SYNC = 'Saved on this device';
const NOTES_KEY = 'liahona-notes-v1';
const DIRTY_KEY = 'liahona-dirty-v1';
// The old built-in sample entries (c1, c2, l1) are removed from any device that still holds them.
const SAMPLE_IDS = ['c1', 'c2', 'l1'];
const IMPORT_BATCH = 400; // Firestore allows 500 writes per batch.

let liveUser = null;
let activeFilter = 'all';
let notes = (JSON.parse(localStorage.getItem(NOTES_KEY) || 'null') || [])
  .filter(n => !n.sample && !SAMPLE_IDS.includes(n.id));
// Ids of notes changed locally but not yet confirmed in the cloud.
let dirty = new Set(JSON.parse(localStorage.getItem(DIRTY_KEY) || '[]'));

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const noteRef = id => doc(db, 'users', liveUser.uid, 'impressions', id);

function esc(s = '') {
  return s.replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'}[c]));
}

// ---------- Storage ----------

function saveDirty() {
  localStorage.setItem(DIRTY_KEY, JSON.stringify([...dirty]));
}

function persist(changed) {
  if (changed && !changed.sample) dirty.add(changed.id);
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  saveDirty();
  flush();
}

// Only changed notes are written, so a large record does not rewrite every document on each save.
function flush() {
  if (!liveUser) return;
  [...dirty].forEach(id => {
    const n = notes.find(x => x.id === id);
    if (!n) { dirty.delete(id); saveDirty(); return; }
    setDoc(noteRef(n.id), {...n, updatedAt: serverTimestamp()}, {merge: true})
      .then(() => { dirty.delete(id); saveDirty(); })
      .catch(() => {}); // Stays dirty; retried on the next save or when back online.
  });
}

// New captures first (newest saved first), then the corpus by entry number, newest first.
function order(list) {
  return [
    ...list.filter(n => !n.entryNumber),
    ...list.filter(n => n.entryNumber).sort((a, b) => b.entryNumber - a.entryNumber),
  ];
}

async function loadCloud() {
  const snap = await getDocs(query(collection(db, 'users', liveUser.uid, 'impressions'), orderBy('updatedAt', 'desc')))
    .catch(() => null);
  if (!snap || snap.empty) return;
  const cloud = snap.docs.filter(d => !SAMPLE_IDS.includes(d.id)).map(d => {
    const x = d.data();
    delete x.updatedAt;
    return x;
  });
  const samples = notes.filter(n => n.sample);
  const localOnly = notes.filter(n => !n.sample && !cloud.some(c => c.id === n.id));
  localOnly.forEach(n => dirty.add(n.id));
  saveDirty();
  notes = [...localOnly, ...order(cloud), ...samples];
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  renderRecent();
  renderChips();
  renderSearch();
}

// ---------- Rendering ----------

function card(n) {
  const tags = n.themes.map(t => `<span class="tag">${esc(t)}</span>`).join('')
    + (n.reference ? `<span class="tag">${esc(n.reference)}</span>` : '');
  return `<button class="note-card" data-note="${n.id}">`
    + `<div class="meta"><span>${esc(n.created)}</span><i class="dot"></i><span>${esc(n.status)}</span><i class="dot"></i><span>${esc(n.mode)}</span></div>`
    + `<p class="note-text">${esc(n.text)}</p>`
    + `<div class="tags">${tags}</div></button>`;
}

function bindCards() {
  $$('[data-note]').forEach(b => b.onclick = () => openDetail(b.dataset.note));
}

function renderRecent() {
  $('#recentList').innerHTML = notes.slice(0, 3).map(card).join('');
  bindCards();
}

function matchesFilter(n) {
  if (activeFilter === 'all') return true;
  if (activeFilter === 'legacy') return n.legacy;
  if (activeFilter === 'Finished impression') return n.status === activeFilter;
  return n.themes.includes(activeFilter);
}

function renderSearch() {
  const q = $('#searchInput').value.toLowerCase().trim();
  const out = notes.filter(n => {
    const bag = [n.text, n.status, n.mode, n.context, n.reference, n.era || '',
      ...n.themes, ...(n.tags || []), ...n.people, ...n.reflections].join(' ').toLowerCase();
    return matchesFilter(n) && (!q || q.split(/\s+/).every(word => bag.includes(word)));
  });
  $('#searchList').innerHTML = out.length
    ? out.map(card).join('')
    : '<p class="empty">No impressions match this search. Try fewer words or another filter.</p>';
  bindCards();
}

// Theme chips come from the record itself: the most-used themes, then Finished and Legacy.
function renderChips() {
  const count = {};
  notes.forEach(n => n.themes.forEach(t => count[t] = (count[t] || 0) + 1));
  const top = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 8);
  const chips = [['all', 'All'], ...top.map(t => [t, t]), ['Finished impression', 'Finished'], ['legacy', 'Legacy']];
  if (!chips.some(c => c[0] === activeFilter)) activeFilter = 'all';
  $('#filters').innerHTML = chips.map(([f, label]) =>
    `<button class="chip${f === activeFilter ? ' active' : ''}" data-filter="${esc(f)}">${esc(label)}</button>`).join('');
  $$('.chip').forEach(c => c.onclick = () => { activeFilter = c.dataset.filter; renderChips(); renderSearch(); });
}

function view(name) {
  $$('.view').forEach(v => v.classList.toggle('active', v.id === name + 'View'));
  $$('.nav').forEach(n => n.classList.toggle('active', n.dataset.view === name));
  scrollTo(0, 0);
  // Re-draw on entry so a note finished, reflected on or deleted elsewhere is current here.
  if (name === 'home') renderRecent();
  if (name === 'explore') { renderChips(); renderSearch(); }
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------- Capture ----------

function saveText(text, mode = 'Text') {
  text = text.trim();
  if (!text) return toast('Write the impression first.');
  const meta = classify(text);
  const created = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date());
  const n = {
    id: crypto.randomUUID(), created, text, mode, status: 'Raw impression',
    themes: meta.themes, people: meta.people, context: '', reference: meta.reference, legacy: false,
    sync: liveUser ? CLOUD_SYNC : DEVICE_SYNC, reflections: [],
  };
  notes.unshift(n);
  persist(n);
  renderRecent();
  $('#captureText').value = '';
  $('#saveTruth').textContent = liveUser ? 'Saved to your private record.' : 'Saved on this device.';
  setTimeout(() => { $('#saveTruth').textContent = ''; }, 3200);
  $('#filedTitle').textContent = n.themes.length ? n.themes.join(' · ') : 'No confident tags';
  $('#filedMeta').innerHTML = (n.people.length ? 'People: ' + esc(n.people.join(', ')) + '<br>' : '') + 'Status: Raw impression';
  $('#filedDialog').showModal();
}

// ---------- Note detail ----------

function detailHtml(n) {
  const reflections = n.reflections.length
    ? n.reflections.map(r => `<p class="reflection">${esc(r)}</p>`).join('')
    : '<p class="meta">No later reflections yet.</p>';
  return `<div class="detail-card"><p class="eyebrow">${esc(n.status.toUpperCase())}</p>`
    + `<div class="meta"><span>${esc(n.created)}</span><i class="dot"></i><span>${esc(n.mode)}</span></div>`
    + `<blockquote>${esc(n.text)}</blockquote>`
    + (n.finished ? `<h3>Finished version</h3><p class="reflection">${esc(n.finished)}</p>` : '')
    + `<dl class="detail-grid"><div>`
    + `<dt>Themes</dt><dd>${esc(n.themes.join(', ') || 'None filed')}</dd>`
    + `<dt>Source / context</dt><dd>${esc(n.context || 'Not filed')}</dd>`
    + `<dt>People</dt><dd>${esc(n.people.join(', ') || 'None filed')}</dd>`
    + `</div><div>`
    + `<dt>Scripture / reference</dt><dd>${esc(n.reference || 'None filed')}</dd>`
    + `<dt>Storage</dt><dd>${esc(n.sync)}</dd>`
    + `<dt>Correction history</dt><dd>No corrections</dd>`
    + `</div></dl>`
    + `<h3>Later reflections</h3>${reflections}`
    + `<div class="dialog-actions"><button class="secondary" id="reflectionBtn">Add reflection</button>`
    + (n.status === 'Raw impression' ? '<button class="primary" id="finishBtn">Finish impression</button>' : '')
    + `<button class="secondary" id="deleteBtn">Delete</button></div></div>`;
}

function openDetail(id) {
  const n = notes.find(x => x.id === id);
  if (!n) return;
  $('#detail').innerHTML = detailHtml(n);
  view('detail');

  $('#reflectionBtn').onclick = () => {
    const r = prompt('Add a later reflection. The original impression will stay unchanged.');
    if (r) { n.reflections.push(r.trim()); persist(n); openDetail(id); }
  };

  const finish = $('#finishBtn');
  if (finish) finish.onclick = () => {
    const x = prompt('Write the finished version. Your original wording will stay above it.');
    if (x) {
      n.finished = x.trim();
      n.status = 'Finished impression';
      persist(n);
      openDetail(id);
      toast('Finished version saved. Original preserved.');
    }
  };

  // Permanent delete: the cloud copy is removed first, and only then the local one.
  $('#deleteBtn').onclick = async () => {
    if (!confirm('Delete this impression permanently? This cannot be undone.')) return;
    if (n.sample) {
      notes = notes.filter(x => x.id !== id);
      persist();
      view('home');
      toast('Sample entry deleted from this device.');
      return;
    }
    try {
      await deleteDoc(noteRef(id));
      notes = notes.filter(x => x.id !== id);
      persist();
      view('home');
      toast('Impression deleted.');
    } catch (e) {
      toast('Delete failed. Nothing was removed.');
    }
  };
}

// ---------- Corpus import ----------

// Reads the downloaded corpus CSV on this device. Existing entries are left unchanged.
async function importCorpus(file) {
  try {
    const cloud = !!liveUser;
    const {notes: incoming, duplicates, errors} = corpusToNotes(await file.text(), cloud ? CLOUD_SYNC : DEVICE_SYNC);
    const fresh = incoming.filter(n => !notes.some(x => x.id === n.id));
    if (!fresh.length) return toast('Nothing new: all ' + incoming.length + ' corpus entries are already in the record.');
    const kept = incoming.length - fresh.length;
    const question = `Import ${fresh.length} impressions from the corpus?`
      + (kept ? `\n${kept} already in the record stay unchanged.` : '')
      + (duplicates.length ? `\n${duplicates.length} duplicate row(s) skipped.` : '')
      + (errors.length ? `\n${errors.length} row(s) with problems skipped.` : '')
      + '\n\n' + (cloud ? 'They will be saved to your private cloud record.' : 'You are not signed in, so they will be saved on this device only.');
    if (!confirm(question)) return;
    if (cloud) {
      for (let i = 0; i < fresh.length; i += IMPORT_BATCH) {
        const batch = writeBatch(db);
        fresh.slice(i, i + IMPORT_BATCH).forEach(n => batch.set(noteRef(n.id), {...n, updatedAt: serverTimestamp()}));
        await batch.commit();
      }
    } else {
      fresh.forEach(n => dirty.add(n.id));
    }
    const samples = notes.filter(n => n.sample);
    notes = [...notes.filter(n => !n.sample), ...fresh, ...samples];
    persist();
    renderRecent();
    renderSearch();
    toast(`Imported ${fresh.length} impressions.`);
  } catch (e) {
    toast('Import failed: ' + e.message);
  } finally {
    $('#corpusFile').value = '';
  }
}

// ---------- Wiring ----------

$$('[data-view]').forEach(b => b.onclick = () => view(b.dataset.view));
$('#saveBtn').onclick = () => saveText($('#captureText').value);
$('#captureText').addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') saveText(e.currentTarget.value);
});
$('#searchInput').oninput = renderSearch;
$('#newMobile').onclick = () => {
  view('home');
  $('#captureText').focus();
  scrollTo(0, $('.capture-card').offsetTop - 70);
};
$('#settingsBtn').onclick = () => { if (confirm('Sign out of Liahona?')) signOut(auth); };
$('#importBtn').onclick = () => $('#corpusFile').click();
$('#corpusFile').onchange = e => { const f = e.target.files[0]; if (f) importCorpus(f); };
window.addEventListener('online', () => {
  if (liveUser) { flush(); toast('Back online. Private cloud record updated.'); }
});

$('#signInBtn').onclick = async () => {
  try {
    const r = await signInWithPopup(auth, new GoogleAuthProvider());
    if (r.user.email !== ALLOWED) {
      await signOut(auth);
      throw Error('This private app is only available to Brandon.');
    }
  } catch (e) {
    $('#authError').textContent = e.message;
  }
};

onAuthStateChanged(auth, async user => {
  if (user && user.email === ALLOWED) {
    liveUser = user;
    $('#authGate').classList.add('hidden');
    await loadCloud();
    flush();
  } else {
    liveUser = null;
    $('#authGate').classList.remove('hidden');
  }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js');
renderChips();
renderRecent();
