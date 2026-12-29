// const express = require('express');
// const {
//     createBill,
//     getBill,
//     shareBillWhatsapp,
//     getCreditBills,
//     updateCreditBills
// } = require('../controllers/billController');

// const { isAuthenticatedUser } = require('../middlewares/authenticate');
// const Router = express.Router();

// const { isSubscribed } = require('../middlewares/isSubscribed')

// Router.route('/getBill').get(isAuthenticatedUser,isSubscribed, getBill);
// Router.route('/createBill').post(isAuthenticatedUser, isSubscribed ,  createBill);
// Router.route('/share-whatsapp/:billId').post(isAuthenticatedUser, isSubscribed , shareBillWhatsapp);
// Router.route('/credit').get(isAuthenticatedUser, isSubscribed , getCreditBills);
// Router.route('/bill/credit/:billId').put(isAuthenticatedUser, isSubscribed,  updateCreditBills);

// module.exports = Router;

const express = require('express');
const {
    createBill,
    getBill,
    shareBillWhatsapp,
    getCreditBills,
    updateCreditBills,
    shareCreditBillWhatsapp,
    createOpeningBill
} = require('../controllers/billController');

const { isAuthenticatedUser } = require('../middlewares/authenticate');
const Router = express.Router();
const { isSubscribed } = require('../middlewares/isSubscribed');

Router.route('/getBill').get(isAuthenticatedUser, isSubscribed, getBill);
Router.route('/createBill').post(isAuthenticatedUser, isSubscribed, createBill);
Router.route('/share-whatsapp/:billId').post(isAuthenticatedUser, isSubscribed, shareBillWhatsapp);
Router.route('/credit').get(isAuthenticatedUser, isSubscribed, getCreditBills);
Router.route('/credit/:billId').put(isAuthenticatedUser, isSubscribed, updateCreditBills);
Router.route('/share-whatsapp/credit/:billId').post( isAuthenticatedUser,isSubscribed, shareCreditBillWhatsapp)
Router.route("/bills/opening").post( isAuthenticatedUser, isSubscribed , createOpeningBill);

module.exports = Router;