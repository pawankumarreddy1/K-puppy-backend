"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const userSchema = new mongoose_1.default.Schema({
    fullName: {
        type: String,
        required: true,
    },
    mobileNumber: {
        type: String,
        required: true,
        unique: true,
    },
    email: {
        type: String,
        unique: true,
        sparse: true, // Allow null/undefined to be unique if multiple users don't have email
    },
    password: {
        type: String,
        required: true,
    },
    role: {
        type: String,
        enum: [
            'CUSTOMER',
            'SUPER_ADMIN',
            'OPERATIONS_ADMIN',
            'FINANCE_ADMIN',
            'DELIVERY_PARTNER',
            'ADMIN',
            'FARMER',
            'BUYER',
        ],
        default: 'CUSTOMER',
    },
    defaultLocationId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Location',
    },
    isBlocked: {
        type: Boolean,
        default: false,
    },
    fcmTokens: [{
            type: String
        }]
}, {
    timestamps: true,
});
const User = mongoose_1.default.model('User', userSchema);
exports.default = User;
