import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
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
        type: mongoose.Schema.Types.ObjectId,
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

const User = mongoose.model('User', userSchema);

export default User;
