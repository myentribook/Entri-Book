import { useDispatch, useSelector } from 'react-redux';
import { useState, useEffect, useRef } from 'react';
import { getPurchase, createPurchase, payPurchaseDue } from '../../actions/purchaseActions';
import { clearPurchaseState } from '../../slices/purchaseSlices';
import { getProducts } from '../../actions/productAction';
import toast, { Toaster } from "react-hot-toast";
import Loader from '../layouts/loader';
import '../styles/purchase.css';

const getTodayDateInput = () => {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    const localDate = new Date(now.getTime() - offset * 60 * 1000);
    return localDate.toISOString().split('T')[0];
};

const formatDisplayDate = (dateValue) => {
    if (!dateValue) return '';
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Purchase record date always comes from MongoDB/Mongoose createdAt.
const getRecordDateValue = (item) => {
    if (!item || typeof item !== 'object') return '';
    return item.createdAt || '';
};

const getPurchaseFinancials = (item) => {
    const itemsList = Array.isArray(item?.items) ? item.items : [];
    const itemsTotal = itemsList.reduce(
        (acc, row) => acc + ((Number(row?.quantity) || 0) * (Number(row?.purchasePrice) || 0)),
        0
    );

    const hasExplicitTotal = item?.grandTotal !== undefined && item?.grandTotal !== null && item?.grandTotal !== '';
    const total = hasExplicitTotal ? Number(item.grandTotal) : itemsTotal;
    const safeTotal = Number.isFinite(total) ? total : 0;

    const hasExplicitPaid = item?.paidAmount !== undefined && item?.paidAmount !== null && item?.paidAmount !== '';
    const paid = hasExplicitPaid
        ? Number(item.paidAmount)
        : (item?.paymentStatus === 'Due' ? 0 : safeTotal);
    const safePaid = Number.isFinite(paid) ? paid : 0;

    const hasExplicitDue = item?.dueAmount !== undefined && item?.dueAmount !== null && item?.dueAmount !== '';
    const due = hasExplicitDue
        ? Math.max(0, Number(item.dueAmount))
        : Math.max(0, safeTotal - safePaid);
    const safeDue = Number.isFinite(due) ? due : 0;

    const status = item?.paymentStatus || (safeDue <= 0.009 ? 'Paid' : 'Due');

    return {
        total: Number(safeTotal.toFixed(2)),
        paid: Number(safePaid.toFixed(2)),
        due: Number(safeDue.toFixed(2)),
        status
    };
};

function SlidingSelectOption({ label, className = '', onClick, style = {} }) {
    const containerRef = useRef(null);
    const textRef = useRef(null);
    const [slidePx, setSlidePx] = useState(0);

    useEffect(() => {
        const measure = () => {
            const container = containerRef.current;
            const text = textRef.current;
            if (!container || !text) return;

            const overflow = text.scrollWidth - container.clientWidth;
            setSlidePx(overflow > 2 ? overflow + 10 : 0);
        };

        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, [label]);

    return (
        <div
            ref={containerRef}
            className={`${className} ${slidePx > 0 ? 'pur-can-slide-left' : ''}`}
            style={{
                ...style,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                '--pur-slide-left-distance': `-${slidePx}px`,
            }}
            onClick={onClick}
        >
            <span ref={textRef} className="pur-stock-slide-label">
                {label}
            </span>
        </div>
    );
}

export default function Purchase() {
    const dispatch = useDispatch();

    const { isAuthenticated, user } = useSelector((state) => state?.authState || {});
    const { purchase = [], loading, error, message } = useSelector(state => state?.purchaseState || {});
    const { products = [] } = useSelector(state => state?.productState || { products: [] });

    const safePurchaseList = Array.isArray(purchase) ? purchase : [];
    const safeProductsList = Array.isArray(products) ? products : [];

    const loggedUserName =
        user && typeof user.name === 'string' && user.name.trim() !== ''
            ? user.name.trim()
            : '';
    const loggedUserGst =
        user?.gstin || user?.GSTIN || user?.gstNumber || '';
    const loggedUserMobile =
        user?.mobile || user?.phone || user?.contact || user?.customerMobile || '';

    // Toast logic
    useEffect(() => {
        if (error) {
            toast.error(error);
        }
        if (message) {
            toast.success(message);
        }
    }, [error, message]);

    const [supplierName, setSupplierName] = useState('');
    const [supplierBillNo, setSupplierBillNo] = useState('');
    const [paymentStatus, setPaymentStatus] = useState('Paid');
    const [paidAmountInput, setPaidAmountInput] = useState('');
    const [paymentMode, setPaymentMode] = useState('Cash');
    const [selectedProductId, setSelectedProductId] = useState('');
    const [productSearch, setProductSearch] = useState('');
    const [quantity, setQuantity] = useState('');
    const [conversionFactor, setConversionFactor] = useState('');
    const [purchasePrice, setPurchasePrice] = useState('');
    const [tempItems, setTempItems] = useState([]);
    const [keyword, setKeyword] = useState('');
    const [selectedView, setSelectedView] = useState(null);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const dropdownRef = useRef(null);

    const [supplierDropdownOpen, setSupplierDropdownOpen] = useState(false);
    const supplierDropdownRef = useRef(null);

    const [paymentStatusDropdownOpen, setPaymentStatusDropdownOpen] = useState(false);
    const paymentStatusDropdownRef = useRef(null);

    const [paymentModeDropdownOpen, setPaymentModeDropdownOpen] = useState(false);
    const paymentModeDropdownRef = useRef(null);

    // Pay Due Modal State
    const [dueModalPurchase, setDueModalPurchase] = useState(null);
    const [payDueAmount, setPayDueAmount] = useState('');
    const [payDueMode, setPayDueMode] = useState('Cash');
    const [payDueDate, setPayDueDate] = useState(getTodayDateInput);

    // Purchase Statement Modal State
    const [statementOpen, setStatementOpen] = useState(false);
    const [stmtSupplier, setStmtSupplier] = useState('ALL');
    const [stmtSupplierInput, setStmtSupplierInput] = useState('');
    const [stmtSupplierDropdownOpen, setStmtSupplierDropdownOpen] = useState(false);
    const stmtSupplierDropdownRef = useRef(null);
    const [stmtFromDate, setStmtFromDate] = useState('');
    const [stmtToDate, setStmtToDate] = useState('');
    const [stmtStatus, setStmtStatus] = useState('ALL');

    useEffect(() => {
        if (isAuthenticated === false) {
            setSupplierName('');
            setSupplierBillNo('');
            setPaymentStatus('Paid');
            setPaidAmountInput('');
            setPaymentMode('Cash');
            setSelectedProductId('');
            setProductSearch('');
            setQuantity('');
            setConversionFactor('');
            setPurchasePrice('');
            setTempItems([]);
            setKeyword('');
            setSelectedView(null);
            setDueModalPurchase(null);
            setStatementOpen(false);
            setStmtSupplier('ALL');
            setStmtSupplierInput('');
            setStmtSupplierDropdownOpen(false);
            setDropdownOpen(false);
            setSupplierDropdownOpen(false);
            setPaymentStatusDropdownOpen(false);
            setPaymentModeDropdownOpen(false);
            dispatch(clearPurchaseState());
        }
    }, [isAuthenticated, dispatch]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setDropdownOpen(false);
            }
            if (supplierDropdownRef.current && !supplierDropdownRef.current.contains(e.target)) {
                setSupplierDropdownOpen(false);
            }
            if (stmtSupplierDropdownRef.current && !stmtSupplierDropdownRef.current.contains(e.target)) {
                setStmtSupplierDropdownOpen(false);
            }
            if (paymentStatusDropdownRef.current && !paymentStatusDropdownRef.current.contains(e.target)) {
                setPaymentStatusDropdownOpen(false);
            }
            if (paymentModeDropdownRef.current && !paymentModeDropdownRef.current.contains(e.target)) {
                setPaymentModeDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        dispatch(getPurchase());
        dispatch(getProducts());

        return () => {
            dispatch(clearPurchaseState());
        };
    }, [dispatch]);

    const handleAddTemp = () => {
        if (!selectedProductId || !quantity || !purchasePrice) return toast.error("Please fill all product fields");
        const selectedProduct = safeProductsList.find(p => String(p?._id) === String(selectedProductId));
        const q = Number(quantity);
        const p = Number(purchasePrice);
        const cf = Number(conversionFactor !== '' ? conversionFactor : (selectedProduct?.conversionFactor ?? ''));

        const newItem = {
            product: selectedProductId,
            productName: selectedProduct?.name || '',
            quantity: Number.isFinite(q) ? q : 0,
            conversionFactor: Number.isFinite(cf) ? cf : 0,
            purchasePrice: Number.isFinite(p) ? p : 0,
            amount: (Number.isFinite(q) ? q : 0) * (Number.isFinite(p) ? p : 0)
        };

        setTempItems([...tempItems, newItem]);
        setQuantity(''); setConversionFactor(''); setPurchasePrice(''); setSelectedProductId(''); setProductSearch('');
    };

    const handleRemoveTempItem = (indexToRemove) => {
        setTempItems(prev => prev.filter((_, idx) => idx !== indexToRemove));
    };

    const handleSavePurchase = () => {
        if (!supplierName || !supplierBillNo || tempItems.length === 0) return toast.error("Fill all fields and add items");

        const mergedItemsMap = {};

        tempItems.forEach(item => {
            if (!item || typeof item !== 'object') return;
            const itemQty = Number(item.quantity) || 0;
            const itemAmt = Number(item.amount) || 0;
            if (mergedItemsMap[item.product]) {
                mergedItemsMap[item.product].quantity += itemQty;
                mergedItemsMap[item.product].amount += itemAmt;
            } else {
                mergedItemsMap[item.product] = { ...item, quantity: itemQty, amount: itemAmt };
            }
        });

        const finalItems = Object.values(mergedItemsMap);
        const billTotal = finalItems.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);

        let computedPaid = billTotal;
        let computedDue = 0;
        let finalStatus = 'Paid';

        if (paymentStatus === 'Due') {
            const enteredPaid = paidAmountInput === '' ? 0 : Number(paidAmountInput);
            if (!Number.isFinite(enteredPaid) || enteredPaid < 0) {
                return toast.error("Enter a valid paid amount");
            }
            if (enteredPaid > billTotal) {
                return toast.error("Paid amount cannot exceed total bill amount");
            }
            computedPaid = enteredPaid;
            computedDue = Math.max(0, billTotal - computedPaid);
            finalStatus = computedDue <= 0 ? 'Paid' : 'Due';
        }

        const purchaseData = {
            supplierName,
            supplierBillNo,
            paymentStatus: finalStatus,
            paidAmount: computedPaid,
            dueAmount: computedDue,
            paymentMode,
            items: finalItems.map(item => ({
                product: item.product,
                quantity: item.quantity,
                conversionFactor: item.conversionFactor,
                purchasePrice: item.purchasePrice
            }))
        };

        Promise.resolve(dispatch(createPurchase(purchaseData))).then(() => {
            dispatch(getPurchase());
            dispatch(getProducts());
        });

        setTempItems([]);
        setSupplierName('');
        setSupplierBillNo('');
        setPaymentStatus('Paid');
        setPaidAmountInput('');
        setPaymentMode('Cash');
    };

    const openPayDueModal = (purchaseItem) => {
        const fin = getPurchaseFinancials(purchaseItem);
        setDueModalPurchase(purchaseItem);
        setPayDueAmount(fin.due > 0 ? String(fin.due) : '');
        setPayDueMode(purchaseItem?.paymentMode || 'Cash');
        setPayDueDate(getTodayDateInput());
    };

    const handleConfirmPayDue = () => {
        if (!dueModalPurchase?._id) return;
        const fin = getPurchaseFinancials(dueModalPurchase);
        const amt = Number(payDueAmount);

        if (!Number.isFinite(amt) || amt <= 0) {
            return toast.error("Enter a valid payment amount");
        }
        if (amt > fin.due) {
            return toast.error(`Amount cannot exceed due (₹${fin.due.toFixed(2)})`);
        }

        Promise.resolve(
            dispatch(
                payPurchaseDue(dueModalPurchase._id, {
                    payAmount: amt,
                    paymentMode: payDueMode,
                    paidDate: payDueDate || getTodayDateInput()
                })
            )
        ).then(() => {
            dispatch(getPurchase());
            setDueModalPurchase(null);
            setPayDueAmount('');
        });
    };

    const tempBillTotal = tempItems.reduce((sum, row) => sum + (Number(row?.amount) || 0), 0);
    const previewPaid = paymentStatus === 'Paid'
        ? tempBillTotal
        : Math.min(tempBillTotal, Math.max(0, Number(paidAmountInput) || 0));
    const previewDue = Math.max(0, tempBillTotal - previewPaid);

    const numericQty = Number(quantity);
    const numericPrice = Number(purchasePrice);
    const hasValidNumbers = quantity !== '' && purchasePrice !== '' && Number.isFinite(numericQty) && Number.isFinite(numericPrice);
    const computedAmount = hasValidNumbers ? (numericQty * numericPrice).toFixed(2) : "0.00";
    const hasActiveAmount = Boolean(hasValidNumbers && numericQty * numericPrice > 0);
    const filteredProductsList = safeProductsList.filter(p =>
        String(p?.name || '').toLowerCase().includes(String(productSearch || '').trim().toLowerCase())
    );
    const supplierNamesList = Array.from(
        new Set(
            safePurchaseList
                .map(item => String(item?.supplierName ?? '').trim())
                .filter(name => name.length > 0)
        )
    );
    const filteredSuppliersList = supplierNamesList.filter(name =>
        name.toLowerCase().includes(String(supplierName || '').toLowerCase())
    );
    const filteredStmtSuppliersList = supplierNamesList.filter(name =>
        name.toLowerCase().includes(String(stmtSupplierInput || '').trim().toLowerCase())
    );
    const safeKeyword = String(keyword || '').toLowerCase();

    // Statement filtered rows & summary
    const filteredStatementRows = safePurchaseList.filter((item) => {
        const fin = getPurchaseFinancials(item);
        const itemSupplier = String(item?.supplierName || '').trim();
        const typedSupplier = String(stmtSupplierInput || '').trim().toLowerCase();

        if (stmtSupplier !== 'ALL' && itemSupplier !== stmtSupplier) {
            return false;
        }
        if (stmtSupplier === 'ALL' && typedSupplier && !itemSupplier.toLowerCase().includes(typedSupplier)) {
            return false;
        }
        if (stmtStatus !== 'ALL' && fin.status !== stmtStatus) {
            return false;
        }
        const rawDate = getRecordDateValue(item);
        if (rawDate && (stmtFromDate || stmtToDate)) {
            const parsedItemDate = new Date(rawDate);
            if (!Number.isNaN(parsedItemDate.getTime())) {
                const itemTime = parsedItemDate.setHours(0, 0, 0, 0);
                if (stmtFromDate) {
                    const fromTime = new Date(stmtFromDate).setHours(0, 0, 0, 0);
                    if (itemTime < fromTime) return false;
                }
                if (stmtToDate) {
                    const toTime = new Date(stmtToDate).setHours(23, 59, 59, 999);
                    if (itemTime > toTime) return false;
                }
            }
        }
        return true;
    });

    const statementSummary = filteredStatementRows.reduce(
        (acc, item) => {
            const fin = getPurchaseFinancials(item);
            acc.totalPurchase += fin.total;
            acc.totalPaid += fin.paid;
            acc.totalDue += fin.due;
            return acc;
        },
        { totalPurchase: 0, totalPaid: 0, totalDue: 0 }
    );

    const buildPurchaseStatementTemplateHtml = () => {
        const statementDateStr = formatDisplayDate(new Date());
        const refNoStr = `PUR-STMT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
        const supplierScopeLabel =
            stmtSupplier !== 'ALL'
                ? stmtSupplier
                : (String(stmtSupplierInput || '').trim() || '');

        const rowsHtml =
            filteredStatementRows.length === 0
                ? ''
                : filteredStatementRows
                    .map((item) => {
                        const fin = getPurchaseFinancials(item);
                        const supName = String(item?.supplierName || '').trim();
                        const billNo = item?.supplierBillNo || '';
                        const dateStr = formatDisplayDate(getRecordDateValue(item));
                        const itemPaymentMode = item?.paymentMode || '';

                        const metaParts = [];
                        if (dateStr) metaParts.push(`Date: ${dateStr}`);
                        if (fin.status) metaParts.push(`Status: ${fin.status}`);

                        const titleParts = [];
                        if (supName) titleParts.push(supName);
                        if (billNo) titleParts.push(`Bill No: ${billNo}`);

                        return `
                              <tr>
                                  <td>
                                      <div class="tpl-item-main">${titleParts.join(' • ')}</div>
                                      <div class="tpl-item-sub">${metaParts.join(' • ')}</div>
                                  </td>
                                  <td class="tpl-num">₹${fin.total.toFixed(2)}</td>
                                  <td class="tpl-num">₹${fin.paid.toFixed(2)}</td>
                                  <td class="tpl-num">${itemPaymentMode}</td>
                                  <td class="tpl-num">₹${fin.due.toFixed(2)}</td>
                              </tr>
                          `;
                    })
                    .join('');

        const statementBodyHtml =
            filteredStatementRows.length === 0
                ? `<div class="tpl-empty">No data</div>`
                : `
                    <table class="tpl-table">
                        <thead>
                            <tr>
                                <th class="tpl-left">Description</th>
                                <th class="tpl-num">Total</th>
                                <th class="tpl-num">Paid</th>
                                <th class="tpl-num">Payment</th>
                                <th class="tpl-num">Due</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>

                    <div class="tpl-summary-wrap">
                        <div class="tpl-summary-row">
                            <span class="tpl-summary-label">Total Purchase</span>
                            <span class="tpl-summary-val">₹${statementSummary.totalPurchase.toFixed(2)}</span>
                        </div>
                        <div class="tpl-summary-row">
                            <span class="tpl-summary-label">Total Paid</span>
                            <span class="tpl-summary-val">₹${statementSummary.totalPaid.toFixed(2)}</span>
                        </div>
                        <div class="tpl-total-row">
                            <span class="tpl-total-label">Total Amount Due</span>
                            <span class="tpl-total-val">₹${statementSummary.totalDue.toFixed(2)}</span>
                        </div>
                    </div>
                `;

        return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Purchase Statement - ${refNoStr}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 40px 48px;
    background: #ececec;
    color: #262626;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  }
  .tpl-sheet {
    max-width: 780px;
    margin: 0 auto;
    background: #ececec;
    padding: 12px 16px;
  }
  .tpl-doc-title {
    font-size: 46px;
    font-weight: 500;
    letter-spacing: -0.02em;
    color: #2b2b2b;
    margin: 0 0 12px 0;
    line-height: 1.05;
  }
  .tpl-meta-row {
    display: flex;
    gap: 44px;
    font-size: 12.5px;
    color: #525252;
    margin-bottom: 34px;
  }
  .tpl-parties-row {
    display: flex;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 34px;
    font-size: 12.5px;
    line-height: 1.55;
    color: #3f3f46;
  }
  .tpl-party-title {
    font-weight: 500;
    color: #262626;
  }
  .tpl-party-line {
    color: #525252;
  }
  .tpl-right {
    text-align: right;
  }
  .tpl-table {
    width: 100%;
    border-collapse: collapse;
  }
  .tpl-table th {
    font-size: 12px;
    font-weight: 500;
    color: #525252;
    padding: 10px 4px;
    border-bottom: 1px solid #c9c9c9;
  }
  .tpl-table td {
    padding: 14px 4px;
    border-bottom: 1px solid #cfcfcf;
    vertical-align: top;
    font-size: 12.5px;
    color: #2b2b2b;
  }
  .tpl-left {
    text-align: left;
  }
  .tpl-num {
    text-align: right;
    white-space: nowrap;
    width: 110px;
  }
  .tpl-item-main {
    font-weight: 400;
    color: #262626;
    margin-bottom: 3px;
  }
  .tpl-item-sub {
    font-size: 11.5px;
    color: #6b7280;
  }
  .tpl-summary-wrap {
    margin-top: 12px;
  }
  .tpl-summary-row {
    display: flex;
    justify-content: flex-end;
    gap: 56px;
    padding: 10px 4px;
    font-size: 12.5px;
    color: #3f3f46;
  }
  .tpl-summary-label {
    color: #525252;
  }
  .tpl-summary-val {
    min-width: 110px;
    text-align: right;
    color: #262626;
  }
  .tpl-total-row {
    display: flex;
    justify-content: flex-end;
    align-items: baseline;
    gap: 44px;
    padding: 16px 4px 8px 4px;
    border-top: 1px solid #c9c9c9;
    margin-top: 6px;
  }
  .tpl-total-label {
    font-size: 12.5px;
    color: #3f3f46;
  }
  .tpl-total-val {
    font-size: 24px;
    font-weight: 500;
    color: #262626;
    min-width: 110px;
    text-align: right;
  }
  .tpl-empty {
    border-top: 1px solid #c9c9c9;
    border-bottom: 1px solid #c9c9c9;
    padding: 28px 12px;
    text-align: center;
    font-size: 13px;
    color: #525252;
  }
  @media print {
    body {
      padding: 16px 24px;
      background: #ffffff;
    }
    .tpl-sheet {
      background: #ffffff;
      padding: 0;
      max-width: 100%;
    }
  }
</style>
</head>
<body>
  <div class="tpl-sheet">
    <h1 class="tpl-doc-title">entribook statement</h1>
    <div class="tpl-meta-row">
      <span>no. ${refNoStr}</span>
      <span>${statementDateStr}</span>
    </div>

    <div class="tpl-parties-row">
      <div class="tpl-party-col">
        ${supplierScopeLabel ? `<div class="tpl-party-title">${supplierScopeLabel}</div>` : ''}
        <div class="tpl-party-line">Purchase Statement</div>
        <div class="tpl-party-line">Purchase Bills: ${filteredStatementRows.length}</div>
      </div>
      <div class="tpl-party-col tpl-right">
        ${loggedUserName ? `<div class="tpl-party-title">${loggedUserName}</div>` : ''}
        ${loggedUserGst ? `<div class="tpl-party-line">GSTIN: ${loggedUserGst}</div>` : ''}
        ${loggedUserMobile ? `<div class="tpl-party-line">Mobile: ${loggedUserMobile}</div>` : ''}
      </div>
    </div>

    ${statementBodyHtml}
  </div>
</body>
</html>`;
    };

    const handlePrintStatement = () => {
        const htmlContent = buildPurchaseStatementTemplateHtml();
        const printWindow = window.open('', '_blank', 'width=860,height=700');
        if (!printWindow) {
            window.print();
            return;
        }
        printWindow.document.open();
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.focus();
        printWindow.onload = () => {
            printWindow.print();
        };
        setTimeout(() => {
            if (!printWindow.closed) {
                printWindow.print();
            }
        }, 250);
    };

    const handleDownloadStatement = () => {
        const htmlContent = buildPurchaseStatementTemplateHtml();
        const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `purchase-statement-${new Date().toISOString().slice(0, 10)}.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="pur-stock-shell">
            <Toaster />

            {/* Detail Modal - Controlled via selectedView state */}
            {selectedView && (() => {
                const viewFin = getPurchaseFinancials(selectedView);
                const viewDate = formatDisplayDate(getRecordDateValue(selectedView));
                return (
                    <div className="pur-stock-modal-backdrop pur-detail-backdrop">
                        <div className="pur-detail-modal">
                            <h3 className="pur-detail-title">Purchase Details</h3>
                            <>
                                {viewDate && <p className="pur-detail-meta"><strong>Date:</strong> {viewDate}</p>}
                                <p className="pur-detail-meta"><strong>Supplier:</strong> {selectedView.supplierName || ''}</p>
                                <p className="pur-detail-meta"><strong>Bill No:</strong> {selectedView.supplierBillNo || ''}</p>
                                <p className="pur-detail-meta"><strong>Items Count:</strong> {Array.isArray(selectedView.items) ? selectedView.items.length : 0}</p>
                                <ul className="pur-detail-items-list">
                                    {Array.isArray(selectedView.items) && selectedView.items.map((item, index) => {
                                        const productDetail = safeProductsList.find(p => String(p?._id) === String(item?.product));
                                        const finalProductName = item?.productName || productDetail?.name || '';

                                        const itemQty = Number(item?.quantity) || 0;
                                        const itemPrice = Number(item?.purchasePrice) || 0;
                                        const subTotal = itemQty * itemPrice;

                                        return (
                                            <li key={item?._id || item?.product || index} className="pur-detail-item-row">
                                                {finalProductName && <><strong>{finalProductName}</strong><br /></>}
                                                {itemQty} x {itemPrice} = {subTotal.toFixed(2)}
                                            </li>
                                        );
                                    })}
                                </ul>
                                <p className="pur-detail-grand-total">
                                    <strong>Grand Total: ₹{viewFin.total.toFixed(2)}</strong>
                                </p>
                                <p className="pur-detail-status-line">
                                    <strong>Status:</strong>{' '}
                                    <span className={`pur-status-badge ${viewFin.status === 'Paid' ? 'pur-status-badge--paid' : 'pur-status-badge--due'}`}>
                                        {viewFin.status}
                                    </span>
                                    {' '}— Paid: ₹{viewFin.paid.toFixed(2)} | Due: ₹{viewFin.due.toFixed(2)}
                                </p>
                            </>
                            <div className="pur-modal-actions">
                                {viewFin.due > 0 && (
                                    <button
                                        type="button"
                                        className="pur-detail-pay-due-btn"
                                        onClick={() => {
                                            const target = selectedView;
                                            setSelectedView(null);
                                            openPayDueModal(target);
                                        }}
                                    >
                                        Pay Due
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="pur-stock-action-btn pur-stock-btn-primary pur-modal-btn-flex"
                                    onClick={() => setSelectedView(null)}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Pay Due Modal */}
            {dueModalPurchase && (() => {
                const dueFin = getPurchaseFinancials(dueModalPurchase);
                return (
                    <div className="pur-stock-modal-backdrop pur-due-backdrop">
                        <div className="pur-due-modal">
                            <h3 className="pur-due-title">Pay Due</h3>
                            <p className="pur-due-line"><strong>Supplier:</strong> {dueModalPurchase.supplierName || ''}{dueModalPurchase.supplierBillNo ? ` (${dueModalPurchase.supplierBillNo})` : ''}</p>
                            <p className="pur-due-line"><strong>Total:</strong> ₹{dueFin.total.toFixed(2)} | <strong>Paid:</strong> ₹{dueFin.paid.toFixed(2)}</p>
                            <p className="pur-due-pending-line"><strong>Pending Due:</strong> <span className="pur-due-pending-amount">₹{dueFin.due.toFixed(2)}</span></p>

                            <div className="pur-stock-field-group pur-due-field-gap">
                                <input
                                    type="number"
                                    className="pur-stock-field-control"
                                    value={payDueAmount}
                                    onChange={(e) => setPayDueAmount(e.target.value)}
                                    placeholder=" "
                                />
                                <label className="pur-stock-floating-label">Pay Amount (₹)</label>
                            </div>

                            <div className="pur-stock-field-group pur-due-field-gap">
                                <select
                                    className="pur-stock-field-control"
                                    value={payDueMode}
                                    onChange={(e) => setPayDueMode(e.target.value)}
                                >
                                    <option value="Cash">Cash</option>
                                    <option value="UPI">UPI</option>
                                    <option value="Bank">Bank</option>
                                </select>
                                <label className="pur-stock-floating-label">Payment Mode</label>
                            </div>

                            <div className="pur-stock-field-group pur-due-date-gap">
                                <input
                                    type="date"
                                    className="pur-stock-field-control"
                                    value={payDueDate}
                                    onChange={(e) => setPayDueDate(e.target.value)}
                                />
                                <label className="pur-stock-floating-label">Paid Date</label>
                            </div>

                            <div className="pur-modal-actions--compact">
                                <button
                                    type="button"
                                    className="pur-due-save-btn"
                                    onClick={handleConfirmPayDue}
                                >
                                    Save Payment
                                </button>
                                <button
                                    type="button"
                                    className="pur-stock-action-btn pur-stock-btn-detail pur-modal-btn-flex"
                                    onClick={() => setDueModalPurchase(null)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Purchase Statement Modal */}
            {statementOpen && (
                <div className="pur-stock-stmt-backdrop">
                    <div id="purchaseStatementPrintableArea" className="pur-stock-stmt-dialog">
                        <div className="pur-stock-stmt-header">
                            <div>
                                <div className="pur-stock-stmt-company">Purchase Statement</div>
                                <div className="pur-stock-stmt-meta">Filtered purchase bills & due summary</div>
                            </div>
                            <div className="pur-stock-stmt-actions pur-stock-no-print">
                                <button
                                    type="button"
                                    className="pur-stock-stmt-btn pur-stock-stmt-btn-primary"
                                    onClick={handleDownloadStatement}
                                >
                                    <i className="fa-solid fa-download"></i> Download
                                </button>
                                <button
                                    type="button"
                                    className="pur-stock-stmt-btn pur-stock-stmt-btn-primary"
                                    onClick={handlePrintStatement}
                                >
                                    <i className="fa-solid fa-print"></i> Print
                                </button>
                                <button
                                    type="button"
                                    className="pur-stock-stmt-btn pur-stock-stmt-btn-secondary"
                                    onClick={() => setStatementOpen(false)}
                                >
                                    Close
                                </button>
                            </div>
                        </div>

                        {/* Statement Filters */}
                        <div className="pur-stock-stmt-filters pur-stock-no-print">
                            <div className="pur-stock-field-group" ref={stmtSupplierDropdownRef}>
                                <input
                                    type="text"
                                    className="pur-stock-field-control pur-stock-combo-control"
                                    value={stmtSupplierInput}
                                    onFocus={() => setStmtSupplierDropdownOpen(true)}
                                    onChange={(e) => {
                                        setStmtSupplierInput(e.target.value);
                                        setStmtSupplier('ALL');
                                        setStmtSupplierDropdownOpen(true);
                                    }}
                                    placeholder=" "
                                />
                                <button
                                    type="button"
                                    aria-label="Toggle supplier dropdown"
                                    className="pur-stock-combo-btn"
                                    onClick={() => setStmtSupplierDropdownOpen(prev => !prev)}
                                >
                                    <i className={`fa-solid ${stmtSupplierDropdownOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
                                </button>
                                <label className="pur-stock-floating-label">Supplier</label>

                                {stmtSupplierDropdownOpen && (
                                    <div className="pur-stock-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                                        <SlidingSelectOption
                                            className={`pur-stock-dropdown-item ${stmtSupplier === 'ALL' && !stmtSupplierInput ? 'is-active' : ''}`}
                                            onClick={() => {
                                                setStmtSupplier('ALL');
                                                setStmtSupplierInput('');
                                                setStmtSupplierDropdownOpen(false);
                                            }}
                                            label="All Suppliers"
                                        />
                                        {filteredStmtSuppliersList.length > 0 ? filteredStmtSuppliersList.map((name, idx) => (
                                            <SlidingSelectOption
                                                key={`${name}-${idx}`}
                                                className={`pur-stock-dropdown-item ${stmtSupplier === name || stmtSupplierInput === name ? 'is-active' : ''}`}
                                                onClick={() => {
                                                    setStmtSupplier(name);
                                                    setStmtSupplierInput(name);
                                                    setStmtSupplierDropdownOpen(false);
                                                }}
                                                label={name}
                                            />
                                        )) : (
                                            <div className="pur-stock-dropdown-item pur-dropdown-empty">
                                                No matching supplier
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="pur-stock-field-group">
                                <input
                                    type="date"
                                    className="pur-stock-field-control"
                                    value={stmtFromDate}
                                    onChange={(e) => setStmtFromDate(e.target.value)}
                                />
                                <label className="pur-stock-floating-label">From Date</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <input
                                    type="date"
                                    className="pur-stock-field-control"
                                    value={stmtToDate}
                                    onChange={(e) => setStmtToDate(e.target.value)}
                                />
                                <label className="pur-stock-floating-label">To Date</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <select
                                    className="pur-stock-field-control"
                                    value={stmtStatus}
                                    onChange={(e) => setStmtStatus(e.target.value)}
                                >
                                    <option value="ALL">All Status</option>
                                    <option value="Paid">Paid</option>
                                    <option value="Due">Due</option>
                                </select>
                                <label className="pur-stock-floating-label">Status</label>
                            </div>
                        </div>

                        {/* Summary Cards */}
                        <div className="pur-stock-stmt-summary-grid">
                            <div className="pur-stock-stmt-summary-card">
                                <div className="pur-stock-stmt-summary-label">Total Purchase</div>
                                <div className="pur-stock-stmt-summary-value">₹{statementSummary.totalPurchase.toFixed(2)}</div>
                            </div>
                            <div className="pur-stock-stmt-summary-card">
                                <div className="pur-stock-stmt-summary-label">Total Paid</div>
                                <div className="pur-stock-stmt-summary-value">₹{statementSummary.totalPaid.toFixed(2)}</div>
                            </div>
                            <div className="pur-stock-stmt-summary-card">
                                <div className="pur-stock-stmt-summary-label">Total Due</div>
                                <div className="pur-stock-stmt-summary-value">₹{statementSummary.totalDue.toFixed(2)}</div>
                            </div>
                        </div>

                        {/* Statement Table */}
                        <div className="pur-stock-table-scroll pur-stock-stmt-bills-table pur-stmt-table-wrap">
                            <table className="pur-stock-grid-table">
                                <thead>
                                    <tr>
                                        <th className="pur-stock-th pur-nowrap">DATE</th>
                                        <th className="pur-stock-th pur-nowrap">SUPPLIER</th>
                                        <th className="pur-stock-th pur-nowrap">BILL NO</th>
                                        <th className="pur-stock-th pur-nowrap">BILL AMOUNT</th>
                                        <th className="pur-stock-th pur-nowrap">PAID AMOUNT</th>
                                        <th className="pur-stock-th pur-nowrap">DUE AMOUNT</th>
                                        <th className="pur-stock-th pur-nowrap">STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredStatementRows.length > 0 ? filteredStatementRows.map((row, idx) => {
                                        const fin = getPurchaseFinancials(row);
                                        return (
                                            <tr key={row?._id || row?.id || idx}>
                                                <td className="pur-stock-td pur-nowrap" data-label="Date"><span className="pur-td-val">{formatDisplayDate(getRecordDateValue(row))}</span></td>
                                                <td className="pur-stock-td pur-nowrap" data-label="Supplier"><span className="pur-td-val">{row?.supplierName || ''}</span></td>
                                                <td className="pur-stock-td pur-nowrap" data-label="Bill No"><span className="pur-td-val">{row?.supplierBillNo || ''}</span></td>
                                                <td className="pur-stock-td pur-nowrap" data-label="Bill Amount"><span className="pur-td-val">₹{fin.total.toFixed(2)}</span></td>
                                                <td className="pur-stock-td pur-nowrap" data-label="Paid Amount"><span className="pur-td-val">₹{fin.paid.toFixed(2)}</span></td>
                                                <td className="pur-stock-td pur-nowrap" data-label="Due Amount"><span className="pur-td-val">₹{fin.due.toFixed(2)}</span></td>
                                                <td className="pur-stock-td pur-nowrap" data-label="Status">
                                                    <span className="pur-td-val">
                                                        <span className={`pur-status-badge pur-status-badge--nowrap ${fin.status === 'Paid' ? 'pur-status-badge--paid' : 'pur-status-badge--due'}`}>
                                                            {fin.status}
                                                        </span>
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    }) : (
                                        <tr>
                                            <td colSpan="7" className="pur-stock-td pur-stock-empty-td">
                                                <div className="pur-stock-empty-box">
                                                    <i className="fa-regular fa-file-lines"></i>
                                                    <span>No statement records found</span>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {loading ? <Loader /> : (
                <>
                    {/* Left-Aligned Header Section */}
                    <div className="pur-stock-header">
                        <div className="bill-mgr-badge-icon"><i class="fa-solid fa-file-invoice-dollar"></i></div>
                        <div className="pur-stock-title-group">
                            <h1 className="pur-stock-title">Purchase Management</h1>
                            <p className="pur-stock-subtitle">
                                Create, manage, and track your supplier purchases and stock inventories seamlessly.
                            </p>
                            <p className="pur-stock-subtitle">
                                Read before adding a purchase:<br />
                                - <b>Bottled items:</b> Don't enter weight. Enter the 1-piece price (with GST).<br />
                                - <b>Kg items:</b> Don't enter weight. Just enter the total kg in Qty (Ex: 200 kg seeds = Qty 200) and the 1-kg price. The total amount will be calculated automatically.
                            </p>

                        </div>
                    </div>

                    {/* Main Card */}
                    <div className="pur-stock-card">
                        <div className="pur-stock-form-grid">
                            <div className="pur-stock-field-group" ref={supplierDropdownRef}>
                                <input
                                    type="text"
                                    className="pur-stock-field-control pur-stock-combo-control"
                                    value={supplierName}
                                    onFocus={() => setSupplierDropdownOpen(true)}
                                    onChange={(e) => {
                                        setSupplierName(e.target.value);
                                        setSupplierDropdownOpen(true);
                                    }}
                                    placeholder=" "
                                />
                                <button
                                    type="button"
                                    aria-label="Toggle supplier dropdown"
                                    className="pur-stock-combo-btn"
                                    onClick={() => setSupplierDropdownOpen(prev => !prev)}
                                >
                                    <i className={`fa-solid ${supplierDropdownOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
                                </button>
                                <label className="pur-stock-floating-label">Vendor / Supplier Name</label>

                                {supplierDropdownOpen && (
                                    <div className="pur-stock-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                                        {filteredSuppliersList.length > 0 ? filteredSuppliersList.map((name, index) => (
                                            <SlidingSelectOption
                                                key={`${name}-${index}`}
                                                className={`pur-stock-dropdown-item ${supplierName === name ? 'is-active' : ''}`}
                                                onClick={() => {
                                                    setSupplierName(name);
                                                    setSupplierDropdownOpen(false);
                                                }}
                                                label={name}
                                            />
                                        )) : (
                                            <div className="pur-stock-dropdown-item pur-dropdown-empty">
                                                No matching supplier
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="pur-stock-field-group">
                                <input
                                    type="text"
                                    className="pur-stock-field-control"
                                    value={supplierBillNo}
                                    onChange={(e) => setSupplierBillNo(e.target.value)}
                                    placeholder=" "
                                />
                                <label className="pur-stock-floating-label">Vendor Invoice No.</label>
                            </div>
                        </div>

                        {/* Entry Box */}
                        <div className="pur-stock-entry-box">
                            <div className="pur-stock-field-group pur-stock-product-group" ref={dropdownRef}>
                                <input
                                    type="text"
                                    className="pur-stock-field-control pur-stock-combo-control"
                                    value={productSearch}
                                    onFocus={() => setDropdownOpen(true)}
                                    onChange={(e) => {
                                        const nextVal = e.target.value;
                                        setProductSearch(nextVal);
                                        setSelectedProductId('');
                                        setDropdownOpen(true);
                                    }}
                                    placeholder=" "
                                />
                                <button
                                    type="button"
                                    aria-label="Toggle product dropdown"
                                    className="pur-stock-combo-btn"
                                    onClick={() => setDropdownOpen(prev => !prev)}
                                >
                                    <i className={`fa-solid ${dropdownOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`}></i>
                                </button>
                                <label className="pur-stock-floating-label">Item</label>

                                {dropdownOpen && (
                                    <div className="pur-stock-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                                        {filteredProductsList.length > 0 ? filteredProductsList.map((p, index) => (
                                            <SlidingSelectOption
                                                key={p?._id || p?.id || index}
                                                className={`pur-stock-dropdown-item ${String(selectedProductId) === String(p?._id) ? 'is-active' : ''}`}
                                                onClick={() => {
                                                    setSelectedProductId(p?._id || '');
                                                    setProductSearch(p?.name || '');
                                                    setDropdownOpen(false);
                                                }}
                                                label={p?.name || ''}
                                            />
                                        )) : (
                                            <div className="pur-stock-dropdown-item pur-dropdown-empty">
                                                No matching item
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="pur-stock-field-group">
                                <input type="number" className="pur-stock-field-control" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder=" " />
                                <label className="pur-stock-floating-label">Quantity (Qty)</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <input type="number" className="pur-stock-field-control" value={conversionFactor} onChange={(e) => setConversionFactor(e.target.value)} placeholder=" " />
                                <label className="pur-stock-floating-label">Weight (kg)</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <input type="number" className="pur-stock-field-control" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} placeholder=" " />
                                <label className="pur-stock-floating-label">Unit Price</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <input
                                    type="text"
                                    className="pur-stock-field-control pur-stock-amount-control pur-stock-amount-locked"
                                    readOnly
                                    disabled
                                    tabIndex={-1}
                                    aria-readonly="true"
                                    value={hasActiveAmount ? computedAmount : ""}
                                    placeholder={hasActiveAmount ? "" : ""}
                                />
                                <label className="pur-stock-floating-label">Amount</label>
                            </div>
                            <button type="button" className="pur-stock-action-btn pur-stock-btn-primary" onClick={handleAddTemp}>
                                <i className="fa-solid fa-plus"></i> Add Item
                            </button>
                        </div>

                        {/* Temp Items Table */}
                        <div className="pur-stock-table-scroll">
                            <table className="pur-stock-grid-table">
                                <thead>
                                    <tr>
                                        <th className="pur-stock-th">PRODUCT</th>
                                        <th className="pur-stock-th">QTY</th>
                                        <th className="pur-stock-th">CONV. F ( UOM )</th>
                                        <th className="pur-stock-th">PRICE</th>
                                        <th className="pur-stock-th">TOTAL</th>
                                        <th className="pur-stock-th">ACTION</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tempItems.length > 0 ? tempItems.map((item, idx) => (
                                        <tr key={item?.product || idx}>
                                            <td className="pur-stock-td" data-label="Product"><span className="pur-td-val">{item.productName || ''}</span></td>
                                            <td className="pur-stock-td" data-label="Qty"><span className="pur-td-val">{item.quantity}</span></td>
                                            <td className="pur-stock-td" data-label="Conv. F."><span className="pur-td-val">{item.conversionFactor}</span></td>
                                            <td className="pur-stock-td" data-label="Price"><span className="pur-td-val">{item.purchasePrice}</span></td>
                                            <td className="pur-stock-td" data-label="Total"><span className="pur-td-val">{(Number(item.amount) || 0).toFixed(2)}</span></td>
                                            <td className="pur-stock-td" data-label="Action">
                                                <span className="pur-td-val">
                                                    <button
                                                        type="button"
                                                        className="pur-stock-action-btn pur-stock-btn-remove"
                                                        onClick={() => handleRemoveTempItem(idx)}
                                                        aria-label={`Remove ${item.productName || 'item'}`}
                                                    >
                                                        <i className="fa-solid fa-xmark"></i> Cancel
                                                    </button>
                                                </span>
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan="6" className="pur-stock-td pur-stock-empty-td">
                                                <div className="pur-stock-empty-box">
                                                    <i className="fa-regular fa-file-lines"></i>
                                                    <span>No items added</span>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Payment Status (Paid / Due) & Due Calculation */}
                        <div className="pur-stock-form-grid pur-stock-payment-grid">
                            <div className="pur-stock-field-group" ref={paymentStatusDropdownRef}>
                                <button
                                    type="button"
                                    className={`pur-stock-select-trigger ${paymentStatusDropdownOpen ? 'is-open' : ''}`}
                                    onClick={() => setPaymentStatusDropdownOpen(prev => !prev)}
                                >
                                    <span className="pur-stock-selected-label">{paymentStatus}</span>
                                    <i className={`fa-solid ${paymentStatusDropdownOpen ? 'fa-chevron-up' : 'fa-chevron-down'} pur-stock-chevron`}></i>
                                </button>
                                <label className={`pur-stock-floating-label pur-stock-label-notched ${paymentStatusDropdownOpen ? 'is-focused' : ''}`}>Payment Status</label>

                                {paymentStatusDropdownOpen && (
                                    <div className="pur-stock-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                                        {['Paid', 'Due'].map((statusOpt) => (
                                            <SlidingSelectOption
                                                key={statusOpt}
                                                className={`pur-stock-dropdown-item ${paymentStatus === statusOpt ? 'is-active' : ''}`}
                                                onClick={() => {
                                                    setPaymentStatus(statusOpt);
                                                    if (statusOpt === 'Paid') {
                                                        setPaidAmountInput('');
                                                    }
                                                    setPaymentStatusDropdownOpen(false);
                                                }}
                                                label={statusOpt}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                            {paymentStatus === 'Due' && (
                                <div className="pur-stock-field-group">
                                    <input
                                        type="number"
                                        className="pur-stock-field-control"
                                        value={paidAmountInput}
                                        onChange={(e) => setPaidAmountInput(e.target.value)}
                                        placeholder=" "
                                    />
                                    <label className="pur-stock-floating-label">Paid Amount (₹)</label>
                                </div>
                            )}

                            <div className="pur-stock-field-group" ref={paymentModeDropdownRef}>
                                <button
                                    type="button"
                                    className={`pur-stock-select-trigger ${paymentModeDropdownOpen ? 'is-open' : ''}`}
                                    onClick={() => setPaymentModeDropdownOpen(prev => !prev)}
                                >
                                    <span className="pur-stock-selected-label">{paymentMode}</span>
                                    <i className={`fa-solid ${paymentModeDropdownOpen ? 'fa-chevron-up' : 'fa-chevron-down'} pur-stock-chevron`}></i>
                                </button>
                                <label className={`pur-stock-floating-label pur-stock-label-notched ${paymentModeDropdownOpen ? 'is-focused' : ''}`}>Payment Mode</label>

                                {paymentModeDropdownOpen && (
                                    <div className="pur-stock-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                                        {['Cash', 'UPI', 'Bank'].map((modeOpt) => (
                                            <SlidingSelectOption
                                                key={modeOpt}
                                                className={`pur-stock-dropdown-item ${paymentMode === modeOpt ? 'is-active' : ''}`}
                                                onClick={() => {
                                                    setPaymentMode(modeOpt);
                                                    setPaymentModeDropdownOpen(false);
                                                }}
                                                label={modeOpt}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="pur-stock-field-group pur-stock-summary-group">
                                <input
                                    type="text"
                                    className="pur-stock-field-control pur-stock-amount-control pur-stock-summary-input"
                                    readOnly
                                    value={`Total: ₹${tempBillTotal.toFixed(2)} | Due: ₹${previewDue.toFixed(2)}`}
                                />
                                <label className="pur-stock-floating-label">Bill & Due Summary</label>
                            </div>
                        </div>

                        {/* Save Purchase Wrapper */}
                        <div className="pur-stock-save-bar">
                            <button type="button" className="pur-stock-save-btn" onClick={handleSavePurchase}>
                                Save Purchase &rarr;
                            </button>
                        </div>
                    </div>

                    {/* Integrated History & Search Card */}
                    <div className="pur-stock-card">
                        <div className="pur-stock-card-top">
                            <div className="pur-stock-section-heading">
                                <span className="pur-stock-section-icon">
                                    <i className="fa-solid fa-clock-rotate-left"></i>
                                </span>
                                <span>Purchase Register</span>
                            </div>
                            <div className="pur-stock-toolbar">
                                <button
                                    type="button"
                                    className="pur-stock-statement-trigger"
                                    onClick={() => setStatementOpen(true)}
                                >
                                    <i className="fa-solid fa-file-lines"></i> Purchase Statement
                                </button>
                                <div className="pur-stock-search-wrap">
                                    <i className="fa-solid fa-magnifying-glass pur-stock-search-icon"></i>
                                    <input
                                        type="text"
                                        placeholder="Search Vendor..."
                                        value={keyword}
                                        onChange={(e) => setKeyword(e.target.value)}
                                        className="pur-stock-search-input"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="pur-stock-table-scroll pur-history-table-wrap">
                            <table className="pur-stock-grid-table pur-history-table">
                                <thead>
                                    <tr>
                                        <th className="pur-stock-th pur-nowrap">DATE</th>
                                        <th className="pur-stock-th pur-nowrap">SUPPLIER</th>
                                        <th className="pur-stock-th pur-nowrap">TOTAL</th>
                                        <th className="pur-stock-th pur-nowrap">STATUS</th>
                                        <th className="pur-stock-th pur-nowrap pur-th-right">ACTIONS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {safePurchaseList.length > 0 ? safePurchaseList
                                        .filter(item => String(item?.supplierName ?? "").toLowerCase().includes(safeKeyword))
                                        .map((item, index) => {
                                            const fin = getPurchaseFinancials(item);
                                            return (
                                                <tr key={item?._id || item?.id || index}>
                                                    <td className="pur-stock-td pur-nowrap" data-label="DATE">
                                                        <span className="pur-td-val">{formatDisplayDate(getRecordDateValue(item))}</span>
                                                    </td>
                                                    <td className="pur-stock-td pur-nowrap" data-label="SUPPLIER">
                                                        <span className="pur-td-val">{item?.supplierName || ''}</span>
                                                    </td>
                                                    <td className="pur-stock-td pur-nowrap" data-label="TOTAL">
                                                        <span className="pur-td-val">₹{fin.total.toFixed(2)}</span>
                                                    </td>
                                                    <td className="pur-stock-td pur-nowrap" data-label="STATUS / DUE">
                                                        <span className="pur-td-val">
                                                            {fin.status === 'Paid' ? (
                                                                <span className="pur-status-badge pur-status-badge--nowrap pur-status-badge--paid">
                                                                    Paid
                                                                </span>
                                                            ) : (
                                                                <span className="pur-status-badge pur-status-badge--nowrap pur-status-badge--due">
                                                                    ₹{fin.due.toFixed(2)}
                                                                </span>
                                                            )}
                                                        </span>
                                                    </td>
                                                    <td className="pur-stock-td pur-stock-action-td pur-nowrap" data-label="ACTION">
                                                        <span className="pur-td-val">
                                                            <button type="button" className="pur-stock-action-btn pur-stock-btn-detail" onClick={() => setSelectedView(item)}>
                                                                <i className="fa-solid fa-eye"></i> Detail
                                                            </button>
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        }) : (
                                        <tr>
                                            <td colSpan="5" className="pur-stock-td pur-stock-empty-td">
                                                <div className="pur-stock-empty-box">
                                                    <i className="fa-regular fa-file-lines"></i>
                                                    <span>No purchase transactions recorded</span>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}