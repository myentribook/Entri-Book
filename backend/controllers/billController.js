const mongoose = require('mongoose');
const billModel = require('../models/billModel');
const productModel = require('../models/productModel');
const userModel = require('../models/userModel');
const catchAsyncError = require('../middlewares/catchAsyncError');
const ErrorHandler = require('../utils/ErrorHandler');
const APIFeature = require('../utils/apiFeature');
const axios = require('axios');

const roundTwo = (num) => Number(Number(num || 0).toFixed(2));
const roundFour = (num) => Number(Number(num || 0).toFixed(4));

exports.getBill = catchAsyncError(async (req, res, next) => {
    // Strictly filter by user AND force paymentType to be CASH
    let filter = {
        user: req.user.id,
        paymentType: { $regex: /^cash$/i }
    };

    const apiFeatures = new APIFeature(
        billModel.find(filter).populate('items.product'),
        req.query
    ).search(['customerName', 'invoiceNo']);

    const bills = await apiFeatures.query.sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        message: "Cash bills fetched successfully",
        total: bills.length,
        bills
    });
});

exports.createBill = catchAsyncError(async (req, res, next) => {

    console.log("CREATE BILL REQ BODY:", req.body);

    const {
        customerName,
        customerMobile,
        items,
        paidAmount,
        cgstPercent = 0,
        sgstPercent = 0
    } = req.body || {};

    const paymentType = String(req.body?.paymentType || "CASH").trim().toUpperCase();

    if (!["CASH", "CREDIT"].includes(paymentType)) {
        return next(new ErrorHandler("Invalid payment type", 400));
    }

    if (!customerName?.trim()) {
        return next(new ErrorHandler("Customer name is required", 400));
    }

    if (!Array.isArray(items) || !items.length) {
        return next(new ErrorHandler("Please add at least one product", 400));
    }

    // Mobile number cleaning & validation
    let cleanMobile = String(customerMobile || "").replace(/\D/g, '');

    if (cleanMobile.length === 11 && cleanMobile.startsWith('0')) {
        cleanMobile = cleanMobile.slice(1);
    }

    const mobileRegex = /^(91)?[6-9]\d{9}$/;

    if (!mobileRegex.test(cleanMobile)) {
        return next(new ErrorHandler("Invalid mobile number", 400));
    }

    const formattedMobile = cleanMobile.length === 10
        ? `91${cleanMobile}`
        : cleanMobile;

    let subTotal = 0;
    const billItems = [];
    const allowedSaleTypes = ["bag", "kg"];
    const stockRollbackList = [];

    // Restore stock if bill creation fails after stock has been reduced
    const rollbackStock = async () => {
        for (const entry of [...stockRollbackList].reverse()) {
            try {
                entry.product.stock = entry.previousStock;
                await entry.product.save();
            } catch (rollbackError) {
                console.error("Stock rollback failed:", rollbackError);
            }
        }

        stockRollbackList.length = 0;
    };

    try {
        for (const item of items) {
            const quantity = Number(item?.quantity);
            const price = Number(item?.price); // Per Bag or Per Kg price

            if (
                !Number.isFinite(quantity) ||
                !Number.isFinite(price) ||
                quantity <= 0 ||
                price <= 0
            ) {
                throw new ErrorHandler("Invalid quantity or price", 400);
            }

            const saleTypeLower = String(item?.saleType || "").toLowerCase();

            if (!allowedSaleTypes.includes(saleTypeLower)) {
                throw new ErrorHandler("Invalid sale type", 400);
            }

            if (!item?.product || !mongoose.Types.ObjectId.isValid(item.product)) {
                throw new ErrorHandler("Product not found", 404);
            }

            const product = await productModel.findOne({
                _id: item.product,
                user: req.user.id
            });

            if (!product) {
                throw new ErrorHandler("Product not found", 404);
            }

            let stockToReduce = 0;
            let itemTotal = 0;

            // Fallback to 50 if conversionFactor is missing from product document
            const rawConversion = Number(product.conversionFactor);
            const conversion = Number.isFinite(rawConversion) && rawConversion > 0
                ? rawConversion
                : 50;

            // Stock and Price Calculation for Bag and Kg
            switch (saleTypeLower) {
                case "bag":
                    stockToReduce = quantity;
                    itemTotal = quantity * price;
                    break;

                case "kg":
                    stockToReduce = conversion > 0
                        ? quantity / conversion
                        : quantity;
                    itemTotal = quantity * price;
                    break;

                default:
                    stockToReduce = quantity;
                    itemTotal = quantity * price;
                    break;
            }

            const currentStock = Number(product.stock || 0);

            if (!Number.isFinite(currentStock) || currentStock < stockToReduce) {
                throw new ErrorHandler(
                    `${product.name} has insufficient stock. Available: ${product.stock} bags, Required: ${stockToReduce} bags`,
                    400
                );
            }

            const previousStock = currentStock;
            product.stock = roundFour(currentStock - stockToReduce);

            await product.save();

            stockRollbackList.push({
                product,
                previousStock
            });

            subTotal += itemTotal;

            // HSN Code extraction from Product model variations
            const extractedHsn =
                product.hsnCode ||
                product.HSNCode ||
                product.hsn ||
                "";

            billItems.push({
                product: product._id,
                saleType: item.saleType,
                quantity,
                price,
                hsnCode: extractedHsn,
                total: roundTwo(itemTotal)
            });
        }
    } catch (err) {
        // Restore stock for earlier items if a later item in the same bill fails
        await rollbackStock();
        throw err;
    }

    subTotal = roundTwo(subTotal);

    // Safe float parsing for tax rates
    const rawCgst = parseFloat(cgstPercent);
    const rawSgst = parseFloat(sgstPercent);

    const parsedCgstRate = Number.isFinite(rawCgst) && rawCgst >= 0
        ? rawCgst
        : 0;

    const parsedSgstRate = Number.isFinite(rawSgst) && rawSgst >= 0
        ? rawSgst
        : 0;

    const cgst = roundTwo(subTotal * (parsedCgstRate / 100));
    const sgst = roundTwo(subTotal * (parsedSgstRate / 100));
    const totalTax = roundTwo(cgst + sgst);
    const grandTotal = roundTwo(subTotal + totalTax);

    // CREDIT bills use the amount entered in the Paying Amount field.
    // An empty field means no advance payment (zero); CASH is paid in full.
    const rawPaidInput = paymentType === "CREDIT"
        ? (
            paidAmount === undefined ||
                paidAmount === null ||
                String(paidAmount).trim() === ""
                ? 0
                : paidAmount
        )
        : grandTotal;

    const parsedPaid = Number(
        String(rawPaidInput).replace(/,/g, "").trim()
    );

    console.log("CREATE BILL PAYMENT CHECK:", {
        paymentType,
        receivedPaidAmount: rawPaidInput,
        parsedPaidAmount: parsedPaid,
        grandTotal
    });

    let finalPaidAmount = grandTotal;
    let finalPaymentType = paymentType;

    if (paymentType === "CREDIT") {
        if (!Number.isFinite(parsedPaid) || parsedPaid < 0) {
            await rollbackStock();
            return next(new ErrorHandler("Invalid paying amount", 400));
        }

        if (parsedPaid > grandTotal + 0.001) {
            await rollbackStock();
            return next(
                new ErrorHandler("Paying amount cannot exceed grand total", 400)
            );
        }

        finalPaidAmount = roundTwo(parsedPaid);

        if (finalPaidAmount >= grandTotal - 0.001 && grandTotal > 0) {
            finalPaidAmount = grandTotal;
            finalPaymentType = "CASH";
        }
    }

    const balanceAmount = finalPaymentType === "CASH"
        ? 0
        : roundTwo(Math.max(0, grandTotal - finalPaidAmount));

    // GSTIN extraction from User model variations
    const currentUser = await userModel.findById(req.user.id);

    const gstin =
        currentUser?.gstin ||
        currentUser?.GSTIN ||
        currentUser?.gstNumber ||
        "";

    // Invoice number format: INV-YYMMDD-HHMMSS-MS
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const ms = String(now.getMilliseconds()).padStart(3, '0');

    const invoiceNo = `INV-${yy}${mm}${dd}-${hh}${min}${ss}-${ms}`;

    let bill;

    try {
        bill = await billModel.create({
            invoiceNo,
            gstin,
            customerName: customerName.trim(),
            customerMobile: formattedMobile,
            items: billItems,
            subTotal,
            cgst,
            sgst,
            totalTax,
            grandTotal,
            paymentType: finalPaymentType,
            paidAmount: finalPaidAmount,
            balanceAmount,
            status: balanceAmount <= 0
                ? "PAID"
                : (finalPaidAmount > 0 ? "PARTIAL" : "PENDING"),
            user: req.user.id,
            paymentHistory: finalPaidAmount > 0
                ? [{ amount: finalPaidAmount, date: Date.now() }]
                : []
        });
    } catch (err) {
        // Restore stock if saving the bill document fails
        await rollbackStock();
        throw err;
    }

    res.status(201).json({
        success: true,
        message: "Invoice created successfully",
        bill
    });
});

// ===================== CREATE OPENING CREDIT BILL =====================
exports.createOpeningBill = catchAsyncError(async (req, res, next) => {
    const {
        customerName,
        customerMobile,
        billDate,
        totalAmount,
        paidAmount = 0
    } = req.body || {};

    if (!String(customerName || "").trim()) {
        return next(new ErrorHandler("Customer name is required", 400));
    }

    let cleanMobile = String(customerMobile || "").replace(/\D/g, "");
    if (cleanMobile.length === 11 && cleanMobile.startsWith("0")) {
        cleanMobile = cleanMobile.slice(1);
    }
    if (!/^(91)?[6-9]\d{9}$/.test(cleanMobile)) {
        return next(new ErrorHandler("Invalid mobile number", 400));
    }
    const formattedMobile = cleanMobile.length === 10
        ? `91${cleanMobile}`
        : cleanMobile;

    const grandTotal = roundTwo(Number(totalAmount));
    const parsedPaid =
        paidAmount === undefined || paidAmount === null || String(paidAmount).trim() === ""
            ? 0
            : roundTwo(Number(String(paidAmount).replace(/,/g, "").trim()));

    if (!Number.isFinite(grandTotal) || grandTotal <= 0) {
        return next(new ErrorHandler("Please enter a valid total amount", 400));
    }
    if (!Number.isFinite(parsedPaid) || parsedPaid < 0 || parsedPaid > grandTotal + 0.001) {
        return next(new ErrorHandler("Invalid paid amount", 400));
    }

    const balanceAmount = roundTwo(Math.max(0, grandTotal - parsedPaid));
    const status = balanceAmount <= 0
        ? "PAID"
        : (parsedPaid > 0 ? "PARTIAL" : "PENDING");

    const parsedBillDate = billDate ? new Date(billDate) : new Date();
    const validBillDate = Number.isNaN(parsedBillDate.getTime())
        ? new Date()
        : parsedBillDate;

    const currentUser = await userModel.findById(req.user.id);
    const gstin =
        currentUser?.gstin ||
        currentUser?.GSTIN ||
        currentUser?.gstNumber ||
        "";

    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const invoiceNo = `OPEN-${yy}${mm}${dd}-${Math.floor(1000 + Math.random() * 9000)}`;

    const paymentHistory = parsedPaid > 0
        ? [{ amount: parsedPaid, date: validBillDate }]
        : [{ amount: 0, date: validBillDate }];

    const bill = await billModel.create({
        invoiceNo,
        gstin,
        customerName: customerName.trim(),
        customerMobile: formattedMobile,
        items: [],
        subTotal: 0,
        cgst: 0,
        sgst: 0,
        totalTax: 0,
        grandTotal,
        paymentType: "CREDIT",
        paidAmount: parsedPaid,
        balanceAmount,
        status,
        user: req.user.id,
        paymentHistory
    });

    res.status(201).json({
        success: true,
        message: "Opening credit bill created successfully",
        bill
    });
});

// ===================== GET CREDIT BILLS =====================
exports.getCreditBills = catchAsyncError(async (req, res, next) => {
    const apiFeatures = new APIFeature(
        billModel.find({
            user: req.user.id,
            paymentType: "CREDIT"
        }).populate('items.product'),
        req.query
    ).search(['customerName', 'invoiceNo']);

    const creditBills = await apiFeatures.query.sort({
        balanceAmount: -1,
        createdAt: -1
    });

    // Group CREDIT bills by customer once with dated bill & payment entries
    const allCreditBills = await billModel
        .find({
            user: req.user.id,
            paymentType: "CREDIT"
        })
        .sort({ createdAt: 1 });

    const customerMap = new Map();

    for (const b of allCreditBills) {
        const isOpening = String(b.invoiceNo || "").startsWith("OPEN-") && (!Array.isArray(b.items) || b.items.length === 0);
        const openingDate = Array.isArray(b.paymentHistory) && b.paymentHistory[0]?.date
            ? new Date(b.paymentHistory[0].date)
            : null;
        const billDate = isOpening && openingDate && !Number.isNaN(openingDate.getTime())
            ? openingDate
            : (b.createdAt ? new Date(b.createdAt) : new Date());

        const custName = String(b.customerName || "Customer").trim() || "Customer";
        const custMobile = String(b.customerMobile || "").trim();
        const mobileDigits = custMobile.replace(/\D/g, "");
        const key = mobileDigits || custName.toLowerCase();

        if (!customerMap.has(key)) {
            customerMap.set(key, {
                customerName: custName,
                customerMobile: custMobile,
                totalCredit: 0,
                totalPaid: 0,
                balanceDue: 0,
                bills: []
            });
        }

        const grp = customerMap.get(key);
        const billTotal = roundTwo(b.grandTotal || 0);
        const billPaid = roundTwo(b.paidAmount || 0);
        const billBalance = roundTwo(
            b.balanceAmount ?? Math.max(0, billTotal - billPaid)
        );

        grp.totalCredit = roundTwo(grp.totalCredit + billTotal);
        grp.totalPaid = roundTwo(grp.totalPaid + billPaid);
        grp.balanceDue = roundTwo(grp.balanceDue + billBalance);

        const datedPayments = Array.isArray(b.paymentHistory)
            ? b.paymentHistory
                .filter((ph) => !(isOpening && Number(ph?.amount || 0) === 0))
                .map((ph) => ({
                    amount: roundTwo(ph?.amount || 0),
                    date: ph?.date ? new Date(ph.date) : billDate
                }))
            : [];

        grp.bills.push({
            _id: b._id,
            invoiceNo: b.invoiceNo,
            date: billDate,
            grandTotal: billTotal,
            paidAmount: billPaid,
            balanceAmount: billBalance,
            status: b.status,
            paymentHistory: datedPayments
        });
    }

    const customerStatements = Array.from(customerMap.values());

    res.status(200).json({
        success: true,
        count: creditBills.length,
        creditBills,
        customerStatements
    });
});

// ===================== UPDATE CREDIT BILL PAYMENT =====================
exports.updateCreditBills = catchAsyncError(async (req, res, next) => {
    const { id, billId } = req.params || {};
    const targetId = billId || id;
    const payment = Number(req.body?.paidAmount);

    if (!Number.isFinite(payment) || payment <= 0) {
        return next(new ErrorHandler("Invalid amount", 400));
    }

    if (!targetId || !mongoose.Types.ObjectId.isValid(targetId)) {
        return next(new ErrorHandler("Credit bill not found", 404));
    }

    const bill = await billModel.findOne({
        _id: targetId,
        user: req.user.id
    });

    if (!bill || bill.paymentType !== "CREDIT") {
        return next(new ErrorHandler("Credit bill not found", 404));
    }

    const currentBalance = roundTwo(bill.balanceAmount);

    if (payment > currentBalance + 0.001) {
        return next(new ErrorHandler("Payment exceeds balance", 400));
    }

    const appliedPayment = roundTwo(Math.min(payment, currentBalance));

    bill.paidAmount = roundTwo(
        Number(bill.paidAmount || 0) + appliedPayment
    );

    bill.balanceAmount = roundTwo(
        Math.max(0, Number(bill.grandTotal || 0) - bill.paidAmount)
    );

    if (!Array.isArray(bill.paymentHistory)) {
        bill.paymentHistory = [];
    }

    bill.paymentHistory.push({
        amount: appliedPayment,
        date: Date.now()
    });

    bill.status = bill.balanceAmount <= 0 ? "PAID" : "PARTIAL";

    await bill.save();

    res.status(200).json({
        success: true,
        message: "Payment updated successfully",
        bill
    });
});

exports.shareBillWhatsapp = catchAsyncError(async (req, res, next) => {

    console.log("========== WHATSAPP CONTROLLER REACHED ==========");
    console.log("Bill ID:", req.params?.billId);
    console.log("User ID:", req.user?._id || req.user?.id);

    if (!req.params?.billId || !mongoose.Types.ObjectId.isValid(req.params.billId)) {
        return next(new ErrorHandler("Bill not found", 404));
    }

    // Find the bill belonging to the logged-in user
    const bill = await billModel
        .findOne({
            _id: req.params.billId,
            user: req.user.id
        })
        .populate("items.product");

    if (!bill) {
        return next(new ErrorHandler("Bill not found", 404));
    }

    // Get customer mobile number
    const targetMobile = req.body?.customerMobile || bill.customerMobile;

    if (!targetMobile) {
        return next(
            new ErrorHandler("Customer mobile number is missing", 400)
        );
    }

    // Validate and format Indian mobile number
    const rawNumber = String(targetMobile).replace(/\D/g, "");

    const cleanNumber = rawNumber.startsWith("91") && rawNumber.length === 12
        ? rawNumber.slice(2)
        : (
            rawNumber.startsWith("0") && rawNumber.length === 11
                ? rawNumber.slice(1)
                : rawNumber
        );

    if (!/^[6-9]\d{9}$/.test(cleanNumber)) {
        return next(
            new ErrorHandler("Invalid WhatsApp mobile number", 400)
        );
    }

    const formattedNumber = `91${cleanNumber}`;

    // Check WhatsApp configuration
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    const accessToken = process.env.WHATSAPP_TOKEN?.trim();
    const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v25.0";
    const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
    const templateLanguage = process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim();

    if (!phoneNumberId || !accessToken || !templateName || !templateLanguage) {
        return next(
            new ErrorHandler(
                "WhatsApp configuration is missing. Check backend environment variables.",
                500
            )
        );
    }

    // Prepare 8 template values in exact {{1}} -> {{8}} order
    const customerName = String(bill.customerName || "Customer").trim() || "Customer";

    const billDateObj = bill.createdAt ? new Date(bill.createdAt) : new Date();
    const validDate = Number.isNaN(billDateObj.getTime())
        ? new Date()
        : billDateObj;

    const invoiceDate = validDate
        .toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        })
        .replace(/\//g, ".");

    const rawPayment = String(
        bill.paymentType || bill.paymentMode || "Cash"
    ).trim();

    const paymentMode = rawPayment
        ? rawPayment.charAt(0).toUpperCase() + rawPayment.slice(1).toLowerCase()
        : "Cash";

    const gstin = String(
        bill.gstin || bill.customerGstin || "N/A"
    ).trim() || "N/A";

    const rawItemsText = Array.isArray(bill.items) && bill.items.length > 0
        ? bill.items
            .map((item) => {
                const name =
                    item.product?.name ||
                    item.productName ||
                    item.name ||
                    "Item";

                const unit = item.saleType || "unit";
                const qty = item.quantity ?? 1;
                const amount = Number(item.total ?? item.price * qty ?? 0);

                return `${name} ( ${unit} ) x ${qty} ( ₹${amount} )`;
            })
            .join(", ")
        : "(no data)";

    const itemsSummary = (
        rawItemsText.length > 250
            ? `${rawItemsText.slice(0, 247)}...`
            : rawItemsText
    ).replace(/[\r\n]+/g, " ");

    const subTotalNum = Number(bill.subTotal ?? bill.subtotal ?? 0);

    const subTotal = String(
        Number.isInteger(subTotalNum)
            ? subTotalNum
            : Number(subTotalNum.toFixed(2))
    );

    const totalTaxNum = Number(
        bill.totalTax ??
        bill.taxAmount ??
        bill.tax ??
        ((Number(bill.cgst || 0) + Number(bill.sgst || 0)) || 0)
    );

    const taxFormatted = String(
        Number.isInteger(totalTaxNum)
            ? totalTaxNum
            : Number(totalTaxNum.toFixed(2))
    );

    const grandTotalNum = Number(bill.grandTotal || 0);

    const grandTotal = String(
        Number.isInteger(grandTotalNum)
            ? grandTotalNum
            : Number(grandTotalNum.toFixed(2))
    );

    // Send approved WhatsApp template
    try {
        const response = await axios.post(
            `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
            {
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: formattedNumber,
                type: "template",
                template: {
                    name: templateName,
                    language: {
                        code: templateLanguage
                    },
                    components: [
                        {
                            type: "body",
                            parameters: [
                                { type: "text", text: customerName }, // {{1}}
                                { type: "text", text: invoiceDate },  // {{2}}
                                { type: "text", text: paymentMode },  // {{3}}
                                { type: "text", text: gstin },        // {{4}}
                                { type: "text", text: itemsSummary }, // {{5}}
                                { type: "text", text: subTotal },     // {{6}}
                                { type: "text", text: taxFormatted }, // {{7}}
                                { type: "text", text: grandTotal }    // {{8}}
                            ]
                        }
                    ]
                }
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                },
                timeout: 15000
            }
        );

        return res.status(200).json({
            success: true,
            message: "WhatsApp template message accepted by Meta",
            data: response.data
        });

    } catch (err) {
        const metaError = err.response?.data;

        console.error("========== WHATSAPP API ERROR ==========");
        console.error("HTTP Status:", err.response?.status);
        console.error("Meta Error:", JSON.stringify(metaError, null, 2));
        console.error("Error Message:", err.message);
        console.error("========================================");

        const errorMessage =
            metaError?.error?.message ||
            "Failed to send WhatsApp message";

        return next(
            new ErrorHandler(errorMessage, 502)
        );
    }
});

exports.shareCreditBillWhatsapp = catchAsyncError(async (req, res, next) => {
    const userId = req.user?._id || req.user?.id;

    if (!userId) {
        return next(new ErrorHandler("Unauthorized user", 401));
    }

    if (!req.params?.billId || !mongoose.Types.ObjectId.isValid(req.params.billId)) {
        return next(new ErrorHandler("Bill not found", 404));
    }

    const bill = await billModel
        .findOne({
            _id: req.params.billId,
            user: userId
        })
        .populate("items.product", "name");

    if (!bill) {
        return next(new ErrorHandler("Bill not found", 404));
    }

    const targetMobile = req.body?.customerMobile || bill.customerMobile;
    if (!targetMobile) {
        return next(new ErrorHandler("Customer mobile number is missing", 400));
    }

    const rawNumber = String(targetMobile).replace(/\D/g, "");
    const cleanNumber =
        rawNumber.startsWith("91") && rawNumber.length === 12
            ? rawNumber.slice(2)
            : rawNumber.startsWith("0") && rawNumber.length === 11
              ? rawNumber.slice(1)
              : rawNumber;

    if (!/^[6-9]\d{9}$/.test(cleanNumber)) {
        return next(new ErrorHandler("Invalid WhatsApp mobile number", 400));
    }

    const formattedNumber = `91${cleanNumber}`;

    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    const accessToken = process.env.WHATSAPP_TOKEN?.trim();
    const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v25.0";
    const templateName = process.env.WHATSAPP_CREDIT_TEMPLATE_NAME?.trim() || "entri_credits";
    const templateLanguage =
        process.env.WHATSAPP_CREDIT_TEMPLATE_LANGUAGE?.trim() ||
        process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() ||
        "en";

    if (!phoneNumberId || !accessToken || !templateName || !templateLanguage) {
        return next(
            new ErrorHandler(
                "WhatsApp configuration is missing. Check backend environment variables.",
                500
            )
        );
    }

    const customerName = String(bill.customerName || "Customer").trim() || "Customer";

    const isOpening = String(bill.invoiceNo || "").startsWith("OPEN-") && (!Array.isArray(bill.items) || bill.items.length === 0);
    const openingDate = Array.isArray(bill.paymentHistory) && bill.paymentHistory[0]?.date
        ? new Date(bill.paymentHistory[0].date)
        : null;
    const billDateObj = isOpening && openingDate && !Number.isNaN(openingDate.getTime())
        ? openingDate
        : (bill.createdAt ? new Date(bill.createdAt) : new Date());
    const validDate = Number.isNaN(billDateObj.getTime()) ? new Date() : billDateObj;
    const invoiceDate = validDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });

    const formatMoney = (val) => {
        const num = Number(val ?? 0);
        if (!Number.isFinite(num)) return "0";
        return String(Number.isInteger(num) ? num : Number(num.toFixed(2)));
    };

    const rawItemsText =
        Array.isArray(bill.items) && bill.items.length > 0
            ? bill.items
                  .map((item) => {
                      const unit = String(item.saleType || "unit");
                      const quantity = Number(item.quantity ?? 1);
                      const price = Number(item.price ?? 0);
                      return `${formatMoney(quantity)} ${unit} × ${formatMoney(price)}`;
                  })
                  .join(", ")
            : "(no data)";

    const itemsSummary = (
        rawItemsText.length > 250 ? `${rawItemsText.slice(0, 247)}...` : rawItemsText
    ).replace(/[\r\n]+/g, " ");

    const totalAmountNum = Number(bill.grandTotal ?? bill.subTotal ?? 0);
    const amountPaidNum = Number(bill.paidAmount ?? 0);
    const balanceDueNum = Number(
        bill.balanceAmount ?? Math.max(totalAmountNum - amountPaidNum, 0)
    );

    const rawStatus = String(bill.status || "PENDING").trim().toLowerCase();
    const paymentStatus = rawStatus
        ? rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1)
        : "Pending";

    const bodyParameters = [
        { type: "text", text: customerName },                         // {{1}}
        { type: "text", text: invoiceDate },                          // {{2}}
        { type: "text", text: itemsSummary },                         // {{3}}
        { type: "text", text: `INR ${formatMoney(totalAmountNum)}` }, // {{4}}
        { type: "text", text: `INR ${formatMoney(amountPaidNum)}` },  // {{5}}
        { type: "text", text: `INR ${formatMoney(balanceDueNum)}` },  // {{6}}
        { type: "text", text: paymentStatus }                         // {{7}}
    ];

    try {
        const response = await axios.post(
            `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
            {
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: formattedNumber,
                type: "template",
                template: {
                    name: templateName,
                    language: { code: templateLanguage },
                    components: [{ type: "body", parameters: bodyParameters }]
                }
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                },
                timeout: 15000
            }
        );

        return res.status(200).json({
            success: true,
            message: "WhatsApp credit template message accepted by Meta",
            data: response.data
        });
    } catch (err) {
        const metaError = err.response?.data?.error;
        console.error("WHATSAPP CREDIT API ERROR:", {
            status: err.response?.status,
            code: metaError?.code,
            message: metaError?.message || err.message,
            to: formattedNumber,
            template: templateName
        });

        return next(
            new ErrorHandler(
                metaError?.message || "Failed to send WhatsApp credit message",
                502
            )
        );
    }
});