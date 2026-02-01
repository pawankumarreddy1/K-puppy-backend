import mongoose from 'mongoose';

const timeSlotSchema = new mongoose.Schema({
    locationId: {
        type: mongoose.Schema.Types.ObjectId,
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

const TimeSlot = mongoose.model('TimeSlot', timeSlotSchema);

export default TimeSlot;
