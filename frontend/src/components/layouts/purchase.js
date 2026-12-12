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

const getRecordDateValue = (item) => {
    if (!item || typeof item !== 'object') return '';
    return item.purchaseDate || item.createdAt || '';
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
    const [purchaseDate, setPurchaseDate] = useState(getTodayDateInput);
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
            setPurchaseDate(getTodayDateInput());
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
            purchaseDate: purchaseDate || getTodayDateInput(),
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
        setPurchaseDate(getTodayDateInput());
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
    <h1 class="tpl-doc-title">Statement</h1>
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
                    <div className="pur-stock-modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
                        <div style={{ background: 'white', padding: '24px', borderRadius: '18px', width: '90%', maxWidth: '420px', boxShadow: '0 20px 40px rgba(0,0,0,0.12)' }}>
                            <h3 style={{ marginTop: 0, color: '#0f172a', fontWeight: 700 }}>Purchase Details</h3>
                            <>
                                {viewDate && <p><strong>Date:</strong> {viewDate}</p>}
                                <p><strong>Supplier:</strong> {selectedView.supplierName || ''}</p>
                                <p><strong>Bill No:</strong> {selectedView.supplierBillNo || ''}</p>
                                <p><strong>Items Count:</strong> {Array.isArray(selectedView.items) ? selectedView.items.length : 0}</p>
                                <ul style={{ listStyle: "none", padding: 0, maxHeight: '200px', overflowY: 'auto' }}>
                                    {Array.isArray(selectedView.items) && selectedView.items.map((item, index) => {
                                        const productDetail = safeProductsList.find(p => String(p?._id) === String(item?.product));
                                        const finalProductName = item?.productName || productDetail?.name || '';

                                        const itemQty = Number(item?.quantity) || 0;
                                        const itemPrice = Number(item?.purchasePrice) || 0;
                                        const subTotal = itemQty * itemPrice;

                                        return (
                                            <li key={item?._id || item?.product || index} style={{ marginBottom: "8px", borderBottom: "1px solid #f0f0f0", paddingBottom: "4px" }}>
                                                {finalProductName && <><strong>{finalProductName}</strong><br /></>}
                                                {itemQty} x {itemPrice} = {subTotal.toFixed(2)}
                                            </li>
                                        );
                                    })}
                                </ul>
                                <p style={{ marginTop: "15px" }}>
                                    <strong>Grand Total: ₹{viewFin.total.toFixed(2)}</strong>
                                </p>
                                <p style={{ marginTop: "6px" }}>
                                    <strong>Status:</strong>{' '}
                                    <span style={{
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        fontSize: '12px',
                                        fontWeight: 600,
                                        background: viewFin.status === 'Paid' ? '#dcfce7' : '#fee2e2',
                                        color: viewFin.status === 'Paid' ? '#166534' : '#991b1b'
                                    }}>
                                        {viewFin.status}
                                    </span>
                                    {' '}— Paid: ₹{viewFin.paid.toFixed(2)} | Due: ₹{viewFin.due.toFixed(2)}
                                </p>
                            </>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                                {viewFin.due > 0 && (
                                    <button
                                        type="button"
                                        style={{
                                            flex: 1,
                                            cursor: 'pointer',
                                            background: '#f6f9ff',
                                            color: '#6381ae',
                                            border: '1px dotted #6381ae',
                                            borderRadius: '10px',
                                            padding: '10px 14px',
                                            fontWeight: 700
                                        }}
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
                                    className="pur-stock-action-btn pur-stock-btn-primary"
                                    style={{ flex: 1, cursor: 'pointer' }}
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
                    <div className="pur-stock-modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100 }}>
                        <div style={{ background: 'white', padding: '24px', borderRadius: '18px', width: '90%', maxWidth: '400px', boxShadow: '0 20px 40px rgba(0,0,0,0.12)' }}>
                            <h3 style={{ marginTop: 0, color: '#0f172a', fontWeight: 700 }}>Pay Due</h3>
                            <p style={{ margin: '6px 0' }}><strong>Supplier:</strong> {dueModalPurchase.supplierName || ''}{dueModalPurchase.supplierBillNo ? ` (${dueModalPurchase.supplierBillNo})` : ''}</p>
                            <p style={{ margin: '6px 0' }}><strong>Total:</strong> ₹{dueFin.total.toFixed(2)} | <strong>Paid:</strong> ₹{dueFin.paid.toFixed(2)}</p>
                            <p style={{ margin: '6px 0 14px' }}><strong>Pending Due:</strong> <span style={{ color: '#b91c1c', fontWeight: 700 }}>₹{dueFin.due.toFixed(2)}</span></p>

                            <div className="pur-stock-field-group" style={{ marginBottom: '12px' }}>
                                <input
                                    type="number"
                                    className="pur-stock-field-control"
                                    value={payDueAmount}
                                    onChange={(e) => setPayDueAmount(e.target.value)}
                                    placeholder=" "
                                />
                                <label className="pur-stock-floating-label">Pay Amount (₹)</label>
                            </div>

                            <div className="pur-stock-field-group" style={{ marginBottom: '12px' }}>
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

                            <div className="pur-stock-field-group" style={{ marginBottom: '16px' }}>
                                <input
                                    type="date"
                                    className="pur-stock-field-control"
                                    value={payDueDate}
                                    onChange={(e) => setPayDueDate(e.target.value)}
                                />
                                <label className="pur-stock-floating-label">Paid Date</label>
                            </div>

                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button
                                    type="button"
                                    style={{
                                        flex: 1,
                                        cursor: 'pointer',
                                        background: '#EAE0F5',
                                        color: '#8C52E5',
                                        border: '1px dotted #8C52E5',
                                        borderRadius: '10px',
                                        padding: '10px 14px',
                                        fontWeight: 700
                                    }}
                                    onClick={handleConfirmPayDue}
                                >
                                    Save Payment
                                </button>
                                <button
                                    type="button"
                                    className="pur-stock-action-btn pur-stock-btn-detail"
                                    style={{ flex: 1, cursor: 'pointer' }}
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
                <div className="pur-stock-stmt-backdrop" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '16px' }}>
                    <div id="purchaseStatementPrintableArea" className="pur-stock-stmt-dialog" style={{ background: 'white', padding: '24px', borderRadius: '18px', width: '96%', maxWidth: '860px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 40px rgba(0,0,0,0.12)' }}>
                        <div className="pur-stock-stmt-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                            <h3 className="pur-stock-stmt-company" style={{ margin: 0, color: '#0f172a', fontWeight: 700 }}>Purchase Statement</h3>
                            <div className="pur-stock-stmt-actions pur-stock-no-print" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: 0 }}>
                                <button
                                    type="button"
                                    className="pur-stock-action-btn pur-stock-btn-primary"
                                    style={{ cursor: 'pointer' }}
                                    onClick={handleDownloadStatement}
                                >
                                    <i className="fa-solid fa-download"></i> Download
                                </button>
                                <button
                                    type="button"
                                    className="pur-stock-action-btn pur-stock-btn-primary"
                                    style={{ cursor: 'pointer' }}
                                    onClick={handlePrintStatement}
                                >
                                    <i className="fa-solid fa-print"></i> Print
                                </button>
                                <button
                                    type="button"
                                    className="pur-stock-action-btn pur-stock-btn-detail"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => setStatementOpen(false)}
                                >
                                    Close
                                </button>
                            </div>
                        </div>

                        {/* Statement Filters */}
                        <div className="pur-stock-stmt-filters pur-stock-no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '16px' }}>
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
                                            <div className="pur-stock-dropdown-item" style={{ color: '#9ca3af', cursor: 'default' }}>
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
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '16px' }}>
                            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Total Purchase</div>
                                <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>₹{statementSummary.totalPurchase.toFixed(2)}</div>
                            </div>
                            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Total Paid</div>
                                <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>₹{statementSummary.totalPaid.toFixed(2)}</div>
                            </div>
                            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Total Due</div>
                                <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>₹{statementSummary.totalDue.toFixed(2)}</div>
                            </div>
                        </div>

                        {/* Statement Table */}
                        <div className="pur-stock-table-scroll pur-stock-stmt-bills-table" style={{ margin: 0 }}>
                            <table className="pur-stock-grid-table">
                                <thead>
                                    <tr>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>DATE</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>SUPPLIER</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>BILL NO</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>BILL AMOUNT</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>PAID AMOUNT</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>DUE AMOUNT</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredStatementRows.length > 0 ? filteredStatementRows.map((row, idx) => {
                                        const fin = getPurchaseFinancials(row);
                                        return (
                                            <tr key={row?._id || row?.id || idx}>
                                                <td className="pur-stock-td" data-label="Date" style={{ whiteSpace: 'nowrap' }}>{formatDisplayDate(getRecordDateValue(row))}</td>
                                                <td className="pur-stock-td" data-label="Supplier" style={{ whiteSpace: 'nowrap' }}>{row?.supplierName || ''}</td>
                                                <td className="pur-stock-td" data-label="Bill No" style={{ whiteSpace: 'nowrap' }}>{row?.supplierBillNo || ''}</td>
                                                <td className="pur-stock-td" data-label="Bill Amount" style={{ whiteSpace: 'nowrap' }}>₹{fin.total.toFixed(2)}</td>
                                                <td className="pur-stock-td" data-label="Paid Amount" style={{ whiteSpace: 'nowrap' }}>₹{fin.paid.toFixed(2)}</td>
                                                <td className="pur-stock-td" data-label="Due Amount" style={{ whiteSpace: 'nowrap' }}>₹{fin.due.toFixed(2)}</td>
                                                <td className="pur-stock-td" data-label="Status" style={{ whiteSpace: 'nowrap' }}>
                                                    <span style={{
                                                        padding: '2px 8px',
                                                        borderRadius: '999px',
                                                        fontSize: '12px',
                                                        fontWeight: 600,
                                                        whiteSpace: 'nowrap',
                                                        background: fin.status === 'Paid' ? '#dcfce7' : '#fee2e2',
                                                        color: fin.status === 'Paid' ? '#166534' : '#991b1b'
                                                    }}>
                                                        {fin.status}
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
                        <div className="pur-stock-title-group">
                            <h1 className="pur-stock-title">Purchase Management</h1>
                            <p className="pur-stock-subtitle">
                                Create, manage, and track your supplier purchases and stock inventories seamlessly.
                            </p>
                            <p className="pur-stock-subtitle">
                                Read it before create purchases - Don't enter the weight for bottled items, and put the price of 1 piece with GST.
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
                                <label className="pur-stock-floating-label">Supplier Name</label>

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
                                            <div className="pur-stock-dropdown-item" style={{ color: '#9ca3af', cursor: 'default' }}>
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
                                <label className="pur-stock-floating-label">Supplier Bill No</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <input
                                    type="date"
                                    className="pur-stock-field-control"
                                    value={purchaseDate}
                                    onChange={(e) => setPurchaseDate(e.target.value)}
                                />
                                <label className="pur-stock-floating-label">Purchase Date</label>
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
                                <label className="pur-stock-floating-label">Product</label>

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
                                            <div className="pur-stock-dropdown-item" style={{ color: '#9ca3af', cursor: 'default' }}>
                                                No matching item
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="pur-stock-field-group">
                                <input type="number" className="pur-stock-field-control" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder=" " />
                                <label className="pur-stock-floating-label">Qty</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <input type="number" className="pur-stock-field-control" value={conversionFactor} onChange={(e) => setConversionFactor(e.target.value)} placeholder=" " />
                                <label className="pur-stock-floating-label">Bag Weight</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <input type="number" className="pur-stock-field-control" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} placeholder=" " />
                                <label className="pur-stock-floating-label">Price</label>
                            </div>
                            <div className="pur-stock-field-group">
                                <input
                                    type="text"
                                    className="pur-stock-field-control pur-stock-amount-control"
                                    readOnly
                                    value={hasActiveAmount ? computedAmount : ""}
                                    placeholder={hasActiveAmount ? "" : "0.00"}
                                />
                                <label className="pur-stock-floating-label">Amount</label>
                            </div>
                            <button type="button" className="pur-stock-action-btn pur-stock-btn-primary" onClick={handleAddTemp}>
                                <i className="fa-solid fa-plus"></i> Add
                            </button>
                        </div>

                        {/* Temp Items Table */}
                        <div className="pur-stock-table-scroll">
                            <table className="pur-stock-grid-table">
                                <thead>
                                    <tr>
                                        <th className="pur-stock-th">PRODUCT</th>
                                        <th className="pur-stock-th">QTY</th>
                                        <th className="pur-stock-th">CONV. F.</th>
                                        <th className="pur-stock-th">PRICE</th>
                                        <th className="pur-stock-th">TOTAL</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tempItems.length > 0 ? tempItems.map((item, idx) => (
                                        <tr key={item?.product || idx}>
                                            <td className="pur-stock-td" data-label="Product">{item.productName || ''}</td>
                                            <td className="pur-stock-td" data-label="Qty">{item.quantity}</td>
                                            <td className="pur-stock-td" data-label="Conv. F.">{item.conversionFactor}</td>
                                            <td className="pur-stock-td" data-label="Price">{item.purchasePrice}</td>
                                            <td className="pur-stock-td" data-label="Total">{(Number(item.amount) || 0).toFixed(2)}</td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan="5" className="pur-stock-td pur-stock-empty-td">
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
                        <div className="pur-stock-form-grid pur-stock-payment-grid" style={{ marginTop: '14px' }}>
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
                                <span>History</span>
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
                                        placeholder="Search purchase..."
                                        value={keyword}
                                        onChange={(e) => setKeyword(e.target.value)}
                                        className="pur-stock-search-input"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="pur-stock-table-scroll" style={{ margin: 0, overflowX: 'auto' }}>
                            <table className="pur-stock-grid-table" style={{ minWidth: '720px' }}>
                                <thead>
                                    <tr>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>DATE</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>SUPPLIER</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>TOTAL</th>
                                        <th className="pur-stock-th" style={{ whiteSpace: 'nowrap' }}>STATUS</th>
                                        <th className="pur-stock-th" style={{ textAlign: "right", whiteSpace: 'nowrap' }}>ACTIONS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {safePurchaseList.length > 0 ? safePurchaseList
                                        .filter(item => String(item?.supplierName ?? "").toLowerCase().includes(safeKeyword))
                                        .map((item, index) => {
                                            const fin = getPurchaseFinancials(item);
                                            return (
                                                <tr key={item?._id || item?.id || index}>
                                                    <td className="pur-stock-td" data-label="Date" style={{ whiteSpace: 'nowrap' }}>{formatDisplayDate(getRecordDateValue(item))}</td>
                                                    <td className="pur-stock-td" data-label="Supplier" style={{ whiteSpace: 'nowrap' }}>{item?.supplierName || ''}</td>
                                                    <td className="pur-stock-td" data-label="Total" style={{ whiteSpace: 'nowrap' }}>₹{fin.total.toFixed(2)}</td>
                                                    <td className="pur-stock-td" data-label="Status / Due" style={{ whiteSpace: 'nowrap' }}>
                                                        {fin.status === 'Paid' ? (
                                                            <span style={{
                                                                padding: '2px 8px',
                                                                borderRadius: '999px',
                                                                fontSize: '12px',
                                                                fontWeight: 600,
                                                                whiteSpace: 'nowrap',
                                                                background: '#dcfce7',
                                                                color: '#166534'
                                                            }}>
                                                                Paid
                                                            </span>
                                                        ) : (
                                                            <span style={{
                                                                padding: '2px 8px',
                                                                borderRadius: '999px',
                                                                fontSize: '12px',
                                                                fontWeight: 600,
                                                                whiteSpace: 'nowrap',
                                                                background: '#fee2e2',
                                                                color: '#991b1b'
                                                            }}>
                                                                ₹{fin.due.toFixed(2)}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="pur-stock-td pur-stock-action-td" data-label="Actions" style={{ whiteSpace: 'nowrap' }}>
                                                        <button type="button" className="pur-stock-action-btn pur-stock-btn-detail" onClick={() => setSelectedView(item)}>
                                                            <i className="fa-solid fa-eye"></i> Detail
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        }) : (
                                        <tr>
                                            <td colSpan="5" className="pur-stock-td pur-stock-empty-td">
                                                <div className="pur-stock-empty-box">
                                                    <i className="fa-regular fa-file-lines"></i>
                                                    <span>No purchase found</span>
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