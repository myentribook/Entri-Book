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
    const [statementCustomer, setStatementCustomer] = useState(null);
    const [dateFilter, setDateFilter] = useState('ALL');

    const isLoggedIn = isAuthenticated !== false && Boolean(user || isAuthenticated === undefined);

    useEffect(() => {
        if (isLoggedIn) {
            dispatch(getCreditBills());
        } else {
            setModalData({ name: '', amount: '', id: '' });
            setPayAmount('');
            setSearchQuery('');
            setStatementCustomer(null);
            setDateFilter('ALL');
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

    const openStatementModal = (bill) => {
        if (!isLoggedIn || !bill) return;
        const targetMobileDigits = String(bill?.customerMobile || '').replace(/\D/g, '');
        const targetNameLower = String(bill?.customerName || '').trim().toLowerCase();

        const customerCreditBills = (Array.isArray(Credit) ? Credit : [])
            .filter((b) => String(b?.paymentType || 'CREDIT').toUpperCase() === 'CREDIT')
            .filter((b) => {
                const bDigits = String(b?.customerMobile || '').replace(/\D/g, '');
                const bNameLower = String(b?.customerName || '').trim().toLowerCase();
                if (targetMobileDigits && bDigits) return bDigits === targetMobileDigits;
                return bNameLower === targetNameLower;
            })
            .sort((a, b) => new Date(a?.createdAt || 0) - new Date(b?.createdAt || 0));

        const rawEvents = [];
        customerCreditBills.forEach((cb) => {
            const billDt = cb?.createdAt ? new Date(cb.createdAt) : new Date();
            const creditAmt = Number(cb?.grandTotal || 0);
            rawEvents.push({
                date: billDt,
                details: cb?.invoiceNo ? `Credit Bill #${cb.invoiceNo}` : 'Credit Bill',
                credit: creditAmt,
                settled: 0
            });
            if (Array.isArray(cb?.paymentHistory)) {
                cb.paymentHistory.forEach((ph) => {
                    const paidAmt = Number(ph?.amount || 0);
                    if (paidAmt > 0) {
                        rawEvents.push({
                            date: ph?.date ? new Date(ph.date) : billDt,
                            details: cb?.invoiceNo ? `Payment Settled (${cb.invoiceNo})` : 'Payment Settled',
                            credit: 0,
                            settled: paidAmt
                        });
                    }
                });
            }
        });

        rawEvents.sort((a, b) => new Date(a.date) - new Date(b.date));

        let running = 0;
        const allEntries = rawEvents.map((ev) => {
            running = Number((running + ev.credit - ev.settled).toFixed(2));
            return {
                ...ev,
                balance: running
            };
        });

        const totalCredit = Number(
            customerCreditBills.reduce((sum, cb) => sum + Number(cb?.grandTotal || 0), 0).toFixed(2)
        );
        const totalSettled = Number(
            customerCreditBills.reduce((sum, cb) => sum + Number(cb?.paidAmount || 0), 0).toFixed(2)
        );
        const balanceDue = Number(Math.max(0, totalCredit - totalSettled).toFixed(2));

        setDateFilter('ALL');
        setStatementCustomer({
            name: bill?.customerName || 'N/A',
            mobile: bill?.customerMobile || 'N/A',
            totalCredit,
            totalSettled,
            balanceDue,
            entries: allEntries
        });
    };

    const closeStatementModal = () => {
        setStatementCustomer(null);
        setDateFilter('ALL');
    };

    const getFilteredStatementEntries = () => {
        if (!statementCustomer || !Array.isArray(statementCustomer.entries)) return [];
        const now = new Date();
        if (dateFilter === 'THIS_MONTH') {
            return statementCustomer.entries.filter((entry) => {
                const dt = new Date(entry.date);
                return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
            });
        }
        if (dateFilter === 'LAST_30_DAYS') {
            const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            return statementCustomer.entries.filter((entry) => new Date(entry.date) >= cutoff);
        }
        return statementCustomer.entries;
    };

    const handleDownloadPdf = () => {
        window.print();
    };

    const safeCreditList = isLoggedIn && Array.isArray(Credit) ? Credit : [];
    const normalizedQuery = String(searchQuery || '').toLowerCase();

    const filteredBills = safeCreditList.length > 0 ? safeCreditList.filter((bill) => 
        String(bill?.customerName || '').toLowerCase().includes(normalizedQuery) ||
        String(bill?.customerMobile || '').includes(searchQuery)
    ) : [];

    const visibleStatementEntries = getFilteredStatementEntries();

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
                                                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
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
                                                            <button
                                                                type="button"
                                                                className="credit-pay-button"
                                                                onClick={() => openStatementModal(bill)}
                                                                style={{
                                                                    background: '#f1f5f9',
                                                                    color: '#062c54',
                                                                    border: '1px solid #cbd5e1',
                                                                    cursor: 'pointer'
                                                                }}
                                                            >
                                                                <i className="fa-solid fa-file-lines"></i> Statement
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

                    {statementCustomer && (
                        <div className="credit-modal-overlay" style={{ display: 'flex' }}>
                            <div
                                className="credit-modal-window"
                                style={{ maxWidth: '720px', width: '94%', maxHeight: '88vh', overflowY: 'auto' }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                                    <div>
                                        <h2 style={{ margin: 0 }}>{statementCustomer.name}</h2>
                                        <p style={{ margin: '4px 0 0 0' }}>{statementCustomer.mobile}</p>
                                    </div>
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                        <select
                                            value={dateFilter}
                                            onChange={(e) => setDateFilter(e.target.value)}
                                            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                        >
                                            <option value="ALL">All</option>
                                            <option value="THIS_MONTH">This Month</option>
                                            <option value="LAST_30_DAYS">Last 30 Days</option>
                                        </select>
                                        <button
                                            type="button"
                                            className="credit-modal-action-btn"
                                            style={{ background: '#062c54', color: 'white' }}
                                            onClick={handleDownloadPdf}
                                        >
                                            <i className="fa-solid fa-download"></i> Download PDF
                                        </button>
                                        <button
                                            type="button"
                                            className="credit-modal-action-btn"
                                            style={{ background: '#f1f5f9', color: '#64748b' }}
                                            onClick={closeStatementModal}
                                        >
                                            Close
                                        </button>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', margin: '16px 0' }}>
                                    <div style={{ padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                                        <div style={{ fontSize: '12px', color: '#64748b' }}>Motha Kadan</div>
                                        <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>
                                            ₹{statementCustomer.totalCredit}
                                        </div>
                                    </div>
                                    <div style={{ padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                                        <div style={{ fontSize: '12px', color: '#64748b' }}>Settle Pannadhu</div>
                                        <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>
                                            ₹{statementCustomer.totalSettled}
                                        </div>
                                    </div>
                                    <div style={{ padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                                        <div style={{ fontSize: '12px', color: '#64748b' }}>Baaki</div>
                                        <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginTop: '4px' }}>
                                            ₹{statementCustomer.balanceDue}
                                        </div>
                                    </div>
                                </div>

                                <div className="credit-table-scroll">
                                    <table className="credit-info-table">
                                        <thead>
                                            <tr>
                                                <th>Date</th>
                                                <th>Details</th>
                                                <th>Kadan (+)</th>
                                                <th>Settle (-)</th>
                                                <th>Baaki</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {visibleStatementEntries.length > 0 ? (
                                                visibleStatementEntries.map((row, i) => (
                                                    <tr key={i}>
                                                        <td>{formatDateDisplay(row.date)}</td>
                                                        <td>{row.details}</td>
                                                        <td>{row.credit > 0 ? `+₹${row.credit}` : '-'}</td>
                                                        <td>{row.settled > 0 ? `-₹${row.settled}` : '-'}</td>
                                                        <td>₹{row.balance}</td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="5" className="credit-empty-cell">
                                                        No statement entries found
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </>
    );
}