import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";

// Same palette as QuotationPreview.css
const PRIMARY = [184, 149, 106];
const PRIMARY_DARK = [140, 106, 63];
const PRIMARY_LIGHT = [245, 237, 224];
const ACCENT = [61, 43, 31];
const BORDER = [223, 201, 168];
const STRIPE = [250, 246, 240];
const TEXT = [42, 31, 20];
const TEXT_LIGHT = [140, 115, 85];

const FONT = "times";
const PAGE_WIDTH = 210;
const PAGE_BOTTOM = 284;
const LEFT = 18;
const RIGHT = PAGE_WIDTH - 18;
const TOP = 13;
const LOGO_SIZE = 19;

const DEFAULT_NOTES =
  "We hope the above quotation meets your requirements. Thank you for being our privileged customer.";

// The built-in PDF fonts only cover Latin-1, so common symbols are swapped
// for an equivalent and anything else becomes "?".
const REPLACEMENTS = {
  "₹": "Rs.",
  "‘": "'",
  "’": "'",
  "“": '"',
  "”": '"',
  "–": "-",
  "—": "-",
  "−": "-",
  "…": "...",
  "•": "·",
  "⌀": "Ø",
  "∅": "Ø",
  "≤": "<=",
  "≥": ">=",
  "™": "(TM)",
  "Ω": "Ohm",
  "μ": "µ",
  "\t": " ",
  "\r": "",
};

function createTextCleaner() {
  const state = { lostCharacters: false };
  const clean = (value) =>
    Array.from(String(value ?? "").normalize("NFC"), (char) => {
      if (char in REPLACEMENTS) return REPLACEMENTS[char];
      const code = char.codePointAt(0);
      if (char === "\n" || (code >= 32 && code <= 255)) return char;
      if (/[\p{Zs}]/u.test(char)) return " ";
      if (/[\p{Cc}\p{Cf}]/u.test(char)) return "";
      state.lostCharacters = true;
      return "?";
    }).join("");
  return { clean, state };
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function formatDate(value) {
  const [year, month, day] = String(value || "").slice(0, 10).split("-");
  return day ? `${Number(day)}/${Number(month)}/${year}` : "";
}

/**
 * Builds one quotation PDF laid out like the on-screen quotation.
 * `images` holds pre-shrunk { data, width, height } JPEGs (all optional).
 */
export function buildQuotationPdf({
  quotation,
  items,
  company,
  signatory,
  settings,
  images = {},
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const { clean, state } = createTextCleaner();

  const setText = (size, color = TEXT, style = "normal") => {
    doc.setFont(FONT, style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const wrap = (value, width) => doc.splitTextToSize(clean(value), width);
  const drawImage = (image, x, y, maxWidth, maxHeight, alias) => {
    const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    doc.addImage(
      image.data,
      "JPEG",
      x + (maxWidth - width) / 2,
      y + (maxHeight - height) / 2,
      width,
      height,
      alias,
    );
  };

  const companyName =
    settings?.company_name || "COSMOTECH ENGINEERS & TRADELINES";
  const revision =
    quotation.revision_no > 0 ? ` (Rev-${quotation.revision_no})` : "";

  // Draws the letterhead and returns the y position where content can start.
  function drawHeader(metaRows, boxed) {
    if (images.logo) {
      drawImage(images.logo, LEFT, TOP, LOGO_SIZE, LOGO_SIZE, "logo");
    }
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.rect(LEFT, TOP, LOGO_SIZE, LOGO_SIZE);

    const textX = LEFT + LOGO_SIZE + 4;
    const textWidth = 78;
    let y = TOP + 4;
    setText(10.5, ACCENT, "bold");
    const nameLines = wrap(companyName.toUpperCase(), textWidth);
    doc.text(nameLines, textX, y);
    y += nameLines.length * 4.5;
    setText(8, TEXT_LIGHT);
    const detailLines = [
      ...wrap(settings?.company_address || "", textWidth),
      ...wrap(
        `Phone: ${settings?.phone || "-"} | Email: ${settings?.email || "-"}`,
        textWidth,
      ),
    ];
    doc.text(detailLines, textX, y);
    y += detailLines.length * 3.5;

    setText(17, PRIMARY, "bold");
    doc.text("QUOTATION", RIGHT, TOP + 5, { align: "right" });

    const boxLeft = RIGHT - 58;
    const rows = metaRows.map(([label, value]) => {
      setText(8, ACCENT, "bold");
      return [label, wrap(value, 34)];
    });
    const boxHeight =
      rows.reduce((sum, [, lines]) => sum + lines.length * 3.5 + 1, 0) + 3;
    if (boxed) {
      doc.setFillColor(...PRIMARY_LIGHT);
      doc.rect(boxLeft, TOP + 9, 58, boxHeight, "FD");
    }
    let rowY = TOP + 13;
    rows.forEach(([label, lines]) => {
      setText(8, TEXT_LIGHT);
      doc.text(label, boxLeft + 3, rowY);
      setText(8, ACCENT, "bold");
      doc.text(lines, RIGHT - 3, rowY, { align: "right" });
      rowY += lines.length * 3.5 + 1;
    });

    const bottom = Math.max(y, TOP + LOGO_SIZE, TOP + 9 + boxHeight) + 3;
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.4);
    doc.line(LEFT, bottom, RIGHT, bottom);
    return bottom + 5;
  }

  const contentTop = drawHeader(
    [
      ["Quote No", `${quotation.quotation_number || ""}${revision}`],
      ["Date", formatDate(quotation.quotation_date)],
      ["Enquiry Mode", quotation.mode_of_enquiry || "-"],
      ["Contact", signatory?.contact_number || "Not Provided"],
    ],
    true,
  );

  // Bill to
  setText(10.5, ACCENT, "bold");
  const clientLines = wrap(company?.company_name || "Unknown company", 164);
  setText(8.5);
  const addressLines = company?.address ? wrap(company.address, 164) : [];
  const attnLines = quotation.attn_person_name
    ? wrap(`Attn: ${quotation.attn_person_name}`, 164)
    : [];
  const billHeight =
    9 +
    clientLines.length * 4.5 +
    addressLines.length * 3.7 +
    (attnLines.length ? attnLines.length * 3.7 + 1 : 0);
  doc.setFillColor(...PRIMARY_LIGHT);
  doc.rect(LEFT, contentTop, RIGHT - LEFT, billHeight, "F");
  doc.setFillColor(...PRIMARY);
  doc.rect(LEFT, contentTop, 0.8, billHeight, "F");
  let y = contentTop + 4.5;
  setText(7, PRIMARY_DARK, "bold");
  doc.text("BILL TO", LEFT + 4, y);
  y += 5;
  setText(10.5, ACCENT, "bold");
  doc.text(clientLines, LEFT + 4, y);
  y += clientLines.length * 4.5;
  if (addressLines.length) {
    setText(8.5);
    doc.text(addressLines, LEFT + 4, y);
    y += addressLines.length * 3.7;
  }
  if (attnLines.length) {
    setText(8.5, ACCENT, "bold");
    doc.text(attnLines, LEFT + 4, y + 1);
  }

  // Items
  autoTable(doc, {
    startY: contentTop + billHeight + 5,
    margin: { left: LEFT, right: LEFT, top: contentTop, bottom: 15 },
    theme: "plain",
    rowPageBreak: "avoid",
    head: [["#", "CODE", "DESCRIPTION", "RATE", "QTY", "DISC%", "AMOUNT"]],
    body: items.length
      ? items.map((item, index) => [
          index + 1,
          clean(item.item_code),
          clean(item.description),
          formatCurrency(item.rate),
          clean(item.quantity),
          item.discount > 0 ? clean(item.discount) : "-",
          formatCurrency(item.amount),
        ])
      : [
          [
            {
              content: "No items are saved for this quotation.",
              colSpan: 7,
              styles: { halign: "center" },
            },
          ],
        ],
    styles: {
      font: FONT,
      fontSize: 8.5,
      textColor: TEXT,
      cellPadding: 2,
      overflow: "linebreak",
      lineColor: BORDER,
      lineWidth: { bottom: 0.1 },
    },
    headStyles: {
      fillColor: ACCENT,
      textColor: PRIMARY_LIGHT,
      fontSize: 7.5,
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: STRIPE },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 31 },
      3: { cellWidth: 23, halign: "right" },
      4: { cellWidth: 14, halign: "center" },
      5: { cellWidth: 15, halign: "center" },
      6: { cellWidth: 27, halign: "right", fontStyle: "bold" },
    },
    didParseCell: ({ section, column, cell }) => {
      if (section !== "head") return;
      if (column.index === 3 || column.index === 6)
        cell.styles.halign = "right";
      if (column.index === 4 || column.index === 5)
        cell.styles.halign = "center";
    },
  });

  // Terms, totals and signature stay together on the last page
  const termsWidth = 108;
  setText(8.5);
  const termLines = [
    `Delivery: ${quotation.delivery_time || "-"}`,
    `Payment: ${quotation.payment_terms || "-"}`,
    `Validity: ${quotation.valid_for || "-"}`,
  ].flatMap((line) => wrap(line, termsWidth - 8));
  setText(8, TEXT_LIGHT, "italic");
  const noteLines = wrap(quotation.notes || DEFAULT_NOTES, termsWidth - 8);
  const termsHeight = 17 + termLines.length * 4 + noteLines.length * 3.5;

  const totals = [["Subtotal", quotation.subtotal]];
  if (quotation.igst_amount > 0) {
    totals.push(["IGST (18%)", quotation.igst_amount]);
  } else {
    totals.push(["CGST (9%)", quotation.cgst_amount]);
    totals.push(["SGST (9%)", quotation.sgst_amount]);
  }
  const totalsHeight = totals.length * 6 + 12;
  const splitHeight = Math.max(termsHeight, totalsHeight);
  const brands = images.brands || [];
  const footerHeight = splitHeight + 32 + (brands.length ? 19 : 0);

  let footerY = doc.lastAutoTable.finalY + 6;
  if (footerY + footerHeight > PAGE_BOTTOM) {
    doc.addPage();
    footerY = contentTop;
  }
  footerY = Math.max(footerY, PAGE_BOTTOM - footerHeight);

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.setFillColor(...PRIMARY_LIGHT);
  doc.rect(LEFT, footerY, termsWidth, termsHeight, "FD");
  y = footerY + 5;
  setText(7, PRIMARY_DARK, "bold");
  doc.text("PAYMENT & DELIVERY TERMS", LEFT + 4, y);
  y += 5;
  setText(8.5);
  doc.text(termLines, LEFT + 4, y);
  y += termLines.length * 4 + 1;
  setText(8, TEXT_LIGHT, "bold");
  doc.text("Notes / Declaration:", LEFT + 4, y);
  setText(8, TEXT_LIGHT, "italic");
  doc.text(noteLines, LEFT + 4, y + 3.7);

  const totalsLeft = LEFT + termsWidth + 5;
  doc.rect(totalsLeft, footerY, RIGHT - totalsLeft, totalsHeight);
  y = footerY + 5;
  totals.forEach(([label, amount]) => {
    setText(8.5);
    doc.text(label, totalsLeft + 3, y);
    doc.text(formatCurrency(amount), RIGHT - 3, y, { align: "right" });
    y += 6;
  });
  doc.setDrawColor(...PRIMARY);
  doc.line(totalsLeft + 3, y - 3, RIGHT - 3, y - 3);
  setText(10, ACCENT, "bold");
  doc.text("Grand Total", totalsLeft + 3, y + 2);
  doc.text(`Rs. ${formatCurrency(quotation.total_amount)}`, RIGHT - 3, y + 2, {
    align: "right",
  });

  y = footerY + splitHeight + 7;
  setText(9, ACCENT, "italic");
  doc.text(clean(`For ${companyName}`), RIGHT, y, { align: "right" });
  y += 13;
  doc.setDrawColor(...BORDER);
  doc.line(RIGHT - 40, y, RIGHT, y);
  setText(9.5, ACCENT, "bold");
  doc.text(
    clean(signatory?.full_name || "Authorised Signatory"),
    RIGHT,
    y + 4.5,
    { align: "right" },
  );
  if (signatory?.designation) {
    setText(8, TEXT_LIGHT, "italic");
    doc.text(clean(signatory.designation), RIGHT, y + 8.5, { align: "right" });
  }

  if (brands.length) {
    y += 13;
    doc.line(LEFT, y, RIGHT, y);
    setText(7, TEXT_LIGHT);
    doc.text("AUTHORIZED DISTRIBUTORS FOR", PAGE_WIDTH / 2, y + 4, {
      align: "center",
    });
    const slot = 26;
    const startX = (PAGE_WIDTH - brands.length * slot) / 2;
    brands.forEach((brand, index) =>
      drawImage(
        brand,
        startX + index * slot + 2,
        y + 6,
        slot - 4,
        8,
        `brand${index}`,
      ),
    );
  }

  // Things that need the final page count, or belong on every page
  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    if (page > 1) {
      drawHeader(
        [
          ["Quote No", `${quotation.quotation_number || ""}${revision}`],
          ["Page", `${page} of ${pageCount}`],
        ],
        false,
      );
    }
    if (images.watermark) {
      doc.saveGraphicsState();
      doc.setGState(new doc.GState({ opacity: 0.045 }));
      drawImage(images.watermark, 62, 105, 86, 86, "watermark");
      doc.restoreGraphicsState();
    }
  }

  return {
    bytes: new Uint8Array(doc.output("arraybuffer")),
    lostCharacters: state.lostCharacters,
  };
}
