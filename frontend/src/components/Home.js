import { Fragment, useEffect, useState } from "react";
import './Home.css';
import MetaData from "./layouts/MetaData";
import { useDispatch, useSelector } from 'react-redux';
import { getDashboardReports } from '../actions/dashboardActions';
import Loader from "./layouts/loader";
import { Link } from 'react-router-dom';
import toast, { Toaster } from "react-hot-toast";

export default function Home() {
  const dispatch = useDispatch();

  const { isAuthenticated, loading: authLoading, user } = useSelector((state) => state.authState || state.userState || {});
  const { report, loading, error } = useSelector((state) => state.dashboardState || {});

  // App Install / Download State
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (error) {
      // toast.error(error);
    } else if (isAuthenticated && user) {
      dispatch(getDashboardReports());
    }
  }, [dispatch, error, isAuthenticated, authLoading, user]);

  // Catch PWA Install Prompt Event
  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      window.deferredPwaPrompt = e;
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    const handleAppInstalled = () => {
      window.deferredPwaPrompt = null;
      setDeferredPrompt(null);
      setIsInstallable(false);
    };

    if (window.deferredPwaPrompt) {
      setDeferredPrompt(window.deferredPwaPrompt);
      setIsInstallable(true);
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Download / Install Button Handler
  const handleInstallClick = async (e) => {
    e.preventDefault();
    const promptEvent = deferredPrompt || window.deferredPwaPrompt;
    if (!promptEvent) {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
      if (isIOS) {
        toast("Tap Share button and select 'Add to Home Screen' to install.", { icon: "📲" });
      } else {
        toast("Open browser menu (⋮) and tap 'Install app' or 'Add to Home Screen'.", { icon: "📲" });
      }
      return;
    }

    try {
      if (typeof promptEvent.prompt === 'function') {
        await promptEvent.prompt();
      }
      const choiceResult = promptEvent.userChoice ? await promptEvent.userChoice : null;
      if (choiceResult?.outcome === 'accepted') {
        setIsInstallable(false);
      }
    } catch {
      // Ignore prompt rejection or unsupported browser errors safely
    } finally {
      window.deferredPwaPrompt = null;
      setDeferredPrompt(null);
    }
  };

  const handleLogoError = (e) => {
    if (e.currentTarget.src !== window.location.origin + '/images/default_avatar.jpg') {
      e.currentTarget.style.display = 'none';
    }
  };

  const dashboardData = [
    {
      bg: "#d8c4f3",
      color: "#4a237a",
      title: "Sales Revenue",
      icon: "fa-cash-register",
      text: `Today Sales : ₹${report?.todaySales ?? 0} · Monthly Sales : ₹${report?.monthSales ?? 0}`
    },
    {
      bg: "#bce3f4",
      color: "#0e4d64",
      title: "Purchase & Expenses",
      icon: "fa-cart-flatbed",
      text: `Total purchase value : ₹${report?.totalPurchase ?? 0}`
    },
    {
      bg: "#bce8cc",
      color: "#165b33",
      title: "Inventory Stock",
      icon: "fa-box",
      text: `Active Stock Items : ${report?.totalProducts ?? 0}`
    },
    {
      bg: "#f7d6ba",
      color: "#8a3b12",
      title: "Outstanding Payables",
      icon: "fa-book-open",
      text: `Total Outstanding Dues : ₹${report?.monthDueAmount ?? 0}`
    },
    {
      bg: "#f5c7df",
      color: "#871b4b",
      title: "prior month Revenue",
      icon: "fa-calendar-days",
      text: `last month Revenue : ${report?.previousMonthSales ?? 0}`
    },
    {
      bg: "#f8e2a6",
      color: "#7a4907",
      title: "Month on Month Growth (%) ",
      icon: "fa-chart-line",
      text: `Growth over previous month : ${report?.growthPercentage ?? 0}`
    },
    {
      bg: "#bae6ee",
      color: "#0e4f5c",
      title: "Daily Invoice Count",
      icon: "fa-file-invoice-dollar",
      text: `Invoice generated today : ${report?.todayBillCount ?? 0}`
    },
  ];

  return (
    (loading || authLoading) ? <Loader /> : (
      <div className="home-wrapper">
        <Fragment>
          <Toaster />
          <MetaData title={'Entri Book'} />
          <div className="section-wrapper">
            <h2 className="upi-title" style={{marginBottom:"30px"}}><i class="fa-solid fa-building-columns"  style={{ color: '#0d4b82', marginRight: "10px", fontWeight: 'bold' }}></i>Financial & Business Suite</h2>

            <div className="upi-grid">
              <Link style={{ textDecoration: 'none' }} to="/billing" className="upi-btn" aria-label="Sales and Billing">
                <div className="icon-circle"><i className="fa-solid fa-receipt"></i></div>
                <span className="upi-label">Invoicing <br />& Sales</span>
              </Link>

              <Link to="/product" style={{ textDecoration: 'none' }} className="upi-btn" aria-label="Products and Stock">
                <div className="icon-circle"><i className="fa-solid fa-boxes-stacked"></i></div>
                <span className="upi-label">Inventory <br />& Stocks</span>
              </Link>

              <Link to="/credit" style={{ textDecoration: 'none' }} className="upi-btn" aria-label="Credit Ledger">
                <div className="icon-circle"><i className="fa-solid fa-address-book"></i></div>
                <span className="upi-label">Accounts Receivable<br /> ( Credit Ledger )</span>
              </Link>

              <Link to="/purchase" style={{ textDecoration: 'none' }} className="upi-btn" aria-label="Purchase Management">
                <div className="icon-circle"><i className="fa-solid fa-dolly"></i></div>
                <span className="upi-label">Procurement <br />& Purchases </span>
              </Link>

              
                {/* <Link to="/privacy" style={{ textDecoration: 'none' }} className="upi-btn" aria-label="Terms & Conditions">
                  <div className="icon-circle"><i className="fa-solid fa-clipboard-list"></i></div>
                  <span className="upi-label">Terms & Conditions</span>
                  <span className="upi-label">Policies & rules</span>
                </Link>

                  <Link to="/review" style={{ textDecoration: 'none' }} className="upi-btn" aria-label="Comment and Reviews">
                  <div className="icon-circle"><i className="fa-solid fa-star-half-stroke"></i></div>
                  <span className="upi-label">Comment & Reviews</span>
                  <span className="upi-label">User feedback</span>
                </Link> */}

            </div>

          </div>

          {/* <div className="section-wrapper">
            <h2 className="upi-title">Explore & Guidelines</h2>
            <div className="Explore-guidelines">
              <div className="upi-grid">

                <Link to="/search/product" style={{ textDecoration: 'none' }} className="upi-btns" aria-label="Search Products">
                  <div className="icon-circles"><i className="fa-solid fa-barcode"></i></div>
                  <span className="upi-label">Search Products</span>
                  <span className="upi-sublabel">Find items</span>
                </Link>

                <Link to="/privacy" style={{ textDecoration: 'none' }} className="upi-btns" aria-label="Terms & Conditions">
                  <div className="icon-circles"><i className="fa-solid fa-clipboard-list"></i></div>
                  <span className="upi-label">Terms & Conditions</span>
                  <span className="upi-sublabel">Policies & rules</span>
                </Link>

                <Link to="/review" style={{ textDecoration: 'none' }} className="upi-btns" aria-label="Comment and Reviews">
                  <div className="icon-circles"><i className="fa-solid fa-star-half-stroke"></i></div>
                  <span className="upi-label">Comment & Reviews</span>
                  <span className="upi-sublabel">User feedback</span>
                </Link>

              </div>
            </div>
          </div> */}

          <div className="section-wrapper">
            <h2 className="upi-title"><i className="fa-solid fa-chart-area" style={{ color: '#0d4b82', marginRight: "10px", fontWeight: 'bold' }}></i> Financial Overview</h2>
            <div className="dashboard-grid">
              {dashboardData.map((card, index) => (
                <div key={card.title || index} className="card-wrapper">
                  <div className="overview-badge" style={{ backgroundColor: card.bg, color: card.color }}>
                    <i className={`fa-solid ${card.icon}`}></i>
                  </div>
                  <div className="overview-row-content">
                    <span className="overview-row-title">{card.title}</span>
                    <p className="overview-row-subtitle">{card.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="refer-section">
            <div className="footer-hero-banner">
              <div className="footer-hero-copy">
                <div className="refer-title">
                  Love <span style={{ color: "#ff6b81" }}>❤</span> Entri Book ?
                </div>
                <div className="refer-desc">Install Entri Book app on your device.</div>

                {/* Refer Link replaced with App Download Button */}
                <button type="button" onClick={handleInstallClick} className="refer-link" style={{ border: 'none', cursor: 'pointer' }}>
                  <i className="fa-solid fa-download" style={{ marginRight: "8px" }}></i>
                  Download App
                </button>
              </div>

              <div className="footer-hero-visual">
                <div className="footer-preview-card">
                  <div className="footer-preview-label">Today Sales</div>
                  <div className="footer-preview-value">₹{report?.todaySales ?? 0}</div>
                </div>
                <div className="footer-preview-card">
                  <div className="footer-preview-label">Monthly Sales</div>
                  <div className="footer-preview-value">₹{report?.monthSales ?? 0}</div>
                </div>
              </div>
            </div>

            <div className="footer-bottom-grid">
              <div className="footer-brand-col">
                <div>
                  <div className="footer-brand-name">
                    <i className="fa-solid fa-book-bookmark" style={{ color: "#0d4b82" }}></i>
                    <span>Entri Book</span>
                  </div>
                  <img
                    src="/Logo512.png"
                    alt="Entri Book"
                    className="footer-heading-logo"
                    onError={handleLogoError}
                  />
                </div>
                <div className="footer-meta-text">
                  © Entri Book. All rights reserved.<br />
                  Billing, Stock & Credit Ledger
                </div>
              </div>

              <div>
                <div className="footer-col-title">Business Suite</div>
                <ul className="footer-link-list">
                  <li><Link to="/billing" className="footer-link-item">Invoicing & Sales</Link></li>
                  <li><Link to="/product" className="footer-link-item">Inventory & Stocks</Link></li>
                  <li><Link to="/credit" className="footer-link-item">Accounts Receivables</Link></li>
                  <li><Link to="/purchase" className="footer-link-item">Procurement & Purchases</Link></li>
                </ul>
              </div>

              {/* <div>
                <div className="footer-col-title">Explore</div>
                <ul className="footer-link-list">
                  <li><Link to="/search/product" className="footer-link-item">Search Products</Link></li>
                  <li><Link to="/review" className="footer-link-item">Comment & Reviews</Link></li>
                </ul>
              </div> */}

              <div>
                <div className="footer-col-title">Guidelines</div>
                <ul className="footer-link-list">
                  <li><Link to="/privacy" className="footer-link-item">Terms & Conditions</Link></li>
                  <li><Link to="/privacy" className="footer-link-item">Privacy Policy</Link></li>
                </ul>
              </div>

              <div>
                <div className="footer-col-title">Get in touch</div>
                <div className="footer-meta-text">
                  For any queries or issues, contact us via<br />
                  What&apos;s app
                </div>
                <div className="footer-social-row">
                  <a
                    href="https://wa.me/919626992320?text=Hello%20entri"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-social-icon"
                    aria-label="WhatsApp"
                  >
                    <i className="fa-brands fa-whatsapp"></i>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </Fragment>
      </div>
    )
  );
}