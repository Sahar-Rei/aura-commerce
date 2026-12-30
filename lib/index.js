"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.api = void 0;
const app_1 = require("firebase-admin/app");
const auth_1 = require("firebase-admin/auth");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
const app_2 = require("./app");
if ((0, app_1.getApps)().length === 0) {
    (0, app_1.initializeApp)();
}
const db = (0, firestore_1.getFirestore)();
const auth = (0, auth_1.getAuth)();
const app = (0, app_2.createApiApp)({ db, auth });
exports.api = (0, https_1.onRequest)({
    region: 'us-central1',
    cors: true,
    maxInstances: 20,
}, app);
//# sourceMappingURL=index.js.map