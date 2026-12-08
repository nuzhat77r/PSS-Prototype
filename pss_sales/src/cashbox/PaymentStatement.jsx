import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowLeft, Printer, Download, CreditCard, User, 
  MapPin, Ticket, Receipt, ArrowRight, ChevronRight,
  ExternalLink, Calendar, Clock, CheckCircle2,
  ArrowDownCircle, ArrowUpCircle, Edit2, Trash2, Check, X
} from 'lucide-react';
import Header from '../components/Header';
import { getPnrs } from '../services/api';

const PaymentStatement = ({ pnrCode, onBack, onBookingClick, onSearchClick, onCashboxClick, onViewPNR }) => {
  const [pnrData, setPnrData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingTxId, setEditingTxId] = useState(null);
  const [editValues, setEditValues] = useState({ seller: '', office: '' });
  const [txOverrides, setTxOverrides] = useState({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({
    type: 'Select',
    title: '',
    referenceNo: '',
    pointOfSale: 'DAC-07 Baridhara',
    user: 'devadmin devadmin',
    amount: '',
    currency: 'Taka'
  });
  const [additionalTransactions, setAdditionalTransactions] = useState([]);

  const sellerOptions = ['d.devadmin', 'r.islam', 'h.mehedi', 's.akter'];
  const officeOptions = ['DAC-07 Baridhara', 'DAC-17 Uttara', 'CGP-01 GEC', 'DAC-01 Banani'];
  const typeOptions = ['Select', 'ACM', 'Adjustment', 'ADM', 'Ambulift Charges for Dep. & Arr. Airport', 'AMEX', 'AMEX-Spend Voucher', 'BRAC Buy1 Get1 Free', 'Cancel operation', 'City Bank 10%', 'Defense Personnel - D10', 'Discount', 'EMI Payments', 'Excess Baggage', 'External credit card fee', 'Hotel Package', 'MCO', 'Miscellaneous', 'Prime Bank Ltd'];
  const currencyOptions = ['Taka', 'USD', 'EUR', 'GBP'];

  useEffect(() => {
    const fetchPnr = async () => {
      setLoading(true);
      const allPnrs = await getPnrs();
      const match = allPnrs.find(p => p.pnr === pnrCode);
      setPnrData(match);
      setLoading(false);
    };
    if (pnrCode) fetchPnr();
  }, [pnrCode]);

  const transactions = useMemo(() => {
    if (!pnrData) return [];
    
    const txs = [];
    const method = pnrData.method || 'Cash';
    const createdAt = pnrData.createdAt ? new Date(pnrData.createdAt) : new Date();
    const dateStr = pnrData.date || createdAt.toLocaleDateString();
    const timeStr = createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const seller = 'd.devadmin'; 
    const office = 'DAC-07 Baridhara';
    
    if (pnrData.status === 'ISSUED' || pnrData.status === 'TICKETED') {
      const totalCashIn = (Number(pnrData.totalAmount || 0) + 
                          (pnrData.emdRecords?.reduce((acc, emd) => acc + (emd.status === 'ISSUED' ? Number(emd.amount || 0) : 0), 0) || 0));

      txs.push({
        id: `main-pnr-${pnrData.pnr}`,
        date: dateStr,
        time: timeStr,
        seller,
        office,
        heading: `Cash-in transaction for PNR ${pnrData.pnr}`,
        paymentType: `Cash down\n${method}`,
        amount: totalCashIn,
        currency: 'BDT',
        type: 'in',
        isTicketSale: false
      });

      if (pnrData.fareBreakdown?.segments) {
        pnrData.fareBreakdown.segments.forEach((seg, sIdx) => {
          seg.passengers?.forEach((p, pIdx) => {
            const passengerAmount = Number(p.fare || 0) + Number(p.tax || 0);
            
            txs.push({
              id: `ticket-${pnrData.pnr}-${sIdx}-${pIdx}`,
              date: dateStr,
              time: timeStr,
              seller,
              office,
              heading: `Ticket sale [OW] ${seg.route || 'DAC>CGP'} [${p.name || (p.firstName + ' ' + p.lastName)}]`,
              category: 'Ticket payment',
              paymentType: `Cash down\n(Reference no. : ${p.ticketNumber || '779241083866' + (pIdx + 5)})`,
              soldAmount: passengerAmount,
              amount: 0, 
              currency: 'BDT',
              type: 'sale',
              isTicketSale: true
            });
          });
        });
      } else {
        const passengers = pnrData.passengers || [];
        const count = passengers.length || 1;
        const passengerAmount = (pnrData.totalAmount || 0) / count;
        
        passengers.forEach((p, pIdx) => {
          txs.push({
            id: `ticket-fallback-${pnrData.pnr}-${pIdx}`,
            date: dateStr,
            time: timeStr,
            seller,
            office,
            heading: `Ticket sale [OW] ${pnrData.route || 'DAC>CGP'} [${p.firstName} ${p.lastName}]`,
            category: 'Ticket payment',
            paymentType: `Cash down\n(Reference no. : ${p.ticketNumber || '779241083866' + (pIdx + 5)})`,
            soldAmount: passengerAmount,
            amount: 0,
            currency: 'BDT',
            type: 'sale',
            isTicketSale: true
          });
        });
      }

      if (pnrData.emdRecords) {
        pnrData.emdRecords.forEach((emd, idx) => {
          if (emd.status === 'ISSUED') {
            txs.push({
              id: `emd-sale-${emd.id}-${idx}`,
              date: emd.issuedOn || dateStr,
              time: '12:00 PM',
              seller,
              office,
              heading: `Ancillary [${emd.type || 'Service'}] sale for PNR ${pnrData.pnr}`,
              category: 'Service payment',
              paymentType: `Cash down\n${emd.paymentMethod || method}\nCode: ${emd.code}`,
              soldAmount: Number(emd.amount || 0),
              amount: 0,
              currency: 'BDT',
              type: 'sale',
              isTicketSale: true
            });
          }
        });
      }
    } else if (pnrData.status === 'REFUNDED' && pnrData.refund) {
      txs.push({
        id: `ref-${pnrData.pnr}`,
        date: pnrData.refund.refundDate || dateStr,
        time: 'N/A',
        seller: 'H.Md. Mehedi',
        office: 'DAC-17 Uttara Office',
        heading: `Refund transaction for PNR ${pnrData.pnr}`,
        paymentType: `Refund\nINVOICE`,
        amount: pnrData.refund.totalAmount || 0,
        currency: pnrData.refund.currency || 'BDT',
        type: 'out',
        isTicketSale: false
      });
    }

    return txs.map(tx => ({
      ...tx,
      seller: txOverrides[tx.id]?.seller || tx.seller,
      office: txOverrides[tx.id]?.office || tx.office
    })).concat(additionalTransactions);
  }, [pnrData, txOverrides, additionalTransactions]);

  const handleStartEdit = (tx) => {
    setEditingTxId(tx.id);
    setEditValues({ seller: tx.seller, office: tx.office });
  };

  const handleSaveEdit = (txId) => {
    setTxOverrides(prev => ({
      ...prev,
      [txId]: { seller: editValues.seller, office: editValues.office }
    }));
    setEditingTxId(null);
  };

  const handleCancelEdit = () => {
    setEditingTxId(null);
  };

  const handleAddSubmit = () => {
    if (addFormData.type === 'Select' || !addFormData.title || !addFormData.amount) {
      alert('Please fill all required fields');
      return;
    }
    
    const now = new Date();
    const dateStr = now.toLocaleDateString();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    const newTransaction = {
      id: `adj-${Date.now()}`,
      date: dateStr,
      time: timeStr,
      seller: addFormData.user,
      office: addFormData.pointOfSale,
      heading: addFormData.title,
      category: addFormData.type,
      paymentType: `${addFormData.type}${addFormData.referenceNo ? '\n(Ref: ' + addFormData.referenceNo + ')' : ''}`,
      soldAmount: Number(addFormData.amount),
      amount: 0,
      currency: addFormData.currency,
      type: 'sale',
      isTicketSale: true,
      isAdjustment: true
    };
    
    setAdditionalTransactions(prev => [...prev, newTransaction]);
    setShowAddModal(false);
    setAddFormData({
      type: 'Select',
      title: '',
      referenceNo: '',
      pointOfSale: 'DAC-07 Baridhara',
      user: 'devadmin devadmin',
      amount: '',
      currency: 'Taka'
    });
  };

  if (loading) return <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-slate-400">Loading statement...</div>;
  if (!pnrData) return <div className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-rose-500">PNR not found</div>;

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <Header onSearchClick={onSearchClick} onBookingClick={onBookingClick} onCashboxClick={onCashboxClick} activeTab="cashbox" />
      
      <main className="container pt-12 pb-24">
        {/* Navigation & Actions */}
        <div className="max-w-7xl mx-auto mb-4 px-4 md:px-0">
           <div className="flex justify-between items-end">
              <div className="flex items-center">
                 <div className="bg-[#1e40af] text-white px-6 py-2 rounded-t-[1.5rem] text-[9px] font-black uppercase tracking-widest shadow-xl flex items-center gap-2">
                    <Receipt size={14} strokeWidth={2.5} />
                    Manage services
                 </div>
                 <div className="h-[36px] w-20 bg-gradient-to-r from-[#1e40af] to-transparent skew-x-[35deg] -ml-6" />
              </div>
              <div className="flex gap-2 pb-2">
                 <button 
                   onClick={() => setShowAddModal(true)}
                   className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-2xl shadow-lg shadow-blue-200 transition-all hover:shadow-xl active:scale-95 uppercase tracking-wider"
                 >
                   + Add
                 </button>
                 <button className="p-2 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-blue-600 shadow-sm hover:shadow-md transition-all">
                    <Printer size={16} />
                 </button>
                 <button className="p-2 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-blue-600 shadow-sm hover:shadow-md transition-all">
                    <Download size={16} />
                 </button>
              </div>
           </div>
           <div className="h-1 w-full bg-gradient-to-r from-[#1e40af] via-blue-500 to-transparent rounded-full shadow-sm" />
        </div>

        {/* Info Header Card */}
        <div className="max-w-7xl mx-auto mb-6 px-4 md:px-0">
           <div className="bg-white border border-slate-100 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-4 gap-6 shadow-xl shadow-slate-200/50 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-6">
                 <div className="bg-emerald-500 text-white text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-lg shadow-emerald-200/50 flex items-center gap-2">
                   <div className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                   {pnrData.status}
                 </div>
              </div>
              <button 
                 onClick={onBack}
                 className="absolute top-6 left-6 p-2.5 bg-slate-50 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-2xl transition-all"
                 title="Back to Closing"
               >
                 <ArrowLeft size={20} />
              </button>

              <div className="space-y-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <User size={14} className="text-blue-400" /> Passenger Names
                </p>
                <div className="flex flex-col gap-1.5">
                  {pnrData.passengers?.map((p, i) => (
                    <span key={i} className="text-[15px] font-black text-slate-800 tracking-tight">
                      {p.firstName} {p.lastName}
                    </span>
                  ))}
                  {!pnrData.passengers?.length && <span className="text-sm font-bold text-slate-400 italic">No names found</span>}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <Ticket size={14} className="text-blue-400" /> PNR Reference
                </p>
                <button
                  onClick={() => onViewPNR(pnrData.pnr)}
                  className="text-2xl font-black text-[#1e40af] tracking-tighter drop-shadow-sm hover:text-blue-700 transition-colors cursor-pointer hover:underline underline-offset-2"
                >
                  {pnrData.pnr}
                </button>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <MapPin size={14} className="text-blue-400" /> Route Sector
                </p>
                <p className="text-[15px] font-bold text-slate-800 tracking-tight bg-slate-50 px-3 py-1 rounded-lg w-fit">
                   {pnrData.route || 'N/A'}
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <CreditCard size={14} className="text-blue-400" /> Total Fare
                </p>
                <div className="flex flex-col">
                   <p className="text-2xl font-black text-slate-900 tracking-tight">
                      ৳{(pnrData.totalAmount || 0).toLocaleString()}
                   </p>
                   <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">BDT Currency</span>
                </div>
              </div>
           </div>
        </div>

        {/* Transactions Table Section */}
        <div className="max-w-7xl mx-auto px-4 md:px-0 pb-12">
           <div className="bg-white border border-slate-200 rounded-[2.5rem] shadow-2xl shadow-slate-300/50 overflow-hidden backdrop-blur-sm">
             <table className="w-full text-left border-collapse">
               <thead>
                 <tr className="bg-gradient-to-r from-[#1e40af] to-[#2563eb] text-white">
                   <th className="px-6 py-4 w-[22%] text-[9px] font-black uppercase tracking-[0.15em]">Operation Details</th>
                   <th className="px-4 py-4 w-[30%] text-[9px] font-black uppercase tracking-[0.15em]">Description / Heading</th>
                   <th className="px-4 py-4 w-[18%] text-[9px] font-black uppercase tracking-[0.15em]">Payment Info</th>
                   <th className="px-4 py-4 w-[11%] text-right text-[9px] font-black uppercase tracking-[0.15em]">Sold Amount</th>
                   <th className="px-4 py-4 w-[12%] text-right text-[9px] font-black uppercase tracking-[0.15em]">Cashed In</th>
                   <th className="px-6 py-4 w-[9%] text-center text-[9px] font-black uppercase tracking-[0.15em]">Action</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {transactions.map((tx) => (
                   <tr 
                     key={tx.id} 
                     className={`group transition-all duration-300 ${
                       editingTxId === tx.id 
                         ? 'bg-blue-50/70 border-y-2 border-blue-200 shadow-inner' 
                         : 'hover:bg-slate-50 border-b border-slate-100'
                     }`}
                   >
                     <td className="px-6 py-5 align-top">
                        <div className="flex flex-col gap-3">
                           <div className="flex flex-col gap-1.5">
                              <div className="flex items-center gap-2.5 group-hover:translate-x-1 transition-transform">
                                 <div className="h-7 w-7 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-blue-500 group-hover:text-white transition-all shadow-sm">
                                    <Calendar size={14} />
                                 </div>
                                 <span className="text-xs font-black text-slate-700 tracking-tight">{tx.date}</span>
                              </div>
                              <div className="flex items-center gap-2.5 group-hover:translate-x-1 transition-transform delay-75">
                                 <div className="h-7 w-7 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-blue-500 group-hover:text-white transition-all shadow-sm">
                                    <Clock size={14} />
                                 </div>
                                 <span className="text-[11px] font-bold text-slate-400 tracking-tight">{tx.time}</span>
                              </div>
                           </div>

                           <div className={`h-[2px] w-8 transition-all duration-700 ${editingTxId === tx.id ? 'bg-blue-400 w-full' : 'bg-slate-200'}`} />

                           <div className="space-y-3">
                             {editingTxId === tx.id ? (
                               <div className="flex flex-col gap-4 pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
                                 <div className="relative group/select">
                                   <label className="absolute -top-2 left-3 px-2 bg-white text-[8px] font-black text-blue-500 uppercase tracking-widest rounded shadow-sm border border-blue-100 z-10">Agent</label>
                                   <select 
                                     value={editValues.seller}
                                     onChange={(e) => setEditValues(prev => ({ ...prev, seller: e.target.value }))}
                                     className="w-full text-xs font-black text-blue-800 bg-white border border-blue-200 rounded-2xl px-4 py-3 outline-none focus:ring-4 focus:ring-blue-100 shadow-sm appearance-none cursor-pointer transition-all hover:border-blue-300"
                                   >
                                     {sellerOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                   </select>
                                   <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-blue-300">
                                      <ChevronRight size={16} className="rotate-90" />
                                   </div>
                                 </div>
                                 <div className="relative group/select">
                                   <label className="absolute -top-2 left-3 px-2 bg-white text-[8px] font-black text-slate-500 uppercase tracking-widest rounded shadow-sm border border-slate-100 z-10">Office</label>
                                   <select 
                                     value={editValues.office}
                                     onChange={(e) => setEditValues(prev => ({ ...prev, office: e.target.value }))}
                                     className="w-full text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-2xl px-4 py-3 outline-none focus:ring-4 focus:ring-slate-100 shadow-sm appearance-none cursor-pointer transition-all hover:border-slate-300"
                                   >
                                      {officeOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                   </select>
                                   <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-300">
                                      <ChevronRight size={16} className="rotate-90" />
                                   </div>
                                 </div>
                               </div>
                             ) : (
                               <div className="group-hover:translate-x-1 transition-transform delay-150">
                                 <p className="text-xs font-black text-[#1e40af] uppercase tracking-tight flex items-center gap-2">
                                    <span className="h-2 w-2 rounded-full bg-blue-500 shadow-sm shadow-blue-200" />
                                    {tx.seller}
                                 </p>
                                 <p className="text-[10px] font-bold text-slate-400 leading-tight uppercase tracking-[0.1em] ml-4 mt-1">{tx.office}</p>
                               </div>
                             )}
                           </div>
                        </div>
                     </td>
                     <td className="px-6 py-8 align-top">
                        <div className="flex gap-4">
                           <div className="flex flex-col gap-2 w-full">
                             {tx.category && (
                               <span className="text-[10px] font-black text-slate-400 bg-slate-100 w-fit px-2.5 py-1 rounded-full uppercase tracking-widest leading-none mb-1">
                                 {tx.category}
                               </span>
                             )}
                             <div className="flex gap-4">
                               <div className={`mt-0.5 h-8 w-8 rounded-2xl flex items-center justify-center shrink-0 shadow-sm transition-all group-hover:scale-110 ${
                                 tx.type === 'in' ? 'bg-emerald-500 text-white shadow-emerald-100' : 
                                 tx.type === 'sale' ? 'bg-blue-500 text-white shadow-blue-100' : 'bg-rose-500 text-white shadow-rose-100'
                               }`}>
                                 {tx.type === 'in' ? <ArrowDownCircle size={18} /> : 
                                  tx.type === 'sale' ? <Ticket size={18} /> : <ArrowUpCircle size={18} />}
                               </div>
                               <p className="text-[15px] font-black text-slate-800 leading-normal tracking-tight pt-0.5">
                                 {tx.heading}
                               </p>
                             </div>
                           </div>
                        </div>
                     </td>
                     <td className="px-6 py-8 align-top">
                        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 group-hover:bg-white transition-all shadow-sm">
                           <p className="text-xs font-bold text-slate-700 whitespace-pre-line leading-relaxed">
                             {tx.paymentType}
                           </p>
                        </div>
                     </td>
                     <td className="px-6 py-8 align-top text-right">
                        {tx.isTicketSale ? (
                          <div className="flex flex-col items-end gap-1">
                             <span className="text-[16px] font-black text-slate-900 tabular-nums tracking-tighter">
                                ৳{tx.soldAmount?.toLocaleString()}
                             </span>
                             <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">BDT Only</span>
                          </div>
                        ) : (
                          <div className="flex justify-end items-center h-full pt-1">
                             <div className="h-1.5 w-8 rounded-full bg-slate-100" />
                          </div>
                        )}
                     </td>
                     <td className="px-6 py-8 align-top text-right">
                        {!tx.isTicketSale ? (
                          <div className="flex flex-col items-end gap-2">
                             <span className={`text-[18px] font-black tabular-nums transition-all tracking-tighter ${
                               tx.type === 'in' ? 'text-emerald-600' : 'text-rose-500'
                             }`}>
                               {tx.type === 'out' ? '-' : ''}৳{tx.amount?.toLocaleString()}
                             </span>
                             <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-600 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest">
                                <CheckCircle2 size={10} /> Validated
                             </div>
                          </div>
                        ) : (
                          <div className="flex justify-end items-center h-full pt-1">
                             <div className="h-1.5 w-8 rounded-full bg-slate-100" />
                          </div>
                        )}
                     </td>
                     <td className="px-10 py-8 align-top">
                        <div className="flex justify-center items-center gap-3">
                          {editingTxId === tx.id ? (
                            <div className="flex flex-col gap-3">
                              <button 
                                onClick={() => handleSaveEdit(tx.id)}
                                className="p-3 bg-emerald-500 text-white hover:bg-emerald-600 rounded-2xl shadow-xl shadow-emerald-200 transition-all scale-115 active:scale-95"
                                title="Save"
                              >
                                 <Check size={16} strokeWidth={3} />
                              </button>
                              <button 
                                onClick={handleCancelEdit}
                                className="p-3 bg-white text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-2xl border border-slate-100 transition-all active:scale-95"
                                title="Cancel"
                              >
                                 <X size={16} strokeWidth={3} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-2">
                              <button 
                                onClick={() => handleStartEdit(tx)}
                                className="p-3 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-2xl transition-all hover:shadow-md active:scale-95 group/btn"
                              >
                                 <Edit2 size={18} className="group-hover/btn:rotate-12 transition-transform" />
                              </button>
                              {tx.type === 'in' && (
                                <button className="p-3 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all hover:shadow-md active:scale-95 group/btn">
                                   <Trash2 size={18} className="group-hover/btn:scale-110 transition-transform" />
                                </button>
                              )}
                            </div>
                          )}
                       </div>
                    </td>
                   </tr>
                 ))}
               </tbody>
               <tfoot>
                 <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 shadow-lg relative z-10">
                    <td colSpan="3" className="px-6 py-4 text-right">
                       <span className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">Total Figures</span>
                    </td>
                    <td className="px-6 py-4 text-right border-l border-slate-200">
                       <span className="text-lg font-black tabular-nums text-slate-800 tracking-tighter">
                         ৳{transactions.reduce((acc, tx) => acc + (tx.soldAmount || 0), 0).toLocaleString()}
                       </span>
                    </td>
                    <td className="px-6 py-4 text-right border-x border-slate-200" colSpan="3">
                       <span className="text-xl font-black tabular-nums text-slate-800 tracking-tighter">
                         ৳{transactions.reduce((acc, tx) => acc + (tx.type === 'in' ? tx.amount : tx.type === 'out' ? -tx.amount : 0), 0).toLocaleString()}
                       </span>
                    </td>
                 </tr>
                 <tr className="bg-gradient-to-r from-blue-600 via-blue-500 to-blue-600 text-white shadow-lg shadow-blue-200/50">
                    <td colSpan="4" className="px-6 py-5 text-right">
                       <div className="flex flex-col items-end">
                          <span className="text-[11px] font-black uppercase tracking-[0.3em] text-blue-100 leading-tight">Net Owned Balance</span>
                          <span className="text-[8px] font-bold text-blue-200 uppercase tracking-[0.15em] mt-0.5">(Cashed In - Sold Revenue)</span>
                       </div>
                    </td>
                    <td className="px-6 py-5 border-l border-blue-400/30" colSpan="3">
                       <div className="flex justify-end items-center">
                         <span className="text-3xl font-black tracking-tighter tabular-nums text-white drop-shadow-lg">
                           ৳{(
                              transactions.reduce((acc, tx) => acc + (tx.type === 'in' ? tx.amount : tx.type === 'out' ? -tx.amount : 0), 0) - 
                              transactions.reduce((acc, tx) => acc + (tx.soldAmount || 0), 0)
                           ).toLocaleString()}
                         </span>
                       </div>
                    </td>
                 </tr>
              </tfoot>
             </table>
           </div>
        </div>
      </main>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl shadow-blue-300/50 max-w-2xl w-full p-6 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Header */}
            <div className="mb-6">
              <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight mb-0.5">Add Transaction</h2>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Create a new payment record</p>
            </div>

            {/* Form Grid */}
            <div className="space-y-4 mb-6">
              {/* Type */}
              <div>
                <label className="block text-xs font-black text-blue-600 uppercase tracking-wider mb-2">Type *</label>
                <select
                  value={addFormData.type}
                  onChange={(e) => setAddFormData(prev => ({ ...prev, type: e.target.value }))}
                  className="w-full px-3 py-2.5 border-2 border-blue-200 rounded-xl bg-white text-sm text-slate-700 font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
                >
                  {typeOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-black text-blue-600 uppercase tracking-wider mb-2">Title *</label>
                <input
                  type="text"
                  value={addFormData.title}
                  onChange={(e) => setAddFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter transaction title"
                  className="w-full px-3 py-2.5 border-2 border-blue-200 rounded-xl bg-white text-sm text-slate-700 font-bold placeholder-slate-300 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
                />
              </div>

              {/* Reference No */}
              <div>
                <label className="block text-xs font-black text-blue-600 uppercase tracking-wider mb-2">Reference No.</label>
                <input
                  type="text"
                  value={addFormData.referenceNo}
                  onChange={(e) => setAddFormData(prev => ({ ...prev, referenceNo: e.target.value }))}
                  placeholder="Enter reference number"
                  className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl bg-white text-sm text-slate-700 font-bold placeholder-slate-300 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
                />
              </div>

              {/* Grid for two columns */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Point of Sale */}
                <div>
                  <label className="block text-xs font-black text-blue-600 uppercase tracking-wider mb-2">Point of Sale</label>
                  <select
                    value={addFormData.pointOfSale}
                    onChange={(e) => setAddFormData(prev => ({ ...prev, pointOfSale: e.target.value }))}
                    className="w-full px-3 py-2.5 border-2 border-blue-200 rounded-xl bg-white text-sm text-slate-700 font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
                  >
                    {officeOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>

                {/* User */}
                <div>
                  <label className="block text-xs font-black text-blue-600 uppercase tracking-wider mb-2">User</label>
                  <input
                    type="text"
                    value={addFormData.user}
                    disabled
                    className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl bg-slate-50 text-sm text-slate-700 font-bold cursor-not-allowed opacity-75"
                  />
                </div>
              </div>

              {/* Grid for Amount and Currency */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Amount */}
                <div>
                  <label className="block text-xs font-black text-blue-600 uppercase tracking-wider mb-2">Amount *</label>
                  <input
                    type="number"
                    value={addFormData.amount}
                    onChange={(e) => setAddFormData(prev => ({ ...prev, amount: e.target.value }))}
                    placeholder="0"
                    className="w-full px-3 py-2.5 border-2 border-blue-200 rounded-xl bg-white text-sm text-slate-700 font-bold placeholder-slate-300 focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
                  />
                </div>

                {/* Currency */}
                <div>
                  <label className="block text-xs font-black text-blue-600 uppercase tracking-wider mb-2">Currency</label>
                  <select
                    value={addFormData.currency}
                    onChange={(e) => setAddFormData(prev => ({ ...prev, currency: e.target.value }))}
                    className="w-full px-3 py-2.5 border-2 border-blue-200 rounded-xl bg-white text-sm text-slate-700 font-bold focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
                  >
                    {currencyOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black rounded-xl transition-all active:scale-95 uppercase tracking-wider text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleAddSubmit}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl shadow-lg shadow-blue-200 transition-all hover:shadow-xl active:scale-95 uppercase tracking-wider text-xs"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentStatement;
