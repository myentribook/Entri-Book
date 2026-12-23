import { useDispatch, useSelector } from 'react-redux';
import { useState, useEffect, useRef } from 'react';
import toast, { Toaster } from "react-hot-toast";
import axios from 'axios';
import { createBill, getBills } from '../../actions/billingActions';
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

function SlidingOption({ label, className = '', onClick, style = {} }) {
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
      }}
      onClick={onClick}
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
  const hasValue =
    Boolean(selectedOption) ||
    (searchable && searchTerm.trim().length > 0) ||
    (Boolean(placeholderOption) && value !== '');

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

  const { bills = [], loading, error, message } = useSelector((state) => state?.billingState || {});
  const { products = [] } = useSelector((state) => state?.productState || { products: [] });

  const safeProducts = Array.isArray(products) ? products : [];
  const safeBills = Array.isArray(bills) ? bills : [];

  const [keyword, setKeyword] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [sharing, setSharing] = useState(false);
  const [isSavingInvoice, setIsSavingInvoice] = useState(false);

  useEffect(() => {
    dispatch(getProducts());
    dispatch(getBills());
    return () => {
      dispatch(resetBill());
    };
  }, [dispatch]);

  const [customerName, setCustomerName] = useState('');
  const [mobilenumber, setMobileNumber] = useState('');
  const [paymentType, setPaymentType] = useState('CASH');
  const [paidAmount, setPaidAmount] = useState('');
  const [cgstPercent] = useState(0);
  const [sgstPercent] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [saleType, setSaleType] = useState('bag');
  const [price, setPrice] = useState('');
  const [tempItems, setTempItems] = useState([]);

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

  const handleAddTemp = () => {
    const qtyNum = Number(quantity);
    const priceNum = Number(price);
    if (!selectedProductId || quantity === '' || price === '') {
      return toast.error("Please fill all product fields");
    }
    if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isFinite(priceNum) || priceNum < 0) {
      return toast.error("Please enter valid quantity and price");
    }
    const selectedProduct = safeProducts.find((p) => String(p?._id) === String(selectedProductId));
    const newItem = {
      product: selectedProductId,
      productName: selectedProduct?.name || "Unknown",
      saleType,
      quantity: qtyNum,
      price: priceNum,
      total: qtyNum * priceNum
    };
    setTempItems((prev) => [...prev, newItem]);
    setQuantity('');
    setPrice('');
    setSelectedProductId('');
  };

  const handleSaveInvoice = async () => {
    if (isSavingInvoice) return;

    const trimmedCustomerName = String(customerName || '').trim();
    const cleanMobile = String(mobilenumber || '').replace(/[^0-9]/g, '');
    if (!trimmedCustomerName || tempItems.length === 0) {
      return toast.error("Please add details and items");
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      return toast.error("Please enter a valid 10-digit mobile number");
    }
    if (paymentType === 'CREDIT' && payingAmountError) {
      return toast.error(payingAmountError);
    }

    const safeCgst = Number.isFinite(Number(cgstPercent)) ? Number(cgstPercent) : 0;
    const safeSgst = Number.isFinite(Number(sgstPercent)) ? Number(sgstPercent) : 0;
    const parsedPaid = paymentType === 'CREDIT'
      ? (String(paidAmount).trim() === '' ? 0 : Number(paidAmount))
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
      items: tempItems.map((item) => ({
        product: item.product,
        saleType: item.saleType,
        quantity: item.quantity,
        price: item.price
      }))
    };

    setIsSavingInvoice(true);
    try {
      const actionResult = dispatch(createBill(billPayload));
      const result = typeof actionResult?.unwrap === 'function'
        ? await actionResult.unwrap()
        : await actionResult;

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
        itemsSnapshot.forEach((item, idx) => {
          const itemProductId = String(item?.product?._id ?? item?.product ?? '');
          const apiProduct = Array.isArray(updatedProductsFromApi)
            ? updatedProductsFromApi.find((p) => String(p?._id ?? p?.productId ?? '') === itemProductId)
            : null;
          const apiBillItem = Array.isArray(billItemsFromApi)
            ? billItemsFromApi.find((bi) => String(bi?.product?._id ?? bi?.product ?? '') === itemProductId)
            : null;
          const matchedProduct = productsSnapshot.find((p) => String(p?._id) === itemProductId);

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
            remainingStock = Math.max(0, Number((storeStockVal - (Number(item.quantity) || 0)).toFixed(4)));
          }

          const displayName =
            item.productName ||
            apiProduct?.name ||
            apiBillItem?.product?.name ||
            matchedProduct?.name ||
            'Product';

          if (Number.isFinite(remainingStock) && remainingStock <= 10) {
            const toastKey = itemProductId ? `${itemProductId}-${idx}` : `row-${idx}`;
            toast(`Inventory Alert: ${displayName} | Remaining Stock: ${remainingStock}`, {
              id: `low-stock-${toastKey}`,
              icon: '⚠️',
              duration: 6000,
            });
          }
        });
      }, 3000);

      setTempItems([]);
      setCustomerName('');
      setMobileNumber('');
      setPaidAmount('');
      setPaymentType('CASH');
      dispatch(getBills());
      dispatch(getProducts());
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save invoice");
    } finally {
      setIsSavingInvoice(false);
    }
  };

  const handleOpenShareModal = (bill) => {
    setSelectedBill(bill || null);
    setShowShareModal(true);
  };

  const handleConfirmShare = async () => {
    if (!selectedBill?._id || sharing) {
      if (!selectedBill?._id) toast.error("Please select a bill");
      return;
    }

    const pType = String(selectedBill?.paymentType ?? selectedBill?.paymentMode ?? "CASH")
      .trim()
      .toUpperCase();
    const endpoint = pType === 'CREDIT'
      ? `/api/v1/share-whatsapp/credit/${encodeURIComponent(String(selectedBill._id))}`
      : `/api/v1/share-whatsapp/${encodeURIComponent(String(selectedBill._id))}`;

    try {
      setSharing(true);

      const { data } = await axios.post(
        endpoint,
        { customerMobile: selectedBill.customerMobile },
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
      console.error("Share Bill Error:", err?.response?.data || err?.message);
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
      .filter((bill) => {
        const pType = String(bill?.paymentType ?? bill?.paymentMode ?? "CASH").trim().toUpperCase();
        return pType === 'CASH' || pType === '';
      })
      .filter((bill) =>
        String(bill?.customerName ?? "").toLowerCase().includes(normalizedKeyword) ||
        String(bill?.invoiceNo ?? "").toLowerCase().includes(normalizedKeyword)
      )
    : [];

  return (
    <>
      <Toaster position="top-right" />
      {loading ? <Loader /> : (
        <div className="bill-mgr-wrapper">
          <div className="bill-mgr-header-row">
            <div className="bill-mgr-badge-icon"><i className="fa-solid fa-file-invoice"></i></div>
            <div className="bill-mgr-header-text">
              <h2 className="bill-mgr-title">Invoice & Bill Management</h2>
              <p className="bill-mgr-subtitle">Create, manage, and share your customer retail invoices seamlessly.</p>
            </div>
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
                options={safeProducts.map((p) => ({ value: p?._id, label: p?.name || 'Item' }))}
              />

              <FloatingSelect
                label="Type"
                value={saleType}
                onChange={(e) => setSaleType(e.target.value)}
                options={[
                  { value: 'bag', label: 'Unit' },
                  { value: 'kg', label: 'Kg' }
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
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="bill-mgr-td bill-mgr-empty-cell" colSpan="5">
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
                    disabled={loading || isSavingInvoice}
                  >
                    <i className="fa-regular fa-floppy-disk"></i>
                    {loading || isSavingInvoice ? "Saving..." : "Save Invoice →"}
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
                  {filteredBills.length > 0 ? filteredBills.map((bill, idx) => (
                    <tr key={bill?._id || idx}>
                      <td className="bill-mgr-td" data-label="Customer">
                        {bill?.customerName || 'N/A'} ({bill?.invoiceNo || 'N/A'})
                      </td>
                      <td className="bill-mgr-td" data-label="Date">
                        {bill?.createdAt ? String(bill.createdAt).split('T')[0] : 'N/A'}
                      </td>
                      <td className="bill-mgr-td" data-label="Item">
                        {Array.isArray(bill?.items) ? bill.items.length : 0}
                      </td>
                      <td className="bill-mgr-td" data-label="Price">₹{bill?.grandTotal ?? 0}</td>
                      <td className="bill-mgr-td" data-label="Action">
                        <button
                          type="button"
                          onClick={() => handleOpenShareModal(bill)}
                          className="bill-mgr-btn bill-mgr-btn-view"
                        >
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

          {showShareModal && selectedBill && (
            <div
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(0,0,0,0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 1000
              }}
              onClick={(e) => {
                if (e.target === e.currentTarget && !sharing) {
                  setShowShareModal(false);
                }
              }}
            >
              <div
                style={{
                  background: '#fff',
                  padding: '24px',
                  borderRadius: '16px',
                  width: '400px',
                  maxWidth: '90%',
                  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)'
                }}
              >
                <h3
                  style={{
                    margin: '0 0 16px 0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    color: '#0F172A',
                    fontWeight: '800'
                  }}
                >
                  <i className="fa-solid fa-file-invoice" style={{ color: "var(--primary)" }}></i> Bill Details Preview
                </h3>
                <div style={{ fontSize: '14px', color: '#475569', marginBottom: '16px', lineHeight: '1.6' }}>
                  <p><strong>Customer:</strong> {selectedBill?.customerName || 'N/A'}</p>
                  <p><strong>Mobile:</strong> {selectedBill?.customerMobile || 'N/A'}</p>
                  <p><strong>Payment Type:</strong> {selectedBill?.paymentType || selectedBill?.paymentMode || 'N/A'}</p>
                  <p><strong>Date:</strong> {selectedBill?.createdAt ? String(selectedBill.createdAt).split('T')[0] : 'N/A'}</p>
                  <p><strong>GSTIN :</strong> {selectedBill?.gstin || 'N/A'}</p>
                  <div
                    style={{
                      maxHeight: '120px',
                      overflowY: 'auto',
                      margin: '10px 0',
                      border: '1px solid #E2E8F0',
                      padding: '8px',
                      borderRadius: '8px'
                    }}
                  >
                    <strong>Items:</strong>
                    {Array.isArray(selectedBill?.items) && selectedBill.items.map((it, i) => (
                      <div key={i} style={{ fontSize: '13px', borderBottom: '1px solid #F1F5F9', padding: '4px 0' }}>
                        - {it?.product?.name || it?.productName || "Product"} ({it?.saleType || 'N/A'}) - Qty: {it?.quantity ?? 0} | ₹{it?.total ?? 0}
                      </div>
                    ))}
                  </div>
                  <p style={{ fontSize: '14px', color: '#64748B' }}>SubTotal: ₹{selectedBill?.subTotal ?? 0}</p>
                  <p style={{ fontSize: '14px', color: '#64748B' }}>Tax (CGST+SGST): ₹{selectedBill?.totalTax ?? 0}</p>
                  <p style={{ fontSize: '16px', fontWeight: 'bold', color: '#0F172A', marginTop: '4px' }}>
                    Grand Total: ₹{selectedBill?.grandTotal ?? 0}
                  </p>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setShowShareModal(false)}
                    disabled={sharing}
                    style={{
                      padding: '10px 16px',
                      background: '#E2E8F0',
                      color: '#334155',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '600'
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmShare}
                    disabled={sharing}
                    style={{
                      padding: '10px 16px',
                      background: '#25D366',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '600',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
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