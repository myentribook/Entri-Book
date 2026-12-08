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
        const queryDigits = customerFilterText.replace(/\D/g, '');
        const groupedMap = new Map();

        filteredByDate.forEach((b) => {
            const custName = String(b?.customerName || 'N/A').trim() || 'N/A';
            const custMobile = String(b?.customerMobile || 'N/A').trim() || 'N/A';
            const mobileDigits = custMobile.replace(/\D/g, '');
            const groupKey = mobileDigits || custName.toLowerCase();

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

    const handlePrintStatement = () => {
        window.print();
    };

    const handleDownloadStatement = () => {
        const lines = [];
        lines.push('CREDIT STATEMENT');
        lines.push(`Business Name: ${loggedUserName}`);
        lines.push(`GST Number: ${loggedUserGst}`);
        lines.push(`Mobile Number: ${loggedUserMobile}`);
        lines.push(`Statement Date: ${formatDateDisplay(new Date())}`);
        lines.push(`Customer Filter: ${statementCustomerQuery || 'All Customers'}`);
        lines.push(`Date Range: ${fromDate || 'Beginning'} to ${toDate || 'Present'}`);
        lines.push('====================================');

        if (groupedStatementData.length === 0) {
            lines.push('no data');
        } else {
            groupedStatementData.forEach((cust) => {
                lines.push(`Customer: ${cust.customerName} (${cust.customerMobile})`);
                lines.push(`Total: ₹${cust.totalAmount} | Paid: ₹${cust.totalPaid} | Due: ₹${cust.totalDue}`);
                cust.bills.forEach((bl) => {
                    lines.push(
                        `  - Date: ${formatDateDisplay(bl.date)} | Name: ${bl.customerName} | Total: ₹${bl.grandTotal} | Paid: ₹${bl.paidAmount} | Due: ₹${bl.balanceAmount} | Status: ${bl.status}`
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
            <style>{`
                @media print {
                    body * {
                        visibility: hidden !important;
                    }
                    #creditStatementPrintableArea,
                    #creditStatementPrintableArea * {
                        visibility: visible !important;
                    }
                    #creditStatementPrintableArea {
                        position: fixed !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        max-width: 100% !important;
                        max-height: none !important;
                        overflow: visible !important;
                        box-shadow: none !important;
                        border-radius: 0 !important;
                        padding: 24px 32px !important;
                        margin: 0 !important;
                        background: #ffffff !important;
                    }
                    .statement-no-print {
                        display: none !important;
                    }
                }
            `}</style>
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
                                id="creditStatementPrintableArea"
                                className="credit-modal-window"
                                style={{
                                    maxWidth: '860px',
                                    width: '95%',
                                    maxHeight: '88vh',
                                    overflowY: 'auto',
                                    padding: '24px 28px',
                                    borderRadius: '18px'
                                }}
                            >
                                <div
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'flex-start',
                                        gap: '12px',
                                        flexWrap: 'wrap',
                                        paddingBottom: '14px',
                                        borderBottom: '1px solid #e2e8f0',
                                        marginBottom: '16px'
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                                        <div
                                            style={{
                                                width: '34px',
                                                height: '34px',
                                                background: '#0f172a',
                                                flexShrink: 0,
                                                marginTop: '2px'
                                            }}
                                        />
                                        <div>
                                            <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
                                                {loggedUserName}
                                            </div>
                                            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
                                                GST No: {loggedUserGst} | Mobile: {loggedUserMobile}
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', letterSpacing: '0.5px', lineHeight: 1.1 }}>
                                            CREDIT STATEMENT
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                                            DATE: {formatDateDisplay(new Date())}
                                        </div>
                                    </div>
                                </div>

                                <div
                                    className="statement-no-print"
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'flex-end',
                                        gap: '8px',
                                        alignItems: 'center',
                                        flexWrap: 'wrap',
                                        marginBottom: '14px'
                                    }}
                                >
                                    <button
                                        type="button"
                                        className="credit-modal-action-btn"
                                        style={{ background: '#062c54', color: 'white', padding: '8px 16px', borderRadius: '10px', fontWeight: 600 }}
                                        onClick={handleDownloadStatement}
                                    >
                                        Download
                                    </button>
                                    <button
                                        type="button"
                                        className="credit-modal-action-btn"
                                        style={{ background: '#062c54', color: 'white', padding: '8px 16px', borderRadius: '10px', fontWeight: 600 }}
                                        onClick={handlePrintStatement}
                                    >
                                        Print
                                    </button>
                                    <button
                                        type="button"
                                        className="credit-modal-action-btn"
                                        style={{ background: '#f1f5f9', color: '#64748b', padding: '8px 16px', borderRadius: '10px', fontWeight: 600 }}
                                        onClick={closeStatementPopup}
                                    >
                                        Close
                                    </button>
                                </div>

                                <div
                                    className="statement-no-print"
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'minmax(180px, 1.4fr) repeat(2, minmax(150px, 1fr))',
                                        gap: '12px',
                                        marginBottom: '18px',
                                        alignItems: 'end'
                                    }}
                                >
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <span style={{ fontSize: '12px', fontWeight: 500, color: '#64748b', visibility: 'hidden' }}>
                                            Customer
                                        </span>
                                        <input
                                            type="text"
                                            placeholder="Customer name"
                                            value={statementCustomerQuery}
                                            onChange={(e) => setStatementCustomerQuery(e.target.value)}
                                            style={{
                                                height: '40px',
                                                padding: '0 12px',
                                                borderRadius: '10px',
                                                border: '1px solid #cbd5e1',
                                                fontSize: '14px',
                                                color: '#0f172a',
                                                background: '#ffffff',
                                                outline: 'none'
                                            }}
                                        />
                                    </div>
                                    <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 500, color: '#475569' }}>
                                        <span>From Date:</span>
                                        <input
                                            type="date"
                                            value={fromDate}
                                            onChange={(e) => setFromDate(e.target.value)}
                                            style={{
                                                height: '40px',
                                                padding: '0 10px',
                                                borderRadius: '10px',
                                                border: '1px solid #cbd5e1',
                                                fontSize: '13px',
                                                color: '#0f172a',
                                                background: '#ffffff',
                                                outline: 'none'
                                            }}
                                        />
                                    </label>
                                    <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 500, color: '#475569' }}>
                                        <span>To Date:</span>
                                        <input
                                            type="date"
                                            value={toDate}
                                            onChange={(e) => setToDate(e.target.value)}
                                            style={{
                                                height: '40px',
                                                padding: '0 10px',
                                                borderRadius: '10px',
                                                border: '1px solid #cbd5e1',
                                                fontSize: '13px',
                                                color: '#0f172a',
                                                background: '#ffffff',
                                                outline: 'none'
                                            }}
                                        />
                                    </label>
                                </div>

                                {groupedStatementData.length > 0 ? (
                                    groupedStatementData.map((cust) => (
                                        <div
                                            key={`${cust.customerName}-${cust.customerMobile}`}
                                            style={{
                                                border: '1px solid #e2e8f0',
                                                borderRadius: '12px',
                                                padding: '16px',
                                                marginBottom: '14px',
                                                background: '#ffffff'
                                            }}
                                        >
                                            <div
                                                style={{
                                                    display: 'grid',
                                                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                                                    gap: '12px',
                                                    padding: '12px 14px',
                                                    borderRadius: '8px',
                                                    background: '#f8fafc',
                                                    marginBottom: '12px'
                                                }}
                                            >
                                                <div style={{ fontSize: '13px', color: '#0f172a' }}>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '2px' }}>
                                                        STATEMENT FOR
                                                    </div>
                                                    <strong>{cust.customerName}</strong>{' '}
                                                    <span style={{ color: '#64748b', fontSize: '12px' }}>({cust.customerMobile})</span>
                                                </div>
                                                <div style={{ fontSize: '13px', color: '#0f172a', textAlign: 'right' }}>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '2px' }}>
                                                        ACCOUNT SUMMARY
                                                    </div>
                                                    Total: <strong>₹{cust.totalAmount}</strong> | Paid: <strong>₹{cust.totalPaid}</strong> | Due: <strong>₹{cust.totalDue}</strong>
                                                </div>
                                            </div>

                                            <div className="credit-table-scroll">
                                                <table className="credit-info-table">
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
                                                                <td>{formatDateDisplay(bItem.date)}</td>
                                                                <td>{bItem.customerName}</td>
                                                                <td>₹{bItem.grandTotal}</td>
                                                                <td>₹{bItem.paidAmount}</td>
                                                                <td>₹{bItem.balanceAmount}</td>
                                                                <td>{bItem.status}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>

                                            <div
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'flex-end',
                                                    gap: '20px',
                                                    flexWrap: 'wrap',
                                                    marginTop: '12px',
                                                    paddingTop: '10px',
                                                    borderTop: '1px solid #e2e8f0',
                                                    fontSize: '13px',
                                                    color: '#0f172a'
                                                }}
                                            >
                                                <span>TOTAL: <strong>₹{cust.totalAmount}</strong></span>
                                                <span>PAID: <strong>₹{cust.totalPaid}</strong></span>
                                                <span>DUE: <strong>₹{cust.totalDue}</strong></span>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div
                                        style={{
                                            border: '1px solid #e2e8f0',
                                            borderRadius: '12px',
                                            padding: '28px 16px',
                                            textAlign: 'center',
                                            color: '#64748b',
                                            background: '#f8fafc',
                                            fontSize: '14px',
                                            fontWeight: 500
                                        }}
                                    >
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