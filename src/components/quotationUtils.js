export async function getNextQuotationNumber(supabase) {
  // 1. Calculate Current Financial Year (e.g., 26-27)
  const today = new Date();
  const month = today.getMonth() + 1; // 1 to 12
  const year = today.getFullYear();
  const shortYear = year % 100;

  let fy = "";
  if (month >= 4) {
    fy = `${shortYear}-${shortYear + 1}`; // April to Dec
  } else {
    fy = `${shortYear - 1}-${shortYear}`; // Jan to March
  }

  try {
    // 2. Fetch ALL quotation numbers for this specific Financial Year
    // This grabs everything, including revisions like "CET-035/26-27 Rev-1"
    const { data, error } = await supabase
      .from("quotations")
      .select("quotation_number")
      .ilike("quotation_number", `%/${fy}%`);

    if (error) throw error;

    let prefix = "CET";
    let maxNumber = 0;

    if (data && data.length > 0) {
      // 3. Scan every single number to find the absolute highest base number
      data.forEach((row) => {
        const qn = row.quotation_number;
        if (!qn) return;

        // Strip everything after the slash: "CET-035/26-27 Rev-1" becomes "CET-035"
        const basePart = qn.split("/")[0];

        // Split the prefix from the number: "CET-035" becomes ["CET", "035"]
        const parts = basePart.split("-");

        if (parts.length >= 2) {
          const numStr = parts[parts.length - 1]; // Grabs the "035" or "051"
          const num = parseInt(numStr, 10);

          // If we find a number higher than our current max, update it!
          if (!isNaN(num) && num > maxNumber) {
            maxNumber = num;
            // Dynamically grab whatever prefix you are using (e.g., "CET")
            prefix = parts.slice(0, -1).join("-");
          }
        }
      });
    }

    // 4. Mathematically increment the absolute highest number found (51 + 1 = 52)
    const nextNumStr = String(maxNumber + 1).padStart(3, "0");

    // Return the perfectly formatted string: "CET-052/26-27"
    return `${prefix}-${nextNumStr}/${fy}`;
  } catch (err) {
    console.error("Error generating quote number:", err);
    // Absolute worst-case safety fallback so your app never crashes
    return `CET-001/${fy}`;
  }
}
