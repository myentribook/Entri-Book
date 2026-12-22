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

    const handleShareCreditWhatsapp = async (bill) => {
        if (!isLoggedIn || !bill?._id || sharingBillId === bill._id) return;
        setSharingBillId(bill._id);
        try {
            await dispatch(
                shareCreditBill(bill._id, {
                    customerMobile: bill?.customerMobile
                })
            );
        } catch (_) {
            // Error state is handled by Redux slice
        } finally {
            setSharingBillId(null);
        }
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
            const billDate = b?.createdAt ? new Date(b.createdAt) : new Date();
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
                date: b?.createdAt || new Date(),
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
                            .map(
                                (bl) => `
                                  <tr>
                                      <td>
                                          <div class="tpl-item-main">${bl.customerName} (${bl.invoiceNo})</div>
                                          <div class="tpl-item-sub">Date: ${formatDateDisplay(bl.date)} • Status: ${bl.status}</div>
                                      </td>
                                      <td class="tpl-num">₹${bl.grandTotal}</td>
                                      <td class="tpl-num">₹${bl.paidAmount}</td>
                                      <td class="tpl-num">₹${bl.balanceAmount}</td>
                                  </tr>
                              `
                            )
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
- { box-sizing: border-box; }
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
                                        <th>CUSTOMER</th>
                                        <th>MOBILE</th>
                                        <th>TOTAL</th>
                                        <th>PAID</th>
                                        <th>DUE</th>
                                        <th>STATUS</th>
                                        <th>ACTION</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredBills.length > 0 ? (
                                        filteredBills.map((bill, idx) => {
                                            const isPaid = String(bill?.status || '').toLowerCase() === 'paid';
                                            const isSharingRow = sharingBillId === bill?._id && sharingCreditLoading;
                                            return (
                                                <tr key={bill?._id || idx}>
                                                    <td data-label="Customer">{bill?.customerName || 'N/A'}</td>
                                                    <td data-label="Contact">{bill?.customerMobile || 'N/A'}</td>
                                                    <td data-label="Total">{bill?.grandTotal ?? 0}</td>
                                                    <td data-label="Paid">{bill?.paidAmount ?? 0}</td>
                                                    <td data-label="Due">{bill?.balanceAmount ?? 0}</td>
                                                    <td data-label="Status">{bill?.status || 'N/A'}</td>
                                                    <td data-label="Action">
                                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                                            <button
                                                                type="button"
                                                                className="credit-pay-button"
                                                                onClick={() => openModal(bill?._id, bill?.customerName, bill?.balanceAmount)}
                                                                disabled={isPaid}
                                                                style={{
                                                                    opacity: isPaid ? 0.6 : 1,
                                                                    cursor: isPaid ? 'not-allowed' : 'pointer'
                                                                }}
                                                            >
                                                                <i className="fa-solid fa-wallet"></i> Receive
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleShareCreditWhatsapp(bill)}
                                                                disabled={isSharingRow}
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
                                                                    cursor: isSharingRow ? 'not-allowed' : 'pointer',
                                                                    opacity: isSharingRow ? 0.65 : 1
                                                                }}
                                                            >
                                                                <i className={`fa-brands fa-whatsapp ${isSharingRow ? 'fa-spin' : ''}`}></i>
                                                                <span>{isSharingRow ? 'Sharing...' : 'Share'}</span>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan="7" className="credit-empty-cell">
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
                                                    <span className="stmt-customer-mobile">({cust.customerMobile})</span>
                                                </div>
                                                <div className="stmt-customer-totals">
                                                    Total: <strong>₹{cust.totalAmount}</strong> | Paid: <strong>₹{cust.totalPaid}</strong> | Due: <strong>₹{cust.totalDue}</strong>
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
                                                                <td data-label="Date">{formatDateDisplay(bItem.date)}</td>
                                                                <td data-label="Name">{bItem.customerName}</td>
                                                                <td data-label="Total">₹{bItem.grandTotal}</td>
                                                                <td data-label="Paid">₹{bItem.paidAmount}</td>
                                                                <td data-label="Due">₹{bItem.balanceAmount}</td>
                                                                <td data-label="Status">{bItem.status}</td>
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