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
                    customerMobile: bill?.customerMobile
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

            return `${formatTemplateNumber(quantity)} ${unit} × ${formatTemplateNumber(price)}`;
        }).join(', ');

        return (rawText.length > 250 ? `${rawText.slice(0, 247)}...` : rawText).replace(/[\r\n]+/g, ' ');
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

        const customersHtml =
            groupedStatementData.length === 0
                ? `<div class="tpl-empty">No data</div>`
                : groupedStatementData
                    .map((cust) => {
                        const rowsHtml = cust.bills
                            .map((bl) => {
                                const historyItemsHtml = Array.isArray(bl.paymentHistory) && bl.paymentHistory.length > 0
                                    ? `<div class="tpl-history-box">
                                          <div class="tpl-history-title">Payment History</div>
                                          <table class="tpl-history-table">
                                              <thead>
                                                  <tr>
                                                      <th class="tpl-left">Date</th>
                                                      <th class="tpl-num">Amount Paid</th>
                                                  </tr>
                                              </thead>
                                              <tbody>
                                                  ${bl.paymentHistory
                                                      .map(
                                                          (ph) =>
                                                              `<tr>
                                                                  <td class="tpl-left">${formatDateDisplay(ph?.date)}</td>
                                                                  <td class="tpl-num">₹${Number(ph?.amount ?? 0)}</td>
                                                              </tr>`
                                                      )
                                                      .join('')}
                                              </tbody>
                                          </table>
                                       </div>`
                                    : `<div class="tpl-history-box"><div class="tpl-history-line">Payment History: No payments recorded</div></div>`;

                                return `
                                  <tr>
                                      <td>
                                          <div class="tpl-item-main">${bl.customerName} (${bl.invoiceNo})</div>
                                          <div class="tpl-item-sub">Credit Date: ${formatDateDisplay(bl.date)} • GSTIN: ${bl.gstin} • Type: ${bl.paymentType} • Status: ${bl.status}</div>
                                          ${historyItemsHtml}
                                      </td>
                                      <td class="tpl-num">₹${bl.grandTotal}</td>
                                      <td class="tpl-num">₹${bl.paidAmount}</td>
                                      <td class="tpl-num">₹${bl.balanceAmount}</td>
                                  </tr>
                              `;
                            })
                            .join('');

                        return `
                              <section class="tpl-customer-block">
                                  <div class="tpl-parties-row">
                                      <div class="tpl-party-col">
                                          <div class="tpl-party-title">${cust.customerName}</div>
                                          <div class="tpl-party-line">Mobile: ${cust.customerMobile}</div>
                                          <div class="tpl-party-line">Credit Bills: ${cust.bills.length}</div>
                                      </div>
                                      <div class="tpl-party-col tpl-right">
                                          <div class="tpl-party-title">${loggedUserName}</div>
                                          <div class="tpl-party-line">GSTIN: ${loggedUserGst}</div>
                                          <div class="tpl-party-line">Mobile: ${loggedUserMobile}</div>
                                      </div>
                                  </div>

                                  <table class="tpl-table">
                                      <thead>
                                          <tr>
                                              <th class="tpl-left">Description</th>
                                              <th class="tpl-num">Total</th>
                                              <th class="tpl-num">Paid</th>
                                              <th class="tpl-num">Due</th>
                                          </tr>
                                      </thead>
                                      <tbody>
                                          ${rowsHtml}
                                      </tbody>
                                  </table>

                                  <div class="tpl-summary-wrap">
                                      <div class="tpl-summary-row">
                                          <span class="tpl-summary-label">Total Billed</span>
                                          <span class="tpl-summary-val">₹${cust.totalAmount}</span>
                                      </div>
                                      <div class="tpl-summary-row">
                                          <span class="tpl-summary-label">Total Paid</span>
                                          <span class="tpl-summary-val">₹${cust.totalPaid}</span>
                                      </div>
                                      <div class="tpl-total-row">
                                          <span class="tpl-total-label">Total Amount Due</span>
                                          <span class="tpl-total-val">₹${cust.totalDue}</span>
                                      </div>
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
  .tpl-customer-block {
    margin-bottom: 36px;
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
    border: 1px solid #cbd5e1;
  }
  .tpl-table th {
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    background: #f1f5f9;
    padding: 10px 10px;
    border-bottom: 1px solid #cbd5e1;
  }
  .tpl-table td {
    padding: 12px 10px;
    border-bottom: 1px solid #e2e8f0;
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
    font-weight: 600;
    color: #0f172a;
    margin-bottom: 4px;
  }
  .tpl-item-sub {
    font-size: 11.5px;
    color: #64748b;
  }
  .tpl-history-box {
    margin-top: 10px;
    padding: 8px 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
  }
  .tpl-history-title {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: #475569;
    margin-bottom: 6px;
  }
  .tpl-history-table {
    width: 100%;
    border-collapse: collapse;
    background: #ffffff;
    border: 1px solid #e2e8f0;
  }
  .tpl-history-table th {
    font-size: 11px;
    font-weight: 600;
    color: #475569;
    background: #f1f5f9;
    padding: 6px 8px;
    border-bottom: 1px solid #e2e8f0;
  }
  .tpl-history-table td {
    font-size: 11.5px;
    color: #1e293b;
    padding: 6px 8px;
    border-bottom: 1px solid #f1f5f9;
  }
  .tpl-history-table tr:last-child td {
    border-bottom: none;
  }
  .tpl-history-line {
    font-size: 11.5px;
    color: #475569;
    line-height: 1.45;
  }
  .tpl-summary-wrap {
    margin-top: 14px;
  }
  .tpl-summary-row {
    display: flex;
    justify-content: flex-end;
    gap: 56px;
    padding: 8px 10px;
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
    padding: 14px 10px 8px 10px;
    border-top: 1px solid #c9c9c9;
    margin-top: 6px;
  }
  .tpl-total-label {
    font-size: 12.5px;
    font-weight: 600;
    color: #3f3f46;
  }
  .tpl-total-val {
    font-size: 24px;
    font-weight: 600;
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
                            style={{ zIndex: 2100 }}
                            onClick={(e) => {
                                if (e.target === e.currentTarget) {
                                    closeSharePreview();
                                }
                            }}
                        >
                            <div
                                className="credit-modal-window"
                                style={{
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
                                                {formatLongDate(selectedShareBill.createdAt)}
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