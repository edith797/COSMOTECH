import { useState } from "react";
import { Calendar, Download, FolderTree, Loader2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import styles from "./Backup.module.css";

// Local date, not toISOString(), which gives yesterday before 5:30 AM in India
function toDateInput(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function getPresets() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const fyStart = month >= 3 ? year : year - 1;
  const range = (label, from, to) => ({
    label,
    from: toDateInput(from),
    to: toDateInput(to),
  });
  return [
    range("This month", new Date(year, month, 1), new Date(year, month + 1, 0)),
    range("Last month", new Date(year, month - 1, 1), new Date(year, month, 0)),
    range("This year", new Date(year, 0, 1), new Date(year, 11, 31)),
    range(
      `FY ${fyStart}-${String(fyStart + 1).slice(-2)}`,
      new Date(fyStart, 3, 1),
      new Date(fyStart + 1, 2, 31),
    ),
  ];
}

function saveZip(bytes, fileName) {
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/zip" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function Backup() {
  const [presets] = useState(getPresets);
  const [from, setFrom] = useState(presets[0].from);
  const [to, setTo] = useState(presets[0].to);
  const [groupBy, setGroupBy] = useState("month");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  function clearOutcome() {
    setMessage("");
    setError("");
    setResult(null);
  }

  async function handleDownload(e) {
    e.preventDefault();
    clearOutcome();
    if (from > to) {
      setError("The From date must be on or before the To date.");
      return;
    }

    setRunning(true);
    setProgress(null);
    try {
      // Loaded on demand so the PDF code does not slow down the rest of the app
      const [{ createQuotationBackup }, { loadBackupImages }] =
        await Promise.all([
          import("../../lib/backup/quotationBackup"),
          import("../../lib/backup/backupImages"),
        ]);
      const backup = await createQuotationBackup({
        supabase,
        from,
        to,
        groupBy,
        loadImages: loadBackupImages,
        onProgress: (done, total) => setProgress({ done, total }),
      });

      if (!backup) {
        setMessage("No quotations were found between these dates.");
        return;
      }
      saveZip(backup.zip, `Cosmotech Backup ${from} to ${to}.zip`);
      setResult({
        count: backup.count,
        warnings: [
          {
            text: "PDF could not be created, so these are not in the backup",
            quotes: backup.failed,
          },
          {
            text: "Saved without any items, so the PDF has no item rows",
            quotes: backup.withoutItems,
          },
          {
            text: 'Some characters are not supported in the PDF and show as "?"',
            quotes: backup.lostCharacters,
          },
        ].filter((warning) => warning.quotes.length > 0),
      });
    } catch (err) {
      console.error("Backup failed:", err);
      setError(`Backup failed, nothing was downloaded: ${err.message || err}`);
    } finally {
      setRunning(false);
    }
  }

  const exampleFolder =
    groupBy === "year"
      ? "Quotations / 2026 / CET-052-26-27 - Company.pdf"
      : "Quotations / 2026 / 12 - December 2026 / CET-052-26-27 - Company.pdf";

  return (
    <div className={styles.container}>
      <div className="page-banner">
        <div>
          <h1>Backup</h1>
          <p>
            Download quotations as PDFs, sorted into folders in one ZIP file
          </p>
        </div>
      </div>

      <form className={styles.card} onSubmit={handleDownload}>
        <fieldset className={styles.fieldset} disabled={running}>
          <div className={styles.presets}>
            {presets.map((preset) => {
              const active = preset.from === from && preset.to === to;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  className={`${styles.preset} ${active ? styles.presetActive : ""}`}
                  onClick={() => {
                    setFrom(preset.from);
                    setTo(preset.to);
                    clearOutcome();
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className={styles.fields}>
            <label className={styles.field}>
              <span className={styles.label}>
                <Calendar size={14} /> From date
              </span>
              <input
                type="date"
                required
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  clearOutcome();
                }}
                className={styles.input}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>
                <Calendar size={14} /> To date
              </span>
              <input
                type="date"
                required
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  clearOutcome();
                }}
                className={styles.input}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>
                <FolderTree size={14} /> Folders
              </span>
              <select
                value={groupBy}
                onChange={(e) => {
                  setGroupBy(e.target.value);
                  clearOutcome();
                }}
                className={styles.input}
              >
                <option value="month">Month wise</option>
                <option value="year">Year wise</option>
              </select>
            </label>
          </div>

          <p className={styles.example}>Example: {exampleFolder}</p>

          <button type="submit" className={styles.downloadButton}>
            {running ? (
              <Loader2 size={18} className={styles.spin} />
            ) : (
              <Download size={18} />
            )}
            {running ? "Preparing backup..." : "Download backup"}
          </button>
        </fieldset>

        <div aria-live="polite">
          {running && (
            <p className={styles.status}>
              {progress
                ? `Creating PDF ${progress.done} of ${progress.total}. Keep this page open.`
                : "Loading quotations..."}
            </p>
          )}
          {message && <p className={styles.status}>{message}</p>}
          {result && (
            <p className={styles.success}>
              Backup ready: {result.count} quotation
              {result.count === 1 ? "" : "s"} downloaded.
            </p>
          )}
          {result?.warnings.map((warning) => (
            <p key={warning.text} className={styles.warning}>
              <strong>
                {warning.text} ({warning.quotes.length}):
              </strong>{" "}
              {warning.quotes.join(", ")}
            </p>
          ))}
        </div>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
