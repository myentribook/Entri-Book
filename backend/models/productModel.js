// const mongoose = require("mongoose");

// const productSchema = new mongoose.Schema({
//     name: {
//         type: String,
//         required: true,
//         trim: true
//     },

//     hsnCode: {
//         type: String,
//         trim: true,
//         default: ''
//     },

//     // 1 Bag = ? Kg
//     conversionFactor: {
//         type: Number
//     },

//     // Current stock in Kg
//     stock: {
//         type: Number,
//         default: 0
//     },

//     user: {
//         type: mongoose.Schema.Types.ObjectId,
//         ref: "user",
//         required: true
//     }
// }, {
//     timestamps: true
// });

// module.exports = mongoose.model("Product", productSchema);

const mongoose = require("mongoose");

const openingStockSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        default: Date.now
    },
    openingStock: {
        type: Number,
        required: true,
        min: 0
    },
    stockValue: {
        type: Number,
        required: true,
        min: 0,
        default: 0
    }
}, { _id: false });

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },

    hsnCode: {
        type: String,
        trim: true,
        default: ''
    },

    // 1 Bag = ? Kg
    conversionFactor: {
        type: Number
    },

    // Current stock in Kg
    stock: {
        type: Number,
        default: 0
    },

    openingStock: {
        type: openingStockSchema,
        default: null
    },

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("Product", productSchema);