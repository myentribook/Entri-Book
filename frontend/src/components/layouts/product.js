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
//     const [stockData, setStockData] = useState({ id: '', name: '', currentStock: 0, stock: '' });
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
//         if (stockData.stock === '' || Number.isNaN(parsedStock) || parsedStock < 0) {
//             toast.error('Please enter a valid stock value');
//             return;
//         }
//         const updatedStock = (Number(stockData.currentStock) || 0) + parsedStock;
//         dispatch(updateProduct(stockData.id, { stock: updatedStock }));
//         setShowStock(false);
//         setStockData({ id: '', name: '', currentStock: 0, stock: '' });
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
//                                 <h2 className="prod-mgr-main-title">Inventory & Stock Ledger</h2>
//                                 <p className="prod-mgr-subtitle">Track , organize and manage inventory assets and HSN codes seamlessly.</p>
//                             </div>
//                         </div>

//                         {/* Product Name, HSN Code and Save Button Container */}
//                         <div className="prod-mgr-card">
//                             <div className="prod-mgr-add-container">
//                                 <div className="prod-mgr-input-group">
//                                     <input value={newProductName} onChange={(e) => setNewProductName(e.target.value)} placeholder=" " />
//                                     <label className="prod-mgr-label">Item Name / Description</label>
//                                 </div>
//                                 <div className="prod-mgr-input-group">
//                                     <input value={newHsnCode} onChange={(e) => setNewHsnCode(e.target.value)} placeholder=" " />
//                                     <label className="prod-mgr-label">HSN / SAC Code</label>
//                                 </div>
//                                 <button className="prod-mgr-btn-add" onClick={handleAdd}>+ Add Item</button>
//                             </div>
//                         </div>

//                         {/* Integrated Stock List & Search Card */}
//                         <div className="prod-mgr-card prod-mgr-list-card">
//                             <div className="prod-mgr-card-top-bar">
//                                 <div className="prod-mgr-section-header">
//                                     <span className="prod-mgr-section-icon">
//                                         <i className="fa-solid fa-scroll"></i>
//                                     </span>
//                                     <span>Inventory</span>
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
//                                                                         backgroundColor: '#DCE5FA',
//                                                                         color: '#062F7A',
//                                                                         // border: '1px solid #A7E8C4',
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
//                                                                             currentStock: Number(p.stock) || 0,
//                                                                             stock: ''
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
//                                                             <span>No Inventory Items Found</span>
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

export default function Product() {
    const dispatch = useDispatch();
    const { products, loading, message, error } = useSelector((state) => state?.productState || {});

    const [keyword, setKeyword] = useState('');
    const [newProductName, setNewProductName] = useState('');
    const [newHsnCode, setNewHsnCode] = useState('');
    const [editData, setEditData] = useState({ id: '', name: '', hsnCode: '' });
    const [stockData, setStockData] = useState({ id: '', name: '', currentStock: 0, stock: '', conversionFactor: '' });
    const [deleteId, setDeleteId] = useState(null);
    const [showEdit, setShowEdit] = useState(false);
    const [showStock, setShowStock] = useState(false);
    const [showDelete, setShowDelete] = useState(false);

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
        if (stockData.stock === '' || Number.isNaN(parsedStock) || parsedStock < 0) {
            toast.error('Please enter a valid stock value');
            return;
        }
        const parsedConvFactor = Number(stockData.conversionFactor);
        if (stockData.conversionFactor === '' || Number.isNaN(parsedConvFactor) || parsedConvFactor < 0) {
            toast.error('Please enter a valid conversion factor');
            return;
        }
        const updatedStock = (Number(stockData.currentStock) || 0) + parsedStock;
        dispatch(updateProduct(stockData.id, { stock: updatedStock, conversionFactor: parsedConvFactor }));
        setShowStock(false);
        setStockData({ id: '', name: '', currentStock: 0, stock: '', conversionFactor: '' });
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
                                <h2 className="prod-mgr-main-title">Inventory & Stock Ledger</h2>
                                <p className="prod-mgr-subtitle">Track , organize and manage inventory assets and HSN codes seamlessly.</p>
                            </div>
                        </div>

                        {/* Product Name, HSN Code and Save Button Container */}
                        <div className="prod-mgr-card">
                            <div className="prod-mgr-add-container">
                                <div className="prod-mgr-input-group">
                                    <input value={newProductName} onChange={(e) => setNewProductName(e.target.value)} placeholder=" " />
                                    <label className="prod-mgr-label">Item Name / Description</label>
                                </div>
                                <div className="prod-mgr-input-group">
                                    <input value={newHsnCode} onChange={(e) => setNewHsnCode(e.target.value)} placeholder=" " />
                                    <label className="prod-mgr-label">HSN / SAC Code</label>
                                </div>
                                <button className="prod-mgr-btn-add" onClick={handleAdd}>+ Add Item</button>
                            </div>
                        </div>

                        {/* Integrated Stock List & Search Card */}
                        <div className="prod-mgr-card prod-mgr-list-card">
                            <div className="prod-mgr-card-top-bar">
                                <div className="prod-mgr-section-header">
                                    <span className="prod-mgr-section-icon">
                                        <i className="fa-solid fa-scroll"></i>
                                    </span>
                                    <span>Inventory</span>
                                </div>
                                <div className="prod-mgr-search-box">
                                    <Search keyword={keyword} setKeyword={setKeyword} />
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
                                                                        backgroundColor: '#DCE5FA',
                                                                        color: '#062F7A',
                                                                        // border: '1px solid #A7E8C4',
                                                                        borderRadius: '8px',
                                                                        padding: '8px 10px',
                                                                        cursor: 'pointer',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center'
                                                                    }}
                                                                    onClick={() => {
                                                                        setStockData({
                                                                            id: p._id,
                                                                            name: p.name || '',
                                                                            currentStock: Number(p.stock) || 0,
                                                                            stock: '',
                                                                            conversionFactor: p.conversionFactor ?? ''
                                                                        });
                                                                        setShowStock(true);
                                                                    }}
                                                                >
                                                                    <i className="fa-solid fa-boxes-stacked"></i>
                                                                </button>
                                                                <button className="prod-mgr-btn-icon prod-mgr-btn-edit" onClick={() => { setEditData({ id: p._id, name: p.name || '', hsnCode: p.hsnCode || '' }); setShowEdit(true); }}><i className="fa-solid fa-pen"></i></button>
                                                                <button
                                                                    type="button"
                                                                    className="prod-mgr-btn-icon prod-mgr-btn-delete"
                                                                    title="Delete Product"
                                                                    onClick={() => {
                                                                        setDeleteId(p._id);
                                                                        setShowDelete(true);
                                                                    }}
                                                                >
                                                                    <i className="fa-solid fa-trash"></i>
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="5" className="prod-mgr-empty-cell">
                                                        <div className="prod-mgr-empty-state">
                                                            <i className="fa-regular fa-file-lines"></i>
                                                            <span>No Inventory Items Found</span>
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
                                    value={stockData.conversionFactor}
                                    onChange={(e) => setStockData({ ...stockData, conversionFactor: e.target.value })}
                                    placeholder=" "
                                />
                                <label className="prod-mgr-label">Conversion Factor</label>
                            </div>
                        </div>
                        <div className="prod-mgr-modal-btns">
                            <button className="prod-mgr-btn-cancel" onClick={() => setShowStock(false)}>Cancel</button>
                            <button className="prod-mgr-btn-confirm" onClick={handleStockUpdate}>Update Stock</button>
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
                        <h3>Confirm to delete?</h3>
                        <div className="prod-mgr-modal-btns">
                            <button className="prod-mgr-btn-cancel" onClick={() => setShowDelete(false)}>Cancel</button>
                            <button className="prod-mgr-btn-confirm prod-mgr-btn-danger" onClick={handleDelete}>Confirm</button>
                        </div>
                    </div>
                </div>
            )}
        </Fragment>
    );
}