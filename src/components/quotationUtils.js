export async function getNextQuotationNumber(supabase) {
  try {
    // 1. Call our new bulletproof Database Function
    const { data, error } = await supabase.rpc("get_next_quote_number");
    
    if (error) throw error;
    if (data) return data; 
    
  } catch (err) {
    console.error("Error fetching next quotation number:", err);
  }
  
  // 2. Absolute worst-case safety fallback so your app never crashes
  const today = new Date();
  const m = today.getMonth() + 1;
  const y = today.getFullYear() % 100;
  const fy = m >= 4 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
  
  return `CET-001/${fy}`;
}