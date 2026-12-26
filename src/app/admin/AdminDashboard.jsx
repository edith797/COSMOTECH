import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { getCachedItems, setCachedItems } from "../../lib/itemsCache";
import { TrendingUp, FileText, CheckCircle } from "lucide-react";
import styles from "./AdminDashboard.module.css";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalQuotes: 0,
    approved: 0,
    pending: 0,
  });
  const [recentQuotes, setRecentQuotes] = useState([]);
  const [loading, setLoading] = useState(true);

  // ========================================================
  // Prefetch the master list into IndexedDB for quotation creation.
  // ========================================================
  useEffect(() => {
    async function prefetchItems() {
      try {
        const existingCache = await getCachedItems();
        if (existingCache?.length > 0) {
          console.log("✅ Items already in cache, skipping prefetch.");
          return;
        }

        console.log("⏳ Downloading master items in the background...");
        const { count, error: countError } = await supabase
          .from("items")
          .select("*", { count: "exact", head: true });

        if (countError) throw countError;
        if (!count) return;

        let allItems = [];
        const stepSize = 10000;
        const fetchPromises = [];

        for (let fromRow = 0; fromRow < count; fromRow += stepSize) {
          fetchPromises.push(
            supabase
              .from("items")
              .select("id, item_name, rate, item_code")
              .range(fromRow, fromRow + stepSize - 1),
          );
        }

        const results = await Promise.all(fetchPromises);
        results.forEach((res) => {
          if (res.error) throw res.error;
          allItems.push(...(res.data || []));
        });

        const cleanedItems = [];
        for (let i = 0; i < allItems.length; i++) {
          const item = allItems[i];
          cleanedItems.push({
            ...item,
            item_code: item.item_code
              ? String(item.item_code)
                  .replace(/[\r\n\t]+/g, "")
                  .trim()
              : "",
            item_name: item.item_name
              ? String(item.item_name)
                  .replace(/[\r\n\t]+/g, "")
                  .trim()
              : "",
            rate: Number(item.rate) || 0,
          });
        }

        await setCachedItems(cleanedItems);
        console.log("Master items cached and ready.");
      } catch (e) {
        console.warn("Master item prefetch failed:", e);
      }
    }

    const timer = setTimeout(() => {
      prefetchItems();
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  // ========================================================
  // 📊 DASHBOARD STATS LOADER
  // ========================================================
  useEffect(() => {
    async function loadStats() {
      try {
        const { data: quotes, error } = await supabase.from("quotations")
          .select(`
            id, 
            total_amount, 
            status, 
            created_at, 
            company_id,
            companies ( company_name ), 
            employees ( full_name )
          `);

        if (error) throw error;

        if (quotes) {
          const totalRevenue = quotes.reduce(
            (sum, q) =>
              sum + (q.status === "APPROVED" ? Number(q.total_amount) : 0),
            0,
          );
          const totalQuotes = quotes.length;
          const approved = quotes.filter((q) => q.status === "APPROVED").length;
          const pending = quotes.filter(
            (q) => q.status === "DRAFT" || !q.status,
          ).length;

          setStats({ totalRevenue, totalQuotes, approved, pending });

          const recent = quotes
            .map((q) => ({
              id: q.id,
              companyName: q.companies?.company_name || "Unknown Company",
              createdBy: q.employees?.full_name || "Admin/System",
              amount: Number(q.total_amount) || 0,
              status: q.status || "DRAFT",
              createdAt: q.created_at,
            }))
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 5);

          setRecentQuotes(recent);
        }
      } catch (error) {
        console.error("Dashboard error:", error);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  if (loading) return <div className={styles.loading}>Loading stats...</div>;

  return (
    <div className={styles.container}>
      <div className="page-banner">
        <h1>Admin Dashboard</h1>
      </div>

      {/* Stats Cards */}
      <div className={styles.grid}>
        <div className={`${styles.card} ${styles.cardPrimary}`}>
          <div className={styles.cardHeader}>
            <span>Total Revenue (Approved)</span>
            <span className={styles.cardIcon}>
              <TrendingUp size={20} />
            </span>
          </div>
          <div className={styles.bigNumber}>
            ₹ {stats.totalRevenue.toLocaleString("en-IN")}
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span>Total Quotations</span>
            <span className={styles.cardIcon}>
              <FileText size={20} />
            </span>
          </div>
          <div className={styles.bigNumber}>{stats.totalQuotes}</div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span>Approved</span>
            <span className={styles.cardIcon}>
              <CheckCircle size={20} />
            </span>
          </div>
          <div className={styles.bigNumber}>{stats.approved}</div>
        </div>
      </div>

      {/* Recent Quotations Table */}
      <div className={styles.recentSection}>
        <h3>Recent Quotations</h3>
        <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Company Name</th>
              <th>Created By</th>
              <th className={styles.num}>Amount</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {recentQuotes.length > 0 ? (
              recentQuotes.map((q) => (
                <tr key={q.id}>
                  <td className={styles.strong}>{q.companyName}</td>
                  <td>{q.createdBy}</td>
                  <td className={`${styles.num} ${styles.strong}`}>
                    ₹ {q.amount.toLocaleString("en-IN")}
                  </td>
                  <td>
                    <span
                      className={`${styles.status} ${styles[q.status] || ""}`}
                    >
                      {q.status}
                    </span>
                  </td>
                  <td>
                    {new Date(q.createdAt).toLocaleDateString("en-IN")}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" className={styles.empty}>
                  No quotations found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
