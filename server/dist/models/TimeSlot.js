"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const timeSlotSchema = new mongoose_1.default.Schema({
    locationId: {
        type: mongoose_1.default.Schema.Types.ObjectId,
        ref: 'Location',
        required: true,
    },
    startTime: {
        type: String, // HH:mm
        required: true,
    },
    endTime: {
        type: String, // HH:mm
        required: true,
    },
    capacity: {
        type: Number,
        default: 50,
    },
    availableCapacity: {
        type: Number,
        default: 50,
    },
    status: {
        type: String,
        enum: ['ACTIVE', 'INACTIVE'],
        default: 'ACTIVE',
    },
}, {
    timestamps: true,
});
const TimeSlot = mongoose_1.default.model('TimeSlot', timeSlotSchema);
exports.default = TimeSlot;
