"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const transactionSchema = new mongoose_1.default.Schema({
    orderId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
    },
    userId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    paymentMethod: {
        type: String,
        enum: ['CASH', 'UPI', 'CARD'],
        required: true,
    },
    paymentStatus: {
        type: String,
        enum: ['INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED'],
        default: 'INITIATED',
    },
    amount: {
        type: Number,
        required: true,
    },
    transactionReference: {
        type: String,
    },
}, {
    timestamps: true,
});
const Transaction = mongoose_1.default.model('Transaction', transactionSchema);
exports.default = Transaction;
