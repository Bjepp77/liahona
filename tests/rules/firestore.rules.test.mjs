// Proves the Firestore rules keep the record private. Runs only against the
// local emulator (npm run test:rules); it never touches the live project.
import {test, before, after, beforeEach} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment, assertSucceeds, assertFails} from '@firebase/rules-unit-testing';
import {doc, getDoc, setDoc, deleteDoc, collection, getDocs, query, orderBy} from 'firebase/firestore';

const OWNER_UID = 'brandon-uid';
const OWNER = {email: 'brandonjeppson7@gmail.com', email_verified: true};
const NOTE = {id: 'n1', text: 'Patience makes room', status: 'Raw impression', themes: [], people: [], reflections: []};
const notePath = (uid, id = 'n1') => `users/${uid}/impressions/${id}`;

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-liahona',
    firestore: {rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')},
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  // Seed Brandon's note with rules switched off, so read/delete tests have something to target.
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), notePath(OWNER_UID)), NOTE));
});

const owner = () => env.authenticatedContext(OWNER_UID, OWNER).firestore();

test('Brandon can create, read, list and delete his own notes', async () => {
  const db = owner();
  await assertSucceeds(setDoc(doc(db, notePath(OWNER_UID, 'n2')), NOTE));
  await assertSucceeds(setDoc(doc(db, notePath(OWNER_UID)), {status: 'Finished impression'}, {merge: true}));
  await assertSucceeds(getDoc(doc(db, notePath(OWNER_UID))));
  await assertSucceeds(getDocs(query(collection(db, `users/${OWNER_UID}/impressions`), orderBy('id'))));
  await assertSucceeds(deleteDoc(doc(db, notePath(OWNER_UID))));
});

test('a signed-out visitor cannot read, list, write or delete', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, notePath(OWNER_UID))));
  await assertFails(getDocs(collection(db, `users/${OWNER_UID}/impressions`)));
  await assertFails(setDoc(doc(db, notePath(OWNER_UID, 'x')), NOTE));
  await assertFails(deleteDoc(doc(db, notePath(OWNER_UID))));
});

test('another signed-in user cannot touch Brandon\'s notes', async () => {
  const db = env.authenticatedContext('stranger-uid', {email: 'someone@example.com', email_verified: true}).firestore();
  await assertFails(getDoc(doc(db, notePath(OWNER_UID))));
  await assertFails(getDocs(collection(db, `users/${OWNER_UID}/impressions`)));
  await assertFails(setDoc(doc(db, notePath(OWNER_UID, 'x')), NOTE));
  await assertFails(deleteDoc(doc(db, notePath(OWNER_UID))));
});

test('another user cannot use the app even inside their own folder', async () => {
  const db = env.authenticatedContext('stranger-uid', {email: 'someone@example.com', email_verified: true}).firestore();
  await assertFails(setDoc(doc(db, notePath('stranger-uid')), NOTE));
  await assertFails(getDocs(collection(db, 'users/stranger-uid/impressions')));
});

test('Brandon\'s email on an unverified account is refused', async () => {
  const db = env.authenticatedContext(OWNER_UID, {email: OWNER.email, email_verified: false}).firestore();
  await assertFails(getDoc(doc(db, notePath(OWNER_UID))));
  await assertFails(setDoc(doc(db, notePath(OWNER_UID, 'x')), NOTE));
});

test('Brandon cannot write outside his impressions folder', async () => {
  const db = owner();
  await assertFails(setDoc(doc(db, `users/${OWNER_UID}`), {a: 1}));
  await assertFails(setDoc(doc(db, 'settings/global'), {a: 1}));
  await assertFails(setDoc(doc(db, notePath('someone-else')), NOTE));
});
