import { zipSync } from "fflate";
import { buildQuotationPdf } from "./quotationPdf";

const PAGE_SIZE = 1000;
const ID_CHUNK_SIZE = 100;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Reads every row, however low the server's own row limit is. Any error stops
// the backup, so an incomplete one is never handed over as complete.
async function fetchAll(buildQuery) {
  const rows = [];
  for (;;) {
    const { data, error } = await buildQuery()
      .order("id", { ascending: true })
      .range(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
  }
}

async function fetchItemsByQuotation(supabase, quotationIds) {
  const grouped = new Map(quotationIds.map((id) => [id, []]));
  for (let i = 0; i < quotationIds.length; i += ID_CHUNK_SIZE) {
    const ids = quotationIds.slice(i, i + ID_CHUNK_SIZE);
    const rows = await fetchAll(() =>
      supabase.from("quotation_items").select("*").in("quotation_id", ids),
    );
    rows.forEach((row) => grouped.get(row.quotation_id)?.push(row));
  }
  return grouped;
}

function safeFileName(value) {
  return Array.from(String(value), (char) =>
    char.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(char) ? "-" : char,
  )
    .join("")
    .replace(/\s+/g, " ")
    .slice(0, 100)
    .replace(/^[. ]+|[. ]+$/g, "");
}

// "month" -> 2026/12 - December 2026, "year" -> 2026
export function getFolder(date, groupBy) {
  const [year, month] = String(date).slice(0, 10).split("-");
  return groupBy === "year"
    ? year
    : `${year}/${month} - ${MONTHS[Number(month) - 1]} ${year}`;
}

function getFilePath(quotation, company, groupBy, usedPaths) {
  const revision =
    quotation.revision_no > 0 ? ` Rev-${quotation.revision_no}` : "";
  const name = safeFileName(
    `${quotation.quotation_number || "No number"}${revision} - ${company?.company_name || "Unknown company"}`,
  );
  const base = `Quotations/${getFolder(quotation.quotation_date, groupBy)}/${name}`;
  // Case-insensitive, because Windows treats "A.pdf" and "a.pdf" as one file
  let path = `${base}.pdf`;
  for (let n = 2; usedPaths.has(path.toLowerCase()); n += 1) {
    path = `${base} (${n}).pdf`;
  }
  usedPaths.add(path.toLowerCase());
  return path;
}

/**
 * Builds a ZIP of quotation PDFs dated from..to (inclusive, YYYY-MM-DD).
 * Returns null when there are no quotations in that period.
 */
export async function createQuotationBackup({
  supabase,
  from,
  to,
  groupBy,
  loadImages,
  onProgress = () => {},
}) {
  const quotations = await fetchAll(() =>
    supabase
      .from("quotations")
      .select("*")
      .gte("quotation_date", from)
      .lte("quotation_date", to),
  );
  if (quotations.length === 0) return null;

  const [companies, employees, settingsResult, itemsByQuotation] =
    await Promise.all([
      fetchAll(() => supabase.from("companies").select("*")),
      fetchAll(() => supabase.from("employees").select("*")),
      supabase.from("system_settings").select("*").maybeSingle(),
      fetchItemsByQuotation(
        supabase,
        quotations.map((q) => q.id),
      ),
    ]);
  if (settingsResult.error) throw settingsResult.error;

  const settings = settingsResult.data;
  const images = await loadImages(settings);
  const companyById = new Map(companies.map((c) => [c.id, c]));
  const employeeById = new Map(employees.map((e) => [e.id, e]));

  const files = {};
  const usedPaths = new Set();
  const withoutItems = [];
  const lostCharacters = [];
  const failed = [];

  for (const [index, quotation] of quotations.entries()) {
    const company = companyById.get(quotation.company_id);
    const items = itemsByQuotation.get(quotation.id);
    const label = quotation.quotation_number || "No number";
    try {
      const pdf = buildQuotationPdf({
        quotation,
        items,
        company,
        signatory: employeeById.get(quotation.authorised_signatory_id),
        settings,
        images,
      });
      files[getFilePath(quotation, company, groupBy, usedPaths)] = pdf.bytes;
      if (items.length === 0) withoutItems.push(label);
      if (pdf.lostCharacters) lostCharacters.push(label);
    } catch (error) {
      console.error(`Unable to create the PDF for ${label}:`, error);
      failed.push(label);
    }
    onProgress(index + 1, quotations.length);
    // Let the browser repaint between PDFs
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  const count = Object.keys(files).length;
  if (count === 0) throw new Error("None of the PDFs could be created.");

  return {
    // The PDFs are already compressed, so store them as they are
    zip: zipSync(files, { level: 0 }),
    count,
    withoutItems,
    lostCharacters,
    failed,
  };
}
