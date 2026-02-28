"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_1 = __importDefault(require("../models/User"));
const Location_1 = __importDefault(require("../models/Location"));
const Order_1 = __importDefault(require("../models/Order"));
const TimeSlot_1 = __importDefault(require("../models/TimeSlot"));
const Transaction_1 = __importDefault(require("../models/Transaction"));
const AuditLog_1 = __importDefault(require("../models/AuditLog"));
const Crop_1 = __importDefault(require("../models/Crop"));
const BuyerOffer_1 = __importDefault(require("../models/BuyerOffer"));
const AgriOrder_1 = __importDefault(require("../models/AgriOrder"));
const apollo_server_express_1 = require("apollo-server-express");
const dotenv_1 = __importDefault(require("dotenv"));
const notificationService_1 = require("../services/notificationService");
dotenv_1.default.config();
const PRICE_PER_CHAPATHI = 10;
const INITIAL_ADMIN_MOBILE_NUMBERS = ['9701060846', '9481230859'];
const requireAuth = (context) => {
    if (!context.user) {
        throw new apollo_server_express_1.AuthenticationError('Not authenticated');
    }
};
const requireRole = (context, roles) => {
    requireAuth(context);
    if (!roles.includes(context.user.role)) {
        throw new apollo_server_express_1.ForbiddenError('Not authorized');
    }
};
const resolvers = {
    Query: {
        hello: () => 'Hello K Puppy Chapathi App!',
        me: async (_, __, context) => {
            if (!context.user)
                throw new apollo_server_express_1.AuthenticationError('Not authenticated');
            return await User_1.default.findById(context.user.id);
        },
        locations: async (_, { status }) => {
            const filter = status ? { status } : {};
            return await Location_1.default.find(filter);
        },
        location: async (_, { id }) => {
            return await Location_1.default.findById(id);
        },
        orders: async (_, { status }, context) => {
            if (!context.user)
                throw new apollo_server_express_1.AuthenticationError('Not authenticated');
            let filter = {};
            if (context.user.role === 'CUSTOMER') {
                filter.userId = context.user.id;
            }
            else if (context.user.role === 'DELIVERY_PARTNER') {
                filter.deliveryPartnerId = context.user.id;
            }
            if (status) {
                filter.status = status;
            }
            return await Order_1.default.find(filter).populate('userId').populate('locationId').populate('deliveryPartnerId').sort({ createdAt: -1 });
        },
        order: async (_, { id }, context) => {
            if (!context.user)
                throw new apollo_server_express_1.AuthenticationError('Not authenticated');
            const order = await Order_1.default.findById(id).populate('userId').populate('locationId').populate('deliveryPartnerId');
            if (!order)
                return null;
            if (context.user.role === 'CUSTOMER' && order.userId._id.toString() !== context.user.id) {
                throw new apollo_server_express_1.ForbiddenError('Not authorized to view this order');
            }
            return order;
        },
        myOrders: async (_, __, context) => {
            if (!context.user)
                throw new apollo_server_express_1.AuthenticationError('Not authenticated');
            return await Order_1.default.find({ userId: context.user.id }).populate('locationId').sort({ createdAt: -1 });
        },
        deliveryOrders: async (_, __, context) => {
            if (!context.user || context.user.role !== 'DELIVERY_PARTNER')
                throw new apollo_server_express_1.ForbiddenError('Not authorized');
            return await Order_1.default.find({ deliveryPartnerId: context.user.id }).populate('userId').populate('locationId').sort({ createdAt: -1 });
        },
        assignedOrders: async (_, __, context) => {
            // Fetch delivery partners for admin and include their active order count
            const partners = await User_1.default.find({ role: 'DELIVERY_PARTNER' });
            return await Promise.all(partners.map(async (p) => {
                const activeCount = await Order_1.default.countDocuments({
                    deliveryPartnerId: p.id,
                    status: { $in: ['CONFIRMED', 'PICKED_UP'] }
                });
                return { ...p.toObject(), id: p.id, activeOrdersCount: activeCount };
            }));
        },
        dashboardStats: async (_, __, context) => {
            const totalOrders = await Order_1.default.countDocuments();
            const revenueResult = await Order_1.default.aggregate([
                { $group: { _id: null, total: { $sum: "$totalAmount" } } }
            ]);
            const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;
            const activeLocations = await Location_1.default.countDocuments({ status: 'ACTIVE' });
            const pendingOrders = await Order_1.default.countDocuments({ status: { $in: ['CREATED', 'CONFIRMED'] } });
            return { totalOrders, totalRevenue, activeLocations, pendingOrders };
        },
        customers: async (_, __, context) => {
            return await User_1.default.find({ role: 'CUSTOMER' });
        },
        timeSlots: async (_, { locationId }) => {
            const filter = locationId ? { locationId } : {};
            return await TimeSlot_1.default.find(filter).populate('locationId');
        },
        transactions: async (_, __, context) => {
            // Finance/Super Admin only
            return await Transaction_1.default.find().populate('orderId').populate('userId').sort({ createdAt: -1 });
        },
        auditLogs: async (_, __, context) => {
            // Super Admin only
            return await AuditLog_1.default.find().populate('adminId').sort({ createdAt: -1 });
        },
        analytics: async (_, __, context) => {
            if (!context.user || !['SUPER_ADMIN', 'FINANCE_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                throw new apollo_server_express_1.ForbiddenError('Not authorized to view analytics');
            }
            // 1. Revenue Trend (Last 30 days)
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            const revenueTrend = await Transaction_1.default.aggregate([
                { $match: { paymentStatus: 'SUCCESS', createdAt: { $gte: thirtyDaysAgo } } },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                        amount: { $sum: "$amount" }
                    }
                },
                { $sort: { "_id": 1 } },
                { $project: { date: "$_id", amount: 1, _id: 0 } }
            ]);
            // 2. Hub Distribution (Revenue per Hub)
            const hubDistribution = await Order_1.default.aggregate([
                {
                    $group: {
                        _id: "$locationId",
                        value: { $sum: "$totalAmount" }
                    }
                },
                {
                    $lookup: {
                        from: "locations",
                        localField: "_id",
                        foreignField: "_id",
                        as: "location"
                    }
                },
                { $unwind: "$location" },
                { $project: { name: "$location.name", value: 1, _id: 0 } }
            ]);
            // 3. Peak Times (Orders per time slot)
            const peakTimes = await Order_1.default.aggregate([
                {
                    $group: {
                        _id: "$timeSlot",
                        orders: { $sum: 1 }
                    }
                },
                { $sort: { orders: -1 } },
                { $project: { time: "$_id", orders: 1, _id: 0 } }
            ]);
            return {
                revenueTrend,
                hubDistribution,
                peakTimes
            };
        },
        // Marketplace queries
        myCrops: async (_, __, context) => {
            requireRole(context, ['FARMER']);
            return await Crop_1.default.find({ farmerId: context.user.id }).sort({ createdAt: -1 });
        },
        adminCrops: async (_, { status }, context) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            const filter = {};
            if (status)
                filter.status = status;
            return await Crop_1.default.find(filter).populate('farmerId').sort({ createdAt: -1 });
        },
        publicCrops: async () => {
            // Buyers see only approved crops without farmer/location/localRate in field resolvers
            return await Crop_1.default.find({ status: 'APPROVED' }).sort({ createdAt: -1 });
        },
        crop: async (_, { id }, context) => {
            const crop = await Crop_1.default.findById(id).populate('farmerId');
            if (!crop)
                return null;
            return crop;
        },
        myBuyerOffers: async (_, __, context) => {
            requireRole(context, ['BUYER']);
            return await BuyerOffer_1.default.find({ buyerId: context.user.id }).populate('cropId').sort({ createdAt: -1 });
        },
        adminOffers: async (_, { cropId }, context) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            return await BuyerOffer_1.default.find({ cropId }).populate('cropId').populate('buyerId').sort({ createdAt: -1 });
        },
        myFarmerOrders: async (_, __, context) => {
            requireRole(context, ['FARMER']);
            return await AgriOrder_1.default.find({ farmerId: context.user.id }).populate('cropId').sort({ createdAt: -1 });
        },
        myBuyerOrders: async (_, __, context) => {
            requireRole(context, ['BUYER']);
            return await AgriOrder_1.default.find({ buyerId: context.user.id }).populate('cropId').sort({ createdAt: -1 });
        },
        adminAgriOrders: async (_, { status }, context) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            const filter = {};
            if (status)
                filter.status = status;
            return await AgriOrder_1.default.find(filter).populate('cropId').populate('farmerId').populate('buyerId').sort({ createdAt: -1 });
        },
    },
    Mutation: {
        register: async (_, { fullName, mobileNumber, email, password, role }) => {
            const normalizedEmail = (email === null || email === void 0 ? void 0 : email.trim()) === '' ? null : email === null || email === void 0 ? void 0 : email.toLowerCase();
            const existingUser = await User_1.default.findOne({
                $or: [
                    { mobileNumber },
                    ...(normalizedEmail ? [{ email: normalizedEmail }] : [])
                ]
            });
            if (existingUser)
                throw new apollo_server_express_1.UserInputError('User already exists');
            const hashedPassword = await bcryptjs_1.default.hash(password, 12);
            // Determine base role (only FARMER or BUYER allowed on open registration)
            let baseRole = 'FARMER';
            if (role === 'BUYER') {
                baseRole = 'BUYER';
            }
            // Bootstrap: if there is no admin yet and mobile matches initial admin list, make this user ADMIN
            const hasAnyAdmin = await User_1.default.exists({ role: 'ADMIN' });
            let finalRole = baseRole;
            if (!hasAnyAdmin && INITIAL_ADMIN_MOBILE_NUMBERS.includes(mobileNumber)) {
                finalRole = 'ADMIN';
            }
            const user = new User_1.default({
                fullName,
                mobileNumber,
                email: normalizedEmail || undefined,
                password: hashedPassword,
                role: finalRole
            });
            await user.save();
            const token = jsonwebtoken_1.default.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
            return { token, user };
        },
        login: async (_, { mobileNumber, email, password }) => {
            const normalizedEmail = (email === null || email === void 0 ? void 0 : email.trim()) === '' ? null : email === null || email === void 0 ? void 0 : email.toLowerCase();
            const searchMobile = (mobileNumber === null || mobileNumber === void 0 ? void 0 : mobileNumber.trim()) || 'NEVER_MATCH';
            const user = await User_1.default.findOne({
                $or: [
                    { mobileNumber: searchMobile },
                    ...(normalizedEmail ? [{ email: normalizedEmail }] : [])
                ]
            });
            if (!user)
                throw new apollo_server_express_1.UserInputError('User not found');
            const valid = await bcryptjs_1.default.compare(password, user.password);
            if (!valid)
                throw new apollo_server_express_1.UserInputError('Invalid password');
            const token = jsonwebtoken_1.default.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
            return { token, user };
        },
        updateProfile: async (_, { fullName, email, defaultLocationId }, context) => {
            if (!context.user)
                throw new apollo_server_express_1.AuthenticationError('Not authenticated');
            const updates = {};
            if (fullName)
                updates.fullName = fullName;
            if (email)
                updates.email = email;
            if (defaultLocationId)
                updates.defaultLocationId = defaultLocationId;
            return await User_1.default.findByIdAndUpdate(context.user.id, updates, { new: true });
        },
        addLocation: async (_, args) => {
            const location = new Location_1.default(args);
            return await location.save();
        },
        updateLocation: async (_, { id, ...updates }) => {
            return await Location_1.default.findByIdAndUpdate(id, updates, { new: true });
        },
        toggleLocationStatus: async (_, { id }) => {
            const location = await Location_1.default.findById(id);
            if (!location)
                throw new apollo_server_express_1.UserInputError('Location not found');
            location.status = location.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
            return await location.save();
        },
        createOrder: async (_, { locationId, quantity, totalAmount, date, timeSlot }, context) => {
            if (!context.user)
                throw new apollo_server_express_1.AuthenticationError('Not authenticated');
            const user = await User_1.default.findById(context.user.id);
            if (user === null || user === void 0 ? void 0 : user.isBlocked)
                throw new apollo_server_express_1.ForbiddenError('Your account has been blocked.');
            // Section 9: Build Time Slot Management
            // Verification logic for capacity would go here if timeSlot was an ID
            const order = new Order_1.default({ userId: context.user.id, locationId, quantity, totalAmount, date, timeSlot });
            await order.save();
            return await Order_1.default.findById(order.id).populate('userId').populate('locationId');
        },
        updateOrderStatus: async (_, { id, status }, context) => {
            const order = await Order_1.default.findByIdAndUpdate(id, { status }, { new: true }).populate('userId').populate('locationId').populate('deliveryPartnerId');
            // Section 13: Audit Logs
            if (context.user && ['SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                await new AuditLog_1.default({
                    adminId: context.user.id,
                    action: `UPDATE_STATUS_${status}`,
                    module: 'ORDER',
                    details: `Order ID: ${id}`
                }).save();
            }
            if (order && status === 'READY_FOR_COLLECTION') {
                const userToNotify = await User_1.default.findById(order.userId);
                if (userToNotify) {
                    await (0, notificationService_1.notifyOrderReady)(userToNotify, order.id);
                }
            }
            return order;
        },
        processPayment: async (_, { orderId, paymentMethod, amount, transactionReference }, context) => {
            if (!context.user)
                throw new apollo_server_express_1.AuthenticationError('Not authenticated');
            const transaction = new Transaction_1.default({
                orderId,
                userId: context.user.id,
                paymentMethod,
                amount,
                transactionReference,
                paymentStatus: 'SUCCESS' // Simulated success
            });
            await transaction.save();
            // Section 11: Integrity Rule - Update order and payment status together
            await Order_1.default.findByIdAndUpdate(orderId, {
                status: 'PAYMENT_CONFIRMED',
                paymentStatus: 'SUCCESS',
                transactionId: transaction.id
            });
            return transaction;
        },
        createTimeSlot: async (_, args, context) => {
            const slot = new TimeSlot_1.default(args);
            await slot.save();
            return await TimeSlot_1.default.findById(slot.id).populate('locationId');
        },
        updateTimeSlot: async (_, { id, ...updates }, context) => {
            return await TimeSlot_1.default.findByIdAndUpdate(id, updates, { new: true });
        },
        toggleUserBlockStatus: async (_, { id }, context) => {
            const user = await User_1.default.findById(id);
            if (!user)
                throw new apollo_server_express_1.UserInputError('User not found');
            user.isBlocked = !user.isBlocked;
            await user.save();
            return user;
        },
        assignOrderToDelivery: async (_, { orderId, deliveryPartnerId }, context) => {
            return await Order_1.default.findByIdAndUpdate(orderId, { deliveryPartnerId, status: 'PAYMENT_CONFIRMED' }, { new: true }).populate('userId').populate('locationId').populate('deliveryPartnerId');
        },
        updateFCMToken: async (_, { token }, context) => {
            if (!context.user)
                throw new apollo_server_express_1.AuthenticationError('Not authenticated');
            const user = await User_1.default.findById(context.user.id);
            if (!user)
                throw new apollo_server_express_1.UserInputError('User not found');
            if (!user.fcmTokens)
                user.fcmTokens = [];
            if (!user.fcmTokens.includes(token)) {
                user.fcmTokens.push(token);
                await user.save();
            }
            return user;
        },
        // Role / admin control
        grantAdminAccess: async (_, { userId }, context) => {
            requireAuth(context);
            const actingUser = await User_1.default.findById(context.user.id);
            if (!actingUser)
                throw new apollo_server_express_1.AuthenticationError('Acting user not found');
            // Only existing admins with initial admin mobile numbers can grant access
            if (actingUser.role !== 'ADMIN' || !INITIAL_ADMIN_MOBILE_NUMBERS.includes(actingUser.mobileNumber)) {
                throw new apollo_server_express_1.ForbiddenError('Only initial admins can grant admin access');
            }
            const userToPromote = await User_1.default.findById(userId);
            if (!userToPromote)
                throw new apollo_server_express_1.UserInputError('User not found');
            userToPromote.role = 'ADMIN';
            await userToPromote.save();
            return userToPromote;
        },
        // Farmer flows
        createCrop: async (_, args, context) => {
            requireRole(context, ['FARMER']);
            const { cropName, category, quantity, unit, localRate, media, mediaTypes, addressLine, village, taluk, district, state, pincode, lat, lng, } = args;
            if (!Array.isArray(media) || media.length === 0) {
                throw new apollo_server_express_1.UserInputError('At least one media URL is required');
            }
            if (!Array.isArray(mediaTypes) || mediaTypes.length !== media.length) {
                throw new apollo_server_express_1.UserInputError('mediaTypes length must match media length');
            }
            const mediaDocs = media.map((url, index) => ({
                url,
                type: mediaTypes[index] || 'IMAGE',
            }));
            const crop = new Crop_1.default({
                farmerId: context.user.id,
                cropName,
                category,
                quantity,
                unit: unit || 'KG',
                localRate,
                media: mediaDocs,
                location: {
                    addressLine,
                    village,
                    taluk,
                    district,
                    state,
                    pincode,
                    lat,
                    lng,
                },
            });
            await crop.save();
            return crop;
        },
        updateCropLocalRate: async (_, { cropId, localRate }, context) => {
            requireRole(context, ['FARMER']);
            const crop = await Crop_1.default.findOne({ _id: cropId, farmerId: context.user.id });
            if (!crop)
                throw new apollo_server_express_1.UserInputError('Crop not found');
            crop.localRate = localRate;
            await crop.save();
            return crop;
        },
        // Buyer flows
        createBuyerOffer: async (_, { cropId, offeredRate, requestedQuantity }, context) => {
            requireRole(context, ['BUYER']);
            const crop = await Crop_1.default.findById(cropId);
            if (!crop || crop.status !== 'APPROVED') {
                throw new apollo_server_express_1.UserInputError('Crop not available for offers');
            }
            const offer = new BuyerOffer_1.default({
                cropId,
                buyerId: context.user.id,
                offeredRate,
                requestedQuantity,
            });
            await offer.save();
            return await BuyerOffer_1.default.findById(offer.id).populate('cropId');
        },
        // Admin flows
        reviewCrop: async (_, { cropId, approve, adminNotes }, context) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            const crop = await Crop_1.default.findById(cropId);
            if (!crop)
                throw new apollo_server_express_1.UserInputError('Crop not found');
            crop.status = approve ? 'APPROVED' : 'REJECTED';
            if (adminNotes)
                crop.adminNotes = adminNotes;
            await crop.save();
            return crop;
        },
        createAgriOrderFromOffer: async (_, { offerId, quantity, farmerRateFinal, buyerRateFinal, advanceAmount, deliveryInstructions }, context) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            const offer = await BuyerOffer_1.default.findById(offerId).populate('cropId').populate('buyerId');
            if (!offer)
                throw new apollo_server_express_1.UserInputError('Offer not found');
            if (offer.status !== 'PENDING')
                throw new apollo_server_express_1.UserInputError('Offer is not pending');
            const crop = offer.cropId;
            if (!crop)
                throw new apollo_server_express_1.UserInputError('Crop not found for offer');
            // Create agri order
            const agriOrder = new AgriOrder_1.default({
                cropId: crop.id,
                farmerId: crop.farmerId,
                buyerId: offer.buyerId,
                acceptedOfferId: offer.id,
                quantity,
                farmerRateFinal,
                buyerRateFinal,
                advanceAmount,
                deliveryInstructions,
                status: 'WAITING_BUYER_ADVANCE',
            });
            await agriOrder.save();
            // Mark this offer accepted and all other offers for the crop as rejected
            offer.status = 'ACCEPTED';
            await offer.save();
            await BuyerOffer_1.default.updateMany({ cropId: crop.id, _id: { $ne: offer.id }, status: 'PENDING' }, { $set: { status: 'REJECTED' } });
            return await AgriOrder_1.default.findById(agriOrder.id).populate('cropId').populate('farmerId').populate('buyerId');
        },
        markAgriOrderAdvancePaid: async (_, { orderId, paymentReference }, context) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            const order = await AgriOrder_1.default.findById(orderId).populate('cropId').populate('farmerId').populate('buyerId');
            if (!order)
                throw new apollo_server_express_1.UserInputError('Order not found');
            order.advancePaid = true;
            order.advancePaymentReference = paymentReference;
            order.status = 'ADVANCE_PAID';
            await order.save();
            // NOTE: At this point, admin can separately notify farmer via existing notification service if needed.
            return order;
        },
    },
    Order: {
        user: (parent) => parent.userId,
        location: (parent) => parent.locationId,
    },
    TimeSlot: {
        location: (parent) => parent.locationId,
    },
    Transaction: {
        order: (parent) => parent.orderId,
        user: (parent) => parent.userId,
    },
    AuditLog: {
        admin: (parent) => parent.adminId,
    },
    Crop: {
        farmer: (parent, _, context) => {
            // Only admins can see farmer details
            if (!context.user || !['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                return null;
            }
            return parent.farmerId;
        },
        localRate: (parent, _, context) => {
            if (!context.user || !['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                return null;
            }
            return parent.localRate;
        },
        location: (parent, _, context) => {
            if (!context.user || !['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                return null;
            }
            return parent.location;
        },
    },
    BuyerOffer: {
        crop: (parent) => parent.cropId,
    },
    AgriOrder: {
        crop: (parent) => parent.cropId,
    }
};
exports.default = resolvers;
