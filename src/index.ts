import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { createApiApp } from './app';

if (getApps().length === 0) {
  initializeApp();
}

const db = getFirestore();
const auth = getAuth();
const app = createApiApp({ db, auth });

export const api = onRequest(
  {
    region: 'us-central1',
    cors: true,
    maxInstances: 20,
  },
  app,
);
