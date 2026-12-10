// Offline stand-in for firebase.js, served in its place during browser tests.
// It keeps the "cloud" in memory on window.__cloud (path -> data) so tests can
// check exactly what the app wrote, and never contacts Google.
const cloud = (window.__cloud = window.__cloud || {});
const listeners = [];
let user = window.__fakeUser || null;

export const auth = {};
export const db = {};
export class GoogleAuthProvider {}

const notify = () => listeners.forEach(cb => cb(user));
export function onAuthStateChanged(_auth, cb) {
  listeners.push(cb);
  setTimeout(() => cb(user), 0);
}
export async function signInWithPopup() {
  user = window.__popupUser || null;
  if (!user) throw Error('Popup closed');
  notify();
  return {user};
}
export async function signOut() {
  user = null;
  notify();
}

export const collection = (_db, ...parts) => parts.join('/');
export const doc = (_db, ...parts) => parts.join('/');
export const query = path => path;
export const orderBy = () => null;
export const serverTimestamp = () => '__server_time__';

export async function setDoc(path, data, opts) {
  cloud[path] = opts && opts.merge ? {...(cloud[path] || {}), ...data} : {...data};
}
export async function deleteDoc(path) {
  delete cloud[path];
}
export async function getDocs(path) {
  const docs = Object.keys(cloud)
    .filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/'))
    .map(k => ({id: k.split('/').pop(), data: () => structuredClone(cloud[k])}));
  return {empty: !docs.length, docs};
}
export function writeBatch() {
  const ops = [];
  return {set: (p, d) => ops.push([p, d]), commit: async () => ops.forEach(([p, d]) => setDoc(p, d))};
}
