const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const listUsers = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
        console.log('✅ Connected for User Audit');

        const User = mongoose.model('User', new mongoose.Schema({
            fullName: String,
            mobileNumber: String,
            email: String,
            role: String
        }));

        const users = await User.find({});
        console.log('--- Current Users ---');
        users.forEach(u => {
            console.log(`[${u.role}] ${u.fullName} - ${u.mobileNumber} (${u.email || 'No Email'})`);
        });
        console.log('---------------------');

        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err.message);
        process.exit(1);
    }
};

listUsers();
