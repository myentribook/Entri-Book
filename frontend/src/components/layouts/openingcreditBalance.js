import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { createOpeningBill } from '../../actions/billingActions';
import '../styles/openingCreditBalance.css';

function FloatingField({ label, helperText, hasValue, children, className = '' }) {
  return (
    <div className={`bill-mgr-input-group ${className}`}>
      <div className={`bill-mgr-floating-box ${hasValue ? 'has-value' : ''}`}>
        {children}
        <label className="bill-mgr-floating-label">{label}</label>
      </div>
      {helperText && <span className="bill-mgr-helper-text">{helperText}</span>}
    </div>
  );
}

export default function OpeningCreditBalance({ isOpen, onClose }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { openingLoading } = useSelector(
    (state) => state?.billingState || {}
  );

  const [openingCustomerName, setOpeningCustomerName] = useState('');
  const [openingMobile, setOpeningMobile] = useState('');
  const [openingDate, setOpeningDate] = useState('');
  const [openingTotal, setOpeningTotal] = useState('');
  const [openingPaid, setOpeningPaid] = useState('');

  const isStandalonePage = typeof onClose !== 'function';
  const shouldRender = isOpen === undefined ? true : Boolean(isOpen);

  if (!shouldRender) return null;

  const openingTotalNum = Number(openingTotal) || 0;
  const openingPaidNum =
    openingPaid === '' ? 0 : Math.max(0, Number(openingPaid) || 0);
  const openingDueNum = Math.max(0, openingTotalNum - openingPaidNum);

  const resetForm = () => {
    setOpeningCustomerName('');
    setOpeningMobile('');
    setOpeningDate('');
    setOpeningTotal('');
    setOpeningPaid('');
  };

  const handleClose = () => {
    if (openingLoading) return;
    resetForm();
    if (typeof onClose === 'function') {
      onClose();
    } else {
      navigate('/billing');
    }
  };

  const handleSaveOpeningBalance = async (e) => {
    e.preventDefault();

    const trimmedName = String(openingCustomerName || '').trim();
    const cleanMobile = String(openingMobile || '').replace(/[^0-9]/g, '');

    if (!trimmedName) {
      return toast.error('Please enter customer name');
    }

    if (cleanMobile.length !== 10) {
      return toast.error('Please enter a valid 10-digit mobile number');
    }

    if (!openingDate) {
      return toast.error('Please select date of bill');
    }

    if (!Number.isFinite(openingTotalNum) || openingTotalNum <= 0) {
      return toast.error('Please enter a valid total amount');
    }

    if (openingPaidNum < 0 || openingPaidNum > openingTotalNum + 0.001) {
      return toast.error('Paid amount cannot exceed total amount');
    }

    const result = await dispatch(
      createOpeningBill({
        customerName: trimmedName,
        customerMobile: `91${cleanMobile}`,
        billDate: openingDate,
        totalAmount: Number(openingTotalNum.toFixed(2)),
        paidAmount: Number(openingPaidNum.toFixed(2)),
      })
    );

    if (result?.error) {
      toast.error(String(result.error));
      return;
    }

    toast.success('Opening credit balance saved!');
    resetForm();

    if (typeof onClose === 'function') {
      onClose();
    } else {
      navigate('/credit');
    }
  };

  const formContent = (
    <form
      className="opening-modal-window"
      onSubmit={handleSaveOpeningBalance}
    >
      <h2 className="opening-modal-title">Opening Credit Balance</h2>

      <p className="opening-modal-subtitle">
        Products, SubTotal, CGST, SGST, and Total Tax are skipped.
      </p>

      <div className="opening-modal-form-grid">
        <FloatingField
          label="Customer Name"
          hasValue={openingCustomerName.trim().length > 0}
        >
          <input
            className="bill-mgr-input bill-mgr-floating-control"
            type="text"
            value={openingCustomerName}
            onChange={(e) => setOpeningCustomerName(e.target.value)}
            required
          />
        </FloatingField>

        <FloatingField
          label="Mobile Number"
          hasValue={openingMobile.trim().length > 0}
        >
          <input
            className="bill-mgr-input bill-mgr-floating-control"
            type="text"
            maxLength="10"
            value={openingMobile}
            onChange={(e) =>
              setOpeningMobile(e.target.value.replace(/[^0-9]/g, ''))
            }
            required
          />
        </FloatingField>

        <FloatingField
          label="Date of Bill"
          hasValue={Boolean(openingDate)}
        >
          <input
            className="bill-mgr-input bill-mgr-floating-control"
            type="date"
            value={openingDate}
            onChange={(e) => setOpeningDate(e.target.value)}
            required
          />
        </FloatingField>

        <FloatingField
          label="Total Amount"
          hasValue={openingTotal !== ''}
        >
          <input
            className="bill-mgr-input bill-mgr-floating-control"
            type="number"
            min="0.01"
            step="0.01"
            value={openingTotal}
            onChange={(e) => setOpeningTotal(e.target.value)}
            required
          />
        </FloatingField>

        <FloatingField
          label="Paid Amount"
          hasValue={openingPaid !== ''}
        >
          <input
            className="bill-mgr-input bill-mgr-floating-control"
            type="number"
            min="0"
            step="0.01"
            value={openingPaid}
            onChange={(e) => setOpeningPaid(e.target.value)}
          />
        </FloatingField>

        <div className="opening-modal-due-box">
          <span>Due Amount</span>
          <strong>₹{openingDueNum.toFixed(2)}</strong>
        </div>
      </div>

      <div className="opening-modal-actions">
        <button
          type="button"
          className="opening-modal-btn opening-modal-btn--cancel"
          onClick={handleClose}
          disabled={openingLoading}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="opening-modal-btn opening-modal-btn--save"
          disabled={openingLoading}
        >
          {openingLoading ? 'Saving...' : 'Save Opening Balance'}
        </button>
      </div>
    </form>
  );

  if (isStandalonePage) {
    return (
      <div className="opening-page-wrapper" style={{ padding: '24px 16px' }}>
        {formContent}
      </div>
    );
  }

  return (
    <div
      className="opening-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget && !openingLoading) {
          handleClose();
        }
      }}
    >
      {formContent}
    </div>
  );
}