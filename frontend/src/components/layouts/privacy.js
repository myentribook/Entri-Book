import React, { useState } from 'react';
import '../styles/legal.css';

export default function LegalInformation() {
  const [manualLang, setManualLang] = useState('both'); // 'both' | 'en' | 'ta'

  const handleDownloadManualPDF = () => {
    const manualElement = document.getElementById('user-manual-printable');
    if (!manualElement) return;

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      alert('Please allow pop-ups to download the User Manual PDF.');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>Entri Book - User Manual</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Tamil:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          body {
            font-family: 'Inter', 'Noto Sans Tamil', sans-serif;
            color: #1e293b;
            background: #ffffff;
            padding: 32px;
            line-height: 1.65;
          }
          h1 {
            color: #0d4b82;
            font-size: 24px;
            margin-bottom: 4px;
          }
          .subtitle {
            color: #475569;
            font-size: 13px;
            margin-bottom: 24px;
            padding-bottom: 12px;
            border-bottom: 2px solid #e2e8f0;
          }
          .manual-card {
            border: 1px solid #cbd5e1;
            border-radius: 10px;
            padding: 16px 20px;
            margin-bottom: 16px;
            page-break-inside: avoid;
          }
          .manual-step-title {
            font-size: 15px;
            font-weight: 700;
            color: #082f5c;
            margin: 0 0 8px 0;
          }
          .lang-block {
            margin-bottom: 8px;
          }
          .lang-label {
            display: inline-block;
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            color: #034EBA;
            background: #eff6ff;
            padding: 2px 8px;
            border-radius: 4px;
            margin-bottom: 4px;
          }
          p {
            margin: 0;
            font-size: 13.5px;
            color: #334155;
          }
          @media print {
            body { padding: 16px; }
          }
        </style>
      </head>
      <body>
        <h1>Entri Book — User Manual / பயன்பாட்டு கையேடு</h1>
        <div class="subtitle">Complete guide for Products, Purchases, Billing, Credit Ledger &amp; Statements (English &amp; Tamil)</div>
        ${manualElement.innerHTML}
        <script>
          window.onload = function() {
            window.focus();
            window.print();
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="legal-page-wrapper">
      <div className="legal-container">
        {/* Centered Header + Subtitle */}
        <header className="legal-header">
          <div className="legal-header-badge">
            <i className="fa-solid fa-scale-balanced"></i>
          </div>
          <h1 className="legal-title">Legal Information</h1>
          <p className="legal-subtitle">
            Review the terms, responsibilities, and privacy standards governing your use of Entri Book.
          </p>
          <span className="legal-updated-pill">
            <i className="fa-regular fa-clock"></i> Last updated: July 2026
          </span>
        </header>

        {/* Quick Navigation */}
        <nav className="legal-quick-nav" aria-label="Legal sections navigation">
          <a href="#terms" className="legal-nav-pill">
            <i className="fa-solid fa-file-contract"></i>
            <span>Skip to Terms &amp; Conditions</span>
          </a>
          <a href="#privacy" className="legal-nav-pill">
            <i className="fa-solid fa-shield-halved"></i>
            <span>Skip to Privacy Policy</span>
          </a>
          <a href="#user-manual" className="legal-nav-pill">
            <i className="fa-solid fa-book-open"></i>
            <span>Skip to User Manual</span>
          </a>
        </nav>

        {/* TERMS & CONDITIONS SECTION */}
        <section id="terms" className="legal-section-card">
          <div className="legal-section-top">
            <span className="legal-section-icon legal-icon-blue">
              <i className="fa-solid fa-file-lines"></i>
            </span>
            <div>
              <h2 className="legal-section-title">Terms &amp; Conditions</h2>
              <p className="legal-section-intro">
                Welcome to Entri Book! These terms and conditions outline the rules and regulations for the use of our billing and inventory management platform.
              </p>
            </div>
          </div>

          <div className="legal-clauses-list">
            <div className="legal-clause-item">
              <span className="legal-clause-num">01</span>
              <div>
                <h3 className="legal-clause-heading">Acceptance</h3>
                <p className="legal-clause-text">
                  By starting to use the application, you accept and agree to these terms.
                </p>
              </div>
            </div>

            <div className="legal-clause-item">
              <span className="legal-clause-num">02</span>
              <div>
                <h3 className="legal-clause-heading">User Accounts</h3>
                <p className="legal-clause-text">
                  Please provide accurate details, keep your password secure, and note that you are responsible for all activities happening under your account.
                </p>
              </div>
            </div>

            <div className="legal-clause-item">
              <span className="legal-clause-num">03</span>
              <div>
                <h3 className="legal-clause-heading">Limitation of Liability</h3>
                <p className="legal-clause-text">
                  We always try our best to provide a smooth experience, but if unexpected technical issues cause downtime or delays, Entri Book will not be subject to legal claims.
                </p>
              </div>
            </div>

            <div className="legal-clause-item">
              <span className="legal-clause-num">04</span>
              <div>
                <h3 className="legal-clause-heading">Enforcement</h3>
                <p className="legal-clause-text">
                  If rules are violated, we reserve the right to suspend the account or take necessary actions.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* PRIVACY POLICY SECTION */}
        <section id="privacy" className="legal-section-card">
          <div className="legal-section-top">
            <span className="legal-section-icon legal-icon-purple">
              <i className="fa-solid fa-lock"></i>
            </span>
            <div>
              <h2 className="legal-section-title">Privacy Policy</h2>
              <p className="legal-section-intro">
                At Entri Book, we respect your privacy and are committed to protecting your personal data.
              </p>
            </div>
          </div>

          <div className="legal-clauses-list">
            <div className="legal-clause-item">
              <span className="legal-clause-num">01</span>
              <div>
                <h3 className="legal-clause-heading">Data We Collect</h3>
                <p className="legal-clause-text">
                  We collect names, email addresses, business details, and customer phone numbers.
                </p>
              </div>
            </div>

            <div className="legal-clause-item">
              <span className="legal-clause-num">02</span>
              <div>
                <h3 className="legal-clause-heading">Usage</h3>
                <p className="legal-clause-text">
                  Information is used to run the billing platform, process transactions, and send invoices via WhatsApp.
                </p>
              </div>
            </div>

            <div className="legal-clause-item">
              <span className="legal-clause-num">03</span>
              <div>
                <h3 className="legal-clause-heading">Security</h3>
                <p className="legal-clause-text">
                  We keep your data safe and secure with proper security measures.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* USER MANUAL SECTION */}
        <section id="user-manual" className="legal-section-card">
          <div className="legal-section-top" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <span className="legal-section-icon legal-icon-blue">
                <i className="fa-solid fa-book-open"></i>
              </span>
              <div>
                <h2 className="legal-section-title">User Manual / பயன்பாட்டு கையேடு</h2>
                <p className="legal-section-intro">
                  Step-by-step guide on how to use Entri Book in both English and Tamil.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', background: '#f1f5f9', borderRadius: '8px', padding: '3px' }}>
                <button
                  type="button"
                  onClick={() => setManualLang('both')}
                  style={{
                    border: 'none',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: manualLang === 'both' ? '#0d4b82' : 'transparent',
                    color: manualLang === 'both' ? '#fff' : '#334155',
                  }}
                >
                  Both
                </button>
                <button
                  type="button"
                  onClick={() => setManualLang('en')}
                  style={{
                    border: 'none',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: manualLang === 'en' ? '#0d4b82' : 'transparent',
                    color: manualLang === 'en' ? '#fff' : '#334155',
                  }}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setManualLang('ta')}
                  style={{
                    border: 'none',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: manualLang === 'ta' ? '#0d4b82' : 'transparent',
                    color: manualLang === 'ta' ? '#fff' : '#334155',
                  }}
                >
                  தமிழ்
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadManualPDF}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#0d4b82',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <i className="fa-solid fa-file-pdf"></i>
                <span>Download PDF</span>
              </button>
            </div>
          </div>

          <div id="user-manual-printable" className="legal-clauses-list">
            {/* 01. Products & Opening Stock */}
            <div className="legal-clause-item manual-card">
              <span className="legal-clause-num">01</span>
              <div>
                <h3 className="legal-clause-heading manual-step-title">
                  Adding Products &amp; Opening Stock / பொருட்கள் மற்றும் தொடக்க ஸ்டாக் சேர்த்தல்
                </h3>
                {(manualLang === 'both' || manualLang === 'en') && (
                  <div className="lang-block" style={{ marginBottom: manualLang === 'both' ? '10px' : '0' }}>
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#034EBA', background: '#eff6ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      English
                    </span>
                    <p className="legal-clause-text">
                      First, add the product name and its details. The <strong>Opening Stock</strong> option is strictly for entering your initial existing stock count when you start. For all subsequent stock additions, you must add stock only through the <strong>Purchase</strong> section.
                    </p>
                  </div>
                )}
                {(manualLang === 'both' || manualLang === 'ta') && (
                  <div className="lang-block">
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#0d4b82', background: '#f0f9ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      தமிழ்
                    </span>
                    <p className="legal-clause-text">
                      முதலில் பொருளின் பெயர் மற்றும் அதன் விவரங்களைச் சேர்க்க வேண்டும். இதில் உள்ள <strong>Opening Stock</strong> என்ற ஆப்ஷன், ஆரம்பத்தில் உங்களிடம் ஏற்கனவே இருக்கும் ஸ்டாக் எண்ணிக்கையைச் சேர்ப்பதற்காக மட்டுமே. அதன் பிறகு வாங்கும் அனைத்து ஸ்டாக்குகளையும் <strong>Purchase</strong> மூலமாக மட்டுமே பொருளுக்குச் சேர்க்க வேண்டும்.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 02. Purchases */}
            <div className="legal-clause-item manual-card">
              <span className="legal-clause-num">02</span>
              <div>
                <h3 className="legal-clause-heading manual-step-title">
                  Adding Purchases &amp; Paying Dues / பர்சேஸ் சேர்த்தல் மற்றும் பாக்கி (Due) செலுத்துதல்
                </h3>
                {(manualLang === 'both' || manualLang === 'en') && (
                  <div className="lang-block" style={{ marginBottom: manualLang === 'both' ? '10px' : '0' }}>
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#034EBA', background: '#eff6ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      English
                    </span>
                    <p className="legal-clause-text">
                      Add a purchase entry every time you buy stock. Enter the weight (for example, 50 kg) <strong>only for bag/sack items (Mootai)</strong>. Do <strong>not</strong> enter weight for bottle items or pack items during purchase. For every purchase, if you pay in full immediately, select the <strong>Paid</strong> option. Otherwise, select the <strong>Due</strong> option, enter the amount you are paying now, and save the purchase. Later, whenever you pay the remaining balance, click the <strong>Pay Due</strong> button below, enter the paid amount, and close the due.
                    </p>
                  </div>
                )}
                {(manualLang === 'both' || manualLang === 'ta') && (
                  <div className="lang-block">
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#0d4b82', background: '#f0f9ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      தமிழ்
                    </span>
                    <p className="legal-clause-text">
                      எப்போதெல்லாம் பொருள் வாங்குகிறீர்களோ அப்போதெல்லாம் Purchase சேர்க்க வேண்டும். அதில் <strong>மூட்டைக்கு (Bag) மட்டுமே</strong> எடை எவ்வளவு என்று (உதாரணமாக 50 kg) சேர்க்க வேண்டும். <strong>பாட்டில் (Bottle)</strong> மற்றும் <strong>பேக் (Pack)</strong> பொருட்களுக்கு பர்சேஸ் செய்யும்போது எடை சேர்க்கக் கூடாது. ஒவ்வொரு பர்சேஸின் போதும் உடனடியாக பணம் கொடுத்து வாங்கினால் <strong>Paid</strong> ஆப்ஷனைத் தேர்ந்தெடுக்கவும்; இல்லையென்றால் <strong>Due</strong> ஆப்ஷனைத் தேர்ந்தெடுத்து, இப்போது எவ்வளவு தொகை கொடுக்கிறீர்களோ அதை உள்ளிட்டு பர்சேஸ் செய்யவும். பிறகு கீழே எப்போது பணம் செலுத்துகிறீர்களோ அப்போது <strong>Pay Due</strong> பட்டனைக் கிளிக் செய்து, செலுத்திய தொகையை உள்ளிட்டு பாக்கியை (Due) முடித்துக்கொள்ளவும்.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 03. Cash Billing */}
            <div className="legal-clause-item manual-card">
              <span className="legal-clause-num">03</span>
              <div>
                <h3 className="legal-clause-heading manual-step-title">
                  Billing (Cash Option) / பில்லிங் (Cash ஆப்ஷன்)
                </h3>
                {(manualLang === 'both' || manualLang === 'en') && (
                  <div className="lang-block" style={{ marginBottom: manualLang === 'both' ? '10px' : '0' }}>
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#034EBA', background: '#eff6ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      English
                    </span>
                    <p className="legal-clause-text">
                      In the Billing section, there are two options: <strong>Cash</strong> and <strong>Credit</strong>. If the billing type is <strong>Bag</strong>, enter the price of one bag. If selling in <strong>Kg</strong>, enter the total Kg quantity and the price of <strong>1 Kg only</strong>. Then click <strong>Save Invoice</strong>. You can also use the <strong>Share Bill</strong> option right there to send the bill directly to the customer.
                    </p>
                  </div>
                )}
                {(manualLang === 'both' || manualLang === 'ta') && (
                  <div className="lang-block">
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#0d4b82', background: '#f0f9ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      தமிழ்
                    </span>
                    <p className="legal-clause-text">
                      பில்லிங் பகுதியில் <strong>Cash</strong> மற்றும் <strong>Credit</strong> என இரண்டு ஆப்ஷன்கள் உள்ளன. பில் போடும்போது வகை (Type) <strong>Bag</strong> என்றால் ஒரு மூட்டையின் விலையைப் போட வேண்டும். <strong>Kg</strong>-ல் விற்றால் எவ்வளவு Kg என்பதையும், <strong>1 Kg-ன் விலையை மட்டும்</strong> போட்டு <strong>Save Invoice</strong> செய்ய வேண்டும். அங்கேயே <strong>Share Bill</strong> ஆப்ஷன் இருக்கும்; அதன் மூலம் வாடிக்கையாளருக்கு (Customer) உடனே பில்லைப் பகிரலாம்.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 04. Credit Billing */}
            <div className="legal-clause-item manual-card">
              <span className="legal-clause-num">04</span>
              <div>
                <h3 className="legal-clause-heading manual-step-title">
                  Billing (Credit Option) / பில்லிங் (Credit ஆப்ஷன்)
                </h3>
                {(manualLang === 'both' || manualLang === 'en') && (
                  <div className="lang-block" style={{ marginBottom: manualLang === 'both' ? '10px' : '0' }}>
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#034EBA', background: '#eff6ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      English
                    </span>
                    <p className="legal-clause-text">
                      When selecting the <strong>Credit</strong> option while billing, enter all product details and prices as usual. At the end, enter the amount the customer is paying now in the <strong>Paying Amount</strong> field, and then click <strong>Save Invoice</strong>.
                    </p>
                  </div>
                )}
                {(manualLang === 'both' || manualLang === 'ta') && (
                  <div className="lang-block">
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#0d4b82', background: '#f0f9ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      தமிழ்
                    </span>
                    <p className="legal-clause-text">
                      பில் போடும்போது <strong>Credit</strong> ஆப்ஷனைக் கிளிக் செய்தால், பொருளின் விவரங்கள் மற்றும் விலையை உள்ளிட்டு, கடைசியாக வாடிக்கையாளர் இப்போது எவ்வளவு பணம் கொடுக்கிறார் என்பதை <strong>Paying Amount</strong>-ல் சேர்த்துவிட்டு <strong>Save Invoice</strong> கொடுக்க வேண்டும்.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 05. Credit Ledger */}
            <div className="legal-clause-item manual-card">
              <span className="legal-clause-num">05</span>
              <div>
                <h3 className="legal-clause-heading manual-step-title">
                  Credit Ledger / கிரெடிட் லெட்ஜர்
                </h3>
                {(manualLang === 'both' || manualLang === 'en') && (
                  <div className="lang-block" style={{ marginBottom: manualLang === 'both' ? '10px' : '0' }}>
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#034EBA', background: '#eff6ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      English
                    </span>
                    <p className="legal-clause-text">
                      The Credit Ledger displays all credit bill details. From here, you can share bill details with customers, call them directly to remind them about their pending due, and click the <strong>Receive</strong> button whenever a customer makes a payment to save the amount and close their due.
                    </p>
                  </div>
                )}
                {(manualLang === 'both' || manualLang === 'ta') && (
                  <div className="lang-block">
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#0d4b82', background: '#f0f9ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      தமிழ்
                    </span>
                    <p className="legal-clause-text">
                      இதில் அனைத்து கிரெடிட் பில்களின் விவரங்களும் இருக்கும். இதன் மூலம் வாடிக்கையாளருக்கு பில் விவரங்களைப் பகிரலாம், அவர்களுக்குக் கால் (Call) செய்து நிலுவையில் உள்ள பாக்கியை (Due) நினைவூட்டலாம். வாடிக்கையாளர் பணம் செலுத்தும்போது <strong>Receive</strong> பட்டனைக் கிளிக் செய்து அந்தத் தொகையைச் சேமித்து அவர்களின் பாக்கியை முடித்துக்கொள்ளலாம்.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 06. Account Statement (Credit) */}
            <div className="legal-clause-item manual-card">
              <span className="legal-clause-num">06</span>
              <div>
                <h3 className="legal-clause-heading manual-step-title">
                  Credit Account Statement / கிரெடிட் அக்கவுண்ட் ஸ்டேட்மென்ட்
                </h3>
                {(manualLang === 'both' || manualLang === 'en') && (
                  <div className="lang-block" style={{ marginBottom: manualLang === 'both' ? '10px' : '0' }}>
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#034EBA', background: '#eff6ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      English
                    </span>
                    <p className="legal-clause-text">
                      Click <strong>Account Statement</strong> in the Credit section, enter the customer&apos;s name to view their complete credit bill history, and <strong>print or download</strong> their statement. <em>(Note: Direct share feature for statements will be added in future updates.)</em>
                    </p>
                  </div>
                )}
                {(manualLang === 'both' || manualLang === 'ta') && (
                  <div className="lang-block">
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#0d4b82', background: '#f0f9ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      தமிழ்
                    </span>
                    <p className="legal-clause-text">
                      கிரெடிட் பகுதியில் உள்ள <strong>Account Statement</strong> ஆப்ஷனைக் கிளிக் செய்து, எந்த வாடிக்கையாளரின் கிரெடிட் பில் வரலாற்றைப் பார்க்க வேண்டுமோ அவரின் பெயரைப் போட்டு, அந்த ஸ்டேட்மென்ட்டை <strong>Print அல்லது Download</strong> செய்துகொள்ளலாம். <em>(குறிப்பு: ஸ்டேட்மென்ட்டைப் பகிரும் (Share) வசதி எதிர்கால அப்டேட்களில் வழங்கப்படும்.)</em>
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 07. Purchase Statement */}
            <div className="legal-clause-item manual-card">
              <span className="legal-clause-num">07</span>
              <div>
                <h3 className="legal-clause-heading manual-step-title">
                  Purchase Statement / பர்சேஸ் ஸ்டேட்மென்ட்
                </h3>
                {(manualLang === 'both' || manualLang === 'en') && (
                  <div className="lang-block" style={{ marginBottom: manualLang === 'both' ? '10px' : '0' }}>
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#034EBA', background: '#eff6ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      English
                    </span>
                    <p className="legal-clause-text">
                      Here you can view purchase details for a specific supplier—including products bought, total due balance, and which suppliers still need to be paid. You can also <strong>print and download</strong> statements for all suppliers overall, <strong>filter by date</strong> to check purchases on a specific day, and generate separate overall statements for <strong>Paid</strong> and <strong>Due</strong> purchases.
                    </p>
                  </div>
                )}
                {(manualLang === 'both' || manualLang === 'ta') && (
                  <div className="lang-block">
                    <span className="lang-label" style={{ display: 'inline-block', fontSize: '11px', fontWeight: 700, color: '#0d4b82', background: '#f0f9ff', padding: '2px 8px', borderRadius: '4px', marginBottom: '4px' }}>
                      தமிழ்
                    </span>
                    <p className="legal-clause-text">
                      இதில் குறிப்பிட்ட சப்ளையரின் (Supplier) பர்சேஸ் விவரங்கள்—அதாவது வாங்கிய பொருட்கள், எவ்வளவு பாக்கி (Due) உள்ளது மற்றும் எந்த சப்ளையருக்கு இன்னும் பணம் கட்ட வேண்டும் என்ற விவரங்கள் கிடைக்கும். மேலும் அனைத்து சப்ளையர்களின் மொத்த ஸ்டேட்மென்ட்டையும் <strong>Print மற்றும் Download</strong> செய்யலாம், குறிப்பிட்ட <strong>தேதியை (Date) வைத்து Filter</strong> செய்து பார்க்கலாம், அத்துடன் <strong>Paid</strong> தனியாகவும், <strong>Due</strong> தனியாகவும் மொத்த சப்ளையர் ஸ்டேட்மென்ட்டை எடுத்துக்கொள்ளலாம்.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}