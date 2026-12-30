"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
exports.sendSuccess = sendSuccess;
exports.sendError = sendError;
const node_crypto_1 = __importDefault(require("node:crypto"));
const zod_1 = require("zod");
class AppError extends Error {
    statusCode;
    code;
    details;
    constructor(statusCode, code, message, details) {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}
exports.AppError = AppError;
function sendSuccess(res, data, statusCode = 200) {
    const payload = { ok: true, data };
    res.status(statusCode).json(payload);
}
function sendError(res, err, requestId) {
    const resolvedRequestId = requestId ?? node_crypto_1.default.randomUUID();
    if (err instanceof AppError) {
        const payload = {
            ok: false,
            error: {
                code: err.code,
                message: err.message,
                details: err.details,
                requestId: resolvedRequestId,
            },
        };
        res.status(err.statusCode).json(payload);
        return;
    }
    if (err instanceof zod_1.ZodError) {
        const payload = {
            ok: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Request validation failed',
                details: err.flatten(),
                requestId: resolvedRequestId,
            },
        };
        res.status(400).json(payload);
        return;
    }
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    const payload = {
        ok: false,
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message,
            requestId: resolvedRequestId,
        },
    };
    res.status(500).json(payload);
}
//# sourceMappingURL=errors.js.map