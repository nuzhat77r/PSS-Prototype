import { useState } from "react";

// ─── TIER BADGE (matching HTML badge-silver/gold/platinum/titanium) ───────────
export const TIER_BADGE_STYLE = {
  Silver:   { bg:"#adb5bd", color:"#fff" },
  Gold:     { bg:"#ffc107", color:"#343a40" },
  Platinum: { bg:"#007bff", color:"#fff" },
  Titanium: { bg:"#495057", color:"#fff" },
  Blue:     { bg:"#cfe2ff", color:"#084298" },
};

export const TierBadge = ({ tier }) => {
  const s = TIER_BADGE_STYLE[tier] || { bg:"#e9ecef", color:"#343a40" };
  return (
    <span style={{
      display:"inline-block", padding:"3px 8px", borderRadius:10,
      fontSize:10, fontWeight:700, textTransform:"uppercase",
      background:s.bg, color:s.color, minWidth:58, textAlign:"center",
    }}>{tier}</span>
  );
};

// ─── MEMBER DATA ──────────────────────────────────────────────────────────────
export const MEMBERS_DATA = [
  { id:"FFP10001", first:"Adam",    last:"Jones",   dob:"1985-04-12", email:"adam.j@mail.com",    phone:"123-456-7890", idNumber:"ABC12345", tier:"Silver",   miles:12800,  lastActivity:"2025-11-20", lastAdminActionDate:"2025-12-08", lastAdmin:"ADM001", status:"Active" },
  { id:"FFP10002", first:"Beth",    last:"Smith",   dob:"1992-11-20", email:"b.smith@corp.com",   phone:"987-654-3210", idNumber:"DEF67890", tier:"Platinum", miles:56780,  lastActivity:"2025-12-01", lastAdminActionDate:"2025-11-25", lastAdmin:"ADM005", status:"Active" },
  { id:"FFP10003", first:"Chris",   last:"Evans",   dob:"1978-01-05", email:"cevans@live.com",    phone:"555-123-4567", idNumber:"GHI11223", tier:"Gold",     miles:32900,  lastActivity:"2025-10-15", lastAdminActionDate:"2025-10-15", lastAdmin:"ADM010", status:"Active" },
  { id:"FFP10004", first:"Diana",   last:"King",    dob:"1999-07-28", email:"diana.k@test.com",   phone:"444-999-0000", idNumber:"JKL44556", tier:"Titanium", miles:98120,  lastActivity:"2025-12-05", lastAdminActionDate:"2025-12-05", lastAdmin:"ADM001", status:"Active" },
  { id:"FFP10005", first:"Ethan",   last:"Morris",  dob:"1965-03-03", email:"e.morris@co.uk",     phone:"333-222-1111", idNumber:"MNO77889", tier:"Gold",     miles:41200,  lastActivity:"2025-09-01", lastAdminActionDate:"2025-10-10", lastAdmin:"ADM002", status:"Active" },
  { id:"FFP10006", first:"Fiona",   last:"Nelson",  dob:"1988-10-10", email:"fiona.n@web.de",     phone:"111-000-9999", idNumber:"PQR00112", tier:"Silver",   miles:1500,   lastActivity:"2025-12-10", lastAdminActionDate:"2025-08-01", lastAdmin:"ADM003", status:"Active" },
  { id:"FFP10007", first:"George",  last:"Olsen",   dob:"1975-02-14", email:"golsen@outlook.com", phone:"222-333-4444", idNumber:"STU33445", tier:"Platinum", miles:75000,  lastActivity:"2025-11-10", lastAdminActionDate:"2025-11-10", lastAdmin:"ADM005", status:"Active" },
  { id:"FFP10008", first:"Hannah",  last:"Parker",  dob:"1995-06-30", email:"hannah.p@test.org",  phone:"777-888-9999", idNumber:"VWX66778", tier:"Silver",   miles:9900,   lastActivity:"2025-12-08", lastAdminActionDate:"2025-09-20", lastAdmin:"ADM010", status:"Active" },
  { id:"FFP10009", first:"Igor",    last:"Quinn",   dob:"1980-12-01", email:"iquinn@mail.net",    phone:"000-111-2222", idNumber:"YZA99001", tier:"Titanium", miles:120000, lastActivity:"2025-10-01", lastAdminActionDate:"2025-11-01", lastAdmin:"ADM004", status:"Active" },
  { id:"FFP10010", first:"Jasmine", last:"Reed",    dob:"2000-08-18", email:"jreed@mail.co",      phone:"888-777-6666", idNumber:"BCD22334", tier:"Silver",   miles:5000,   lastActivity:"2025-11-05", lastAdminActionDate:"2025-12-01", lastAdmin:"ADM001", status:"Inactive" },
  { id:"FFP10011", first:"Kyle",    last:"Scott",   dob:"1970-05-25", email:"k.scott@pro.net",    phone:"999-888-7777", idNumber:"EFG55667", tier:"Platinum", miles:60000,  lastActivity:"2025-09-20", lastAdminActionDate:"2025-09-20", lastAdmin:"ADM005", status:"Active" },
  { id:"FFP10012", first:"Laura",   last:"Taylor",  dob:"1990-04-01", email:"ltaylor@work.com",   phone:"666-555-4444", idNumber:"HIJ88990", tier:"Gold",     miles:25000,  lastActivity:"2025-10-25", lastAdminActionDate:"2025-10-25", lastAdmin:"ADM002", status:"Active" },
];

// ─── TRANSACTION HISTORY GENERATOR (matching HTML exactly) ───────────────────
export const generateMemberHistory = (id) => {
  const idNumber = parseInt(id.slice(3)) || 10000;
  const seed = idNumber % 10 || 10;

  const earnHistory = [
    { date:`2025-12-${String(14-(seed%3)).padStart(2,"0")}`, time:"18:00", type:"Flight Earning",    miles:5400+seed*10, flight:`UB${200+seed}`, route:"LHR-JFK",      class:"Business", ticket:"TKT08115A",      pnr:"UBR1004" },
    { date:"2025-12-05",                                      time:"10:00", type:"Credit Adjustment", miles:1500,         flight:`UB${200+seed}`, route:"Manual Credit – Missing Flight Miles Claim", class:"N/A", ticket:"TKT08115A", pnr:"UBR1004" },
    { date:`2025-11-${String(29-(seed%2)).padStart(2,"0")}`, time:"14:30", type:"Partner Bonus",     miles:800+seed*50,  flight:"N/A",           route:"Bank Credit Card", class:"N/A", ticket:"N/A",          pnr:`PNR882${seed}` },
    { date:`2025-11-${String(20-(seed%4)).padStart(2,"0")}`, time:"12:00", type:"Flight Earning",    miles:2000+seed*50, flight:`UB${500+seed}`, route:"DAC-DEL",       class:"Economy", ticket:`TKT08115${seed}`, pnr:`UBR${500+seed}` },
  ];

  const spendHistory = [
    { date:"2025-11-29", time:"14:30", type:"Redemption", miles:10200+seed*50, item:"Redeemed Flight Ticket", ref:"RDM102984",    pnr:"UBR3004", ticketNumber:"TKT9004" },
    { date:"2025-08-05", time:"09:00", type:"Redemption", miles:5000,          item:"Lounge Access Voucher",  ref:`RDM0950${seed}`, pnr:"N/A",  ticketNumber:"N/A" },
  ];

  const adminHistory = [
    { date:"2025-10-02", time:"11:20", miles:3500+seed*20, reason:"Service Recovery Credit (Delayed Flight)", flight:`UB${400+seed}`, ticket:`TKT09200${seed}`, pnr:`UBR${5000+seed}`, adminId:`ADM00${4+seed}`, adminName:"Admin Alpha" },
    { date:"2025-07-15", time:"16:00", miles:-1000,         reason:"Miles Expiry Debit",                       flight:"N/A",           ticket:"N/A",              pnr:"N/A",             adminId:`ADM00${1+seed}`, adminName:"Admin Beta" },
  ];

  return { earnHistory, spendHistory, adminHistory };
};

/** Where member history comes from; the admin store replaces the sample generator with the real ledger. */
let historySource = id => generateMemberHistory(id);
export const setHistorySource = fn => { historySource = fn; };

export const calculateHistoryMetrics = (member, historyData) => {
  const currentBalance = member.miles;
  const earnedFP = historyData.earnHistory.reduce((s,i) => s+i.miles, 0);
  const earnedAdmin = historyData.adminHistory.filter(a=>a.miles>0).reduce((s,i) => s+i.miles, 0);
  const totalEarned = earnedFP + earnedAdmin;
  const spentRedemptions = historyData.spendHistory.reduce((s,i) => s+i.miles, 0);
  const spentAdmin = historyData.adminHistory.filter(a=>a.miles<0).reduce((s,i) => s-i.miles, 0);
  const totalSpent = spentRedemptions + spentAdmin;
  return { currentBalance, totalEarned, totalSpent };
};

export const buildUnifiedHistory = (data) => {
  const unified = [];
  data.earnHistory.forEach(item => unified.push({
    dateTime: new Date(`${item.date}T${item.time}`),
    date:item.date, time:item.time, category:"Miles Earning",
    transactionType: item.type.includes("Flight") ? "Flight Activity" : "Partner Earning",
    milesChange: item.miles,
    details:`Source: ${item.route} / Flight Activity. Flight: ${item.flight}, Class: ${item.class}, Ticket: ${item.ticket}, PNR: ${item.pnr}`,
  }));
  data.spendHistory.forEach(item => unified.push({
    dateTime: new Date(`${item.date}T${item.time}`),
    date:item.date, time:item.time, category:"Spending", transactionType:"Redemption",
    milesChange: -item.miles,
    details:`Item: ${item.item}. Ref/PNR: ${item.ref}${item.pnr?" / "+item.pnr:""}, Buying Ticket No: ${item.ticketNumber}`,
  }));
  data.adminHistory.forEach(item => unified.push({
    dateTime: new Date(`${item.date}T${item.time}`),
    date:item.date, time:item.time, category:"Admin Adjustment",
    transactionType: item.miles >= 0 ? "Credit" : "Debit",
    milesChange: item.miles,
    details:`Reason: ${item.reason}. Admin: ${item.adminName} (${item.adminId})${item.flight?", Flight: "+item.flight:""}${item.ticket?", Ticket: "+item.ticket:""}${item.pnr?", PNR: "+item.pnr:""}`,
  }));
  unified.sort((a,b) => b.dateTime - a.dateTime);
  return unified;
};

const downloadCSV = (content, filename) => {
  const blob = new Blob([content], { type:"text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
};

// ─── TRANSACTION HISTORY MODAL ────────────────────────────────────────────────
export const TransactionHistoryModal = ({ open, onClose, member }) => {
  if (!open || !member) return null;
  const historyData = historySource(member.id);
  const metrics = calculateHistoryMetrics(member, historyData);
  const unified = buildUnifiedHistory(historyData);

  const handleDownload = () => {
    const h = historySource(member.id);
    let csv = `FFP Member History Report for ${member.id} - ${member.first} ${member.last}\n`;
    csv += `Generated On,${new Date().toISOString()}\n\n`;
    csv += '"--- MILES EARNING HISTORY ---"\n';
    csv += "Date,Time,Type,Flight No.,Route / Partner,Ticket Number,PNR Number,Class,Miles Earned\n";
    h.earnHistory.forEach(i => { csv+=`${i.date},${i.time},${i.type},${i.flight},"${i.route}",${i.ticket},${i.pnr},${i.class},+${i.miles}\n`; });
    csv += "\n";
    csv += '"--- MILES SPENDING HISTORY ---"\n';
    csv += "Date,Time,Type,Item/Description,Redemption Ref,PNR,Buying Ticket Number,Miles Spent\n";
    h.spendHistory.forEach(i => { csv+=`${i.date},${i.time},${i.type},"${i.item}",${i.ref},${i.pnr},${i.ticketNumber},-${i.miles}\n`; });
    csv += "\n";
    csv += '"--- ADMIN MILES ADJUSTMENTS ---"\n';
    csv += "Date,Time,Adjustment (Miles),Flight No.,Ticket No.,PNR No.,Reason,Admin ID,Admin Name\n";
    h.adminHistory.forEach(i => { const s=i.miles>=0?"+":""; csv+=`${i.date},${i.time},${s}${i.miles},${i.flight},${i.ticket},${i.pnr},"${i.reason}",${i.adminId},"${i.adminName}"\n`; });
    downloadCSV(csv, `${member.id}_Transaction_History_Log.csv`);
  };

  return (
    <div onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}
      style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.6)", zIndex:1000,
        overflowY:"auto", padding:"20px", fontFamily:"'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" }}>
      <div style={{ background:"#fff", margin:"5% auto", padding:30, borderRadius:10,
        width:"90%", maxWidth:1200, boxShadow:"0 10px 30px rgba(0,0,0,0.3)", position:"relative" }}>

        {/* Header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
          borderBottom:"2px solid #e9ecef", paddingBottom:15, marginBottom:20 }}>
          <h2 style={{ color:"var(--primary)", fontSize:20, margin:0 }}>
            Transaction History for <span style={{ color:"#007bff" }}>{member.id}</span>
            <span style={{ fontSize:14, fontWeight:400, color:"#6c757d", marginLeft:8 }}>
              — {member.first} {member.last}
            </span>
          </h2>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <button onClick={handleDownload}
              style={{ padding:"6px 12px", background:"#28a745", color:"#fff", border:"none",
                borderRadius:4, fontWeight:600, fontSize:13, cursor:"pointer",
                display:"flex", alignItems:"center", gap:5, fontFamily:"inherit" }}
              onMouseEnter={e=>e.target.style.background="#218838"}
              onMouseLeave={e=>e.target.style.background="#28a745"}>
              📄 Download History
            </button>
            <button onClick={onClose}
              style={{ color:"#aaa", fontSize:28, fontWeight:"bold", cursor:"pointer",
                border:"none", background:"transparent", lineHeight:1 }}
              onMouseEnter={e=>e.target.style.color="#dc3545"}
              onMouseLeave={e=>e.target.style.color="#aaa"}>×</button>
          </div>
        </div>

        {/* Summary Cards */}
        <div style={{ display:"flex", justifyContent:"space-around", gap:20, marginBottom:24,
          padding:15, background:"#f8f9fa", borderRadius:8, border:"1px solid #e9ecef" }}>
          {[
            { title:"Current Balance",               value:metrics.currentBalance.toLocaleString(),    borderColor:"#007bff", valueColor:"#007bff" },
            { title:"Total Earned (All Time)",        value:"+"+metrics.totalEarned.toLocaleString(),  borderColor:"#28a745", valueColor:"#28a745" },
            { title:"Total Spent/Redeemed (All Time)",value:"-"+metrics.totalSpent.toLocaleString(),   borderColor:"#dc3545", valueColor:"#dc3545" },
          ].map(sc=>(
            <div key={sc.title} style={{ background:"#fff", padding:"15px 20px", borderRadius:6,
              boxShadow:"0 2px 5px rgba(0,0,0,0.05)", flex:1, textAlign:"center",
              borderLeft:`5px solid ${sc.borderColor}`, minWidth:220 }}>
              <div style={{ fontSize:12, color:"#6c757d", marginBottom:5, fontWeight:600, textTransform:"uppercase" }}>{sc.title}</div>
              <div style={{ fontSize:24, fontWeight:700, color:sc.valueColor, lineHeight:1.2 }}>{sc.value}</div>
            </div>
          ))}
        </div>

        {/* Unified History Table */}
        <div style={{ fontSize:15, color:"#007bff", fontWeight:600, marginTop:22, marginBottom:10,
          paddingBottom:8, borderBottom:"1px solid #ced4da" }}>
          📋 Unified Transaction & Admin History
        </div>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", minWidth:700, borderCollapse:"collapse", marginBottom:20 }}>
            <thead>
              <tr>
                {["Date","Time","Category","Transaction Type","Miles Change","Description / Details"].map(h=>(
                  <th key={h} style={{ padding:"10px 15px", textAlign:h==="Miles Change"?"right":"left",
                    fontSize:13, background:"#f0f8ff", color:"#343a40", fontWeight:700,
                    border:"1px solid #e9ecef" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {unified.length > 0 ? unified.map((item,i)=>(
                <tr key={i}>
                  <td style={{ padding:"10px 15px", fontSize:13, border:"1px solid #e9ecef", background:"#fff" }}>{item.date}</td>
                  <td style={{ padding:"10px 15px", fontSize:13, border:"1px solid #e9ecef", background:"#fff" }}>{item.time}</td>
                  <td style={{ padding:"10px 15px", fontSize:13, border:"1px solid #e9ecef", background:"#fff" }}>{item.category}</td>
                  <td style={{ padding:"10px 15px", fontSize:13, border:"1px solid #e9ecef", background:"#fff" }}>{item.transactionType}</td>
                  <td style={{ padding:"10px 15px", fontSize:13, border:"1px solid #e9ecef", background:"#fff",
                    textAlign:"right", fontWeight:600,
                    color:item.milesChange>=0?"#28a745":"#dc3545" }}>
                    {item.milesChange>=0?"+":""}{item.milesChange.toLocaleString()}
                  </td>
                  <td style={{ padding:"10px 15px", fontSize:12, border:"1px solid #e9ecef", background:"#fff",
                    color:"#495057", whiteSpace:"normal", maxWidth:420 }}>{item.details}</td>
                </tr>
              )) : (
                <tr><td colSpan={6} style={{ padding:"30px", textAlign:"center", color:"#6c757d" }}>
                  No transaction or adjustment history found.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop:20, textAlign:"right" }}>
          <button onClick={onClose}
            style={{ padding:"8px 15px", background:"#f1f1f1", color:"#495057", border:"1px solid #ced4da",
              borderRadius:4, fontWeight:600, fontSize:13, cursor:"pointer", fontFamily:"inherit" }}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── USE MILES / REDEEM MODAL ─────────────────────────────────────────────────
// Each option offers the active awards of its categories (Award Management), or a service for its own number of
// miles when the catalogue has none. The FFP API debits the miles and answers a voucher reference.
let redeemSource = { awards: () => [], redeem: async () => undefined };
export const setRedeemSource = src => { redeemSource = src; };
const REDEEM_OPTIONS = [
  { cats:["Flight","Upgrade"], miles:15000, title:"Flight Ticket",                     icon:"✈️",  desc:"Issue a full or partial award ticket using the member's Skystar Miles.",  btnLabel:"Issue Flight Ticket" },
  { cats:["Car"], miles:8000, title:"Cartup Voucher with Skystar Miles",  icon:"🚗",  desc:"Provide a partner car rental voucher for ground transport service.",       btnLabel:"Issue Voucher" },
  { cats:["Food"], miles:2000, title:"Foodie Voucher with Skystar Miles",  icon:"🍽️",  desc:"Offer a partner dining or airport restaurant voucher to the member.",      btnLabel:"Issue Voucher" },
  { cats:["Mobility"], miles:1000, title:"Wheelchair with Miles",              icon:"♿",  desc:"Book/pre-request necessary mobility assistance for the upcoming flight.",  btnLabel:"Issue Service" },
  { cats:["Meal"], miles:1500, title:"Meal with Miles",                    icon:"🥗",  desc:"Allow the member to select and redeem a premium in-flight meal.",         btnLabel:"Issue Meal" },
  { cats:["Gift","Service","Baggage","Lounge"], miles:2500, title:"Surprise Gift at Flight with Miles", icon:"🎁",  desc:"Arrange for a special gift or amenity to be delivered on their flight.",  btnLabel:"Arrange Gift" },
];

export const UseMilesModal = ({ open, onClose, member, onAction }) => {
  const [confirmed, setConfirmed] = useState(null);
  const [pick, setPick] = useState(null);
  const [awardId, setAwardId] = useState("");
  const [miles, setMiles] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open || !member) return null;

  const eligible = a => (a.eligibleTiers || []).includes(member.tier);
  const awards = pick ? redeemSource.awards().filter(a => a.status === "Active" && pick.cats.includes(a.category)) : [];
  const choose = opt => {
    setPick(opt); setMiles(String(opt.miles));
    const first = redeemSource.awards().find(a => a.status === "Active" && opt.cats.includes(a.category) && eligible(a));
    setAwardId(first ? first.id : "");
  };
  const cost = awardId ? (awards.find(a => a.id === awardId)?.miles || 0) : (+miles || 0);
  const blocked = busy || cost <= 0 || cost > member.miles || (awards.length > 0 && !awardId);
  const confirm = async () => {
    setBusy(true);
    const r = await redeemSource.redeem(member.id, awardId ? { item: pick.title, awardId } : { item: pick.title, miles: +miles });
    setBusy(false);
    if (!r) return;  // refused: the API's reason is shown as a message
    setConfirmed({ ...r, item: awardId ? awards.find(a => a.id === awardId)?.name : pick.title });
    if (onAction) onAction(pick.title, r);
    setTimeout(() => { setConfirmed(null); setPick(null); onClose(); }, 2400);
  };
  const close = () => { setPick(null); setConfirmed(null); onClose(); };

  return (
    <div onClick={e=>{ if(e.target===e.currentTarget) close(); }}
      style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.6)", zIndex:1000,
        overflowY:"auto", padding:"20px", fontFamily:"'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" }}>
      <div style={{ background:"#fff", margin:"5% auto", padding:30, borderRadius:10,
        width:"90%", maxWidth:1000, boxShadow:"0 10px 30px rgba(0,0,0,0.3)" }}>

        {/* Header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
          borderBottom:"2px solid #e9ecef", paddingBottom:15, marginBottom:20 }}>
          <h2 style={{ color:"var(--primary)", fontSize:20, margin:0 }}>
            🎁 Redeem Miles for <span style={{ color:"#007bff" }}>{member.id}</span>
            <span style={{ fontSize:13, color:"#6c757d", fontWeight:500, marginLeft:12 }}>{member.tier} · balance {Number(member.miles).toLocaleString()} miles</span>
          </h2>
          <button onClick={close}
            style={{ color:"#aaa", fontSize:28, fontWeight:"bold", cursor:"pointer",
              border:"none", background:"transparent", lineHeight:1 }}
            onMouseEnter={e=>e.target.style.color="#dc3545"}
            onMouseLeave={e=>e.target.style.color="#aaa"}>×</button>
        </div>

        <div style={{ fontSize:14, color:"#6c757d", marginBottom:20, textAlign:"center" }}>
          Select an option below to initiate a miles redemption or service request for this member.
        </div>

        {confirmed && (
          <div style={{ padding:"12px 16px", background:"#d4edda", border:"1px solid #c3e6cb",
            borderRadius:6, marginBottom:20, textAlign:"center", fontSize:14, color:"#155724", fontWeight:600 }}>
            ✅ <strong>{confirmed.item}</strong> issued: {confirmed.miles.toLocaleString()} miles debited · voucher <strong>{confirmed.ref}</strong> · new balance {confirmed.balance.toLocaleString()} miles
          </div>
        )}

        {pick && !confirmed && (
          <div style={{ border:"1px solid #dee2e6", borderRadius:8, padding:20, marginBottom:8 }}>
            <div style={{ fontSize:15, fontWeight:700, color:"#343a40", marginBottom:12 }}>{pick.icon} {pick.title}</div>
            {awards.length > 0 ? (
              <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:14 }}>
                {awards.map(a => (
                  <label key={a.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 12px", border:"1px solid #e9ecef", borderRadius:6,
                    cursor: eligible(a) ? "pointer" : "not-allowed", opacity: eligible(a) ? 1 : 0.55, background: awardId === a.id ? "#e7f1ff" : "#fff" }}>
                    <input type="radio" name="award" checked={awardId === a.id} disabled={!eligible(a)} onChange={() => setAwardId(a.id)} />
                    <span style={{ flex:1, fontSize:13 }}>{a.name} <span style={{ color:"#6c757d" }}>· {a.id}</span></span>
                    <span style={{ fontSize:13, fontWeight:700 }}>{a.miles.toLocaleString()} miles</span>
                    {!eligible(a) && <span style={{ fontSize:11, color:"#dc3545" }}>{(a.eligibleTiers || [])[0]}+ only</span>}
                  </label>
                ))}
              </div>
            ) : (
              <label style={{ display:"block", fontSize:13, color:"#495057", marginBottom:14 }}>Miles for this service
                <input type="number" min="1" value={miles} onChange={e => setMiles(e.target.value)}
                  style={{ display:"block", marginTop:6, padding:"7px 10px", border:"1px solid #ced4da", borderRadius:5, width:160, fontSize:13 }} />
              </label>
            )}
            <div style={{ fontSize:13, color: cost > member.miles ? "#dc3545" : "#495057", marginBottom:14 }}>
              Cost <strong>{cost.toLocaleString()}</strong> miles · balance after <strong>{(member.miles - cost).toLocaleString()}</strong> miles
              {cost > member.miles && " — not enough miles"}
            </div>
            <div style={{ display:"flex", gap:10 }}>
              <button onClick={confirm} disabled={blocked}
                style={{ background:"#007bff", color:"#fff", padding:"8px 18px", border:"none", borderRadius:5, fontWeight:600, fontSize:13, cursor:"pointer", opacity: blocked ? 0.5 : 1 }}>
                {busy ? "Issuing…" : `Confirm and debit ${cost.toLocaleString()} miles`}
              </button>
              <button onClick={() => setPick(null)} style={{ padding:"8px 15px", background:"#f1f1f1", color:"#495057", border:"1px solid #ced4da", borderRadius:5, fontWeight:600, fontSize:13, cursor:"pointer" }}>Back</button>
            </div>
          </div>
        )}

        {/* Redemption Cards */}
        {!pick && !confirmed && <div style={{ display:"flex", flexWrap:"wrap", gap:20, justifyContent:"center", padding:"10px 0" }}>
          {REDEEM_OPTIONS.map(opt=>(
            <div key={opt.title}
              style={{ background:"#fff", border:"1px solid #e9ecef", borderRadius:10, width:250,
                minHeight:250, textAlign:"center", padding:20, cursor:"pointer",
                display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"space-between",
                borderTop:"5px solid var(--border-strong)", boxShadow:"0 4px 12px rgba(0,0,0,0.05)",
                transition:"transform 0.2s, box-shadow 0.2s" }}
              onMouseEnter={e=>{ e.currentTarget.style.transform="translateY(-5px)"; e.currentTarget.style.boxShadow="0 8px 20px rgba(179,230,255,0.7)"; e.currentTarget.style.borderColor="#007bff"; }}
              onMouseLeave={e=>{ e.currentTarget.style.transform="none"; e.currentTarget.style.boxShadow="0 4px 12px rgba(0,0,0,0.05)"; e.currentTarget.style.borderColor="#e9ecef"; }}>

              {/* Image placeholder area */}
              <div style={{ width:"100%", height:90, borderRadius:5, background:"#e0f8ff",
                border:"2px dashed var(--border-strong)", display:"flex", alignItems:"center",
                justifyContent:"center", marginBottom:12, fontSize:36 }}>
                {opt.icon}
              </div>

              <div style={{ fontSize:14, fontWeight:700, color:"#343a40", marginBottom:6 }}>{opt.title}</div>
              <div style={{ fontSize:12, color:"#6c757d", flex:1, display:"flex", alignItems:"center",
                justifyContent:"center", marginBottom:12, lineHeight:1.5 }}>{opt.desc}</div>
              <button onClick={()=>choose(opt)}
                style={{ background:"#007bff", color:"#fff", padding:"8px 15px", border:"none",
                  borderRadius:5, fontWeight:600, fontSize:13, width:"100%", cursor:"pointer",
                  transition:"background-color 0.2s", fontFamily:"inherit" }}
                onMouseEnter={e=>e.target.style.background="#0056b3"}
                onMouseLeave={e=>e.target.style.background="#007bff"}>
                {opt.btnLabel}
              </button>
            </div>
          ))}
        </div>}

        <div style={{ marginTop:24, textAlign:"right" }}>
          <button onClick={close}
            style={{ padding:"8px 15px", background:"#f1f1f1", color:"#495057", border:"1px solid #ced4da",
              borderRadius:4, fontWeight:600, fontSize:13, cursor:"pointer", fontFamily:"inherit" }}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── PAGINATION ───────────────────────────────────────────────────────────────
const Pagination = ({ page, total, perPage, onChange }) => {
  const totalPages = Math.ceil(total / perPage);
  if (totalPages === 0) return null;

  let startPg = Math.max(1, page-2), endPg = Math.min(totalPages, page+2);
  if (page<=3) endPg = Math.min(5, totalPages);
  if (page>totalPages-3) startPg = Math.max(1, totalPages-4);
  const pageNums = [];
  for (let i=startPg; i<=endPg; i++) pageNums.push(i);

  const btnS = (active, disabled) => ({
    padding:"5px 10px", border:"1px solid #ced4da", borderRadius:4, fontSize:12,
    fontWeight:600, background:active?"#007bff":"#fff", color:active?"#fff":"#495057",
    cursor:disabled?"not-allowed":"pointer", opacity:disabled?0.6:1, fontFamily:"inherit",
  });

  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
      marginTop:15, paddingTop:10, borderTop:"1px solid #e9ecef" }}>
      <div style={{ fontSize:12, color:"#6c757d" }}>
        Showing {(page-1)*perPage+1}–{Math.min(page*perPage,total)} of {total} results
      </div>
      <div style={{ display:"flex", gap:4, alignItems:"center" }}>
        <button style={btnS(false, page===1)} disabled={page===1} onClick={()=>onChange(page-1)}>« Prev</button>
        {startPg>1 && <>
          <button style={btnS(page===1,false)} onClick={()=>onChange(1)}>1</button>
          <span style={{ padding:"5px 2px", fontSize:12 }}>...</span>
        </>}
        {pageNums.map(n=>(
          <button key={n} style={btnS(n===page, n===page)} onClick={()=>onChange(n)}>{n}</button>
        ))}
        {endPg<totalPages && <>
          <span style={{ padding:"5px 2px", fontSize:12 }}>...</span>
          <button style={btnS(page===totalPages,false)} onClick={()=>onChange(totalPages)}>{totalPages}</button>
        </>}
        <button style={btnS(false, page===totalPages||total===0)} disabled={page===totalPages||total===0} onClick={()=>onChange(page+1)}>Next »</button>
      </div>
    </div>
  );
};

// ─── TOAST ────────────────────────────────────────────────────────────────────
const Toast = ({ msg, type="success" }) => {
  if (!msg) return null;
  const bg = type==="success"?"#28a745":type==="warning"?"#ffc107":"#dc3545";
  const cl = type==="warning"?"#343a40":"#fff";
  return (
    <div style={{ position:"fixed", bottom:24, right:24, zIndex:2000, background:bg, color:cl,
      padding:"12px 18px", borderRadius:8, fontSize:13, fontWeight:600,
      boxShadow:"0 4px 16px rgba(0,0,0,0.2)", display:"flex", alignItems:"center", gap:8 }}>
      {type==="success"?"✅":type==="warning"?"⚠️":"❌"} {msg}
    </div>
  );
};

// ─── MAIN: FFP MEMBER SEARCH PAGE ────────────────────────────────────────────
export default function MemberSearch({ setPage, setSelectedMember }) {
  const [f, setF]           = useState({ id:"", last:"", email:"", tier:"" });
  const [results, setRes]   = useState(MEMBERS_DATA);
  const [page, setPageNum]  = useState(1);
  const [histModal, setHistModal]   = useState(null);
  const [redeemModal, setRedeemModal] = useState(null);
  const [toast, setToast]   = useState(null);
  const [validErr, setValidErr] = useState(false);
  const PER_PAGE = 10;

  const showToast = (msg, type="success") => { setToast({msg,type}); setTimeout(()=>setToast(null),3000); };

  const TIERS = ["Silver","Gold","Platinum","Titanium"];

  const applyFilter = (filters) => {
    const r = MEMBERS_DATA.filter(m=>
      m.id.toLowerCase().includes(filters.id.toLowerCase()) &&
      m.last.toLowerCase().includes(filters.last.toLowerCase()) &&
      m.email.toLowerCase().includes(filters.email.toLowerCase()) &&
      (!filters.tier || m.tier===filters.tier)
    );
    setRes(r); setPageNum(1);
  };

  const updateField = (key, val) => {
    const next = {...f, [key]: val};
    setF(next);
    setValidErr(false);
    applyFilter(next);
  };

  const performSearch = () => {
    setValidErr(false);
    applyFilter(f);
  };

  const clearSearch = () => {
    const empty = {id:"",last:"",email:"",tier:""};
    setF(empty); setValidErr(false);
    setRes(MEMBERS_DATA); setPageNum(1);
  };

  const exportCSV = () => {
    let csv = "ID,Name,Email,Tier,Miles,Last Activity (User),Last Admin Action Date,Last Admin ID\n";
    results.forEach(m=>{
      csv += `"${m.id}","${m.first} ${m.last}","${m.email}","${m.tier}",${m.miles},"${m.lastActivity}","${m.lastAdminActionDate}","${m.lastAdmin}"\n`;
    });
    downloadCSV(csv, "FFP_Member_Search_Results.csv");
    showToast(`Exported ${results.length} records to CSV`);
  };

  const paged = results.slice((page-1)*PER_PAGE, page*PER_PAGE);

  /* ── shared input style ── */
  const inputStyle = {
    width:"100%", padding:"9px 12px", border:"1px solid #ced4da", borderRadius:6,
    boxSizing:"border-box", fontSize:13, fontFamily:"inherit",
    background:"#fff", color:"#343a40", outline:"none",
    transition:"border-color 0.15s, box-shadow 0.15s",
  };

  return (
    <div style={{ fontFamily:"'Segoe UI', Tahoma, Geneva, Verdana, sans-serif" }}>
      {toast && <Toast msg={toast.msg} type={toast.type} />}

      {/* ── Page title bar ── */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
        marginBottom:20, borderBottom:"1px solid #e9ecef", paddingBottom:14 }}>
        <h2 style={{ color:"var(--primary)", fontSize:22, margin:0, fontWeight:700 }}>FFP Member Search</h2>
        <span style={{ padding:"5px 12px", borderRadius:20, fontSize:12, fontWeight:600,
          background:"#e9f5ff", color:"#007bff", border:"1px solid #b3d9ff" }}>
          🔍 Ready to Query
        </span>
      </div>

      {/* ── Search Panel (vertical, above results) ── */}
      <div style={{
        background:"#fff", borderRadius:10, boxShadow:"0 2px 12px rgba(0,0,0,0.08)",
        border:"1px solid #e3eaf3", borderTop:"3px solid #007bff",
        padding:"20px 24px", marginBottom:20,
      }}>
        {/* Panel heading */}
        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16,
          paddingBottom:12, borderBottom:"1px solid #f0f4f8" }}>
          <span style={{ fontSize:15, color:"#007bff" }}>🔎</span>
          <h3 style={{ color:"var(--primary)", fontSize:15, margin:0, fontWeight:700, letterSpacing:0.2 }}>
            Search Parameters
          </h3>
          <span style={{ marginLeft:"auto", fontSize:12, color:"#6c757d", fontStyle:"italic" }}>
            Results update as you type
          </span>
        </div>

        {/* Validation error */}
        {validErr && (
          <div style={{ padding:"9px 14px", marginBottom:14, background:"#fff8e1", color:"#856404",
            border:"1px solid #ffeeba", borderRadius:6, fontSize:13, display:"flex", alignItems:"center", gap:8 }}>
            ⚠️ Please provide at least <strong>one</strong> search parameter before searching.
          </div>
        )}

        {/* Filter row */}
        <div style={{ display:"flex", gap:16, flexWrap:"wrap", alignItems:"flex-end" }}>

          {/* Member ID */}
          <div style={{ flex:"1 1 180px", minWidth:160 }}>
            <label style={{ display:"block", fontWeight:600, marginBottom:5, color:"#495057", fontSize:12, textTransform:"uppercase", letterSpacing:0.5 }}>
              Member ID
            </label>
            <input
              type="text" placeholder="e.g., FFP10001" value={f.id}
              onChange={e=>updateField('id', e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&performSearch()}
              style={inputStyle}
              onFocus={e=>{ e.target.style.borderColor="#007bff"; e.target.style.boxShadow="0 0 0 3px rgba(0,123,255,0.12)"; }}
              onBlur={e=>{ e.target.style.borderColor="#ced4da"; e.target.style.boxShadow="none"; }}
            />
          </div>

          {/* Last Name */}
          <div style={{ flex:"1 1 160px", minWidth:140 }}>
            <label style={{ display:"block", fontWeight:600, marginBottom:5, color:"#495057", fontSize:12, textTransform:"uppercase", letterSpacing:0.5 }}>
              Last Name
            </label>
            <input
              type="text" placeholder="e.g., Smith" value={f.last}
              onChange={e=>updateField('last', e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&performSearch()}
              style={inputStyle}
              onFocus={e=>{ e.target.style.borderColor="#007bff"; e.target.style.boxShadow="0 0 0 3px rgba(0,123,255,0.12)"; }}
              onBlur={e=>{ e.target.style.borderColor="#ced4da"; e.target.style.boxShadow="none"; }}
            />
          </div>

          {/* Email */}
          <div style={{ flex:"2 1 220px", minWidth:180 }}>
            <label style={{ display:"block", fontWeight:600, marginBottom:5, color:"#495057", fontSize:12, textTransform:"uppercase", letterSpacing:0.5 }}>
              Email Address
            </label>
            <input
              type="email" placeholder="e.g., john.doe@mail.com" value={f.email}
              onChange={e=>updateField('email', e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&performSearch()}
              style={inputStyle}
              onFocus={e=>{ e.target.style.borderColor="#007bff"; e.target.style.boxShadow="0 0 0 3px rgba(0,123,255,0.12)"; }}
              onBlur={e=>{ e.target.style.borderColor="#ced4da"; e.target.style.boxShadow="none"; }}
            />
          </div>

          {/* Tier Status */}
          <div style={{ flex:"1 1 150px", minWidth:130 }}>
            <label style={{ display:"block", fontWeight:600, marginBottom:5, color:"#495057", fontSize:12, textTransform:"uppercase", letterSpacing:0.5 }}>
              Tier Status
            </label>
            <select
              value={f.tier} onChange={e=>updateField('tier', e.target.value)}
              style={{ ...inputStyle, cursor:"pointer" }}
              onFocus={e=>{ e.target.style.borderColor="#007bff"; e.target.style.boxShadow="0 0 0 3px rgba(0,123,255,0.12)"; }}
              onBlur={e=>{ e.target.style.borderColor="#ced4da"; e.target.style.boxShadow="none"; }}
            >
              <option value="">All Tiers</option>
              {TIERS.map(t=><option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          {/* Action buttons */}
          <div style={{ display:"flex", gap:8, flexShrink:0, paddingBottom:1 }}>
            <button onClick={clearSearch}
              style={{ padding:"9px 18px", background:"#f8f9fa", color:"#495057",
                border:"1px solid #ced4da", borderRadius:6, fontWeight:600, fontSize:13,
                cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap",
                transition:"background 0.15s" }}
              onMouseEnter={e=>{ e.currentTarget.style.background="#e9ecef"; e.currentTarget.style.borderColor="#adb5bd"; }}
              onMouseLeave={e=>{ e.currentTarget.style.background="#f8f9fa"; e.currentTarget.style.borderColor="#ced4da"; }}>
              🧹 Clear
            </button>
            <button onClick={performSearch}
              style={{ padding:"9px 22px", background:"#007bff", color:"#fff",
                border:"none", borderRadius:6, fontWeight:700, fontSize:13,
                cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap",
                boxShadow:"0 2px 6px rgba(0,123,255,0.3)", transition:"background 0.15s, box-shadow 0.15s" }}
              onMouseEnter={e=>{ e.currentTarget.style.background="#0056b3"; e.currentTarget.style.boxShadow="0 4px 10px rgba(0,86,179,0.35)"; }}
              onMouseLeave={e=>{ e.currentTarget.style.background="#007bff"; e.currentTarget.style.boxShadow="0 2px 6px rgba(0,123,255,0.3)"; }}>
              🔍 Search
            </button>
          </div>
        </div>
      </div>

      {/* ── Results Section ── */}
      <div>
        {/* Results header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
          marginBottom:12, paddingBottom:8, borderBottom:"1px solid #e9ecef" }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <h3 style={{ fontSize:16, color:"#495057", margin:0, fontWeight:700 }}>
              📋 Search Results
            </h3>
            <span style={{ padding:"3px 10px", borderRadius:20, fontSize:12, fontWeight:600,
              background:"#e9f5ff", color:"#007bff" }}>
              {results.length} {results.length===1?"member":"members"}
            </span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <span style={{ fontSize:12, color:"#6c757d" }}>
              {results.length===0 ? "No results" : `Showing ${(page-1)*PER_PAGE+1}–${Math.min(page*PER_PAGE,results.length)} of ${results.length}`}
            </span>
            <button onClick={exportCSV}
              style={{ padding:"7px 14px", background:"#28a745", color:"#fff", border:"none",
                borderRadius:6, fontWeight:600, fontSize:12, cursor:"pointer",
                display:"flex", alignItems:"center", gap:5, fontFamily:"inherit",
                boxShadow:"0 1px 4px rgba(40,167,69,0.3)", transition:"background 0.15s" }}
              onMouseEnter={e=>e.currentTarget.style.background="#218838"}
              onMouseLeave={e=>e.currentTarget.style.background="#28a745"}>
              ⬇️ Export CSV
            </button>
          </div>
        </div>

        {/* Results Table */}
        <div style={{ overflowX:"auto", WebkitOverflowScrolling:"touch",
          borderRadius:8, boxShadow:"0 2px 10px rgba(0,0,0,0.06)", border:"1px solid #e9ecef" }}>
          <table style={{ width:"100%", minWidth:920, borderCollapse:"collapse" }}>
            <thead>
              <tr style={{ background:"#f0f6ff" }}>
                {[
                  {l:"ID"},
                  {l:"Name"},
                  {l:"Email"},
                  {l:"Tier"},
                  {l:"Last Activity (User)"},
                  {l:"Last Admin Action"},
                  {l:"Miles", align:"right"},
                  {l:"Actions"},
                ].map(h=>(
                  <th key={h.l} style={{ padding:"11px 15px", fontSize:12,
                    textAlign:h.align||"left", color:"var(--primary)", fontWeight:700,
                    borderBottom:"2px solid #c8dcf5", whiteSpace:"nowrap",
                    textTransform:"uppercase", letterSpacing:0.4 }}>{h.l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paged.length===0 ? (
                <tr><td colSpan={8}>
                  <div style={{ display:"flex", flexDirection:"column", alignItems:"center",
                    justifyContent:"center", height:180, color:"#6c757d", fontSize:14,
                    padding:20 }}>
                    <span style={{ fontSize:28, marginBottom:10 }}>📭</span>
                    No members found matching your search criteria.
                  </div>
                </td></tr>
              ) : paged.map((m,i)=>(
                <tr key={m.id}
                  style={{ background:i%2===1?"#f8fafd":"#fff", borderBottom:"1px solid #eef1f6", cursor:"pointer" }}
                  onMouseEnter={e=>e.currentTarget.style.background="#e8f3ff"}
                  onMouseLeave={e=>e.currentTarget.style.background=i%2===1?"#f8fafd":"#fff"}
                  onClick={()=>{ if(setSelectedMember) setSelectedMember(m); if(setPage) setPage("member-details"); }}>

                  {/* ID */}
                  <td style={{ padding:"10px 15px", fontSize:13, whiteSpace:"nowrap" }} onClick={e=>e.stopPropagation()}>
                    <a href="#" style={{ color:"#007bff", fontWeight:700, textDecoration:"none" }}
                      onClick={e=>{ e.preventDefault(); if(setSelectedMember) setSelectedMember(m); if(setPage) setPage("member-details"); }}>
                      {m.id}
                    </a>
                  </td>

                  {/* Name */}
                  <td style={{ padding:"10px 15px", fontSize:13, whiteSpace:"nowrap", fontWeight:500 }}>{m.first} {m.last}</td>

                  {/* Email */}
                  <td style={{ padding:"10px 15px", fontSize:13, color:"#495057" }}>{m.email}</td>

                  {/* Tier */}
                  <td style={{ padding:"10px 15px", fontSize:13 }}><TierBadge tier={m.tier} /></td>

                  {/* Last Activity */}
                  <td style={{ padding:"10px 15px", fontSize:13, whiteSpace:"nowrap", color:"#495057" }}>{m.lastActivity}</td>

                  {/* Last Admin Action */}
                  <td style={{ padding:"10px 15px", fontSize:13, whiteSpace:"nowrap" }}>
                    {m.lastAdminActionDate}
                    <span style={{ fontSize:11, color:"#6c757d", display:"block" }}>(By {m.lastAdmin})</span>
                  </td>

                  {/* Miles */}
                  <td style={{ padding:"10px 15px", fontSize:13, textAlign:"right", fontWeight:700, whiteSpace:"nowrap", color:"var(--primary)" }}>
                    {m.miles.toLocaleString()}
                  </td>

                  {/* Actions */}
                  <td style={{ padding:"10px 10px" }} onClick={e=>e.stopPropagation()}>
                    <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                      <button
                        onClick={()=>setHistModal(m)}
                        style={{ padding:"5px 9px", background:"#007bff", color:"#fff",
                          border:"none", borderRadius:5, cursor:"pointer",
                          fontSize:11, fontWeight:600, fontFamily:"inherit",
                          transition:"background-color 0.2s", whiteSpace:"nowrap" }}
                        onMouseEnter={e=>e.target.style.background="#0056b3"}
                        onMouseLeave={e=>e.target.style.background="#007bff"}>
                        🕐 Transaction history
                      </button>
                      <button
                        onClick={()=>setRedeemModal(m)}
                        style={{ padding:"5px 9px", background:"#6c757d", color:"#fff",
                          border:"none", borderRadius:5, cursor:"pointer",
                          fontSize:11, fontWeight:600, fontFamily:"inherit",
                          transition:"background-color 0.2s", whiteSpace:"nowrap" }}
                        onMouseEnter={e=>e.target.style.background="#5a6268"}
                        onMouseLeave={e=>e.target.style.background="#6c757d"}>
                        🎁 Use Miles
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {results.length > 0 && (
          <Pagination page={page} total={results.length} perPage={PER_PAGE} onChange={setPageNum} />
        )}
      </div>

      {/* Transaction History Modal */}
      <TransactionHistoryModal
        open={!!histModal}
        onClose={()=>setHistModal(null)}
        member={histModal}
      />

      {/* Use Miles / Redeem Modal */}
      <UseMilesModal
        open={!!redeemModal}
        onClose={()=>setRedeemModal(null)}
        member={redeemModal}
      />
    </div>
  );
}
