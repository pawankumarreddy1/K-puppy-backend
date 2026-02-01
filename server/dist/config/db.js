"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const connectDB = async () => {
    try {
        mongoose_1.default.set('strictQuery', false);
        const conn = await mongoose_1.default.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/k_puppy_chapathi_app', {
            serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
        });
        console.log(`🚀 MongoDB Connected: ${conn.connection.host}`);
    }
    catch (error) {
        console.error(`❌ MongoDB Connect Error: ${error.message}`);
    }
    mongoose_1.default.connection.on('error', err => {
        console.error('Mongoose connection error:', err);
    });
    mongoose_1.default.connection.on('disconnected', () => {
        console.log('Mongoose disconnected');
    });
};
exports.default = connectDB;
