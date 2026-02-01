import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
    adminId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    action: {
        type: String,
        required: true,
    },
    module: {
        type: String,
        required: true, // e.g., 'ORDER', 'LOCATION', 'SLOT'
    },
    details: {
        type: String,
    },
    ipAddress: {
        type: String,
    },
}, {
    timestamps: true,
});

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;
