import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getCreditBills, updateCreditBills } from '../../actions/creditActions';
import { shareCreditBill } from '../../actions/shareCreditBillAction';
import Loader from '../layouts/loader';
import '../styles/credit.css';

export default function Credit() {
    const dispatch = useDispatch();
    const { Credit, loading } = useSelector((state) => state?.creditState || {});
    const { isAuthenticated, user } = useSelector((state) => state?.authState || {});
    const { loading: sharingCreditLoading } = useSelector((state) => state?.shareCreditBillState || {});

    const [modalData, setModalData] = useState({ name: '', amount: '', id: '' });
    const [payAmount, setPayAmount] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [isStatementOpen, setIsStatementOpen] = useState(false);
    const [statementCustomerQuery, setStatementCustomerQuery] = useState('');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');
    const [sharingBillId, setSharingBillId] = useState(null);
    const [selectedShareBill, setSelectedShareBill] = useState(null);
    const [selectedDetailsBill, setSelectedDetailsBill] = useState(null);
    const [detailsTab, setDetailsTab] = useState('details');
    const [productLookupMap, setProductLookupMap] = useState({});
    const [isMobileView, setIsMobileView] = useState(() =>
        typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
    );

    const isLoggedIn = isAuthenticated !== false && Boolean(user || isAuthenticated === undefined);

    const loggedUserName =
        user && typeof user.name === 'string' && user.name.trim() !== ''
            ? user.name.trim()
            : 'User';
    const loggedUserGst =
        user?.gstin || user?.GSTIN || user?.gstNumber || 'N/A';
    const loggedUserMobile =
        user?.mobile || user?.phone || user?.contact || user?.customerMobile || 'N/A';
    const loggedUserCity =
        user?.city || user?.district || user?.location || 'Tamil Nadu, India';

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        const mediaQuery = window.matchMedia('(max-width: 768px)');
        const handleChange = () => setIsMobileView(mediaQuery.matches);
        handleChange();
        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
    }, []);

    useEffect(() => {
        if (isLoggedIn) {
            dispatch(getCreditBills());
        } else {
            setModalData({ name: '', amount: '', id: '' });
            setPayAmount('');
            setSearchQuery('');
            setIsStatementOpen(false);
            setStatementCustomerQuery('');
            setFromDate('');
            setToDate('');
            setSharingBillId(null);
            setSelectedShareBill(null);
            setSelectedDetailsBill(null);
            setDetailsTab('details');
            const modal = document.getElementById('payModal');
            if (modal) modal.style.display = 'none';
        }
    }, [dispatch, isLoggedIn]);

    const extractProductId = (item) => {
        const raw =
            item?.productId ??
            item?.product?._id ??
            item?.product?.id ??
            item?.product ??
            null;
        if (!raw) return '';
        if (typeof raw === 'object') {
            return String(raw._id || raw.id || '').trim();
        }
        return String(raw).trim();
    };

    const resolveProductNameFromDb = (item) => {
        const directName =
            item?.productName ||
            item?.product?.name ||
            item?.product?.title ||
            item?.name ||
            '';
        const prodId = extractProductId(item);
        const mappedName = prodId ? productLookupMap[prodId] : '';
        return String(mappedName || directName || '').trim();
    };

    useEffect(() => {
        if (!isLoggedIn || !Array.isArray(Credit) || Credit.length === 0) return;

        const idsToFetch = new Set();
        Credit.forEach((bill) => {
            if (!Array.isArray(bill?.items)) return;
            bill.items.forEach((item) => {
                const pid = extractProductId(item);
                const inlineName =
                    item?.productName ||
                    item?.product?.name ||
                    item?.product?.title ||
                    item?.name ||
                    '';
                if (pid && !inlineName && !productLookupMap[pid]) {
                    idsToFetch.add(pid);
                }
            });
        });

        if (idsToFetch.size === 0) return;

        let cancelled = false;
        const fetchProducts = async () => {
            const entries = await Promise.all(
                Array.from(idsToFetch).map(async (pid) => {
                    const endpoints = [
                        `/api/v1/product/${pid}`,
                        `/api/v1/products/${pid}`
                    ];
                    for (const url of endpoints) {
                        try {
                            const res = await fetch(url, { credentials: 'include' });
                            if (!res.ok) continue;
                            const data = await res.json();
                            const prod = data?.product || data?.data || data;
                            const name = prod?.name || prod?.productName || prod?.title || '';
                            if (name) return [pid, String(name).trim()];
                        } catch (_) {
                            // Ignore individual lookup failure
                        }
                    }
                    return [pid, ''];
                })
            );

            if (cancelled) return;
            setProductLookupMap((prev) => {
                const next = { ...prev };
                entries.forEach(([pid, name]) => {
                    if (pid && name) next[pid] = name;
                });
                return next;
            });
        };

        fetchProducts();
        return () => {
            cancelled = true;
        };
    }, [Credit, isLoggedIn, productLookupMap]);

    const openModal = (id, name, balance) => {
        if (!isLoggedIn) return;
        setModalData({ id: id || '', name: name || '', amount: balance ?? '' });
        const modal = document.getElementById('payModal');
        if (modal) modal.style.display = 'flex';
    };

    const closeModal = () => {
        setPayAmount('');
        const modal = document.getElementById('payModal');
        if (modal) modal.style.display = 'none';
    };

    const handleConfirm = () => {
        if (!isLoggedIn) return;
        if (!payAmount || Number(payAmount) <= 0 || !Number.isFinite(Number(payAmount))) {
            alert("Please enter a valid amount");
            return;
        }
        dispatch(updateCreditBills(modalData.id, { paidAmount: Number(payAmount) }));
        closeModal();
    };

    const handleCallCustomer = (mobile) => {
        if (!isMobileView) return;
        const digits = String(mobile || '').replace(/\D/g, '');
        if (!digits) {
            alert("Customer mobile number is missing");
            return;
        }
        const dialNumber =
            digits.length === 10
                ? `+91${digits}`
                : digits.startsWith('91') && digits.length === 12
                    ? `+${digits}`
                    : digits;
        window.location.href = `tel:${dialNumber}`;
    };

    // ==========================================
    // WHATSAPP CREDIT BILL PREVIEW
    // ==========================================

    const handleShareCreditWhatsapp = (bill) => {
        if (!isLoggedIn || !bill?._id || sharingBillId === bill._id) return;

        // Open preview first. Do not send immediately.
        setSelectedShareBill(bill);
    };

    const closeSharePreview = () => {
        if (sharingCreditLoading) return;

        setSelectedShareBill(null);
    };

    const confirmShareCreditWhatsapp = async () => {
        const bill = selectedShareBill;

        if (!isLoggedIn || !bill?._id || sharingBillId === bill._id) return;

        setSharingBillId(bill._id);

        try {
            await dispatch(
                shareCreditBill(bill._id, {
                    customerMobile: bill?.customerMobile,
                    dateOfBill: getInitialPaymentDate(bill),
                    itemsSummary: getCreditBillPreviewItems(bill)
                })
            );

            setSelectedShareBill(null);

        } catch (_) {
            // Error state is handled by Redux slice

        } finally {
            setSharingBillId(null);
        }
    };

    const formatTemplateNumber = (val) => {
        const num = Number(val ?? 0);
        if (!Number.isFinite(num)) return '0';
        return String(Number.isInteger(num) ? num : Number(num.toFixed(2)));
    };

    // Same item details format used by the WhatsApp controller
    const getCreditBillPreviewItems = (bill) => {
        if (!Array.isArray(bill?.items) || bill.items.length === 0) {
            return 'No items';
        }

        const rawText = bill.items.map((item) => {
            const quantity = Number(item?.quantity ?? 1);
            const unit = String(item?.saleType || 'unit');
            const price = Number(item?.price ?? 0);
            const prodName = resolveProductNameFromDb(item);
            const label = prodName ? `${prodName} - ` : '';

            return `${label}${formatTemplateNumber(quantity)} ${unit} × ${formatTemplateNumber(price)}`;
        }).join(', ');

        return (rawText.length > 250 ? `${rawText.slice(0, 247)}...` : rawText).replace(/[\r\n]+/g, ' ');
    };

    const getDetailsProductSummary = (bill) => {
        if (!Array.isArray(bill?.items) || bill.items.length === 0) {
            return 'No data';
        }
        const parts = bill.items.map((item) => {
            const name = resolveProductNameFromDb(item);
            const qty = item?.quantity ?? 0;
            if (!name) return null;
            return `${name} (Qty: ${qty})`;
        }).filter(Boolean);

        return parts.length > 0 ? parts.join(', ') : 'No data';
    };

    // Payment status for template {{7}}
    const getCreditBillStatus = (bill) => {
        const status = String(bill?.status || 'PENDING').trim().toLowerCase();

        return status
            ? status.charAt(0).toUpperCase() + status.slice(1)
            : 'Pending';
    };

    const formatDateDisplay = (d) => {
        const dt = d ? new Date(d) : new Date();
        if (Number.isNaN(dt.getTime())) return '-';
        return dt.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const formatLongDate = (d) => {
        const dt = d ? new Date(d) : new Date();
        if (Number.isNaN(dt.getTime())) return '-';
        return dt.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    };

    const formatDateTimeDisplay = (d) => {
        if (!d) return '-';
        const dt = new Date(d);
        if (Number.isNaN(dt.getTime())) return '-';
        return dt.toLocaleString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getInitialPaymentDate = (bill) => {
        if (Array.isArray(bill?.paymentHistory) && bill.paymentHistory.length > 0 && bill.paymentHistory[0]?.date) {
            return bill.paymentHistory[0].date;
        }
        return bill?.date || bill?.createdAt || new Date();
    };

    const openStatementPopup = () => {
        if (!isLoggedIn) return;
        setStatementCustomerQuery('');
        setFromDate('');
        setToDate('');
        setIsStatementOpen(true);
    };

    const closeStatementPopup = () => {
        setStatementCustomerQuery('');
        setFromDate('');
        setToDate('');
        setIsStatementOpen(false);
    };

    const buildGroupedStatementCustomers = () => {
        const customerFilterText = String(statementCustomerQuery || '').trim().toLowerCase();
        const hasDateFilter = Boolean(fromDate || toDate);

        if (!customerFilterText && !hasDateFilter) {
            return [];
        }

        const creditOnlyBills = (Array.isArray(Credit) ? Credit : []).filter(
            (b) => String(b?.paymentType || 'CREDIT').toUpperCase() === 'CREDIT'
        );

        const startObj = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
        const endObj = toDate ? new Date(`${toDate}T23:59:59.999`) : null;
        const hasValidStart = startObj && !Number.isNaN(startObj.getTime());
        const hasValidEnd = endObj && !Number.isNaN(endObj.getTime());

        const filteredByDate = creditOnlyBills.filter((b) => {
            const billDate = getInitialPaymentDate(b) ? new Date(getInitialPaymentDate(b)) : new Date();
            if (Number.isNaN(billDate.getTime())) return false;
            if (hasValidStart && billDate < startObj) return false;
            if (hasValidEnd && billDate > endObj) return false;
            return true;
        });

        const queryDigits = customerFilterText.replace(/\D/g, '');
        const groupedMap = new Map();

        filteredByDate.forEach((b) => {
            const custName = String(b?.customerName || 'N/A').trim() || 'N/A';
            const custMobile = String(b?.customerMobile || 'N/A').trim() || 'N/A';
            const mobileDigits = custMobile.replace(/\D/g, '');
            const groupKey = `${custName.toLowerCase()}__${mobileDigits}`;

            if (customerFilterText) {
                const matchesName = custName.toLowerCase().includes(customerFilterText);
                const matchesMobile = queryDigits.length > 0 && mobileDigits.includes(queryDigits);
                if (!matchesName && !matchesMobile) return;
            }

            if (!groupedMap.has(groupKey)) {
                groupedMap.set(groupKey, {
                    customerName: custName,
                    customerMobile: custMobile,
                    totalAmount: 0,
                    totalPaid: 0,
                    totalDue: 0,
                    bills: []
                });
            }

            const grp = groupedMap.get(groupKey);
            const billTotal = Number(b?.grandTotal || 0);
            const billPaid = Number(b?.paidAmount || 0);
            const billDue = Number(b?.balanceAmount ?? Math.max(0, billTotal - billPaid));

            grp.totalAmount = Number((grp.totalAmount + billTotal).toFixed(2));
            grp.totalPaid = Number((grp.totalPaid + billPaid).toFixed(2));
            grp.totalDue = Number((grp.totalDue + billDue).toFixed(2));

            grp.bills.push({
                _id: b?._id,
                customerName: custName,
                invoiceNo: b?.invoiceNo || '-',
                gstin: b?.gstin || '-',
                paymentType: b?.paymentType || 'CREDIT',
                date: getInitialPaymentDate(b),
                createdAt: b?.createdAt || null,
                updatedAt: b?.updatedAt || null,
                grandTotal: billTotal,
                paidAmount: billPaid,
                balanceAmount: billDue,
                status: b?.status || 'PENDING',
                items: Array.isArray(b?.items) ? b.items : [],
                paymentHistory: Array.isArray(b?.paymentHistory) ? b.paymentHistory : []
            });
        });

        return Array.from(groupedMap.values()).map((grp) => {
            grp.bills.sort((a, b) => new Date(a.date) - new Date(b.date));
            return grp;
        });
    };

    const groupedStatementData = isStatementOpen ? buildGroupedStatementCustomers() : [];

    const buildStatementTemplateHtml = () => {
        const statementDateStr = formatLongDate(new Date());
        const refNoStr = `STMT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
        const periodStr =
            fromDate || toDate
                ? `${fromDate ? formatDateDisplay(fromDate) : 'Start'} to ${toDate ? formatDateDisplay(toDate) : statementDateStr}`
                : `As of ${statementDateStr}`;

        const customersHtml =
            groupedStatementData.length === 0
                ? `<div class="tpl-empty">No data</div>`
                : groupedStatementData
                    .map((cust) => {
                        const individualBillsHtml = cust.bills
                            .map((bl, bIdx) => {
                                const productRows =
                                    Array.isArray(bl.items) && bl.items.length > 0
                                        ? bl.items
                                            .map((item) => {
                                                const pName = resolveProductNameFromDb(item);
                                                const qty = item?.quantity ?? 0;
                                                const price = item?.price ?? 0;
                                                if (!pName && !qty) {
                                                    return `<tr><td colspan="3" class="tpl-empty-row">no data</td></tr>`;
                                                }
                                                return `
                                                    <tr>
                                                        <td>${pName || 'no data'}</td>
                                                        <td class="tpl-num">${qty}</td>
                                                        <td class="tpl-num">₹${price}</td>
                                                    </tr>
                                                `;
                                            })
                                            .join('')
                                        : `<tr><td colspan="3" class="tpl-empty-row">no data</td></tr>`;

                                const historyRows =
                                    Array.isArray(bl.paymentHistory) && bl.paymentHistory.length > 0
                                        ? bl.paymentHistory
                                            .map((ph, pIdx) => `
                                                <tr class="${pIdx % 2 === 0 ? 'tpl-row-alt' : ''}">
                                                    <td class="tpl-date">${formatDateDisplay(ph?.date)}</td>
                                                    <td class="tpl-tx">Payment Received</td>
                                                    <td class="tpl-details">Payment for ${bl.invoiceNo}</td>
                                                    <td class="tpl-num">₹${Number(ph?.amount ?? 0)}</td>
                                                </tr>
                                            `)
                                            .join('')
                                        : `<tr><td colspan="4" class="tpl-empty-row">No payment history</td></tr>`;

                                return `
                                    <div class="tpl-bill-card">
                                        <div class="tpl-bill-head">
                                            <div><strong>Bill #${bIdx + 1}</strong> (${bl.invoiceNo}) — Date: ${formatDateDisplay(bl.date)}</div>
                                            <div>Total: <strong>₹${bl.grandTotal}</strong> | Paid: <strong>₹${bl.paidAmount}</strong> | Balance: <strong>₹${bl.balanceAmount}</strong></div>
                                        </div>
                                        <table class="tpl-ledger-table" style="margin-bottom: 10px;">
                                            <thead>
                                                <tr>
                                                    <th>Product</th>
                                                    <th class="tpl-num">Quantity</th>
                                                    <th class="tpl-num">Price</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                ${productRows}
                                            </tbody>
                                        </table>
                                        <table class="tpl-ledger-table">
                                            <thead>
                                                <tr>
                                                    <th>Date</th>
                                                    <th>Transactions</th>
                                                    <th>Details</th>
                                                    <th class="tpl-num">Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                ${historyRows}
                                            </tbody>
                                        </table>
                                    </div>
                                `;
                            })
                            .join('');

                        return `
                            <section class="tpl-customer-block">
                                <div class="tpl-info-grid">
                                    <div class="tpl-to-col">
                                        <div class="tpl-to-label">To</div>
                                        <div class="tpl-cust-name">${cust.customerName}</div>
                                        <div class="tpl-muted">Mobile: ${cust.customerMobile}</div>
                                        <div class="tpl-muted">Credit Bills: ${cust.bills.length}</div>
                                    </div>
                                    <div class="tpl-summary-col">
                                        <table class="tpl-summary-table">
                                            <thead>
                                                <tr>
                                                    <th colspan="2">Account Summary</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr>
                                                    <td>Invoiced Amount</td>
                                                    <td class="tpl-num">₹${cust.totalAmount}</td>
                                                </tr>
                                                <tr>
                                                    <td>Paid Amount</td>
                                                    <td class="tpl-num">₹${cust.totalPaid}</td>
                                                </tr>
                                                <tr class="tpl-summary-due-row">
                                                    <td>Balance Amount</td>
                                                    <td class="tpl-num">₹${cust.totalDue}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                ${individualBillsHtml}

                                <div class="tpl-footer-balance">
                                    <span>Balance Due</span>
                                    <strong>₹${cust.totalDue}</strong>
                                </div>
                            </section>
                        `;
                    })
                    .join('');

        return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Credit Statement - ${refNoStr}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px 18px;
    background: #e9f1f8;
    color: #1f2937;
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .tpl-sheet {
    max-width: 820px;
    margin: 0 auto;
    background: #ffffff;
    padding: 44px 48px 52px 48px;
    box-shadow: 0 6px 24px rgba(15, 23, 42, 0.08);
  }
  .tpl-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    margin-bottom: 32px;
  }
  .tpl-brand-block {
    font-size: 12.5px;
    line-height: 1.55;
    color: #4b5563;
  }
  .tpl-brand-name {
    font-size: 16px;
    font-weight: 700;
    color: #111827;
    margin-bottom: 2px;
  }
  .tpl-title-block {
    text-align: right;
  }
  .tpl-doc-title {
    margin: 0 0 6px 0;
    font-size: 23px;
    font-weight: 700;
    color: #111827;
    letter-spacing: -0.01em;
  }
  .tpl-period {
    font-size: 12px;
    color: #374151;
    padding-bottom: 6px;
    border-bottom: 1px solid #374151;
  }
  .tpl-ref {
    font-size: 11px;
    color: #6b7280;
    margin-top: 5px;
  }
  .tpl-info-grid {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 32px;
    margin-bottom: 28px;
  }
  .tpl-to-col {
    font-size: 12.5px;
    line-height: 1.55;
  }
  .tpl-to-label {
    color: #6b7280;
    margin-bottom: 4px;
  }
  .tpl-cust-name {
    font-weight: 700;
    color: #111827;
    font-size: 13.5px;
  }
  .tpl-muted {
    color: #4b5563;
    font-size: 12px;
  }
  .tpl-summary-col {
    width: 320px;
    flex-shrink: 0;
  }
  .tpl-summary-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }
  .tpl-summary-table th {
    text-align: left;
    background: #e5e7eb;
    color: #1f2937;
    font-weight: 700;
    padding: 8px 12px;
  }
  .tpl-summary-table td {
    padding: 8px 12px;
    border-bottom: 1px solid #e5e7eb;
    color: #374151;
  }
  .tpl-summary-due-row td {
    font-weight: 700;
    color: #111827;
    border-top: 1px solid #374151;
    border-bottom: 1px solid #374151;
  }
  .tpl-bill-card {
    border: 1px solid #d1d5db;
    border-radius: 6px;
    padding: 12px;
    margin-bottom: 16px;
    page-break-inside: avoid;
  }
  .tpl-bill-head {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 12px;
    margin-bottom: 10px;
    padding-bottom: 6px;
    border-bottom: 1px solid #e5e7eb;
  }
  .tpl-ledger-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }
  .tpl-ledger-table thead th {
    background: #3f3f46;
    color: #ffffff;
    font-weight: 600;
    padding: 9px 10px;
    text-align: left;
  }
  .tpl-ledger-table tbody td {
    padding: 10px 10px;
    border-bottom: 1px solid #f3f4f6;
    vertical-align: top;
    color: #1f2937;
  }
  .tpl-row-alt {
    background: #f9fafb;
  }
  .tpl-date {
    white-space: nowrap;
    color: #374151;
  }
  .tpl-tx {
    color: #374151;
    white-space: nowrap;
  }
  .tpl-details {
    color: #1f2937;
  }
  .tpl-empty-row {
    text-align: center;
    color: #6b7280;
    padding: 18px 10px !important;
  }
  .tpl-num {
    text-align: right !important;
    white-space: nowrap;
  }
  .tpl-footer-balance {
    display: flex;
    justify-content: flex-end;
    gap: 54px;
    padding: 16px 10px 12px 10px;
    border-bottom: 1px solid #9ca3af;
    margin-top: 18px;
    font-size: 13px;
    color: #111827;
  }
  .tpl-customer-block {
    margin-bottom: 36px;
  }
  .tpl-empty {
    padding: 36px 16px;
    text-align: center;
    border: 1px solid #e5e7eb;
    color: #6b7280;
    font-size: 13px;
  }
  @media print {
    body {
      padding: 0;
      background: #ffffff;
    }
    .tpl-sheet {
      box-shadow: none;
      padding: 20px 24px;
      max-width: 100%;
    }
  }
</style>
</head>
<body>
  <div class="tpl-sheet">
    <div class="tpl-header">
      <div class="tpl-brand-block">
        <div class="tpl-brand-name">${loggedUserName}</div>
        <div>${loggedUserCity}</div>
        <div>Mobile: ${loggedUserMobile}</div>
        <div>GSTIN: ${loggedUserGst}</div>
      </div>
      <div class="tpl-title-block">
        <h1 class="tpl-doc-title">Statement of Accounts</h1>
        <div class="tpl-period">${periodStr}</div>
        <div class="tpl-ref">No. ${refNoStr}</div>
      </div>
    </div>
    ${customersHtml}
  </div>
</body>
</html>`;
    };

    const handlePrintStatement = () => {
        const htmlContent = buildStatementTemplateHtml();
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
        const htmlContent = buildStatementTemplateHtml();
        const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `credit-statement-${new Date().toISOString().slice(0, 10)}.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const safeCreditList = isLoggedIn && Array.isArray(Credit) ? Credit : [];
    const normalizedQuery = String(searchQuery || '').toLowerCase();

    const filteredBills = safeCreditList.length > 0 ? safeCreditList.filter((bill) =>
        String(bill?.customerName || '').toLowerCase().includes(normalizedQuery) ||
        String(bill?.customerMobile || '').includes(searchQuery)
    ) : [];

    return (
        <>
            {loading ? <Loader /> : (
                <div className="credit-page-container">
                    <div className="credit-header-row">
                        <div className="credit-title-wrapper">
                            <div className="credit-icon-box">
                                <i className="fa-solid fa-book"></i>
                            </div>
                            <div>
                                <h2 className="credit-title-heading">Credit Management</h2>
                                <p className="credit-subtitle-text">
                                    Track, manage, and settle your customer credit balances and due payments seamlessly.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="credit-main-card">
                        <div className="credit-card-top-bar">
                            <div className="credit-section-header">
                                <span className="credit-section-icon">
                                    <i className="fa-solid fa-clock-rotate-left"></i>
                                </span>
                                <span>Customer Accounts</span>
                            </div>
                            <div className="credit-toolbar-actions">
                                <button
                                    type="button"
                                    className="credit-pay-button credit-statement-trigger"
                                    onClick={openStatementPopup}
                                >
                                    <i className="fa-solid fa-file-lines"></i> Account Statement
                                </button>
                                <div className="credit-search-box">
                                    <i className="fa-solid fa-magnifying-glass credit-search-icon"></i>
                                    <input
                                        type="text"
                                        className="credit-search-bar"
                                        placeholder="Search Customers ..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="credit-table-scroll">
                            <table className="credit-info-table">
                                <thead>
                                    <tr>
                                        <th>DATE</th>
                                        <th>CUSTOMER</th>
                                        <th>MOBILE</th>
                                        <th>TOTAL</th>
                                        <th>DUE</th>
                                        <th>ACTION</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredBills.length > 0 ? (
                                        filteredBills.map((bill, idx) => {
                                            const firstHistoryDate = bill?.paymentHistory?.[0]?.date;

                                            return (
                                                <tr key={bill?._id || idx} className="credit-row-hover">
                                                    <td data-label="Date">{formatDateDisplay(firstHistoryDate || bill?.createdAt)}</td>
                                                    <td data-label="Customer" className="credit-name-cell">
                                                        <div className="credit-name-marquee">
                                                            <span className="credit-name-track">
                                                                {bill?.customerName || 'N/A'}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td data-label="Contact">{bill?.customerMobile || 'N/A'}</td>
                                                    <td data-label="Total">{bill?.grandTotal ?? 0}</td>
                                                    <td data-label="Due">{bill?.balanceAmount ?? 0}</td>
                                                    <td data-label="Action">
                                                        <div className="credit-action-group">
                                                            <button
                                                                type="button"
                                                                className="credit-details-button"
                                                                onClick={() => {
                                                                    setSelectedDetailsBill(bill);
                                                                    setDetailsTab('details');
                                                                }}
                                                            >
                                                                <i className="fa-solid fa-eye"></i>
                                                                <span>Details</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan="6" className="credit-empty-cell">
                                                <div className="credit-empty-state">
                                                    <i className="fa-regular fa-file-lines"></i>
                                                    <span>No credit bills found</span>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {selectedDetailsBill && (
                        <div
                            className="credit-modal-overlay credit-modal-overlay--open"
                            style={{ zIndex: 2150 }}
                            onClick={(e) => {
                                if (e.target === e.currentTarget) {
                                    setSelectedDetailsBill(null);
                                }
                            }}
                        >
                            <div
                                className="credit-modal-window"
                                style={{
                                    width: 'min(580px, 94vw)',
                                    maxWidth: '580px',
                                    padding: '24px',
                                    maxHeight: '85vh',
                                    overflowY: 'auto'
                                }}
                            >
                                <div className="credit-details-modal-header">
                                    <h2 style={{ margin: 0, fontSize: '20px' }}>Credit Details</h2>
                                    <button
                                        type="button"
                                        className="credit-modal-action-btn credit-modal-cancel-btn credit-details-close-btn"
                                        onClick={() => setSelectedDetailsBill(null)}
                                    >
                                        Close
                                    </button>
                                </div>

                                <div className="credit-details-tabs">
                                    <button
                                        type="button"
                                        className={`credit-details-tab-btn ${detailsTab === 'details' ? 'active' : ''}`}
                                        onClick={() => setDetailsTab('details')}
                                    >
                                        Details
                                    </button>
                                    <button
                                        type="button"
                                        className={`credit-details-tab-btn ${detailsTab === 'history' ? 'active' : ''}`}
                                        onClick={() => setDetailsTab('history')}
                                    >
                                        History
                                    </button>
                                </div>

                                {detailsTab === 'details' ? (
                                    <>
                                        <div className="credit-details-table-wrap">
                                            <table className="credit-details-kv-table">
                                                <tbody>
                                                    <tr>
                                                        <th>Customer Name</th>
                                                        <td>{selectedDetailsBill?.customerName || 'N/A'}</td>
                                                    </tr>
                                                    <tr>
                                                        <th>Customer Mobile</th>
                                                        <td>{selectedDetailsBill?.customerMobile || 'N/A'}</td>
                                                    </tr>
                                                    <tr>
                                                        <th>Payment Type</th>
                                                        <td>{selectedDetailsBill?.paymentType || 'CREDIT'}</td>
                                                    </tr>
                                                    <tr>
                                                        <th>Product & Qty</th>
                                                        <td>{getDetailsProductSummary(selectedDetailsBill)}</td>
                                                    </tr>
                                                    <tr>
                                                        <th>Grand Total</th>
                                                        <td>₹{selectedDetailsBill?.grandTotal ?? 0}</td>
                                                    </tr>
                                                    <tr>
                                                        <th>Paid Amount</th>
                                                        <td>₹{selectedDetailsBill?.paidAmount ?? 0}</td>
                                                    </tr>
                                                    <tr>
                                                        <th>Balance Amount</th>
                                                        <td>₹{selectedDetailsBill?.balanceAmount ?? 0}</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>

                                        <div className="credit-details-actions-footer">
                                            <button
                                                type="button"
                                                className="credit-pay-button"
                                                onClick={() => {
                                                    const billToPay = selectedDetailsBill;
                                                    setSelectedDetailsBill(null);
                                                    openModal(billToPay?._id, billToPay?.customerName, billToPay?.balanceAmount);
                                                }}
                                                disabled={String(selectedDetailsBill?.status || '').toLowerCase() === 'paid'}
                                                style={{
                                                    opacity: String(selectedDetailsBill?.status || '').toLowerCase() === 'paid' ? 0.6 : 1,
                                                    cursor: String(selectedDetailsBill?.status || '').toLowerCase() === 'paid' ? 'not-allowed' : 'pointer'
                                                }}
                                            >
                                                <i className="fa-solid fa-wallet"></i> Receive
                                            </button>

                                            {isMobileView && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleCallCustomer(selectedDetailsBill?.customerMobile)}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        padding: '7px 14px',
                                                        borderRadius: '10px',
                                                        border: '1px solid #062c54',
                                                        backgroundColor: '#062c54',
                                                        color: '#ffffff',
                                                        fontWeight: 600,
                                                        fontSize: '13px',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    <i className="fa-solid fa-phone"></i>
                                                    <span>Call</span>
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => handleShareCreditWhatsapp(selectedDetailsBill)}
                                                disabled={sharingBillId === selectedDetailsBill?._id && sharingCreditLoading}
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    padding: '7px 14px',
                                                    borderRadius: '10px',
                                                    border: '1px solid #86efac',
                                                    backgroundColor: '#eefcf3',
                                                    color: '#15803d',
                                                    fontWeight: 600,
                                                    fontSize: '13px',
                                                    cursor: (sharingBillId === selectedDetailsBill?._id && sharingCreditLoading) ? 'not-allowed' : 'pointer',
                                                    opacity: (sharingBillId === selectedDetailsBill?._id && sharingCreditLoading) ? 0.65 : 1
                                                }}
                                            >
                                                <i className={`fa-brands fa-whatsapp ${(sharingBillId === selectedDetailsBill?._id && sharingCreditLoading) ? 'fa-spin' : ''}`}></i>
                                                <span>{(sharingBillId === selectedDetailsBill?._id && sharingCreditLoading) ? 'Sharing...' : 'Share'}</span>
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <div className="credit-details-table-wrap">
                                        {Array.isArray(selectedDetailsBill?.paymentHistory) && selectedDetailsBill.paymentHistory.length > 0 ? (
                                            <table className="credit-details-history-table">
                                                <thead>
                                                    <tr>
                                                        <th>DATE</th>
                                                        <th>AMOUNT</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {selectedDetailsBill.paymentHistory.map((ph, pIdx) => (
                                                        <tr key={ph?._id || pIdx}>
                                                            <td>{formatDateTimeDisplay(ph?.date)}</td>
                                                            <td>₹{ph?.amount ?? 0}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        ) : (
                                            <div className="credit-details-empty">No payment history</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    <div id="payModal" className="credit-modal-overlay" style={{ display: 'none' }}>
                        <div className="credit-modal-window">
                            <h2>{modalData?.name || ''}</h2>
                            <p>Due Amount: ₹{modalData?.amount ?? ''}</p>

                            <div className="credit-modal-input-group">
                                <input
                                    type="number"
                                    value={payAmount}
                                    onChange={(e) => setPayAmount(e.target.value)}
                                    placeholder=" "
                                />
                                <label className="credit-modal-label">Enter Amount</label>
                            </div>

                            <div className="credit-modal-footer">
                                <button
                                    type="button"
                                    className="credit-modal-action-btn credit-modal-cancel-btn"
                                    onClick={closeModal}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    className="credit-modal-action-btn credit-modal-confirm-btn"
                                    onClick={handleConfirm}
                                >
                                    Confirm
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* ==========================================
                        WHATSAPP CREDIT BILL PREVIEW POPUP
                    ========================================== */}

                    {selectedShareBill && (
                        <div
                            className="credit-modal-overlay credit-modal-overlay--open"
                            style={{ zIndex: 2200 }}
                            onClick={(e) => {
                                if (e.target === e.currentTarget) {
                                    closeSharePreview();
                                }
                            }}
                        >
                            <div
                                className="credit-modal-window"
                                style={{
                                    position: 'relative',
                                    zIndex: 2201,
                                    width: 'min(520px, 94vw)',
                                    maxWidth: '520px',
                                    padding: '24px',
                                    maxHeight: '85vh',
                                    overflowY: 'auto'
                                }}
                            >
                                {/* Preview Header */}
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: '12px',
                                        marginBottom: '18px'
                                    }}
                                >
                                    <div>
                                        <h2 style={{ margin: 0, fontSize: '20px' }}>
                                            Credit Bill Preview
                                        </h2>

                                        <p style={{
                                            margin: '5px 0 0',
                                            color: '#64748b',
                                            fontSize: '13px'
                                        }}>
                                            Review the details before sending on WhatsApp.
                                        </p>
                                    </div>

                                    <i
                                        className="fa-brands fa-whatsapp"
                                        style={{
                                            color: '#16a34a',
                                            fontSize: '28px'
                                        }}
                                    ></i>
                                </div>

                                {/* WhatsApp Template Preview */}
                                <div
                                    style={{
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '12px',
                                        padding: '18px',
                                        background: '#ffffff'
                                    }}
                                >
                                    <div
                                        style={{
                                            textAlign: 'left',
                                            paddingBottom: '14px',
                                            borderBottom: '1px dashed #cbd5e1'
                                        }}
                                    >
                                        <strong style={{
                                            display: 'block',
                                            fontSize: '17px',
                                            color: '#0f172a'
                                        }}>
                                            Credit Bill Notification
                                        </strong>

                                        <p style={{
                                            margin: '8px 0 0',
                                            color: '#475569',
                                            fontSize: '13px'
                                        }}>
                                            Dear {selectedShareBill.customerName || 'Customer'},
                                        </p>
                                    </div>

                                    <p style={{
                                        margin: '14px 0',
                                        fontSize: '13px',
                                        color: '#334155'
                                    }}>
                                        Please find your credit bill summary below:
                                    </p>

                                    <div style={{
                                        display: 'grid',
                                        gap: '12px',
                                        fontSize: '13px',
                                        color: '#334155'
                                    }}>

                                        {/* {{2}} Date of Bill */}
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: '12px'
                                        }}>
                                            <span>Date of Bill</span>

                                            <strong>
                                                {formatLongDate(getInitialPaymentDate(selectedShareBill))}
                                            </strong>
                                        </div>

                                        {/* {{3}} Item Details */}
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: '12px',
                                            alignItems: 'flex-start'
                                        }}>
                                            <span>Item Details</span>

                                            <strong style={{
                                                textAlign: 'right',
                                                maxWidth: '65%',
                                                overflowWrap: 'anywhere'
                                            }}>
                                                {getCreditBillPreviewItems(selectedShareBill)}
                                            </strong>
                                        </div>

                                        {/* {{4}} Total Amount */}
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: '12px'
                                        }}>
                                            <span>Total Amount</span>

                                            <strong>
                                                INR {formatTemplateNumber(selectedShareBill.grandTotal ?? 0)}
                                            </strong>
                                        </div>

                                        {/* {{5}} Amount Paid */}
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: '12px'
                                        }}>
                                            <span>Amount Paid</span>

                                            <strong>
                                                INR {formatTemplateNumber(selectedShareBill.paidAmount ?? 0)}
                                            </strong>
                                        </div>

                                        {/* {{6}} Balance Due */}
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: '12px'
                                        }}>
                                            <span>Balance Due</span>

                                            <strong>
                                                INR {formatTemplateNumber(
                                                    selectedShareBill.balanceAmount ??
                                                    Math.max(
                                                        Number(selectedShareBill.grandTotal ?? 0) -
                                                        Number(selectedShareBill.paidAmount ?? 0),
                                                        0
                                                    )
                                                )}
                                            </strong>
                                        </div>

                                        {/* {{7}} Payment Status */}
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: '12px',
                                            paddingTop: '11px',
                                            borderTop: '1px solid #e2e8f0'
                                        }}>
                                            <span>Payment Status</span>

                                            <strong style={{
                                                color: getCreditBillStatus(selectedShareBill).toLowerCase() === 'paid'
                                                    ? '#15803d'
                                                    : '#b45309'
                                            }}>
                                                {getCreditBillStatus(selectedShareBill)}
                                            </strong>
                                        </div>
                                    </div>

                                    <div style={{
                                        margin: '16px 0 0',
                                        paddingTop: '12px',
                                        borderTop: '1px dashed #cbd5e1',
                                        textAlign: 'left'
                                    }}>
                                        <p style={{
                                            margin: 0,
                                            color: '#475569',
                                            fontSize: '12.5px'
                                        }}>
                                            Thank you for your business.
                                        </p>
                                        <p style={{
                                            margin: '4px 0 0',
                                            color: '#64748b',
                                            fontSize: '12px'
                                        }}>
                                            Entri Book - Digital Billing Ledger
                                        </p>
                                    </div>
                                </div>

                                {/* Popup Buttons */}
                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'flex-end',
                                    gap: '10px',
                                    marginTop: '20px'
                                }}>
                                    <button
                                        type="button"
                                        className="credit-modal-action-btn credit-modal-cancel-btn"
                                        onClick={closeSharePreview}
                                        disabled={sharingCreditLoading}
                                    >
                                        Close
                                    </button>

                                    <button
                                        type="button"
                                        className="credit-modal-action-btn credit-modal-confirm-btn"
                                        onClick={confirmShareCreditWhatsapp}
                                        disabled={sharingCreditLoading}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '7px'
                                        }}
                                    >
                                        <i className={`fa-brands fa-whatsapp ${sharingCreditLoading ? 'fa-spin' : ''}`}></i>

                                        {sharingCreditLoading
                                            ? 'Sending...'
                                            : 'Confirm & Send'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {isStatementOpen && (
                        <div className="credit-modal-overlay stmt-modal-overlay">
                            <div
                                id="creditStatementPrintableArea"
                                className="credit-modal-window stmt-modal-window"
                            >
                                <div className="stmt-header-bar">
                                    <div className="stmt-party-info">
                                        <div className="stmt-company-name">{loggedUserName}</div>
                                        <div className="stmt-company-meta">
                                            GST No: {loggedUserGst} | Mobile: {loggedUserMobile}
                                        </div>
                                    </div>

                                    <div className="stmt-title-meta">
                                        <div className="stmt-doc-title">CREDIT STATEMENT</div>
                                        <div className="stmt-doc-date">
                                            DATE: {formatDateDisplay(new Date())}
                                        </div>
                                    </div>
                                </div>

                                <div className="statement-no-print stmt-actions-row">
                                    <button
                                        type="button"
                                        className="stmt-action-btn stmt-btn-primary"
                                        onClick={handleDownloadStatement}
                                    >
                                        Download
                                    </button>

                                    <button
                                        type="button"
                                        className="stmt-action-btn stmt-btn-primary"
                                        onClick={handlePrintStatement}
                                    >
                                        Print
                                    </button>

                                    <button
                                        type="button"
                                        className="stmt-action-btn stmt-btn-secondary"
                                        onClick={closeStatementPopup}
                                    >
                                        Close
                                    </button>
                                </div>

                                <div className="statement-no-print stmt-filters-grid">
                                    <div className="stmt-filter-field">
                                        <span className="stmt-filter-label">Customer:</span>

                                        <input
                                            type="text"
                                            placeholder="Customer name"
                                            value={statementCustomerQuery}
                                            onChange={(e) => setStatementCustomerQuery(e.target.value)}
                                            className="stmt-filter-input"
                                        />
                                    </div>

                                    <label className="stmt-filter-field">
                                        <span className="stmt-filter-label">From Date:</span>

                                        <input
                                            type="date"
                                            value={fromDate}
                                            onChange={(e) => setFromDate(e.target.value)}
                                            className="stmt-filter-input"
                                        />
                                    </label>

                                    <label className="stmt-filter-field">
                                        <span className="stmt-filter-label">To Date:</span>

                                        <input
                                            type="date"
                                            value={toDate}
                                            onChange={(e) => setToDate(e.target.value)}
                                            className="stmt-filter-input"
                                        />
                                    </label>
                                </div>

                                {groupedStatementData.length > 0 ? (
                                    groupedStatementData.map((cust) => (
                                        <div
                                            key={`${cust.customerName}-${cust.customerMobile}`}
                                            className="stmt-customer-card"
                                        >
                                            <div className="stmt-customer-summary">
                                                <div className="stmt-customer-identity">
                                                    <strong>{cust.customerName}</strong>{' '}
                                                    <span className="stmt-customer-mobile">
                                                        ({cust.customerMobile})
                                                    </span>
                                                </div>

                                                <div className="stmt-customer-totals">
                                                    Total: <strong>₹{cust.totalAmount}</strong> |
                                                    Paid: <strong>₹{cust.totalPaid}</strong> |
                                                    Due: <strong>₹{cust.totalDue}</strong>
                                                </div>
                                            </div>

                                            <div className="credit-table-scroll">
                                                <table className="credit-info-table stmt-bills-table">
                                                    <thead>
                                                        <tr>
                                                            <th>DATE</th>
                                                            <th>NAME</th>
                                                            <th>TOTAL</th>
                                                            <th>PAID</th>
                                                            <th>DUE</th>
                                                            <th>STATUS</th>
                                                        </tr>
                                                    </thead>

                                                    <tbody>
                                                        {cust.bills.map((bItem, bIdx) => (
                                                            <tr key={bItem._id || bIdx}>
                                                                <td data-label="Date">
                                                                    {formatDateDisplay(bItem.date)}
                                                                </td>

                                                                <td data-label="Name">
                                                                    {bItem.customerName}
                                                                </td>

                                                                <td data-label="Total">
                                                                    ₹{bItem.grandTotal}
                                                                </td>

                                                                <td data-label="Paid">
                                                                    ₹{bItem.paidAmount}
                                                                </td>

                                                                <td data-label="Due">
                                                                    ₹{bItem.balanceAmount}
                                                                </td>

                                                                <td data-label="Status">
                                                                    {bItem.status}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="stmt-empty-box">
                                        no data
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </>
    );
}