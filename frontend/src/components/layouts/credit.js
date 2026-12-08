import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getCreditBills, updateCreditBills } from '../../actions/creditActions'; 
import Loader from '../layouts/loader'; 
import '../styles/credit.css';

export default function Credit() {
    const dispatch = useDispatch();
    const { Credit, loading } = useSelector((state) => state?.creditState || {});
    const { isAuthenticated, user } = useSelector((state) => state?.authState || {});

    const [modalData, setModalData] = useState({ name: '', amount: '', id: '' });
    const [payAmount, setPayAmount] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [isStatementOpen, setIsStatementOpen] = useState(false);
    const [statementCustomerQuery, setStatementCustomerQuery] = useState('');
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');

    const isLoggedIn = isAuthenticated !== false && Boolean(user || isAuthenticated === undefined);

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

    const formatDateDisplay = (d) => {
        const dt = d ? new Date(d) : new Date();
        if (Number.isNaN(dt.getTime())) return '-';
        return dt.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const openStatementPopup = () => {
        if (!isLoggedIn) return;
        setIsStatementOpen(true);
    };

    const closeStatementPopup = () => {
        setIsStatementOpen(false);
    };

    const buildGroupedStatementCustomers = () => {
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

        const customerFilterText = String(statementCustomerQuery || '').trim().toLowerCase();
        const groupedMap = new Map();

        filteredByDate.forEach((b) => {
            const custName = String(b?.customerName || 'N/A').trim() || 'N/A';
            const custMobile = String(b?.customerMobile || 'N/A').trim() || 'N/A';
            const mobileDigits = custMobile.replace(/\D/g, '');
            const groupKey = mobileDigits || custName.toLowerCase();

            if (customerFilterText) {
                const matchesName = custName.toLowerCase().includes(customerFilterText);
                const matchesMobile = custMobile.toLowerCase().includes(customerFilterText) ||
                    (mobileDigits && mobileDigits.includes(customerFilterText.replace(/\D/g, '')));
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

    const handlePrintStatement = () => {
        window.print();
    };

    const handleDownloadStatement = () => {
        const lines = [];
        lines.push('CREDIT BILLS STATEMENT');
        lines.push(`Customer Filter: ${statementCustomerQuery || 'All Customers'}`);
        lines.push(`Date Range: ${fromDate || 'Beginning'} to ${toDate || 'Present'}`);
        lines.push('====================================');

        if (groupedStatementData.length === 0) {
            lines.push('No credit bills found for the selected filters.');
        } else {
            groupedStatementData.forEach((cust) => {
                lines.push(`Customer: ${cust.customerName} (${cust.customerMobile})`);
                lines.push(`Total Credit: ₹${cust.totalAmount} | Paid: ₹${cust.totalPaid} | Due: ₹${cust.totalDue}`);
                cust.bills.forEach((bl) => {
                    lines.push(
                        `  - Date: ${formatDateDisplay(bl.date)} | Bill: ${bl.invoiceNo} | Total: ₹${bl.grandTotal} | Paid: ₹${bl.paidAmount} | Due: ₹${bl.balanceAmount} | Status: ${bl.status}`
                    );
                });
                lines.push('------------------------------------');
            });
        }

        const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `credit-statement-${new Date().toISOString().slice(0, 10)}.txt`;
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
                                <h2 className="credit-title-heading">Credits</h2>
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
                                <span>Credit Bills</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <div className="credit-search-box">
                                    <i className="fa-solid fa-magnifying-glass credit-search-icon"></i>
                                    <input 
                                        type="text" 
                                        className="credit-search-bar" 
                                        placeholder="Search Credits ..." 
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                                <button
                                    type="button"
                                    className="credit-pay-button"
                                    onClick={openStatementPopup}
                                >
                                    <i className="fa-solid fa-file-lines"></i> Statement
                                </button>
                            </div>
                        </div>

                        <div className="credit-table-scroll">
                            <table className="credit-info-table">
                                <thead>
                                    <tr>
                                        <th>CUSTOMER</th>
                                        <th>CONTACT</th>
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
                                            return (
                                                <tr key={bill?._id || idx}>
                                                    <td data-label="Customer">{bill?.customerName || 'N/A'}</td>
                                                    <td data-label="Contact">{bill?.customerMobile || 'N/A'}</td>
                                                    <td data-label="Total">{bill?.grandTotal ?? 0}</td>
                                                    <td data-label="Paid">{bill?.paidAmount ?? 0}</td>
                                                    <td data-label="Due">{bill?.balanceAmount ?? 0}</td>
                                                    <td data-label="Status">{bill?.status || 'N/A'}</td>
                                                    <td data-label="Action">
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
                                                            <i className="fa-solid fa-wallet"></i> settle
                                                        </button>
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
                                    className="credit-modal-action-btn"
                                    style={{ background: '#f1f5f9', color: '#64748b' }}
                                    onClick={closeModal}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className="credit-modal-action-btn"
                                    style={{ background: '#062c54', color: 'white' }}
                                    onClick={handleConfirm}
                                >
                                    Confirm
                                </button>
                            </div>
                        </div>
                    </div>

                    {isStatementOpen && (
                        <div className="credit-modal-overlay" style={{ display: 'flex' }}>
                            <div
                                className="credit-modal-window"
                                style={{ maxWidth: '820px', width: '95%', maxHeight: '88vh', overflowY: 'auto' }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
                                    <h2 style={{ margin: 0 }}>Credit Statement</h2>
                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                        <button
                                            type="button"
                                            className="credit-modal-action-btn"
                                            style={{ background: '#062c54', color: 'white' }}
                                            onClick={handleDownloadStatement}
                                        >
                                            Download
                                        </button>
                                        <button
                                            type="button"
                                            className="credit-modal-action-btn"
                                            style={{ background: '#062c54', color: 'white' }}
                                            onClick={handlePrintStatement}
                                        >
                                            Print
                                        </button>
                                        <button
                                            type="button"
                                            className="credit-modal-action-btn"
                                            style={{ background: '#f1f5f9', color: '#64748b' }}
                                            onClick={closeStatementPopup}
                                        >
                                            Close
                                        </button>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px', alignItems: 'center' }}>
                                    <input
                                        type="text"
                                        placeholder="Customer name (leave empty for all)"
                                        value={statementCustomerQuery}
                                        onChange={(e) => setStatementCustomerQuery(e.target.value)}
                                        style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', flex: '1 1 220px' }}
                                    />
                                    <label style={{ fontSize: '13px', color: '#475569' }}>
                                        From Date:
                                        <input
                                            type="date"
                                            value={fromDate}
                                            onChange={(e) => setFromDate(e.target.value)}
                                            style={{ marginLeft: '6px', padding: '7px 8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                        />
                                    </label>
                                    <label style={{ fontSize: '13px', color: '#475569' }}>
                                        To Date:
                                        <input
                                            type="date"
                                            value={toDate}
                                            onChange={(e) => setToDate(e.target.value)}
                                            style={{ marginLeft: '6px', padding: '7px 8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                        />
                                    </label>
                                </div>

                                {groupedStatementData.length > 0 ? (
                                    groupedStatementData.map((cust) => (
                                        <div
                                            key={`${cust.customerName}-${cust.customerMobile}`}
                                            style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', marginBottom: '14px', background: '#fff' }}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                                                <div>
                                                    <strong>{cust.customerName}</strong>{' '}
                                                    <span style={{ color: '#64748b', fontSize: '13px' }}>({cust.customerMobile})</span>
                                                </div>
                                                <div style={{ fontSize: '13px', color: '#334155' }}>
                                                    Total: <strong>₹{cust.totalAmount}</strong> | Paid: <strong>₹{cust.totalPaid}</strong> | Due: <strong>₹{cust.totalDue}</strong>
                                                </div>
                                            </div>

                                            <div className="credit-table-scroll">
                                                <table className="credit-info-table">
                                                    <thead>
                                                        <tr>
                                                            <th>DATE</th>
                                                            <th>BILL NO</th>
                                                            <th>TOTAL</th>
                                                            <th>PAID</th>
                                                            <th>DUE</th>
                                                            <th>STATUS</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {cust.bills.map((bItem, bIdx) => (
                                                            <tr key={bItem._id || bIdx}>
                                                                <td>{formatDateDisplay(bItem.date)}</td>
                                                                <td>{bItem.invoiceNo}</td>
                                                                <td>₹{bItem.grandTotal}</td>
                                                                <td>₹{bItem.paidAmount}</td>
                                                                <td>₹{bItem.balanceAmount}</td>
                                                                <td>{bItem.status}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="credit-empty-state">
                                        <i className="fa-regular fa-file-lines"></i>
                                        <span>No credit bills found for selected filter</span>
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