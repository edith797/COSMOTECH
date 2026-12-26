import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import "./QuotationPreview.css";

const ITEMS_PER_PAGE = 15;

export default function QuotationPreview({
  draftData,
  onConfirmSave,
  onCancelPreview,
}) {
  const { id } = useParams();
  const navigate = useNavigate();

  const isPreviewMode = Boolean(draftData);

  const [quotation, setQuotation] = useState(null);
  const [items, setItems] = useState([]);
  const [company, setCompany] = useState(null);
  const [settings, setSettings] = useState(null);
  const [signatory, setSignatory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Inject Libre Baskerville from Google Fonts
  useEffect(() => {
    const link = document.createElement("link");
    link.href =
      "https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
    return () => document.head.removeChild(link);
  }, []);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setLoadError("");

        const settingsRequest = supabase
          .from("system_settings")
          .select("*")
          .maybeSingle();
        const loadParties = (quote) =>
          Promise.all([
            supabase
              .from("companies")
              .select("*")
              .eq("id", quote.company_id)
              .single(),
            quote.authorised_signatory_id
              ? supabase
                  .from("employees")
                  .select("*")
                  .eq("id", quote.authorised_signatory_id)
                  .single()
              : null,
          ]);
        const showSettings = ({ data: s, error: settingsError }) => {
          if (settingsError)
            console.warn("Unable to load quotation settings:", settingsError);
          setSettings(
            s || {
              company_name: "COSMOTECH ENGINEERS & TRADELINES",
              company_address: "Address Line Here",
              phone: "Phone Number",
              email: "Email Address",
            }
          );
        };
        const showParties = ([companyResult, signatoryResult]) => {
          if (companyResult.error) throw companyResult.error;
          setCompany(companyResult.data);
          if (signatoryResult) {
            if (signatoryResult.error) throw signatoryResult.error;
            setSignatory(signatoryResult.data);
          }
        };

        if (isPreviewMode) {
          setQuotation(draftData.quotation);
          setItems(Array.isArray(draftData.items) ? draftData.items : []);

          const [settingsResult, parties] = await Promise.all([
            settingsRequest,
            loadParties(draftData.quotation),
          ]);
          showSettings(settingsResult);
          showParties(parties);
        } else if (id) {
          const [settingsResult, quoteResult, itemsResult] = await Promise.all([
            settingsRequest,
            supabase.from("quotations").select("*").eq("id", id).single(),
            supabase
              .from("quotation_items")
              .select("*")
              .eq("quotation_id", id)
              .order("id", { ascending: true }),
          ]);
          showSettings(settingsResult);
          if (quoteResult.error) throw quoteResult.error;
          setQuotation(quoteResult.data);

          showParties(await loadParties(quoteResult.data));

          if (itemsResult.error) throw itemsResult.error;
          setItems(itemsResult.data || []);
        }
      } catch (err) {
        console.error("Error loading quotation preview:", err);
        setLoadError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [id, draftData, isPreviewMode]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "decimal",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount || 0);
  };

  const pages = useMemo(() => {
    if (!items || items.length === 0) return [];
    const chunks = [];
    for (let i = 0; i < items.length; i += ITEMS_PER_PAGE) {
      chunks.push(items.slice(i, i + ITEMS_PER_PAGE));
    }
    return chunks;
  }, [items]);

  function downloadPDF() {
    const originalTitle = document.title;
    document.title = `${quotation?.quotation_number || "Quotation"}`;
    window.print();
    document.title = originalTitle;
  }

  function handleGoBack() {
    if (window.location.pathname.includes("/user/")) {
      navigate("/user/quotations");
    } else {
      navigate("/admin/quotations");
    }
  }

  if (loading) return <div className="loading-screen">Loading...</div>;
  if (loadError) {
    return (
      <div className="preview-message" role="alert">
        <p>Unable to load this quotation: {loadError}</p>
        <button className="btn btn-back" onClick={handleGoBack}>
          ← Back
        </button>
      </div>
    );
  }
  if (!quotation) return <div className="loading-screen">No Data Found</div>;

  return (
    <div className={`quotation-body ${isPreviewMode ? "preview-mode" : ""}`}>
      <div className="action-bar hide-on-print">
        {isPreviewMode ? (
          <>
            <div style={{
              fontWeight: "700",
              color: "#8C6A3F",
              fontFamily: "'Libre Baskerville', Georgia, serif",
              fontSize: "12px",
              letterSpacing: "0.5px",
            }}>
              👁 Preview Mode
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                className="btn btn-back"
                onClick={(e) => { e.preventDefault(); onCancelPreview(); }}
              >
                ✎ Go Back &amp; Edit
              </button>
              <button
                className="btn"
                onClick={onConfirmSave}
                style={{ background: "#4A7C59" }}
              >
                ✓ Confirm &amp; Save
              </button>
            </div>
          </>
        ) : (
          <>
            <button className="btn btn-back" onClick={handleGoBack}>
              ← Back
            </button>
            <button className="btn" onClick={downloadPDF}>
              Download PDF
            </button>
          </>
        )}
      </div>

      <div id="quotation-container-full">
        {pages.length === 0 ? (
          <div className="preview-empty-state" role="status">
            No quotation items were found. If this is a draft preview, go back
            and add at least one item.
          </div>
        ) : pages.map((pageItems, pageIndex) => {
          const isLastPage = pageIndex === pages.length - 1;
          const isFirstPage = pageIndex === 0;

          return (
            <div className="a4-page" key={pageIndex}>
              {/* Watermark logo */}
              <div className="a4-watermark">
                <img src="/company-logo.webp" alt="" />
              </div>

              <header className="page-header">
                <div className="header-top-grid">
                  <div className="header-brand">
                    <div className="logo-box">
                      {settings?.company_logo_url ? (
                        <img src={settings.company_logo_url} alt="Logo" />
                      ) : (
                        <span className="no-logo">LOGO</span>
                      )}
                    </div>
                    <div className="company-details">
                      <h1 className="company-title">
                        {settings.company_name || "COSMOTECH ENGINEERS & TRADELINES"}
                      </h1>
                      <p>{settings.company_address || "Address Line Here"}</p>
                      <p>Phone: {settings.phone} | Email: {settings.email}</p>
                    </div>
                  </div>

                  <div className="header-meta">
                    <h2 className="doc-title">Quotation</h2>
                    {isFirstPage && (
                      <div className="quote-meta-box">
                        <div className="meta-row">
                          <span className="meta-lbl">Quote No</span>
                          <span className="meta-val bold">
                            {quotation.quotation_number}
                            {quotation.revision_no > 0 && ` (Rev-${quotation.revision_no})`}
                          </span>
                        </div>
                        <div className="meta-row">
                          <span className="meta-lbl">Date</span>
                          <span className="meta-val">
                            {new Date(quotation.quotation_date).toLocaleDateString("en-IN")}
                          </span>
                        </div>
                        <div className="meta-row">
                          <span className="meta-lbl">Enquiry Mode</span>
                          <span className="meta-val">{quotation.mode_of_enquiry}</span>
                        </div>
                        <div className="meta-row">
                          <span className="meta-lbl">Contact</span>
                          <span className="meta-val">
                            {signatory?.contact_number || "Not Provided"}
                          </span>
                        </div>
                      </div>
                    )}
                    {!isFirstPage && (
                      <div className="quote-meta-box minimal">
                        <div className="meta-row">
                          <span className="meta-lbl">Quote No</span>
                          <span className="meta-val">{quotation.quotation_number}</span>
                        </div>
                        <div className="meta-row">
                          <span className="meta-lbl">Page</span>
                          <span className="meta-val">{pageIndex + 1} of {pages.length}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {isFirstPage && (
                  <div className="bill-to-section">
                    <div className="bill-to-label">Bill To</div>
                    <div className="client-name">{company?.company_name}</div>
                    <div className="client-addr">{company?.address}</div>
                    {quotation.attn_person_name && (
                      <div className="client-attn">Attn: {quotation.attn_person_name}</div>
                    )}
                  </div>
                )}
              </header>

              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: "5%" }}>#</th>
                      <th style={{ width: "18%" }}>Code</th>
                      <th style={{ width: "32%" }}>Description</th>
                      <th style={{ width: "12%" }} className="right">Rate</th>
                      <th style={{ width: "8%" }} className="center">Qty</th>
                      <th style={{ width: "10%" }} className="center">Disc%</th>
                      <th style={{ width: "15%" }} className="right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((item, idx) => (
                      <tr key={idx}>
                        <td>{pageIndex * ITEMS_PER_PAGE + idx + 1}</td>
                        <td>{item.item_code}</td>
                        <td className="desc-cell">{item.description}</td>
                        <td className="right">{formatCurrency(item.rate)}</td>
                        <td className="center">{item.quantity}</td>
                        <td className="center">{item.discount > 0 ? item.discount : "—"}</td>
                        <td className="right bold">{formatCurrency(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {isLastPage ? (
                <div className="footer-wrapper">
                  <div className="summary-split">
                    <div className="terms-left">
                      <h4>Payment &amp; Delivery Terms</h4>
                      <ul>
                        <li><strong>Delivery:</strong> {quotation.delivery_time}</li>
                        <li><strong>Payment:</strong> {quotation.payment_terms}</li>
                        <li><strong>Validity:</strong> {quotation.valid_for}</li>
                      </ul>
                      <div className="declaration">
                        <strong>Notes / Declaration:</strong><br />
                        {quotation.notes ||
                          "We hope the above quotation meets your requirements. Thank you for being our privileged customer."}
                      </div>
                    </div>

                    <div className="totals-right">
                      <div className="t-row">
                        <span>Subtotal</span>
                        <span>{formatCurrency(quotation.subtotal)}</span>
                      </div>
                      {quotation.igst_amount > 0 ? (
                        <div className="t-row">
                          <span>IGST (18%)</span>
                          <span>{formatCurrency(quotation.igst_amount)}</span>
                        </div>
                      ) : (
                        <>
                          <div className="t-row">
                            <span>CGST (9%)</span>
                            <span>{formatCurrency(quotation.cgst_amount)}</span>
                          </div>
                          <div className="t-row">
                            <span>SGST (9%)</span>
                            <span>{formatCurrency(quotation.sgst_amount)}</span>
                          </div>
                        </>
                      )}
                      <div className="t-row total">
                        <span>Grand Total</span>
                        <span>₹ {formatCurrency(quotation.total_amount)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="auth-signature">
                    <div className="for-text">For {settings?.company_name}</div>
                    <div className="sig-gap"></div>
                    <div className="auth-name">
                      {signatory?.full_name || "Authorised Signatory"}
                    </div>
                    <div className="auth-role">{signatory?.designation}</div>
                  </div>

                  <div className="dealers-footer">
                    <h4>Authorized Distributors For</h4>
                    <div className="logos-line">
                      <img src="/logos/brand1.png" alt="" onError={(e) => (e.target.style.display = "none")} />
                      <img src="/logos/brand2.png" alt="" onError={(e) => (e.target.style.display = "none")} />
                      <img src="/logos/brand3.png" alt="" onError={(e) => (e.target.style.display = "none")} />
                      <img src="/logos/brand4.png" alt="" onError={(e) => (e.target.style.display = "none")} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="page-spacer">
                  <p className="continued-text">Continued on next page…</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}