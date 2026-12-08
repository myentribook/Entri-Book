const mongoose = require("mongoose");

const purchaseItemSchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },

    quantity: {
        type: Number,   
        required: true,
        min: 1
    },

    conversionFactor: {
        type: Number,
        required: true,
        min: 1
    },

    purchasePrice: {
        type: Number,
        required: true,
        min: 0
    },

    totalAmount: {
        type: Number,
        required: true,
        min: 0
    }

}, { _id: false });

const paymentHistorySchema = new mongoose.Schema({
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    mode: {
        type: String,
        enum: ["Cash", "UPI", "Bank"],
        default: "Cash"
    },
    paidAt: {
        type: Date,
        default: Date.now
    }
}, { _id: true });

const purchaseSchema = new mongoose.Schema({

    supplierName: {
        type: String,
        required: true,
        trim: true
    },

    supplierBillNo: {
        type: String,
        required: true,
        trim: true
    },

    purchaseDate: {
        type: Date,
        required: true,
        default: Date.now
    },

    items: {
        type: [purchaseItemSchema],
        required: true,
        validate: {
            validator: function (items) {
                return items.length > 0;
            },
            message: "At least one item is required"
        }
    },

    grandTotal: {
        type: Number,
        required: true,
        min: 0
    },

    paymentStatus: {
        type: String,
        enum: ["Paid", "Due"],
        default: "Paid"
    },

    paidAmount: {
        type: Number,
        required: true,
        min: 0,
        default: 0
    },

    dueAmount: {
        type: Number,
        required: true,
        min: 0,
        default: 0
    },

    paymentMode: {
        type: String,
        enum: ["Cash", "UPI", "Bank"],
        default: "Cash"
    },

    paymentHistory: {
        type: [paymentHistorySchema],
        default: []
    },

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Purchase", purchaseSchema);