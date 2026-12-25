import { Fragment, useEffect, useState } from "react";
import "./Home.css";
import MetaData from "./layouts/MetaData";
import { useDispatch, useSelector } from "react-redux";
import { getDashboardReports } from "../actions/dashboardActions";
import Loader from "./layouts/loader";
import { Link } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";

const INSTALL_TOAST_ID = "pwa-install";

export default function Home() {
  const dispatch = useDispatch();

  const { isAuthenticated, loading: authLoading, user } = useSelector(
    (state) => state.authState || state.userState || {}
  );
  const { report, loading, error } = useSelector(
    (state) => state.dashboardState || {}
  );

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    if (authLoading || error) return;
    if (isAuthenticated && user) {
      dispatch(getDashboardReports());
    }
  }, [dispatch, error, isAuthenticated, authLoading, user]);

  useEffect(() => {
    const checkStandalone = () => {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true;
      setIsInstalled(standalone);
    };

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      window.deferredPwaPrompt = e;
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      window.deferredPwaPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      setIsInstalling(false);
      toast.success("Entri Book installed successfully.", {
        id: INSTALL_TOAST_ID,
      });
    };

    checkStandalone();
    if (window.deferredPwaPrompt) {
      setDeferredPrompt(window.deferredPwaPrompt);
    }

    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    if (mediaQuery?.addEventListener) {
      mediaQuery.addEventListener("change", checkStandalone);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      if (mediaQuery?.removeEventListener) {
        mediaQuery.removeEventListener("change", checkStandalone);
      }
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async (e) => {
    e.preventDefault();

    if (isInstalled) {
      toast("Entri Book is already installed on this device.", {
        id: INSTALL_TOAST_ID,
      });
      return;
    }

    const promptEvent = deferredPrompt || window.deferredPwaPrompt;
    if (!promptEvent || typeof promptEvent.prompt !== "function") {
      const isIOS =
        /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
      toast(
        isIOS
          ? "Tap Share and select 'Add to Home Screen' to install."
          : "Open the browser menu and select 'Install app'.",
        { id: INSTALL_TOAST_ID }
      );
      return;
    }

    setIsInstalling(true);
    try {
      await promptEvent.prompt();
      const choiceResult = promptEvent.userChoice
        ? await promptEvent.userChoice
        : null;

      if (choiceResult?.outcome === "accepted") {
        toast.loading("Installing Entri Book...", { id: INSTALL_TOAST_ID });
      } else {
        toast.dismiss(INSTALL_TOAST_ID);
        setIsInstalling(false);
      }
    } catch {
      toast.error("Unable to install the app. Please try again.", {
        id: INSTALL_TOAST_ID,
      });
      setIsInstalling(false);
    } finally {
      window.deferredPwaPrompt = null;
      setDeferredPrompt(null);
    }
  };

  const handleLogoError = (e) => {
    if (
      e.currentTarget.src !==
      window.location.origin + "/images/default_avatar.jpg"
    ) {
      e.currentTarget.style.display = "none";
    }
  };

  const dashboardData = [
    {
      bg: "#d8c4f3",
      color: "#4a237a",
      title: "Sales Revenue",
      icon: "fa-cash-register",
      text: `Today Sales : ₹${report?.todaySales ?? 0} · Monthly Sales : ₹${report?.monthSales ?? 0}`,
    },
    {
      bg: "#bce3f4",
      color: "#0e4d64",
      title: "Purchase & Expenses",
      icon: "fa-cart-flatbed",
      text: `Total purchase value : ₹${report?.totalPurchase ?? 0}`,
    },
    {
      bg: "#bce8cc",
      color: "#165b33",
      title: "Inventory Stock",
      icon: "fa-box",
      text: `Active Stock Items : ${report?.totalProducts ?? 0}`,
    },
    {
      bg: "#f7d6ba",
      color: "#8a3b12",
      title: "Outstanding Payables",
      icon: "fa-book-open",
      text: `Total Outstanding Dues : ₹${report?.monthDueAmount ?? 0}`,
    },
    {
      bg: "#f5c7df",
      color: "#871b4b",
      title: "Prior Month Revenue",
      icon: "fa-calendar-days",
      text: `Last month Revenue : ₹${report?.previousMonthSales ?? 0}`,
    },
    {
      bg: "#f8e2a6",
      color: "#7a4907",
      title: "Month on Month Growth (%)",
      icon: "fa-chart-line",
      text: `Growth over previous month : ${report?.growthPercentage ?? 0}%`,
    },
    {
      bg: "#bae6ee",
      color: "#0e4f5c",
      title: "Daily Invoice Count",
      icon: "fa-file-invoice-dollar",
      text: `Invoice generated today : ${report?.todayBillCount ?? 0}`,
    },
  ];

  return loading || authLoading ? (
    <Loader />
  ) : (
    <div className="home-wrapper">
      <Fragment>
        <Toaster />
        <MetaData title={"Entri Book"} />

        <div className="section-wrapper">
          <h2 className="upi-title" style={{ marginBottom: "30px" }}>
            <i
              className="fa-solid fa-building-columns"
              style={{
                color: "#0d4b82",
                marginRight: "10px",
                fontWeight: "bold",
              }}
            ></i>
            Financial & Business Suite
          </h2>

          <div className="upi-grid">
            <Link
              to="/billing"
              style={{ textDecoration: "none" }}
              className="upi-btn"
              aria-label="Sales and Billing"
            >
              <div className="icon-circle">
                <i className="fa-solid fa-receipt"></i>
              </div>
              <span className="upi-label">
                Invoicing <br />& Sales
              </span>
            </Link>

            <Link
              to="/product"
              style={{ textDecoration: "none" }}
              className="upi-btn"
              aria-label="Products and Stock"
            >
              <div className="icon-circle">
                <i className="fa-solid fa-boxes-stacked"></i>
              </div>
              <span className="upi-label">
                Inventory <br />& Stocks
              </span>
            </Link>

            <Link
              to="/credit"
              style={{ textDecoration: "none" }}
              className="upi-btn"
              aria-label="Credit Ledger"
            >
              <div className="icon-circle">
                <i className="fa-solid fa-address-book"></i>
              </div>
              <span className="upi-label">
                Accounts Receivable
                <br /> ( Credit Ledger )
              </span>
            </Link>

            <Link
              to="/purchase"
              style={{ textDecoration: "none" }}
              className="upi-btn"
              aria-label="Purchase Management"
            >
              <div className="icon-circle">
                <i className="fa-solid fa-dolly"></i>
              </div>
              <span className="upi-label">
                Procurement <br />& Purchases
              </span>
            </Link>
          </div>
        </div>

        <div className="section-wrapper">
          <h2 className="upi-title">
            <i
              className="fa-solid fa-chart-area"
              style={{
                color: "#0d4b82",
                marginRight: "10px",
                fontWeight: "bold",
              }}
            ></i>
            Financial Overview
          </h2>
          <div className="dashboard-grid">
            {dashboardData.map((card) => (
              <div key={card.title} className="card-wrapper">
                <div
                  className="overview-badge"
                  style={{ backgroundColor: card.bg, color: card.color }}
                >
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
              <div className="refer-desc">
                {isInstalled
                  ? "Entri Book is installed on your device."
                  : "Install Entri Book app on your device."}
              </div>

              <button
                type="button"
                onClick={handleInstallClick}
                disabled={isInstalling}
                className="refer-link"
                style={{
                  border: "none",
                  cursor: isInstalling ? "not-allowed" : "pointer",
                  opacity: isInstalling ? 0.75 : 1,
                }}
              >
                <i
                  className={`fa-solid ${
                    isInstalled ? "fa-check" : "fa-download"
                  }`}
                  style={{ marginRight: "8px" }}
                ></i>
                {isInstalling
                  ? "Installing..."
                  : isInstalled
                  ? "App Installed"
                  : "Download App"}
              </button>
            </div>

            <div className="footer-hero-visual">
              <div className="footer-preview-card">
                <div className="footer-preview-label">Today Sales</div>
                <div className="footer-preview-value">
                  ₹{report?.todaySales ?? 0}
                </div>
              </div>
              <div className="footer-preview-card">
                <div className="footer-preview-label">Monthly Sales</div>
                <div className="footer-preview-value">
                  ₹{report?.monthSales ?? 0}
                </div>
              </div>
            </div>
          </div>

          <div className="footer-bottom-grid">
            <div className="footer-brand-col">
              <div>
                <div className="footer-brand-name">
                  <i
                    className="fa-solid fa-book-bookmark"
                    style={{ color: "#0d4b82" }}
                  ></i>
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
                © Entri Book. All rights reserved.
                <br />
                Billing, Stock & Credit Ledger
              </div>
            </div>

            <div>
              <div className="footer-col-title">Business Suite</div>
              <ul className="footer-link-list">
                <li>
                  <Link to="/billing" className="footer-link-item">
                    Invoicing & Sales
                  </Link>
                </li>
                <li>
                  <Link to="/product" className="footer-link-item">
                    Inventory & Stocks
                  </Link>
                </li>
                <li>
                  <Link to="/credit" className="footer-link-item">
                    Accounts Receivables
                  </Link>
                </li>
                <li>
                  <Link to="/purchase" className="footer-link-item">
                    Procurement & Purchases
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="footer-col-title">Guidelines</div>
              <ul className="footer-link-list">
                <li>
                  <Link to="/privacy" className="footer-link-item">
                    User Manual
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="footer-col-title">Get in touch</div>
              <div className="footer-meta-text">
                For any queries or issues, contact us via
                <br />
                WhatsApp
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
  );
}