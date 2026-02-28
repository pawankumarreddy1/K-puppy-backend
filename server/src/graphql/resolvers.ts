import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import Location from '../models/Location';
import Order from '../models/Order';
import TimeSlot from '../models/TimeSlot';
import Transaction from '../models/Transaction';
import AuditLog from '../models/AuditLog';
import Crop from '../models/Crop';
import BuyerOffer from '../models/BuyerOffer';
import AgriOrder from '../models/AgriOrder';
import { AuthenticationError, UserInputError, ForbiddenError } from 'apollo-server-express';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { notifyOrderReady } from '../services/notificationService';

dotenv.config();

const PRICE_PER_CHAPATHI = 10;

const INITIAL_ADMIN_MOBILE_NUMBERS = ['9701060846', '9481230859'];

const requireAuth = (context: any) => {
    if (!context.user) {
        throw new AuthenticationError('Not authenticated');
    }
};

const requireRole = (context: any, roles: string[]) => {
    requireAuth(context);
    if (!roles.includes(context.user.role)) {
        throw new ForbiddenError('Not authorized');
    }
};

const resolvers = {
    Query: {
        hello: () => 'Hello K Puppy Chapathi App!',
        me: async (_: any, __: any, context: any) => {
            if (!context.user) throw new AuthenticationError('Not authenticated');
            return await User.findById(context.user.id);
        },
        locations: async (_: any, { status }: any) => {
            const filter = status ? { status } : {};
            return await Location.find(filter);
        },
        location: async (_: any, { id }: any) => {
            return await Location.findById(id);
        },
        orders: async (_: any, { status }: any, context: any) => {
            if (!context.user) throw new AuthenticationError('Not authenticated');

            let filter: any = {};

            if (context.user.role === 'CUSTOMER') {
                filter.userId = context.user.id;
            } else if (context.user.role === 'DELIVERY_PARTNER') {
                filter.deliveryPartnerId = context.user.id;
            }

            if (status) {
                filter.status = status;
            }

            return await Order.find(filter).populate('userId').populate('locationId').populate('deliveryPartnerId').sort({ createdAt: -1 });
        },
        order: async (_: any, { id }: any, context: any) => {
            if (!context.user) throw new AuthenticationError('Not authenticated');

            const order = await Order.findById(id).populate('userId').populate('locationId').populate('deliveryPartnerId');
            if (!order) return null;

            if (context.user.role === 'CUSTOMER' && order.userId._id.toString() !== context.user.id) {
                throw new ForbiddenError('Not authorized to view this order');
            }

            return order;
        },
        myOrders: async (_: any, __: any, context: any) => {
            if (!context.user) throw new AuthenticationError('Not authenticated');
            return await Order.find({ userId: context.user.id }).populate('locationId').sort({ createdAt: -1 });
        },
        deliveryOrders: async (_: any, __: any, context: any) => {
            if (!context.user || context.user.role !== 'DELIVERY_PARTNER') throw new ForbiddenError('Not authorized');
            return await Order.find({ deliveryPartnerId: context.user.id }).populate('userId').populate('locationId').sort({ createdAt: -1 });
        },
        assignedOrders: async (_: any, __: any, context: any) => {
            // Fetch delivery partners for admin and include their active order count
            const partners = await User.find({ role: 'DELIVERY_PARTNER' });
            return await Promise.all(partners.map(async (p) => {
                const activeCount = await Order.countDocuments({
                    deliveryPartnerId: p.id,
                    status: { $in: ['CONFIRMED', 'PICKED_UP'] }
                });
                return { ...p.toObject(), id: p.id, activeOrdersCount: activeCount };
            }));
        },
        dashboardStats: async (_: any, __: any, context: any) => {
            const totalOrders = await Order.countDocuments();
            const revenueResult = await Order.aggregate([
                { $group: { _id: null, total: { $sum: "$totalAmount" } } }
            ]);
            const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;
            const activeLocations = await Location.countDocuments({ status: 'ACTIVE' });
            const pendingOrders = await Order.countDocuments({ status: { $in: ['CREATED', 'CONFIRMED'] } });

            return { totalOrders, totalRevenue, activeLocations, pendingOrders };
        },
        customers: async (_: any, __: any, context: any) => {
            return await User.find({ role: 'CUSTOMER' });
        },
        timeSlots: async (_: any, { locationId }: any) => {
            const filter = locationId ? { locationId } : {};
            return await TimeSlot.find(filter).populate('locationId');
        },
        transactions: async (_: any, __: any, context: any) => {
            // Finance/Super Admin only
            return await Transaction.find().populate('orderId').populate('userId').sort({ createdAt: -1 });
        },
        auditLogs: async (_: any, __: any, context: any) => {
            // Super Admin only
            return await AuditLog.find().populate('adminId').sort({ createdAt: -1 });
        },
        analytics: async (_: any, __: any, context: any) => {
            if (!context.user || !['SUPER_ADMIN', 'FINANCE_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                throw new ForbiddenError('Not authorized to view analytics');
            }

            // 1. Revenue Trend (Last 30 days)
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            const revenueTrend = await Transaction.aggregate([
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
            const hubDistribution = await Order.aggregate([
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
            const peakTimes = await Order.aggregate([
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
        myCrops: async (_: any, __: any, context: any) => {
            requireRole(context, ['FARMER']);
            return await Crop.find({ farmerId: context.user.id }).sort({ createdAt: -1 });
        },
        adminCrops: async (_: any, { status }: any, context: any) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            const filter: any = {};
            if (status) filter.status = status;
            return await Crop.find(filter).populate('farmerId').sort({ createdAt: -1 });
        },
        publicCrops: async () => {
            // Buyers see only approved crops without farmer/location/localRate in field resolvers
            return await Crop.find({ status: 'APPROVED' }).sort({ createdAt: -1 });
        },
        crop: async (_: any, { id }: any, context: any) => {
            const crop = await Crop.findById(id).populate('farmerId');
            if (!crop) return null;
            return crop;
        },
        myBuyerOffers: async (_: any, __: any, context: any) => {
            requireRole(context, ['BUYER']);
            return await BuyerOffer.find({ buyerId: context.user.id }).populate('cropId').sort({ createdAt: -1 });
        },
        adminOffers: async (_: any, { cropId }: any, context: any) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            return await BuyerOffer.find({ cropId }).populate('cropId').populate('buyerId').sort({ createdAt: -1 });
        },
        myFarmerOrders: async (_: any, __: any, context: any) => {
            requireRole(context, ['FARMER']);
            return await AgriOrder.find({ farmerId: context.user.id }).populate('cropId').sort({ createdAt: -1 });
        },
        myBuyerOrders: async (_: any, __: any, context: any) => {
            requireRole(context, ['BUYER']);
            return await AgriOrder.find({ buyerId: context.user.id }).populate('cropId').sort({ createdAt: -1 });
        },
        adminAgriOrders: async (_: any, { status }: any, context: any) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);
            const filter: any = {};
            if (status) filter.status = status;
            return await AgriOrder.find(filter).populate('cropId').populate('farmerId').populate('buyerId').sort({ createdAt: -1 });
        },
    },
    Mutation: {
        register: async (_: any, { fullName, mobileNumber, email, password, role }: any) => {
            const normalizedEmail = email?.trim() === '' ? null : email?.toLowerCase();
            const existingUser = await User.findOne({
                $or: [
                    { mobileNumber },
                    ...(normalizedEmail ? [{ email: normalizedEmail }] : [])
                ]
            });
            if (existingUser) throw new UserInputError('User already exists');

            const hashedPassword = await bcrypt.hash(password, 12);

            // Determine base role (only FARMER or BUYER allowed on open registration)
            let baseRole: string = 'FARMER';
            if (role === 'BUYER') {
                baseRole = 'BUYER';
            }

            // Bootstrap: if there is no admin yet and mobile matches initial admin list, make this user ADMIN
            const hasAnyAdmin = await User.exists({ role: 'ADMIN' });
            let finalRole = baseRole;
            if (!hasAnyAdmin && INITIAL_ADMIN_MOBILE_NUMBERS.includes(mobileNumber)) {
                finalRole = 'ADMIN';
            }

            const user = new User({
                fullName,
                mobileNumber,
                email: normalizedEmail || undefined,
                password: hashedPassword,
                role: finalRole
            });
            await user.save();

            const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
            return { token, user };
        },
        login: async (_: any, { mobileNumber, email, password }: any) => {
            const normalizedEmail = email?.trim() === '' ? null : email?.toLowerCase();
            const searchMobile = mobileNumber?.trim() || 'NEVER_MATCH';

            const user = await User.findOne({
                $or: [
                    { mobileNumber: searchMobile },
                    ...(normalizedEmail ? [{ email: normalizedEmail }] : [])
                ]
            });

            if (!user) throw new UserInputError('User not found');
            const valid = await bcrypt.compare(password, user.password);
            if (!valid) throw new UserInputError('Invalid password');

            const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
            return { token, user };
        },
        updateProfile: async (_: any, { fullName, email, defaultLocationId }: any, context: any) => {
            if (!context.user) throw new AuthenticationError('Not authenticated');

            const updates: any = {};
            if (fullName) updates.fullName = fullName;
            if (email) updates.email = email;
            if (defaultLocationId) updates.defaultLocationId = defaultLocationId;

            return await User.findByIdAndUpdate(context.user.id, updates, { new: true });
        },
        addLocation: async (_: any, args: any) => {
            const location = new Location(args);
            return await location.save();
        },
        updateLocation: async (_: any, { id, ...updates }: any) => {
            return await Location.findByIdAndUpdate(id, updates, { new: true });
        },
        toggleLocationStatus: async (_: any, { id }: any) => {
            const location = await Location.findById(id);
            if (!location) throw new UserInputError('Location not found');
            location.status = location.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
            return await location.save();
        },
        createOrder: async (_: any, { locationId, quantity, totalAmount, date, timeSlot }: any, context: any) => {
            if (!context.user) throw new AuthenticationError('Not authenticated');

            const user = await User.findById(context.user.id);
            if (user?.isBlocked) throw new ForbiddenError('Your account has been blocked.');

            // Section 9: Build Time Slot Management
            // Verification logic for capacity would go here if timeSlot was an ID

            const order = new Order({ userId: context.user.id, locationId, quantity, totalAmount, date, timeSlot });
            await order.save();
            return await Order.findById(order.id).populate('userId').populate('locationId');
        },
        updateOrderStatus: async (_: any, { id, status }: any, context: any) => {
            const order = await Order.findByIdAndUpdate(id, { status }, { new: true }).populate('userId').populate('locationId').populate('deliveryPartnerId');

            // Section 13: Audit Logs
            if (context.user && ['SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                await new AuditLog({
                    adminId: context.user.id,
                    action: `UPDATE_STATUS_${status}`,
                    module: 'ORDER',
                    details: `Order ID: ${id}`
                }).save();
            }

            if (order && status === 'READY_FOR_COLLECTION') {
                const userToNotify = await User.findById(order.userId);
                if (userToNotify) {
                    await notifyOrderReady(userToNotify, order.id);
                }
            }

            return order;
        },
        processPayment: async (_: any, { orderId, paymentMethod, amount, transactionReference }: any, context: any) => {
            if (!context.user) throw new AuthenticationError('Not authenticated');

            const transaction = new Transaction({
                orderId,
                userId: context.user.id,
                paymentMethod,
                amount,
                transactionReference,
                paymentStatus: 'SUCCESS' // Simulated success
            });
            await transaction.save();

            // Section 11: Integrity Rule - Update order and payment status together
            await Order.findByIdAndUpdate(orderId, {
                status: 'PAYMENT_CONFIRMED',
                paymentStatus: 'SUCCESS',
                transactionId: transaction.id
            });

            return transaction;
        },
        createTimeSlot: async (_: any, args: any, context: any) => {
            const slot = new TimeSlot(args);
            await slot.save();
            return await TimeSlot.findById(slot.id).populate('locationId');
        },
        updateTimeSlot: async (_: any, { id, ...updates }: any, context: any) => {
            return await TimeSlot.findByIdAndUpdate(id, updates, { new: true });
        },
        toggleUserBlockStatus: async (_: any, { id }: any, context: any) => {
            const user = await User.findById(id);
            if (!user) throw new UserInputError('User not found');
            user.isBlocked = !user.isBlocked;
            await user.save();
            return user;
        },
        assignOrderToDelivery: async (_: any, { orderId, deliveryPartnerId }: any, context: any) => {
            return await Order.findByIdAndUpdate(orderId, { deliveryPartnerId, status: 'PAYMENT_CONFIRMED' }, { new: true }).populate('userId').populate('locationId').populate('deliveryPartnerId');
        },
        updateFCMToken: async (_: any, { token }: any, context: any) => {
            if (!context.user) throw new AuthenticationError('Not authenticated');
            const user = await User.findById(context.user.id);
            if (!user) throw new UserInputError('User not found');

            if (!user.fcmTokens) user.fcmTokens = [];
            if (!user.fcmTokens.includes(token)) {
                user.fcmTokens.push(token);
                await user.save();
            }
            return user;
        },
        // Role / admin control
        grantAdminAccess: async (_: any, { userId }: any, context: any) => {
            requireAuth(context);
            const actingUser = await User.findById(context.user.id);
            if (!actingUser) throw new AuthenticationError('Acting user not found');

            // Only existing admins with initial admin mobile numbers can grant access
            if (actingUser.role !== 'ADMIN' || !INITIAL_ADMIN_MOBILE_NUMBERS.includes(actingUser.mobileNumber)) {
                throw new ForbiddenError('Only initial admins can grant admin access');
            }

            const userToPromote = await User.findById(userId);
            if (!userToPromote) throw new UserInputError('User not found');

            userToPromote.role = 'ADMIN';
            await userToPromote.save();
            return userToPromote;
        },
        // Farmer flows
        createCrop: async (_: any, args: any, context: any) => {
            requireRole(context, ['FARMER']);

            const {
                cropName,
                category,
                quantity,
                unit,
                localRate,
                media,
                mediaTypes,
                addressLine,
                village,
                taluk,
                district,
                state,
                pincode,
                lat,
                lng,
            } = args;

            if (!Array.isArray(media) || media.length === 0) {
                throw new UserInputError('At least one media URL is required');
            }
            if (!Array.isArray(mediaTypes) || mediaTypes.length !== media.length) {
                throw new UserInputError('mediaTypes length must match media length');
            }

            const mediaDocs = media.map((url: string, index: number) => ({
                url,
                type: mediaTypes[index] || 'IMAGE',
            }));

            const crop = new Crop({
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
        updateCropLocalRate: async (_: any, { cropId, localRate }: any, context: any) => {
            requireRole(context, ['FARMER']);
            const crop = await Crop.findOne({ _id: cropId, farmerId: context.user.id });
            if (!crop) throw new UserInputError('Crop not found');

            crop.localRate = localRate;
            await crop.save();
            return crop;
        },
        // Buyer flows
        createBuyerOffer: async (_: any, { cropId, offeredRate, requestedQuantity }: any, context: any) => {
            requireRole(context, ['BUYER']);

            const crop = await Crop.findById(cropId);
            if (!crop || crop.status !== 'APPROVED') {
                throw new UserInputError('Crop not available for offers');
            }

            const offer = new BuyerOffer({
                cropId,
                buyerId: context.user.id,
                offeredRate,
                requestedQuantity,
            });

            await offer.save();
            return await BuyerOffer.findById(offer.id).populate('cropId');
        },
        // Admin flows
        reviewCrop: async (_: any, { cropId, approve, adminNotes }: any, context: any) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);

            const crop = await Crop.findById(cropId);
            if (!crop) throw new UserInputError('Crop not found');

            crop.status = approve ? 'APPROVED' : 'REJECTED';
            if (adminNotes) crop.adminNotes = adminNotes;

            await crop.save();
            return crop;
        },
        createAgriOrderFromOffer: async (_: any, { offerId, quantity, farmerRateFinal, buyerRateFinal, advanceAmount, deliveryInstructions }: any, context: any) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);

            const offer = await BuyerOffer.findById(offerId).populate('cropId').populate('buyerId');
            if (!offer) throw new UserInputError('Offer not found');
            if (offer.status !== 'PENDING') throw new UserInputError('Offer is not pending');

            const crop: any = offer.cropId;
            if (!crop) throw new UserInputError('Crop not found for offer');

            // Create agri order
            const agriOrder = new AgriOrder({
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

            await BuyerOffer.updateMany(
                { cropId: crop.id, _id: { $ne: offer.id }, status: 'PENDING' },
                { $set: { status: 'REJECTED' } }
            );

            return await AgriOrder.findById(agriOrder.id).populate('cropId').populate('farmerId').populate('buyerId');
        },
        markAgriOrderAdvancePaid: async (_: any, { orderId, paymentReference }: any, context: any) => {
            requireRole(context, ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN']);

            const order = await AgriOrder.findById(orderId).populate('cropId').populate('farmerId').populate('buyerId');
            if (!order) throw new UserInputError('Order not found');

            order.advancePaid = true;
            order.advancePaymentReference = paymentReference;
            order.status = 'ADVANCE_PAID';

            await order.save();

            // NOTE: At this point, admin can separately notify farmer via existing notification service if needed.

            return order;
        },
    },
    Order: {
        user: (parent: any) => parent.userId,
        location: (parent: any) => parent.locationId,
    },
    TimeSlot: {
        location: (parent: any) => parent.locationId,
    },
    Transaction: {
        order: (parent: any) => parent.orderId,
        user: (parent: any) => parent.userId,
    },
    AuditLog: {
        admin: (parent: any) => parent.adminId,
    },
    Crop: {
        farmer: (parent: any, _: any, context: any) => {
            // Only admins can see farmer details
            if (!context.user || !['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                return null;
            }
            return parent.farmerId;
        },
        localRate: (parent: any, _: any, context: any) => {
            if (!context.user || !['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                return null;
            }
            return parent.localRate;
        },
        location: (parent: any, _: any, context: any) => {
            if (!context.user || !['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_ADMIN'].includes(context.user.role)) {
                return null;
            }
            return parent.location;
        },
    },
    BuyerOffer: {
        crop: (parent: any) => parent.cropId,
    },
    AgriOrder: {
        crop: (parent: any) => parent.cropId,
    }
};

export default resolvers;
