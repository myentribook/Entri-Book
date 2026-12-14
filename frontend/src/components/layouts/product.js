// import React, { useState, useEffect, Fragment } from 'react';
// import { useDispatch, useSelector } from 'react-redux';
// import { Link } from 'react-router-dom';
// import { getProducts, createProduct, updateProduct, deleteProduct } from '../../actions/productAction';
// import { clearProductState } from '../../slices/productSlice';
// import '../styles/product.css';
// import Loader from '../layouts/loader';
// import Search from './productSearch';
// import MetaData from '../layouts/MetaData';
// import toast, { Toaster } from "react-hot-toast";

// /**
// - Calculates remaining stock using conversionFactor and formats as "wholeStock|remainingKg"
// - @param {number} currentStock - Stock in bags/units (decimal allowed, e.g., 60 or 59.5556)
// - @param {number} convFactor - Weight per 1 stock/bag in kg (e.g., 45)
// - @param {number} soldQty - Optional sold quantity to deduct
// - @param {string} soldUnit - 'kg' or 'bag' (default: 'kg')
//  */
// const getRemainingStockDisplay = (
//     currentStock,
//     convFactor,
//     soldQty = 0,
//     soldUnit = 'kg'
// ) => {
//     const stockVal = Number(currentStock) || 0;
//     const factorVal = Number(convFactor) || 0;
//     const soldVal = Number(soldQty) || 0;

//     let remainingStock = stockVal;
//     if (soldVal > 0) {
//         const soldInBags =
//             soldUnit === 'kg' && factorVal > 0 ? soldVal / factorVal : soldVal;
//         remainingStock = stockVal - soldInBags;
//     }

//     if (remainingStock <= 0) {
//         return '0';
//     }

//     if (factorVal <= 0) {
//         return `${Number(remainingStock.toFixed(2))}`;
//     }

//     let wholeStock = Math.floor(remainingStock);
//     let remainingKg = Math.round((remainingStock - wholeStock) * factorVal);

//     if (remainingKg >= factorVal) {
//         wholeStock += 1;
//         remainingKg = 0;
//     }

//     return remainingKg > 0 ? `${wholeStock}.${remainingKg}` : `${wholeStock}`;
// };

// export default function Product() {
//     const dispatch = useDispatch();
//     const { products, loading, message, error } = useSelector((state) => state?.productState || {});

//     const [keyword, setKeyword] = useState('');
//     const [newProductName, setNewProductName] = useState('');
//     const [newHsnCode, setNewHsnCode] = useState('');
//     const [editData, setEditData] = useState({ id: '', name: '', hsnCode: '' });
//     const [stockData, setStockData] = useState({ id: '', name: '', stock: '' });
//     const [deleteId, setDeleteId] = useState(null);
//     const [showEdit, setShowEdit] = useState(false);
//     const [showStock, setShowStock] = useState(false);
//     const [showDelete, setShowDelete] = useState(false);

//     // Fetch all products once on initial mount (similar to Credit component)
//     useEffect(() => {
//         dispatch(getProducts());
//     }, [dispatch]);

//     useEffect(() => {
//         if (message || error) {
//             if (error) toast.error(error);
//             dispatch(clearProductState());
//         }
//     }, [message, error, dispatch]);

//     const handleAdd = () => {
//         if (!newProductName.trim()) return;
//         dispatch(createProduct({ name: newProductName, hsnCode: newHsnCode }));
//         setNewProductName('');
//         setNewHsnCode('');
//     };

//     const handleUpdate = () => {
//         if (!editData?.id) return;
//         dispatch(updateProduct(editData.id, { name: editData.name, hsnCode: editData.hsnCode }));
//         setShowEdit(false);
//     };

//     const handleStockUpdate = () => {
//         if (!stockData?.id) return;
//         const parsedStock = Number(stockData.stock);
//         if (Number.isNaN(parsedStock) || parsedStock < 0) {
//             toast.error('Please enter a valid stock value');
//             return;
//         }
//         dispatch(updateProduct(stockData.id, { stock: parsedStock }));
//         setShowStock(false);
//         setStockData({ id: '', name: '', stock: '' });
//     };

//     const handleDelete = () => {
//         if (!deleteId) return;
//         dispatch(deleteProduct(deleteId));
//         setShowDelete(false);
//         setDeleteId(null);
//     };

//     // Client-side instant filtering based on product name or HSN code
//     const safeKeyword = String(keyword || '').toLowerCase();
//     const filteredProducts = Array.isArray(products)
//         ? products.filter((p) => {
//             if (!p || typeof p !== 'object') return false;
//             const nameMatch = String(p.name || '').toLowerCase().includes(safeKeyword);
//             const hsnMatch = String(p.hsnCode || '').toLowerCase().includes(safeKeyword);
//             return nameMatch || hsnMatch;
//         })
//         : [];

//     return (
//         <Fragment>
//             <Toaster />
//             <MetaData title={`Product Management`} />
//             {loading ? <Loader /> : (
//                 <div className="prod-mgr-wrapper">
//                     <div className="prod-mgr-container">

//                         {/* Left-Aligned Header & Subtitle Container */}
//                         <div className="prod-mgr-top-header">
//                             <div className="prod-mgr-top-icon">
//                                 <i className="fa-solid fa-box-open"></i>
//                             </div>
//                             <div className="prod-mgr-title-group">
//                                 <h2 className="prod-mgr-main-title">Product Management</h2>
//                                 <p className="prod-mgr-subtitle">Create, organize, and manage your inventory items and HSN codes seamlessly.</p>
//                             </div>
//                         </div>

//                         {/* Product Name, HSN Code and Save Button Container */}
//                         <div className="prod-mgr-card">
//                             <div className="prod-mgr-add-container">
//                                 <div className="prod-mgr-input-group">
//                                     <input value={newProductName} onChange={(e) => setNewProductName(e.target.value)} placeholder=" " />
//                                     <label className="prod-mgr-label">Product Name</label>
//                                 </div>
//                                 <div className="prod-mgr-input-group">
//                                     <input value={newHsnCode} onChange={(e) => setNewHsnCode(e.target.value)} placeholder=" " />
//                                     <label className="prod-mgr-label">HSN Code</label>
//                                 </div>
//                                 <button className="prod-mgr-btn-add" onClick={handleAdd}>+ Save</button>
//                             </div>
//                         </div>

//                         {/* Integrated Stock List & Search Card */}
//                         <div className="prod-mgr-card prod-mgr-list-card">
//                             <div className="prod-mgr-card-top-bar">
//                                 <div className="prod-mgr-section-header">
//                                     <span className="prod-mgr-section-icon">
//                                         <i className="fa-solid fa-scroll"></i>
//                                     </span>
//                                     <span>Stock List</span>
//                                 </div>
//                                 <div className="prod-mgr-search-box">
//                                     <Search keyword={keyword} setKeyword={setKeyword} />
//                                 </div>
//                             </div>

//                             <div className="prod-mgr-table-view">
//                                 <div className="prod-mgr-table-container">
//                                     <table>
//                                         <thead>
//                                             <tr>
//                                                 <th>PRODUCT</th>
//                                                 <th>HSN CODE</th>
//                                                 <th>STOCK</th>
//                                                 <th>CONV. FACTOR</th>
//                                                 <th>ACTIONS</th>
//                                             </tr>
//                                         </thead>
//                                         <tbody>
//                                             {filteredProducts.length > 0 ? (
//                                                 filteredProducts.map((p, index) => (
//                                                     <tr key={p._id || p.id || index}>
//                                                         <td><div className="prod-mgr-info-card">{p.name}</div></td>
//                                                         <td>{p.hsnCode || '-'}</td>
//                                                         <td>{getRemainingStockDisplay(p.stock, p.conversionFactor)}</td>
//                                                         <td>{p.conversionFactor ?? 0}</td>
//                                                         <td>
//                                                             <div className="prod-mgr-action-btns">
//                                                                 <button
//                                                                     type="button"
//                                                                     className="prod-mgr-btn-icon prod-mgr-btn-stock"
//                                                                     title="Update Stock"
//                                                                     style={{
//                                                                         backgroundColor: '#D7F7E5',
//                                                                         color: '#14532D',
//                                                                         border: '1px solid #A7E8C4',
//                                                                         borderRadius: '8px',
//                                                                         padding: '8px 10px',
//                                                                         cursor: 'pointer',
//                                                                         display: 'inline-flex',
//                                                                         alignItems: 'center',
//                                                                         justifyContent: 'center'
//                                                                     }}
//                                                                     onClick={() => {
//                                                                         setStockData({
//                                                                             id: p._id,
//                                                                             name: p.name || '',
//                                                                             stock: p.stock ?? ''
//                                                                         });
//                                                                         setShowStock(true);
//                                                                     }}
//                                                                 >
//                                                                     <i className="fa-solid fa-boxes-stacked"></i>
//                                                                 </button>
//                                                                 <button className="prod-mgr-btn-icon prod-mgr-btn-edit" onClick={() => { setEditData({ id: p._id, name: p.name || '', hsnCode: p.hsnCode || '' }); setShowEdit(true); }}><i className="fa-solid fa-pen"></i></button>
//                                                             </div>
//                                                         </td>
//                                                     </tr>
//                                                 ))
//                                             ) : (
//                                                 <tr>
//                                                     <td colSpan="5" className="prod-mgr-empty-cell">
//                                                         <div className="prod-mgr-empty-state">
//                                                             <i className="fa-regular fa-file-lines"></i>
//                                                             <span>No products found</span>
//                                                         </div>
//                                                     </td>
//                                                 </tr>
//                                             )}
//                                         </tbody>
//                                     </table>
//                                 </div>
//                             </div>
//                         </div>
//                     </div>
//                 </div>
//             )}

//             {showStock && (
//                 <div className="prod-mgr-modal-overlay">
//                     <div className="prod-mgr-modal">
//                         <h3 className='pro-input-pop'>Opening Stock{stockData.name ? ` - ${stockData.name}` : ''}</h3>
//                         <div className="prod-mgr-modal-inputs">
//                             <div className="prod-mgr-input-group">
//                                 <input
//                                     type="number"
//                                     step="any"
//                                     min="0"
//                                     value={stockData.stock}
//                                     onChange={(e) => setStockData({ ...stockData, stock: e.target.value })}
//                                     placeholder=" "
//                                 />
//                                 <label className="prod-mgr-label">Stock</label>
//                             </div>
//                         </div>
//                         <div className="prod-mgr-modal-btns">
//                             <button className="prod-mgr-btn-cancel" onClick={() => setShowStock(false)}>Cancel</button>
//                             <button className="prod-mgr-btn-confirm" onClick={handleStockUpdate}>Update Stock</button>
//                         </div>
//                     </div>
//                 </div>
//             )}

//             {showEdit && (
//                 <div className="prod-mgr-modal-overlay">
//                     <div className="prod-mgr-modal">
//                         <h3 className='pro-input-pop'>Update Product</h3>
//                         <div className="prod-mgr-modal-inputs">
//                             <div className="prod-mgr-input-group">
//                                 <input value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} placeholder=" " />
//                                 <label className="prod-mgr-label">Product Name</label>
//                             </div>
//                             <div className="prod-mgr-input-group">
//                                 <input value={editData.hsnCode} onChange={(e) => setEditData({ ...editData, hsnCode: e.target.value })} placeholder=" " />
//                                 <label className="prod-mgr-label">HSN Code</label>
//                             </div>
//                         </div>
//                         <div className="prod-mgr-modal-btns">
//                             <button className="prod-mgr-btn-cancel" onClick={() => setShowEdit(false)}>Cancel</button>
//                             <button className="prod-mgr-btn-confirm" onClick={handleUpdate}>Update</button>
//                         </div>
//                     </div>
//                 </div>
//             )}

//             {showDelete && (
//                 <div className="prod-mgr-modal-overlay">
//                     <div className="prod-mgr-modal">
//                         <h3>Are you sure?</h3>
//                         <div className="prod-mgr-modal-btns">
//                             <button className="prod-mgr-btn-cancel" onClick={() => setShowDelete(false)}>Cancel</button>
//                             <button className="prod-mgr-btn-confirm prod-mgr-btn-danger" onClick={handleDelete}>Delete</button>
//                         </div>
//                     </div>
//                 </div>
//             )}
//         </Fragment>
//     );
// }

import React, { useState, useEffect, Fragment } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { getProducts, createProduct, updateProduct, deleteProduct } from '../../actions/productAction';
import { clearProductState } from '../../slices/productSlice';
import '../styles/product.css';
import Loader from '../layouts/loader';
import Search from './productSearch';
import MetaData from '../layouts/MetaData';
import toast, { Toaster } from "react-hot-toast";

/**
- Calculates remaining stock using conversionFactor and formats as "wholeStock|remainingKg"
- @param {number} currentStock - Stock in bags/units (decimal allowed, e.g., 60 or 59.5556)
- @param {number} convFactor - Weight per 1 stock/bag in kg (e.g., 45)
- @param {number} soldQty - Optional sold quantity to deduct
- @param {string} soldUnit - 'kg' or 'bag' (default: 'kg')
 */
const getRemainingStockDisplay = (
    currentStock,
    convFactor,
    soldQty = 0,
    soldUnit = 'kg'
) => {
    const stockVal = Number(currentStock) || 0;
    const factorVal = Number(convFactor) || 0;
    const soldVal = Number(soldQty) || 0;

    let remainingStock = stockVal;
    if (soldVal > 0) {
        const soldInBags =
            soldUnit === 'kg' && factorVal > 0 ? soldVal / factorVal : soldVal;
        remainingStock = stockVal - soldInBags;
    }

    if (remainingStock <= 0) {
        return '0';
    }

    if (factorVal <= 0) {
        return `${Number(remainingStock.toFixed(2))}`;
    }

    let wholeStock = Math.floor(remainingStock);
    let remainingKg = Math.round((remainingStock - wholeStock) * factorVal);

    if (remainingKg >= factorVal) {
        wholeStock += 1;
        remainingKg = 0;
    }

    return remainingKg > 0 ? `${wholeStock}.${remainingKg}` : `${wholeStock}`;
};

const getTodayDateInput = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const formatDisplayDate = (dateVal) => {
    if (!dateVal) return '-';
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};

export default function Product() {
    const dispatch = useDispatch();
    const { products, loading, message, error } = useSelector((state) => state?.productState || {});

    const [keyword, setKeyword] = useState('');
    const [newProductName, setNewProductName] = useState('');
    const [newHsnCode, setNewHsnCode] = useState('');
    const [editData, setEditData] = useState({ id: '', name: '', hsnCode: '' });
    const [stockData, setStockData] = useState({
        id: '',
        name: '',
        stock: '',
        date: getTodayDateInput(),
        stockValue: ''
    });
    const [deleteId, setDeleteId] = useState(null);
    const [showEdit, setShowEdit] = useState(false);
    const [showStock, setShowStock] = useState(false);
    const [showDelete, setShowDelete] = useState(false);
    const [showOpeningModal, setShowOpeningModal] = useState(false);
    const [openingSearch, setOpeningSearch] = useState('');
    const [isMobileView, setIsMobileView] = useState(
        typeof window !== 'undefined' ? window.innerWidth <= 640 : false
    );

    useEffect(() => {
        const handleResize = () => {
            setIsMobileView(window.innerWidth <= 640);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Fetch all products once on initial mount (similar to Credit component)
    useEffect(() => {
        dispatch(getProducts());
    }, [dispatch]);

    useEffect(() => {
        if (message || error) {
            if (error) toast.error(error);
            dispatch(clearProductState());
        }
    }, [message, error, dispatch]);

    const handleAdd = () => {
        if (!newProductName.trim()) return;
        dispatch(createProduct({ name: newProductName, hsnCode: newHsnCode }));
        setNewProductName('');
        setNewHsnCode('');
    };

    const handleUpdate = () => {
        if (!editData?.id) return;
        dispatch(updateProduct(editData.id, { name: editData.name, hsnCode: editData.hsnCode }));
        setShowEdit(false);
    };

    const handleStockUpdate = () => {
        if (!stockData?.id) return;
        const parsedStock = Number(stockData.stock);
        const parsedStockValue = Number(stockData.stockValue);
        if (Number.isNaN(parsedStock) || parsedStock < 0) {
            toast.error('Please enter a valid stock value');
            return;
        }
        if (Number.isNaN(parsedStockValue) || parsedStockValue < 0) {
            toast.error('Please enter a valid stock value amount');
            return;
        }
        const selectedDate = stockData.date ? new Date(stockData.date) : new Date();
        dispatch(updateProduct(stockData.id, {
            stock: parsedStock,
            openingStock: {
                date: Number.isNaN(selectedDate.getTime()) ? new Date() : selectedDate,
                openingStock: parsedStock,
                stockValue: parsedStockValue
            }
        }));
        setShowStock(false);
        setStockData({
            id: '',
            name: '',
            stock: '',
            date: getTodayDateInput(),
            stockValue: ''
        });
    };

    const handleDelete = () => {
        if (!deleteId) return;
        dispatch(deleteProduct(deleteId));
        setShowDelete(false);
        setDeleteId(null);
    };

    // Client-side instant filtering based on product name or HSN code
    const safeKeyword = String(keyword || '').toLowerCase();
    const filteredProducts = Array.isArray(products)
        ? products.filter((p) => {
            if (!p || typeof p !== 'object') return false;
            const nameMatch = String(p.name || '').toLowerCase().includes(safeKeyword);
            const hsnMatch = String(p.hsnCode || '').toLowerCase().includes(safeKeyword);
            return nameMatch || hsnMatch;
        })
        : [];

    const safeOpeningKeyword = String(openingSearch || '').trim().toLowerCase();
    const openingStockProducts = Array.isArray(products)
        ? products.filter((p) => {
            if (!p || typeof p !== 'object') return false;
            const hasOpening =
                p.openingStock &&
                (p.openingStock.openingStock !== undefined && p.openingStock.openingStock !== null);
            if (!hasOpening) return false;
            if (!safeOpeningKeyword) return true;
            const nameMatch = String(p.name || '').toLowerCase().includes(safeOpeningKeyword);
            const hsnMatch = String(p.hsnCode || '').toLowerCase().includes(safeOpeningKeyword);
            return nameMatch || hsnMatch;
        })
        : [];

    return (
        <Fragment>
            <Toaster />
            <MetaData title={`Product Management`} />
            {loading ? <Loader /> : (
                <div className="prod-mgr-wrapper">
                    <div className="prod-mgr-container">

                        {/* Left-Aligned Header & Subtitle Container */}
                        <div className="prod-mgr-top-header">
                            <div className="prod-mgr-top-icon">
                                <i className="fa-solid fa-box-open"></i>
                            </div>
                            <div className="prod-mgr-title-group">
                                <h2 className="prod-mgr-main-title">Product Management</h2>
                                <p className="prod-mgr-subtitle">Create, organize, and manage your inventory items and HSN codes seamlessly.</p>
                            </div>
                        </div>

                        {/* Product Name, HSN Code and Save Button Container */}
                        <div className="prod-mgr-card">
                            <div className="prod-mgr-add-container">
                                <div className="prod-mgr-input-group">
                                    <input value={newProductName} onChange={(e) => setNewProductName(e.target.value)} placeholder=" " />
                                    <label className="prod-mgr-label">Product Name</label>
                                </div>
                                <div className="prod-mgr-input-group">
                                    <input value={newHsnCode} onChange={(e) => setNewHsnCode(e.target.value)} placeholder=" " />
                                    <label className="prod-mgr-label">HSN Code</label>
                                </div>
                                <button className="prod-mgr-btn-add" onClick={handleAdd}>+ Save</button>
                            </div>
                        </div>

                        {/* Integrated Stock List & Search Card */}
                        <div className="prod-mgr-card prod-mgr-list-card">
                            <div className="prod-mgr-card-top-bar">
                                <div className="prod-mgr-section-header">
                                    <span className="prod-mgr-section-icon">
                                        <i className="fa-solid fa-scroll"></i>
                                    </span>
                                    <span>Stock List</span>
                                </div>
                                <div
                                    className="prod-mgr-search-box"
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'flex-end',
                                        gap: '10px',
                                        flexWrap: 'nowrap'
                                    }}
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOpeningSearch('');
                                            setShowOpeningModal(true);
                                        }}
                                        style={{
                                            backgroundColor: '#15385e',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '8px',
                                            padding: '8px 12px',
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            whiteSpace: 'nowrap',
                                            flexShrink: 0
                                        }}
                                    >
                                        <i className="fa-solid fa-boxes-stacked"></i>
                                        <span>Opening Stock</span>
                                    </button>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <Search keyword={keyword} setKeyword={setKeyword} />
                                    </div>
                                </div>
                            </div>

                            <div className="prod-mgr-table-view">
                                <div className="prod-mgr-table-container">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>PRODUCT</th>
                                                <th>HSN CODE</th>
                                                <th>STOCK</th>
                                                <th>CONV. FACTOR</th>
                                                <th>ACTIONS</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredProducts.length > 0 ? (
                                                filteredProducts.map((p, index) => (
                                                    <tr key={p._id || p.id || index}>
                                                        <td><div className="prod-mgr-info-card">{p.name}</div></td>
                                                        <td>{p.hsnCode || '-'}</td>
                                                        <td>{getRemainingStockDisplay(p.stock, p.conversionFactor)}</td>
                                                        <td>{p.conversionFactor ?? 0}</td>
                                                        <td>
                                                            <div className="prod-mgr-action-btns">
                                                                <button
                                                                    type="button"
                                                                    className="prod-mgr-btn-icon prod-mgr-btn-stock"
                                                                    title="Update Stock"
                                                                    style={{
                                                                        backgroundColor: '#D7F7E5',
                                                                        color: '#14532D',
                                                                        border: '1px solid #A7E8C4',
                                                                        borderRadius: '8px',
                                                                        padding: '8px 10px',
                                                                        cursor: 'pointer',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onClick={() => {
                                                                        const existingDate = p.openingStock?.date
                                                                            ? new Date(p.openingStock.date)
                                                                            : null;
                                                                        const formattedDate =
                                                                            existingDate && !Number.isNaN(existingDate.getTime())
                                                                                ? existingDate.toISOString().split('T')[0]
                                                                                : getTodayDateInput();
                                                                        setStockData({
                                                                            id: p._id,
                                                                            name: p.name || '',
                                                                            stock: p.openingStock?.openingStock ?? p.stock ?? '',
                                                                            date: formattedDate,
                                                                            stockValue: p.openingStock?.stockValue ?? ''
                                                                        });
                                                                        setShowStock(true);
                                                                    }}
                                                                >
                                                                    <i className="fa-solid fa-boxes-stacked"></i>
                                                                </button>
                                                                <button className="prod-mgr-btn-icon prod-mgr-btn-edit" onClick={() => { setEditData({ id: p._id, name: p.name || '', hsnCode: p.hsnCode || '' }); setShowEdit(true); }}><i className="fa-solid fa-pen"></i></button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="5" className="prod-mgr-empty-cell">
                                                        <div className="prod-mgr-empty-state">
                                                            <i className="fa-regular fa-file-lines"></i>
                                                            <span>No products found</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showStock && (
                <div className="prod-mgr-modal-overlay">
                    <div className="prod-mgr-modal">
                        <h3 className='pro-input-pop'>Opening Stock{stockData.name ? ` - ${stockData.name}` : ''}</h3>
                        <div className="prod-mgr-modal-inputs">
                            <div className="prod-mgr-input-group">
                                <input
                                    type="date"
                                    value={stockData.date}
                                    onChange={(e) => setStockData({ ...stockData, date: e.target.value })}
                                    placeholder=" "
                                />
                                <label className="prod-mgr-label">Date</label>
                            </div>
                            <div className="prod-mgr-input-group">
                                <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={stockData.stock}
                                    onChange={(e) => setStockData({ ...stockData, stock: e.target.value })}
                                    placeholder=" "
                                />
                                <label className="prod-mgr-label">Stock</label>
                            </div>
                            <div className="prod-mgr-input-group">
                                <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={stockData.stockValue}
                                    onChange={(e) => setStockData({ ...stockData, stockValue: e.target.value })}
                                    placeholder=" "
                                />
                                <label className="prod-mgr-label">Stock Value</label>
                            </div>
                        </div>
                        <div className="prod-mgr-modal-btns">
                            <button className="prod-mgr-btn-cancel" onClick={() => setShowStock(false)}>Cancel</button>
                            <button className="prod-mgr-btn-confirm" onClick={handleStockUpdate}>Update Stock</button>
                        </div>
                    </div>
                </div>
            )}

            {showOpeningModal && (
                <div
                    onClick={() => setShowOpeningModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(15, 23, 42, 0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: isMobileView ? '12px' : '20px',
                        zIndex: 9999
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            backgroundColor: '#ffffff',
                            borderRadius: '14px',
                            width: '100%',
                            maxWidth: '780px',
                            maxHeight: '88vh',
                            display: 'flex',
                            flexDirection: 'column',
                            padding: isMobileView ? '16px' : '22px',
                            boxShadow: '0 20px 45px rgba(15, 23, 42, 0.2)',
                            overflow: 'hidden'
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                paddingBottom: '12px',
                                borderBottom: '1px solid #e2e8f0',
                                marginBottom: '14px'
                            }}
                        >
                            <h3
                                style={{
                                    margin: 0,
                                    fontSize: isMobileView ? '17px' : '19px',
                                    fontWeight: 700,
                                    color: '#0f172a'
                                }}
                            >
                                Opening Stock List
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowOpeningModal(false)}
                                aria-label="Close modal"
                                style={{
                                    background: '#f1f5f9',
                                    color: '#334155',
                                    border: 'none',
                                    borderRadius: '8px',
                                    width: '32px',
                                    height: '32px',
                                    fontSize: '15px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}
                            >
                                <i className="fa-solid fa-xmark"></i>
                            </button>
                        </div>

                        <div style={{ marginBottom: '14px' }}>
                            <input
                                type="text"
                                value={openingSearch}
                                onChange={(e) => setOpeningSearch(e.target.value)}
                                placeholder="Search opening stock product..."
                                style={{
                                    width: '100%',
                                    padding: '10px 14px',
                                    borderRadius: '10px',
                                    border: '1px solid #cbd5e1',
                                    fontSize: '14px',
                                    color: '#0f172a',
                                    backgroundColor: '#f8fafc',
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>

                        <div style={{ overflowY: 'auto', flex: 1, paddingRight: '2px' }}>
                            {!isMobileView ? (
                                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                                    <table
                                        style={{
                                            width: '100%',
                                            borderCollapse: 'collapse',
                                            textAlign: 'left',
                                            fontSize: '14px'
                                        }}
                                    >
                                        <thead>
                                            <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                                <th style={{ padding: '12px 16px', fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                                                    PRODUCT
                                                </th>
                                                <th style={{ padding: '12px 16px', fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                                                    DATE
                                                </th>
                                                <th style={{ padding: '12px 16px', fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                                                    OPENING STOCK
                                                </th>
                                                <th style={{ padding: '12px 16px', fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                                                    STOCK VALUE
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {openingStockProducts.length > 0 ? (
                                                openingStockProducts.map((p, idx) => (
                                                    <tr
                                                        key={p._id || p.id || idx}
                                                        style={{
                                                            borderBottom: '1px solid #f1f5f9',
                                                            backgroundColor: '#ffffff'
                                                        }}
                                                    >
                                                        <td style={{ padding: '12px 16px', fontWeight: 600, color: '#0f172a' }}>
                                                            {p.name}
                                                        </td>
                                                        <td style={{ padding: '12px 16px', color: '#475569', whiteSpace: 'nowrap' }}>
                                                            {formatDisplayDate(p.openingStock?.date)}
                                                        </td>
                                                        <td style={{ padding: '12px 16px', color: '#0f172a', fontWeight: 500, whiteSpace: 'nowrap' }}>
                                                            {getRemainingStockDisplay(p.openingStock?.openingStock, p.conversionFactor)}
                                                        </td>
                                                        <td style={{ padding: '12px 16px', color: '#0d4b82', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                            {p.openingStock?.stockValue ?? 0}
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="4" style={{ padding: '36px 16px', textAlign: 'center', color: '#64748b' }}>
                                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                                            <i className="fa-regular fa-file-lines" style={{ fontSize: '26px', color: '#94a3b8' }}></i>
                                                            <span>No opening stock products found</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    {openingStockProducts.length > 0 ? (
                                        openingStockProducts.map((p, idx) => (
                                            <div
                                                key={p._id || p.id || idx}
                                                style={{
                                                    border: '1px solid #e2e8f0',
                                                    borderRadius: '10px',
                                                    padding: '12px',
                                                    backgroundColor: '#f8fafc',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: '8px'
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        borderBottom: '1px solid #e2e8f0',
                                                        paddingBottom: '6px'
                                                    }}
                                                >
                                                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '14px' }}>
                                                        {p.name}
                                                    </span>
                                                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>
                                                        {formatDisplayDate(p.openingStock?.date)}
                                                    </span>
                                                </div>
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        fontSize: '13px'
                                                    }}
                                                >
                                                    <span style={{ color: '#475569' }}>Opening Stock:</span>
                                                    <span style={{ fontWeight: 600, color: '#0f172a' }}>
                                                        {getRemainingStockDisplay(p.openingStock?.openingStock, p.conversionFactor)}
                                                    </span>
                                                </div>
                                                <div
                                                    style={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        fontSize: '13px'
                                                    }}
                                                >
                                                    <span style={{ color: '#475569' }}>Stock Value:</span>
                                                    <span style={{ fontWeight: 700, color: '#0d4b82' }}>
                                                        {p.openingStock?.stockValue ?? 0}
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div style={{ padding: '32px 12px', textAlign: 'center', color: '#64748b' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                                                <i className="fa-regular fa-file-lines" style={{ fontSize: '26px', color: '#94a3b8' }}></i>
                                                <span>No opening stock products found</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'flex-end',
                                paddingTop: '14px',
                                borderTop: '1px solid #e2e8f0',
                                marginTop: '14px'
                            }}
                        >
                            <button
                                type="button"
                                onClick={() => setShowOpeningModal(false)}
                                style={{
                                    backgroundColor: '#0d4b82',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '8px',
                                    padding: '9px 18px',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showEdit && (
                <div className="prod-mgr-modal-overlay">
                    <div className="prod-mgr-modal">
                        <h3 className='pro-input-pop'>Update Product</h3>
                        <div className="prod-mgr-modal-inputs">
                            <div className="prod-mgr-input-group">
                                <input value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} placeholder=" " />
                                <label className="prod-mgr-label">Product Name</label>
                            </div>
                            <div className="prod-mgr-input-group">
                                <input value={editData.hsnCode} onChange={(e) => setEditData({ ...editData, hsnCode: e.target.value })} placeholder=" " />
                                <label className="prod-mgr-label">HSN Code</label>
                            </div>
                        </div>
                        <div className="prod-mgr-modal-btns">
                            <button className="prod-mgr-btn-cancel" onClick={() => setShowEdit(false)}>Cancel</button>
                            <button className="prod-mgr-btn-confirm" onClick={handleUpdate}>Update</button>
                        </div>
                    </div>
                </div>
            )}

            {showDelete && (
                <div className="prod-mgr-modal-overlay">
                    <div className="prod-mgr-modal">
                        <h3>Are you sure?</h3>
                        <div className="prod-mgr-modal-btns">
                            <button className="prod-mgr-btn-cancel" onClick={() => setShowDelete(false)}>Cancel</button>
                            <button className="prod-mgr-btn-confirm prod-mgr-btn-danger" onClick={handleDelete}>Delete</button>
                        </div>
                    </div>
                </div>
            )}
        </Fragment>
    );
}