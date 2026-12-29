import { useDispatch, useSelector } from 'react-redux';
import { useState, useEffect, useRef } from 'react';
import toast, { Toaster } from "react-hot-toast";
import axios from 'axios';
import { createBill, createOpeningBill, getBills } from '../../actions/billingActions';
import { resetBill } from '../../slices/billSlice';
import { getProducts } from '../../actions/productAction';
import Loader from '../layouts/loader';
import '../styles/billing.css';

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

function SlidingOption({ label, className = '', onClick, style = {}, disabled = false }) {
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
      className={`${className} ${slidePx > 0 ? 'can-slide-left' : ''}`}
      style={{
        ...style,
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        '--slide-left-distance': `-${slidePx}px`,
        ...(disabled ? { opacity: 0.45, cursor: 'not-allowed', pointerEvents: 'none' } : {}),
      }}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
    >
      <span ref={textRef} className="bill-mgr-sliding-option-text">
        {label}
      </span>
    </div>
  );
}

function FloatingSelect({ label, value, onChange, options, placeholderOption, searchable = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (isOpen && searchable && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen, searchable]);

  const safeOptions = Array.isArray(options) ? options : [];
  const selectedOption = safeOptions.find((opt) => String(opt.value) === String(value));
  const filteredOptions = searchable && searchTerm.trim()
    ? safeOptions.filter((opt) =>
      String(opt.label || '').toLowerCase().includes(searchTerm.trim().toLowerCase())
    )
    : safeOptions;
  const hasValue = Boolean(selectedOption) || (searchable && searchTerm.trim().length > 0) || (Boolean(placeholderOption) && value !== '');

  const emitChange = (nextValue) => {
    if (typeof onChange === 'function') {
      onChange({ target: { value: nextValue } });
    }
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="bill-mgr-input-group">
      <div
        ref={dropdownRef}
        className={`bill-mgr-floating-box bill-mgr-custom-select-wrap ${hasValue ? 'has-value' : ''} ${isOpen ? 'is-open' : ''}`}
      >
        {searchable ? (
          <div
            className="bill-mgr-input bill-mgr-floating-control bill-mgr-custom-select-trigger bill-mgr-combo-trigger"
            onClick={() => {
              setIsOpen(true);
              if (searchInputRef.current) {
                searchInputRef.current.focus();
              }
            }}
          >
            <input
              ref={searchInputRef}
              type="text"
              className="bill-mgr-combo-input"
              value={isOpen ? searchTerm : (selectedOption ? selectedOption.label : '')}
              placeholder={isOpen ? (selectedOption?.label || placeholderOption || '') : (placeholderOption || '')}
              onFocus={() => {
                setIsOpen(true);
                setSearchTerm('');
              }}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!isOpen) setIsOpen(true);
              }}
            />
            <button
              type="button"
              className="bill-mgr-combo-arrow-btn"
              aria-expanded={isOpen}
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen((prev) => {
                  const next = !prev;
                  if (!next) {
                    setSearchTerm('');
                  } else if (searchInputRef.current) {
                    searchInputRef.current.focus();
                  }
                  return next;
                });
              }}
            >
              <i className={`fa-solid ${isOpen ? 'fa-chevron-up' : 'fa-chevron-down'} bill-mgr-custom-select-arrow`}></i>
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="bill-mgr-input bill-mgr-floating-control bill-mgr-custom-select-trigger"
            aria-expanded={isOpen}
            onClick={() => setIsOpen((prev) => {
              const next = !prev;
              if (!next) setSearchTerm('');
              return next;
            })}
          >
            <span className={`bill-mgr-custom-select-text ${!selectedOption ? 'is-placeholder' : ''}`}>
              {selectedOption ? selectedOption.label : (placeholderOption || '')}
            </span>
            <i className={`fa-solid ${isOpen ? 'fa-chevron-up' : 'fa-chevron-down'} bill-mgr-custom-select-arrow`}></i>
          </button>
        )}

        <label className="bill-mgr-floating-label">{label}</label>

        {isOpen && (
          <div className="bill-mgr-custom-menu" onClick={(e) => e.stopPropagation()}>
            {placeholderOption && !searchTerm.trim() && (
              <SlidingOption
                className={`bill-mgr-custom-option ${value === '' ? 'is-active' : ''}`}
                onClick={() => emitChange('')}
                label={placeholderOption}
              />
            )}
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => (
                <SlidingOption
                  key={opt.value}
                  className={`bill-mgr-custom-option ${String(opt.value) === String(value) ? 'is-active' : ''}`}
                  disabled={Boolean(opt.disabled)}
                  onClick={() => emitChange(opt.value)}
                  label={opt.label}
                />
              ))
            ) : (
              <div className="bill-mgr-custom-option" style={{ color: '#9ca3af', cursor: 'default' }}>
                No matching item
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Billing() {
  const dispatch = useDispatch();

  const { bills = [], loading, error, message, openingLoading } = useSelector(state => state?.billingState || {});
  const { products = [] } = useSelector(state => state?.productState || { products: [] });

  const safeProducts = Array.isArray(products) ? products : [];
  const safeBills = Array.isArray(bills) ? bills : [];

  const [keyword, setKeyword] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [sharing, setSharing] = useState(false);

  // Opening Balance Popup State
  const [showOpeningModal, setShowOpeningModal] = useState(false);
  const [openingCustomerName, setOpeningCustomerName] = useState('');
  const [openingMobile, setOpeningMobile] = useState('');
  const [openingDate, setOpeningDate] = useState('');
  const [openingTotal, setOpeningTotal] = useState('');
  const [openingPaid, setOpeningPaid] = useState('');

  useEffect(() => {
    dispatch(getProducts());
    dispatch(getBills());
    return () => { dispatch(resetBill()); };
  }, [dispatch]);

  const [customerName, setCustomerName] = useState('');
  const [mobilenumber, setMobileNumber] = useState('');
  const [paymentType, setPaymentType] = useState('CASH');
  const [paidAmount, setPaidAmount] = useState('');
  const [cgstPercent, setCgstPercent] = useState(0);
  const [sgstPercent, setSgstPercent] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [saleType, setSaleType] = useState('bag');
  const [price, setPrice] = useState('');
  const [tempItems, setTempItems] = useState([]);

  const selectedProductObj = safeProducts.find(p => String(p?._id) === String(selectedProductId));
  const rawConversionFactor = selectedProductObj?.conversionFactor;
  const hasConversionFactor =
    rawConversionFactor !== null &&
    rawConversionFactor !== undefined &&
    String(rawConversionFactor).trim() !== '' &&
    Number.isFinite(Number(rawConversionFactor)) &&
    Number(rawConversionFactor) > 0;

  useEffect(() => {
    if (selectedProductId && !hasConversionFactor && saleType === 'kg') {
      setSaleType('bag');
    }
  }, [selectedProductId, hasConversionFactor, saleType]);

  useEffect(() => {
    if (error) {
      toast.error(String(error));
    }
    if (message) {
      toast.success(String(message));
      dispatch(getBills());
    }
  }, [error, message, dispatch]);

  const itemsSubTotal = tempItems.reduce((sum, item) => sum + (Number(item?.total) || 0), 0);
  const computedGrandTotal =
    itemsSubTotal +
    (itemsSubTotal * (Number(cgstPercent) || 0)) / 100 +
    (itemsSubTotal * (Number(sgstPercent) || 0)) / 100;

  const rawPayingNum = paidAmount === '' ? 0 : Number(paidAmount);
  const payingAmountError = paymentType === 'CREDIT'
    ? (!Number.isFinite(rawPayingNum) || rawPayingNum < 0
      ? 'Paying amount must be 0 or greater.'
      : (rawPayingNum > computedGrandTotal + 0.001
        ? `Paying amount cannot exceed Grand Total (₹${computedGrandTotal.toFixed(2)}).`
        : ''))
    : '';

  const numericPaidAmount = paymentType === 'CREDIT'
    ? (payingAmountError ? 0 : Math.max(0, Math.min(rawPayingNum, computedGrandTotal)))
    : computedGrandTotal;
  const computedBalanceAmount = paymentType === 'CREDIT'
    ? Math.max(0, computedGrandTotal - numericPaidAmount)
    : 0;

  const openingTotalNum = Number(openingTotal) || 0;
  const openingPaidNum = openingPaid === '' ? 0 : Math.max(0, Number(openingPaid) || 0);
  const openingDueNum = Math.max(0, openingTotalNum - openingPaidNum);

  const handleAddTemp = () => {
    const qtyNum = Number(quantity);
    const priceNum = Number(price);
    if (!selectedProductId || quantity === '' || price === '') return toast.error("Please fill all product fields");
    if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isFinite(priceNum) || priceNum < 0) {
      return toast.error("Please enter valid quantity and price");
    }
    const selectedProduct = safeProducts.find(p => String(p?._id) === String(selectedProductId));
    const productCf = selectedProduct?.conversionFactor;
    const productHasCf =
      productCf !== null &&
      productCf !== undefined &&
      String(productCf).trim() !== '' &&
      Number.isFinite(Number(productCf)) &&
      Number(productCf) > 0;
    if (saleType === 'kg' && !productHasCf) {
      return toast.error("Kg sale is not available for products without conversion factor");
    }
    const newItem = {
      product: selectedProductId,
      productName: selectedProduct?.name || "Unknown",
      saleType: saleType,
      quantity: qtyNum,
      price: priceNum,
      total: qtyNum * priceNum
    };
    setTempItems(prev => [...prev, newItem]);
    setQuantity(''); setPrice(''); setSelectedProductId('');
  };

  const handleRemoveTempItem = (indexToRemove) => {
    setTempItems(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSaveInvoice = async () => {
    const trimmedCustomerName = String(customerName || '').trim();
    const cleanMobile = String(mobilenumber || '').replace(/[^0-9]/g, '');
    if (!trimmedCustomerName || tempItems.length === 0) return toast.error("Please add details and items");
    if (cleanMobile.length !== 10) return toast.error("Please enter a valid 10-digit mobile number");
    if (paymentType === 'CREDIT' && payingAmountError) return toast.error(payingAmountError);

    const safeCgst = Number.isFinite(Number(cgstPercent)) ? Number(cgstPercent) : 0;
    const safeSgst = Number.isFinite(Number(sgstPercent)) ? Number(sgstPercent) : 0;
    const parsedPaid = paymentType === 'CREDIT'
      ? (paidAmount.trim() === '' ? 0 : Number(paidAmount))
      : computedGrandTotal;

    if (paymentType === 'CREDIT') {
      if (!Number.isFinite(parsedPaid) || parsedPaid < 0) {
        return toast.error("Please enter a valid paying amount");
      }
      if (parsedPaid > computedGrandTotal + 0.001) {
        return toast.error("Paying amount cannot exceed grand total");
      }
    }

    const payloadPaidAmount = paymentType === 'CREDIT'
      ? Number(parsedPaid.toFixed(2))
      : Number(computedGrandTotal.toFixed(2));

    const billPayload = {
      customerName: trimmedCustomerName,
      customerMobile: `91${cleanMobile}`,
      paymentType,
      paymentMode: paymentType,
      paidAmount: payloadPaidAmount,
      cgstPercent: safeCgst,
      sgstPercent: safeSgst,
      items: tempItems.map(item => ({
        product: item.product,
        saleType: item.saleType,
        quantity: item.quantity,
        price: item.price
      }))
    };

    const result = await dispatch(createBill(billPayload));

    const isExplicitFailure =
      Boolean(result?.error) ||
      result?.success === false ||
      result?.payload?.success === false ||
      result?.data?.success === false;
    if (isExplicitFailure) {
      return;
    }

    const updatedProductsFromApi =
      result?.data?.products ||
      result?.payload?.products ||
      result?.products ||
      result?.data?.updatedProducts ||
      result?.payload?.updatedProducts ||
      [];

    const billItemsFromApi =
      result?.data?.bill?.items ||
      result?.payload?.bill?.items ||
      result?.bill?.items ||
      result?.data?.items ||
      result?.payload?.items ||
      [];

    const itemsSnapshot = [...tempItems];
    const productsSnapshot = [...safeProducts];

    setTimeout(() => {
      const seenProductIds = new Set();
      itemsSnapshot.forEach((item, idx) => {
        const itemProductId = String(item?.product?._id ?? item?.product ?? '');
        const apiProduct = Array.isArray(updatedProductsFromApi)
          ? updatedProductsFromApi.find((p) => String(p?._id ?? p?.productId ?? '') === itemProductId)
          : null;
        const apiBillItem = Array.isArray(billItemsFromApi)
          ? billItemsFromApi.find((bi) => String(bi?.product?._id ?? bi?.product ?? '') === itemProductId)
          : null;
        const matchedProduct = productsSnapshot.find(
          (p) => String(p?._id) === itemProductId
        );

        const apiStockVal = Number(
          apiProduct?.stock ??
          apiProduct?.quantity ??
          apiProduct?.count ??
          apiProduct?.availableStock ??
          apiBillItem?.remainingStock ??
          apiBillItem?.product?.stock
        );

        const storeStockVal = Number(
          matchedProduct?.stock ??
          matchedProduct?.quantity ??
          matchedProduct?.count ??
          matchedProduct?.availableStock
        );

        let remainingStock = NaN;
        if (Number.isFinite(apiStockVal)) {
          remainingStock = Math.max(0, Number(apiStockVal.toFixed(4)));
        } else if (Number.isFinite(storeStockVal)) {
          const cf = Number(matchedProduct?.conversionFactor);
          const deductedQty =
            item.saleType === 'kg' && Number.isFinite(cf) && cf > 0
              ? (Number(item.quantity) || 0) / cf
              : (Number(item.quantity) || 0);
          remainingStock = Math.max(0, Number((storeStockVal - deductedQty).toFixed(4)));
        }

        const displayName =
          item.productName ||
          apiProduct?.name ||
          apiBillItem?.product?.name ||
          matchedProduct?.name ||
          'Product';

        const rawExpiryDate =
          apiProduct?.expiryDate ??
          apiProduct?.expiry ??
          apiProduct?.expDate ??
          apiProduct?.expirationDate ??
          apiProduct?.bestBefore ??
          apiBillItem?.product?.expiryDate ??
          apiBillItem?.product?.expiry ??
          apiBillItem?.expiryDate ??
          matchedProduct?.expiryDate ??
          matchedProduct?.expiry ??
          matchedProduct?.expDate ??
          matchedProduct?.expirationDate ??
          matchedProduct?.bestBefore;

        let expiryAlertText = '';
        if (rawExpiryDate) {
          const expDateObj = new Date(rawExpiryDate);
          if (!Number.isNaN(expDateObj.getTime())) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            expDateObj.setHours(0, 0, 0, 0);
            const daysLeft = Math.ceil((expDateObj.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            const formattedExpiry = expDateObj.toISOString().split('T')[0];

            if (daysLeft < 0) {
              expiryAlertText = `Expired (${formattedExpiry}) [Critical]`;
            } else if (daysLeft <= 30) {
              expiryAlertText = `Expiring This Month (${formattedExpiry}, ${daysLeft}d left) [High]`;
            } else if (daysLeft <= 60) {
              expiryAlertText = `Expiry Approaching (${formattedExpiry}, ${daysLeft}d left) [Medium]`;
            } else if (daysLeft <= 90) {
              expiryAlertText = `Expiring Soon (${formattedExpiry}, ${daysLeft}d left) [Low]`;
            }
          }
        }

        const isLowStock = Number.isFinite(remainingStock) && remainingStock < 10;
        if (isLowStock || expiryAlertText) {
          const toastKey = itemProductId ? `${itemProductId}-${idx}` : `row-${idx}`;
          seenProductIds.add(toastKey);
          const alertParts = [];
          if (isLowStock) {
            alertParts.push(`Remaining Stock: ${remainingStock}`);
          }
          if (expiryAlertText) {
            alertParts.push(`Expiry Alert: ${expiryAlertText}`);
          }
          toast(`Inventory Alert: ${displayName} | ${alertParts.join(' | ')}`, {
            id: `low-stock-${toastKey}`,
            icon: '⚠️',
            duration: 10000,
          });
        }
      });
    }, 3000);

    setTempItems([]);
    setCustomerName('');
    setMobileNumber('');
    setPaidAmount('');
    setPaymentType('CASH');
    setCgstPercent(0);
    setSgstPercent(0);
    dispatch(getBills());
    dispatch(getProducts());
  };

  const handleSaveOpeningBalance = async (e) => {
    e.preventDefault();
    const trimmedName = String(openingCustomerName || '').trim();
    const cleanMobile = String(openingMobile || '').replace(/[^0-9]/g, '');
    if (!trimmedName) return toast.error("Please enter customer name");
    if (cleanMobile.length !== 10) return toast.error("Please enter a valid 10-digit mobile number");
    if (!openingDate) return toast.error("Please select date of bill");
    if (!Number.isFinite(openingTotalNum) || openingTotalNum <= 0) return toast.error("Please enter a valid total amount");
    if (openingPaidNum < 0 || openingPaidNum > openingTotalNum + 0.001) return toast.error("Paid amount cannot exceed total amount");

    const result = await dispatch(createOpeningBill({
      customerName: trimmedName,
      customerMobile: `91${cleanMobile}`,
      billDate: openingDate,
      totalAmount: Number(openingTotalNum.toFixed(2)),
      paidAmount: Number(openingPaidNum.toFixed(2))
    }));

    if (result?.error) {
      toast.error(String(result.error));
      return;
    }

    toast.success("Opening credit balance saved!");
    setShowOpeningModal(false);
    setOpeningCustomerName('');
    setOpeningMobile('');
    setOpeningDate('');
    setOpeningTotal('');
    setOpeningPaid('');
  };

  const handleOpenShareModal = (bill) => {
    setSelectedBill(bill || null);
    setShowShareModal(true);
  };

  const handleConfirmShare = async () => {
    if (!selectedBill || !selectedBill._id) {
      toast.error("Please select a bill");
      return;
    }

    try {
      setSharing(true);

      const requestData = {
        customerMobile: selectedBill.customerMobile
      };

      const { data } = await axios.post(
        `/api/v1/share-whatsapp/${selectedBill._id}`,
        requestData,
        {
          withCredentials: true,
          timeout: 20000
        }
      );

      if (data?.success) {
        toast.success("WhatsApp message accepted by Meta!");
        setShowShareModal(false);
        setSelectedBill(null);
      } else {
        toast.error(data?.message || "WhatsApp message could not be sent");
      }

    } catch (err) {
      console.error(
        "Share Bill Error:",
        err?.response?.data || err?.message
      );

      const errorMsg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to send WhatsApp message";

      toast.error(errorMsg);

    } finally {
      setSharing(false);
    }
  };

  const normalizedKeyword = String(keyword || '').toLowerCase();

  const filteredBills = safeBills.length > 0
    ? safeBills
      .filter(bill => {
        const pType = String(bill?.paymentType ?? bill?.paymentMode ?? "CASH").trim().toUpperCase();
        return pType === 'CASH' || pType === '';
      })
      .filter(bill =>
        String(bill?.customerName ?? "").toLowerCase().includes(normalizedKeyword) ||
        String(bill?.invoiceNo ?? "").toLowerCase().includes(normalizedKeyword)
      )
    : [];

  return (
    <>
      <Toaster />
      {loading ? <Loader /> : (
        <div className="bill-mgr-wrapper">
          <div className="bill-mgr-header-row" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="bill-mgr-badge-icon"><i className="fa-solid fa-file-invoice"></i></div>
              <div className="bill-mgr-header-text">
                <h2 className="bill-mgr-title">Invoice & Bill Management</h2>
                <p className="bill-mgr-subtitle">Create, manage, and share your customer retail invoices seamlessly.</p>
              </div>
            </div>
            <button
              type="button"
              className="bill-mgr-btn bill-mgr-btn-primary"
              onClick={() => setShowOpeningModal(true)}
            >
              <i className="fa-solid fa-clock-rotate-left"></i> Opening Balance
            </button>
          </div>

          <div className="bill-mgr-card">
            <div className="bill-mgr-grid-form">
              <FloatingField label="Customer / Client Name" hasValue={String(customerName).trim().length > 0}>
                <input
                  className="bill-mgr-input bill-mgr-floating-control"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder=" "
                />
              </FloatingField>

              <FloatingField label="Mobile Number " hasValue={String(mobilenumber).trim().length > 0}>
                <input
                  className="bill-mgr-input bill-mgr-floating-control"
                  type="text"
                  maxLength="10"
                  value={mobilenumber}
                  onChange={(e) => setMobileNumber(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder=" "
                />
              </FloatingField>

              <FloatingSelect
                label="Payment"
                value={paymentType}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setPaymentType(nextType);
                  if (nextType !== 'CREDIT') {
                    setPaidAmount('');
                  }
                }}
                options={[
                  { value: 'CASH', label: 'Cash' },
                  { value: 'CREDIT', label: 'Credit' }
                ]}
              />
            </div>

            <div className="bill-mgr-entry-box">
              <FloatingSelect
                label="Product"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                placeholderOption="Select Item"
                searchable={true}
                options={safeProducts.map(p => ({ value: p._id, label: p.name }))}
              />

              <FloatingSelect
                label="Type"
                value={saleType}
                onChange={(e) => setSaleType(e.target.value)}
                options={[
                  { value: 'bag', label: 'Unit' },
                  { value: 'kg', label: 'Kg', disabled: Boolean(selectedProductId) && !hasConversionFactor }
                ]}
              />

              <FloatingField label="Qty" hasValue={String(quantity).trim().length > 0}>
                <input
                  className="bill-mgr-input bill-mgr-floating-control"
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder=" "
                />
              </FloatingField>

              <FloatingField label="Price - 1 kg or 1 bag" hasValue={String(price).trim().length > 0}>
                <input
                  className="bill-mgr-input bill-mgr-floating-control"
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder=" "
                />
              </FloatingField>

              <button type="button" className="bill-mgr-btn bill-mgr-btn-primary" onClick={handleAddTemp}>
                <i className="fa-solid fa-plus"></i> Add Item
              </button>
            </div>

            <div className="bill-mgr-table-wrapper">
              <table className="bill-mgr-table">
                <thead>
                  <tr>
                    <th className="bill-mgr-th">PRODUCT</th>
                    <th className="bill-mgr-th">TYPE</th>
                    <th className="bill-mgr-th">QTY</th>
                    <th className="bill-mgr-th">PRICE</th>
                    <th className="bill-mgr-th">TOTAL</th>
                    <th className="bill-mgr-th">ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {tempItems.length > 0 ? (
                    tempItems.map((item, idx) => (
                      <tr key={idx}>
                        <td className="bill-mgr-td" data-label="Product Name">{item.productName}</td>
                        <td className="bill-mgr-td" data-label="Type">{item.saleType}</td>
                        <td className="bill-mgr-td" data-label="Quantity">{item.quantity}</td>
                        <td className="bill-mgr-td" data-label="Price">{item.price}</td>
                        <td className="bill-mgr-td" data-label="Total">{item.total}</td>
                        <td className="bill-mgr-td" data-label="Action">
                          <button
                            type="button"
                            className="bill-mgr-btn bill-mgr-btn-remove"
                            onClick={() => handleRemoveTempItem(idx)}
                            aria-label={`Remove ${item.productName}`}
                          >
                            <i className="fa-solid fa-xmark"></i>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="bill-mgr-td bill-mgr-empty-cell" colSpan="6">
                        <div className="bill-mgr-empty-state">
                          <i className="fa-solid fa-box-open bill-mgr-empty-icon"></i>
                          <span className="bill-mgr-empty-text">No products added yet</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="bill-mgr-save-wrapper">
                <div className={`bill-mgr-payment-summary ${paymentType === 'CREDIT' ? 'is-credit' : 'is-cash'}`}>
                  {paymentType === 'CREDIT' && (
                    <>
                      <div className="bill-mgr-summary-item bill-mgr-paying-section">
                        <FloatingField
                          label="Paying Amount"
                          hasValue={String(paidAmount).trim().length > 0}
                          className="bill-mgr-paid-amount-field"
                        >
                          <input
                            className="bill-mgr-input bill-mgr-floating-control"
                            type="number"
                            min="0"
                            step="0.01"
                            max={Number.isFinite(computedGrandTotal) ? computedGrandTotal : 0}
                            value={paidAmount}
                            onChange={(e) => setPaidAmount(e.target.value)}
                            placeholder=" "
                          />
                        </FloatingField>

                        {payingAmountError && (
                          <span className="bill-mgr-payment-error">
                            {payingAmountError}
                          </span>
                        )}
                      </div>

                      <div className="bill-mgr-summary-item">
                        <span className="bill-mgr-grand-total-label">Due Amount</span>
                        <span className="bill-mgr-grand-total-value">
                          ₹{(Number.isFinite(computedBalanceAmount) ? computedBalanceAmount : 0).toFixed(2)}
                        </span>
                      </div>
                    </>
                  )}

                  <div className="bill-mgr-summary-item">
                    <span className="bill-mgr-grand-total-label">Grand Total</span>
                    <span className="bill-mgr-grand-total-value">
                      ₹{(Number.isFinite(computedGrandTotal) ? computedGrandTotal : 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="bill-mgr-save-action-row">
                  <button
                    type="button"
                    className="bill-mgr-save-btn"
                    onClick={handleSaveInvoice}
                    disabled={loading}
                  >
                    <i className="fa-regular fa-floppy-disk"></i>
                    {loading ? "Saving..." : "Save Invoice →"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="bill-mgr-card bill-mgr-history-card">
            <div className="bill-mgr-section-header">
              <h2 className="bill-mgr-subheading">
                <span className="bill-mgr-history-icon"><i className="fa-solid fa-clock-rotate-left"></i></span>
                Invoice History
              </h2>
              <div className="bill-mgr-search-box">
                <i className="fa-solid fa-magnifying-glass bill-mgr-search-icon"></i>
                <input
                  className="bill-mgr-search-input"
                  type="text"
                  placeholder="Search Invoices ..."
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
            </div>

            <div className="bill-mgr-table-wrapper">
              <table className="bill-mgr-table">
                <thead>
                  <tr>
                    <th className="bill-mgr-th">CUSTOMER</th>
                    <th className="bill-mgr-th">DATE</th>
                    <th className="bill-mgr-th">ITEMS</th>
                    <th className="bill-mgr-th">TOTAL</th>
                    <th className="bill-mgr-th">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBills.length > 0 ? filteredBills
                    .map((bill, idx) => (
                      <tr key={bill?._id || idx}>
                        <td className="bill-mgr-td" data-label="Customer">{bill?.customerName || 'N/A'} ({bill?.invoiceNo || 'N/A'})</td>
                        <td className="bill-mgr-td" data-label="Date">{bill?.createdAt ? String(bill.createdAt).split('T')[0] : 'N/A'}</td>
                        <td className="bill-mgr-td" data-label="Item">{Array.isArray(bill?.items) && bill.items.length > 0 ? bill.items.length : '(no data)'}</td>
                        <td className="bill-mgr-td" data-label="Price">₹{bill?.grandTotal ?? 0}</td>
                        <td className="bill-mgr-td" data-label="Action">
                          <button type="button" onClick={() => handleOpenShareModal(bill)} className="bill-mgr-btn bill-mgr-btn-view" >
                            <i className="fa-brands fa-whatsapp"></i> Share
                          </button>
                        </td>
                      </tr>
                    )) : (
                    <tr>
                      <td className="bill-mgr-td bill-mgr-empty-cell" colSpan="5">
                        <div className="bill-mgr-empty-state">
                          <i className="fa-regular fa-file-lines bill-mgr-empty-icon"></i>
                          <span className="bill-mgr-empty-text">No Invoice found</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {showOpeningModal && (
            <div
              className="credit-modal-overlay credit-modal-overlay--open"
              style={{ zIndex: 2100 }}
              onClick={(e) => {
                if (e.target === e.currentTarget && !openingLoading) {
                  setShowOpeningModal(false);
                }
              }}
            >
              <form
                className="credit-modal-window"
                style={{
                  width: 'min(480px, 94vw)',
                  maxWidth: '480px',
                  padding: '24px',
                  maxHeight: '85vh',
                  overflowY: 'auto'
                }}
                onSubmit={handleSaveOpeningBalance}
              >
                <h2 style={{ margin: 0, fontSize: '20px' }}>Opening Credit Balance</h2>
                <p style={{ margin: '6px 0 18px', color: '#64748b', fontSize: '13px' }}>
                  Products, SubTotal, CGST, SGST, and Total Tax are skipped.
                </p>

                <div style={{ display: 'grid', gap: '12px' }}>
                  <FloatingField label="Customer Name" hasValue={openingCustomerName.trim().length > 0}>
                    <input
                      className="bill-mgr-input bill-mgr-floating-control"
                      type="text"
                      value={openingCustomerName}
                      onChange={(e) => setOpeningCustomerName(e.target.value)}
                      required
                    />
                  </FloatingField>

                  <FloatingField label="Mobile Number" hasValue={openingMobile.trim().length > 0}>
                    <input
                      className="bill-mgr-input bill-mgr-floating-control"
                      type="text"
                      maxLength="10"
                      value={openingMobile}
                      onChange={(e) => setOpeningMobile(e.target.value.replace(/[^0-9]/g, ''))}
                      required
                    />
                  </FloatingField>

                  <FloatingField label="Date of Bill" hasValue={Boolean(openingDate)}>
                    <input
                      className="bill-mgr-input bill-mgr-floating-control"
                      type="date"
                      value={openingDate}
                      onChange={(e) => setOpeningDate(e.target.value)}
                      required
                    />
                  </FloatingField>

                  <FloatingField label="Total Amount" hasValue={openingTotal !== ''}>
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

                  <FloatingField label="Paid Amount" hasValue={openingPaid !== ''}>
                    <input
                      className="bill-mgr-input bill-mgr-floating-control"
                      type="number"
                      min="0"
                      step="0.01"
                      value={openingPaid}
                      onChange={(e) => setOpeningPaid(e.target.value)}
                    />
                  </FloatingField>

                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', fontSize: '13px' }}>
                    <span>Due Amount</span>
                    <strong>₹{openingDueNum.toFixed(2)}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                  <button
                    type="button"
                    className="credit-modal-action-btn credit-modal-cancel-btn"
                    onClick={() => setShowOpeningModal(false)}
                    disabled={openingLoading}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="credit-modal-action-btn credit-modal-confirm-btn"
                    disabled={openingLoading}
                  >
                    {openingLoading ? "Saving..." : "Save Opening Balance"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {showShareModal && selectedBill && (
            <div
              className="credit-modal-overlay credit-modal-overlay--open"
              style={{ zIndex: 2100 }}
              onClick={(e) => {
                if (e.target === e.currentTarget && !sharing) {
                  setShowShareModal(false);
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
                      Bill Details Preview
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
                      Bill Summary Notification
                    </strong>
                    <p style={{
                      margin: '8px 0 0',
                      color: '#475569',
                      fontSize: '13px'
                    }}>
                      Dear {selectedBill?.customerName || 'N/A'},
                    </p>
                  </div>

                  <p style={{
                    margin: '14px 0',
                    fontSize: '13px',
                    color: '#334155'
                  }}>
                    Please find your bill summary below:
                  </p>

                  <div style={{
                    display: 'grid',
                    gap: '12px',
                    fontSize: '13px',
                    color: '#334155'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span>Mobile</span>
                      <strong>{selectedBill?.customerMobile || 'N/A'}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span>Payment Type</span>
                      <strong>{selectedBill?.paymentType || selectedBill?.paymentMode || 'N/A'}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span>Date</span>
                      <strong>
                        {String(selectedBill?.invoiceNo || '').startsWith('OPEN-') && selectedBill?.paymentHistory?.[0]?.date
                          ? String(selectedBill.paymentHistory[0].date).split('T')[0]
                          : (selectedBill?.createdAt ? String(selectedBill.createdAt).split('T')[0] : 'N/A')}
                      </strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span>GSTIN</span>
                      <strong>{selectedBill?.gstin || 'N/A'}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'flex-start' }}>
                      <span>Items</span>
                      <strong style={{ textAlign: 'right', maxWidth: '65%', overflowWrap: 'anywhere' }}>
                        {Array.isArray(selectedBill?.items) && selectedBill.items.length > 0
                          ? selectedBill.items.map((it, i) => (
                              <div key={i} style={{ fontWeight: 600, marginBottom: i < selectedBill.items.length - 1 ? '4px' : 0 }}>
                                {it?.product?.name || it?.productName || "Product"} ({it?.saleType || 'N/A'}) - Qty: {it?.quantity ?? 0} | ₹{it?.total ?? 0}
                              </div>
                            ))
                          : '(no data)'}
                      </strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                      <span>SubTotal</span>
                      <strong>₹{selectedBill?.subTotal ?? 0}</strong>
                    </div>

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '12px',
                      paddingTop: '11px',
                      borderTop: '1px solid #e2e8f0'
                    }}>
                      <span>Grand Total</span>
                      <strong style={{ color: '#062c54', fontSize: '15px' }}>
                        ₹{selectedBill?.grandTotal ?? 0}
                      </strong>
                    </div>
                  </div>

                  <div style={{
                    margin: '16px 0 0',
                    paddingTop: '12px',
                    borderTop: '1px dashed #cbd5e1',
                    textAlign: 'left'
                  }}>
                    <p style={{ margin: 0, color: '#475569', fontSize: '12.5px' }}>
                      Thank you for your business.
                    </p>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '12px' }}>
                      Entri Book - Digital Billing Ledger
                    </p>
                  </div>
                </div>

                <div style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                  marginTop: '20px'
                }}>
                  <button
                    type="button"
                    className="credit-modal-action-btn credit-modal-cancel-btn"
                    onClick={() => setShowShareModal(false)}
                    disabled={sharing}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="credit-modal-action-btn credit-modal-confirm-btn"
                    onClick={handleConfirmShare}
                    disabled={sharing}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '7px'
                    }}
                  >
                    <i className="fa-brands fa-whatsapp"></i> {sharing ? "Sending..." : "Confirm & Send"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}