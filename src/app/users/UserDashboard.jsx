import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { getCachedItems, setCachedItems } from "../../lib/itemsCache";
import { TrendingUp, FileText, CheckCircle, Clock } from "lucide-react";
import styles from "../admin/AdminDashboard.module.css";

export default function UserDashboard() {
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalQuotes: 0,
    approved: 0,
    pending: 0,
  });
  const [recentQuotes, setRecentQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("User");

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
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const [{ data: employee }, { data, error }] = await Promise.all([
          supabase
            .from("employees")
            .select("full_name")
            .eq("user_id", user.id)
            .single(),
          supabase
            .from("quotations")
            .select(
              "id, total_amount, status, quotation_number, companies(company_name), created_at",
            )
            .eq("created_by", user.id)
            .order("created_at", { ascending: false }),
        ]);

        if (employee) {
          setUserName(employee.full_name);
        }

        if (error) throw error;

        const totalRevenue = data.reduce(
          (sum, q) =>
            sum + (q.status === "APPROVED" ? Number(q.total_amount) : 0),
          0,
        );
        const totalQuotes = data.length;
        const approved = data.filter((q) => q.status === "APPROVED").length;
        const pending = data.filter(
          (q) => q.status === "DRAFT" || !q.status,
        ).length;

        setStats({ totalRevenue, totalQuotes, approved, pending });
        setRecentQuotes(data.slice(0, 5));
      } catch (error) {
        console.error("Error loading user dashboard:", error);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  if (loading)
    return <div className={styles.loading}>Loading Dashboard...</div>;

  return (
    <div className={styles.container}>
      <div className="page-banner">
        <h1>
          Welcome, <span className={styles.accent}>{userName}</span>
        </h1>
      </div>

      {/* STAT CARDS */}
      <div className={styles.grid}>
        <div className={`${styles.card} ${styles.cardPrimary}`}>
          <div className={styles.cardHeader}>
            <span>My Revenue (Approved)</span>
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
            <span>My Quotations</span>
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

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span>Pending / Draft</span>
            <span className={styles.cardIcon}>
              <Clock size={20} />
            </span>
          </div>
          <div className={styles.bigNumber}>{stats.pending}</div>
        </div>
      </div>

      {/* RECENT ACTIVITY TABLE */}
      <div className={styles.recentSection}>
        <h3>Recent Activity</h3>
        <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Quote No</th>
              <th>Company</th>
              <th className={styles.num}>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {recentQuotes.map((q) => (
              <tr key={q.id}>
                <td className={styles.strong}>{q.quotation_number}</td>
                <td>{q.companies?.company_name || "Unknown"}</td>
                <td className={`${styles.num} ${styles.strong}`}>
                  ₹ {Number(q.total_amount).toLocaleString("en-IN")}
                </td>
                <td>
                  <span className={`${styles.status} ${styles[q.status || "DRAFT"]}`}>
                    {q.status || "DRAFT"}
                  </span>
                </td>
              </tr>
            ))}
            {recentQuotes.length === 0 && (
              <tr>
                <td colSpan="4" className={styles.empty}>
                  You haven't created any quotations yet.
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
