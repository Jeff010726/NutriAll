// Styles for the commerce views in the existing admin shell.
export const commerceStyles = `
.om-shell, .om-panel, .sales-overview {
  background:#fff; border:1px solid #d9dedb; border-radius:12px;
  box-shadow:0 1px 3px #172c2010; color:#222925; min-width:0;
}
.om-shell { overflow:hidden; }
.om-toolbar,.sales-overview header,.sales-overview footer {
  display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap;
}
.om-toolbar { padding:12px 18px; border-bottom:1px solid #eaedeb; }
.om-tabs { display:flex; gap:4px; flex-wrap:wrap; }
.om-shell button,.om-panel button,.om-detail + button,.sales-overview button,#content > button:has(+ .om-detail) {
  border:1px solid #d4d8d5; background:white; color:#27322b; border-radius:7px;
  padding:7px 12px; font:600 13px/1.55 system-ui,sans-serif; cursor:pointer;
}
.om-shell button:hover,.om-panel button:hover,.sales-overview button:hover { background:#f1f4f1; }
.om-panel button:disabled { opacity:.48; cursor:default; }
.om-tabs button { border-color:transparent; color:#606b63; }
.om-tabs button[aria-pressed=true] { background:#e8eeea; color:#183725; }
.om-search { display:flex; align-items:end; flex-wrap:wrap; gap:12px; padding:14px 20px; }
.om-search label { margin:0; font-size:12px; color:#5d6961; }
.om-search label:first-child { flex:1 1 230px; }
.om-search input,.om-search select,.refund-entry input { width:100%; padding:8px 11px; border:1px solid #cdd4cf; border-radius:7px; background:#fff; color:#202a22; }
.om-table { width:100%; border-collapse:collapse; font-size:14px; min-width:0; }
.om-table th { background:#f5f6f5; color:#59645c; font-size:12px; }
.om-table th,.om-table td { text-align:left; border:0; border-bottom:1px solid #e3e7e4; padding:13px 14px; }
.om-table tr:hover td { background:#fafbf9; }
.om-table td small { display:block; font-size:12px; color:#67736b; margin-top:5px; overflow-wrap:anywhere; }
.om-table button.om-order-link { border:0; background:transparent; padding:3px 0; font-weight:750; }
.om-table button.om-order-link:hover { text-decoration:underline; }
.om-table .om-number,.om-table th:nth-last-child(-n+2) { text-align:right; white-space:nowrap; font-variant-numeric:tabular-nums; }
.om-badge { display:inline-flex; align-items:center; gap:5px; border-radius:6px; padding:3px 8px; font:600 12px/1.55 system-ui,sans-serif; white-space:nowrap; }
.om-badge:before { content:""; width:6px; height:6px; border-radius:50%; background:currentColor; opacity:.7; }
.om-green { color:#13623d; background:#d9efe1; }.om-purple { color:#58467e; background:#eee9f7; }
.om-gold { color:#785417; background:#fff0c6; }.om-gray { color:#47544b; background:#e9eeea; }
.om-shell footer,.om-empty { padding:14px 20px; color:#657168; font-size:13px; }
.om-detail { display:grid; grid-template-columns:minmax(0,1.6fr) minmax(235px,1fr); align-items:start; gap:18px; margin-top:18px; }
.om-detail > * { display:grid; gap:16px; min-width:0; }
.om-panel { padding:20px; overflow-wrap:anywhere; }
.om-panel h3,.sales-overview h3 { font-size:16px; margin:0 0 14px; }
.om-panel p { line-height:1.6; margin:10px 0; }
.om-panel button { margin:4px 6px 4px 0; }
.om-timeline p { border-left:2px solid #cad9cd; padding:3px 0 9px 12px; margin:0; font-size:13px; color:#526257; }
.refund-entry { margin-top:15px; background:#f6f8f6; padding:14px; border-radius:8px; }
.refund-entry label { display:grid; gap:5px; margin-bottom:10px; }
.sales-overview { margin-bottom:20px; padding:clamp(16px,2vw,28px); }
.sales-overview h2 { margin:0 0 5px; font-size:22px; }.sales-overview small { color:#67726a; font-size:12px; }
.sales-kpis { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:14px; margin:24px 0; }
.sales-kpis span { display:block; font-size:13px; color:#526057; }
.sales-kpis strong { display:block; margin-top:7px; font-size:clamp(19px,2vw,33px); font-variant-numeric:tabular-nums; }
.sales-analysis { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); gap:32px; border-block:1px solid #e5e9e6; padding:20px 0; }
.sales-legend { font-size:12px; color:#247558; }.sales-legend span { color:#846c9e; margin-left:10px; }
.sales-plot { display:flex; gap:8px; }.sales-plot small { font-size:10px; }
.sales-bars { flex:1; height:100px; display:flex; align-items:end; gap:2px; border-block:1px solid #dce4de; background:linear-gradient(to top,transparent 49%,#eaecea 50%,transparent 51%); }
.sales-bars > div { flex:1; height:100%; display:flex; align-items:end; gap:1px; }.sales-bars i { flex:1; background:#328469; }.sales-bars i+i { background:#a08bb6; }
.sales-axis { display:flex; justify-content:space-between; color:#68736b; font-size:11px; margin-top:4px; }
.sales-analysis ul { padding:0; list-style:none; margin:0; }.sales-analysis li { display:flex; justify-content:space-between; align-items:center; gap:10px; padding:8px 0; font-size:13px; }.sales-analysis li small { display:block; }
.sales-overview footer { margin-top:14px; }.sales-overview footer button { white-space:nowrap; }
@media(max-width:1000px) { .om-table th,.om-table td { padding:10px 8px; } .om-detail {grid-template-columns:minmax(0,1fr) minmax(0,.9fr);} }
@media(max-width:840px) {
  .om-detail,.sales-analysis {grid-template-columns:1fr;} .sales-kpis {grid-template-columns:repeat(2,minmax(0,1fr));}
  .om-table,.om-table tbody {display:block;} .om-table thead {display:none;}
  .om-table tr {display:grid; grid-template-columns:minmax(0,1fr) auto; padding:10px 14px; gap:6px; border-top:1px solid #e4e8e4;}
  .om-table td {display:block; border:0; padding:0; white-space:normal;}
  .om-table td:nth-child(2) {grid-column:1/-1;grid-row:2;}
  .om-table td:nth-child(5) {grid-row:1;grid-column:2;}
  .om-table td:nth-child(6) {display:none;}
  .om-table td:nth-child(6):not(:empty) {display:block;grid-column:1/-1;text-align:left;color:#6d686f;font-size:12px;}
  .om-table td:nth-child(6):before {content:"Refunded ";}
  .om-toolbar,.om-search {padding:12px;}.om-toolbar button,.om-panel button {min-height:40px;} .om-panel {padding:16px;}
}
`;
