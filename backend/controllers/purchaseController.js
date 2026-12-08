const mongoose = require("mongoose");
const purchaseModel = require('../models/purchaseModel');
const catchAsyncError = require('../middlewares/catchAsyncError');
const APIFeature = require('../utils/apiFeature');
const ErrorHandler = require('../utils/ErrorHandler');
const productModel = require('../models/productModel');

const roundMoney = (val) => Math.round((Number(val) + Number.EPSILON) * 100) / 100;

// GET ALL PURCHASES (Restricted to logged-in user)
exports.getPurchase = catchAsyncError(async (req, res, next) => {
    const apiFeatures = new APIFeature(
        purchaseModel.find({ user: req.user.id }).sort({ purchaseDate: -1, createdAt: -1 }),
        req.query
    ).search(['supplierName', 'supplierBillNo']);

    const purchase = await apiFeatures.query;

    res.status(200).json({
        success: true,
        message: "purchase list get successfully",
        total: purchase.length,
        purchase
    });
});

exports.createPurchase = catchAsyncError(async (req, res, next) => {
    const {
        supplierName,
        supplierBillNo,
        purchaseDate,
        paymentStatus,
        paidAmount,
        paymentMode,
        items
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
        console.log("❌ ERROR: No items provided");
        return next(
            new ErrorHandler("No items provided for purchase", 400)
        );
    }

    let grandTotal = 0;
    const purchaseItems = [];
    const bulkOps = [];

    for (const item of items) {
        if (!item || !mongoose.Types.ObjectId.isValid(item.product)) {
            console.log("❌ INVALID PRODUCT ID:", item && item.product);
            return next(
                new ErrorHandler(`Invalid Product ID format`, 400)
            );
        }

        const product = await productModel.findOne({
            _id: item.product,
            user: req.user.id
        });

        if (!product) {
            return next(
                new ErrorHandler(
                    `Product not found with ID: ${item.product}`,
                    404
                )
            );
        }

        const qty = Number(item.quantity);
        const price = Number(item.purchasePrice);

        const rawCf = Number(
            item.conversionFactor !== undefined && item.conversionFactor !== null && item.conversionFactor !== ""
                ? item.conversionFactor
                : (product.conversionFactor || 1)
        );
        const cf = Number.isFinite(rawCf) && rawCf > 0 ? rawCf : (product.conversionFactor || 1);

        const expectedStock = Number(product.stock || 0) + qty;

        if (!Number.isFinite(qty) || qty <= 0) {
            return next(
                new ErrorHandler(
                    `Invalid quantity for ${product.name}`,
                    400
                )
            );
        }

        if (!Number.isFinite(price) || price <= 0) {
            return next(
                new ErrorHandler(
                    `Invalid price for ${product.name}`,
                    400
                )
            );
        }

        const totalAmount = roundMoney(qty * price);
        grandTotal = roundMoney(grandTotal + totalAmount);

        purchaseItems.push({
            product: product._id,
            quantity: qty,
            conversionFactor: cf,
            purchasePrice: price,
            totalAmount
        });

        bulkOps.push({
            updateOne: {
                filter: {
                    _id: product._id,
                    user: req.user.id
                },
                update: {
                    $inc: {
                        stock: qty
                    },
                    $set: {
                        conversionFactor: cf
                    }
                }
            }
        });
    }

    if (bulkOps.length > 0) {
        const bulkResult = await productModel.bulkWrite(bulkOps);
    } else {
        console.log("⚠️ NO BULK OPERATIONS FOUND");
    }

    for (const item of items) {
        const verifyProduct = await productModel.findOne({
            _id: item.product,
            user: req.user.id
        });

        if (verifyProduct) {
            // Verified product exists for user
        } else {
            console.log(
                "❌ Could not find product while verifying:",
                item.product
            );
        }
    }

    const normalizedStatus = paymentStatus === "Due" ? "Due" : "Paid";
    const validModes = ["Cash", "UPI", "Bank"];
    const normalizedMode = validModes.includes(paymentMode) ? paymentMode : "Cash";

    let finalPaidAmount = grandTotal;
    let finalDueAmount = 0;
    let finalStatus = "Paid";

    if (normalizedStatus === "Due") {
        const rawPaid = Number(paidAmount);
        if (!Number.isFinite(rawPaid) || rawPaid < 0) {
            return next(new ErrorHandler("Invalid paid amount", 400));
        }
        if (rawPaid > grandTotal) {
            return next(new ErrorHandler("Paid amount cannot exceed grand total", 400));
        }
        finalPaidAmount = roundMoney(rawPaid);
        finalDueAmount = roundMoney(grandTotal - finalPaidAmount);
        finalStatus = finalDueAmount <= 0 ? "Paid" : "Due";
        if (finalDueAmount <= 0) {
            finalDueAmount = 0;
            finalPaidAmount = grandTotal;
        }
    }

    const parsedDate = purchaseDate ? new Date(purchaseDate) : new Date();
    const validPurchaseDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    const initialHistory = finalPaidAmount > 0
        ? [{ amount: finalPaidAmount, mode: normalizedMode, paidAt: validPurchaseDate }]
        : [];

    const purchase = await purchaseModel.create({
        supplierName,
        supplierBillNo,
        purchaseDate: validPurchaseDate,
        items: purchaseItems,
        grandTotal,
        paymentStatus: finalStatus,
        paidAmount: finalPaidAmount,
        dueAmount: finalDueAmount,
        paymentMode: normalizedMode,
        paymentHistory: initialHistory,
        user: req.user.id
    });

    console.log("✅ PURCHASE RECORD CREATED");
    console.log("Purchase ID:", purchase._id.toString());

    res.status(201).json({
        success: true,
        message: "Purchase created successfully",
        purchase
    });
});

// PAY / EDIT DUE FOR A PURCHASE (Restricted to logged-in user)
exports.payPurchaseDue = catchAsyncError(async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return next(new ErrorHandler("Invalid Purchase ID format", 400));
    }

    const purchase = await purchaseModel.findOne({ _id: req.params.id, user: req.user.id });
    if (!purchase) return next(new ErrorHandler("Purchase not found!", 404));

    const { payAmount, paymentMode, paidDate } = req.body;
    const amountToPay = Number(payAmount);

    if (!Number.isFinite(amountToPay) || amountToPay <= 0) {
        return next(new ErrorHandler("Please enter a valid payment amount greater than 0", 400));
    }

    const currentDue = roundMoney(
        purchase.dueAmount !== undefined && purchase.dueAmount !== null
            ? purchase.dueAmount
            : Math.max(0, Number(purchase.grandTotal || 0) - Number(purchase.paidAmount || 0))
    );

    if (currentDue <= 0) {
        return next(new ErrorHandler("This purchase has no pending due amount", 400));
    }

    if (amountToPay > currentDue) {
        return next(new ErrorHandler(`Payment amount cannot exceed due amount (₹${currentDue.toFixed(2)})`, 400));
    }

    const validModes = ["Cash", "UPI", "Bank"];
    const normalizedMode = validModes.includes(paymentMode) ? paymentMode : (purchase.paymentMode || "Cash");
    const parsedPaidDate = paidDate ? new Date(paidDate) : new Date();
    const validPaidDate = Number.isNaN(parsedPaidDate.getTime()) ? new Date() : parsedPaidDate;

    const updatedPaid = roundMoney((Number(purchase.paidAmount) || 0) + amountToPay);
    const updatedDue = roundMoney(Math.max(0, Number(purchase.grandTotal || 0) - updatedPaid));
    const updatedStatus = updatedDue <= 0 ? "Paid" : "Due";

    purchase.paidAmount = updatedPaid;
    purchase.dueAmount = updatedDue;
    purchase.paymentStatus = updatedStatus;
    purchase.paymentMode = normalizedMode;
    purchase.paymentHistory.push({
        amount: roundMoney(amountToPay),
        mode: normalizedMode,
        paidAt: validPaidDate
    });

    await purchase.save();

    res.status(200).json({
        success: true,
        message: updatedStatus === "Paid" ? "Due cleared! Status updated to Paid" : "Due payment recorded successfully",
        purchase
    });
});

// GET SINGLE PURCHASE (Restricted to logged-in user)
exports.getSinglePurchase = catchAsyncError(async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return next(new ErrorHandler("Invalid Purchase ID format", 400));
    }

    const purchase = await purchaseModel.findOne({ _id: req.params.id, user: req.user.id });
    if (!purchase) return next(new ErrorHandler("Purchase not found!", 404));
    res.status(200).json({ success: true, purchase });
});

// UPDATE PURCHASE (Restricted to logged-in user)
exports.updatePurchase = catchAsyncError(async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return next(new ErrorHandler("Invalid Purchase ID format", 400));
    }

    let purchase = await purchaseModel.findOne({ _id: req.params.id, user: req.user.id });
    if (!purchase) return next(new ErrorHandler("Purchase not found!", 404));

    const updatePayload = {};
    if (req.body.supplierName !== undefined) updatePayload.supplierName = req.body.supplierName;
    if (req.body.supplierBillNo !== undefined) updatePayload.supplierBillNo = req.body.supplierBillNo;
    if (req.body.purchaseDate !== undefined) updatePayload.purchaseDate = req.body.purchaseDate;
    if (req.body.items !== undefined) updatePayload.items = req.body.items;
    if (req.body.grandTotal !== undefined) updatePayload.grandTotal = req.body.grandTotal;
    if (req.body.paidAmount !== undefined) {
        const nextPaid = roundMoney(Number(req.body.paidAmount) || 0);
        const nextTotal = roundMoney(req.body.grandTotal !== undefined ? req.body.grandTotal : purchase.grandTotal);
        const nextDue = roundMoney(Math.max(0, nextTotal - nextPaid));
        updatePayload.paidAmount = nextPaid;
        updatePayload.dueAmount = nextDue;
        updatePayload.paymentStatus = nextDue <= 0 ? "Paid" : "Due";
    }
    if (req.body.paymentStatus !== undefined && req.body.paidAmount === undefined) {
        updatePayload.paymentStatus = req.body.paymentStatus;
    }
    if (req.body.paymentMode !== undefined) {
        updatePayload.paymentMode = req.body.paymentMode;
    }

    purchase = await purchaseModel.findOneAndUpdate(
        { _id: req.params.id, user: req.user.id },
        updatePayload,
        {
            new: true,
            runValidators: true
        }
    );

    res.status(200).json({ success: true, message: "update purchase successfully", purchase });
});

// DELETE PURCHASE (Restricted to logged-in user)
exports.deletePurchase = catchAsyncError(async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return next(new ErrorHandler("Invalid Purchase ID format", 400));
    }

    const purchase = await purchaseModel.findOne({ _id: req.params.id, user: req.user.id });
    if (!purchase) return next(new ErrorHandler("Purchase not found!", 404));

    await purchase.deleteOne();
    res.status(200).json({ success: true, message: "purchase deleted successfully" });
});