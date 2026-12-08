import React, { useState, useMemo, useEffect } from 'react';
import { getPnrs } from '../services/api';
import { 
  ChevronDown, ChevronUp, Search, RefreshCcw, Calendar, 
  Wallet, ArrowUpCircle, ArrowDownCircle, ExternalLink, 
  Filter, Download, LayoutGrid, MoreVertical, Edit2, 
  ArrowUpRight, ArrowDownRight, RefreshCw, FileText, Eye, Check, X, Printer
} from 'lucide-react';
import Header from '../components/Header';
import ClosingTabContent from './ClosingTabContent';

// --- Reusable Components ---
const Card = ({ children, className = "" }) => (
  <div className={`bg-white border border-slate-200 rounded-xl shadow-sm ${className}`}>
    {children}
  </div>
);

const StatCard = ({ label, amount, color, icon: Icon }) => (
  <div className="flex-1 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
    <div className="flex items-center justify-between">
      <h3 className={`text-xl font-black ${color} tracking-tight tabular-nums`}>{amount}</h3>
      <div className={`p-2 rounded-lg ${color.replace('text-', 'bg-')}/10`}>
        <Icon size={18} className={color} />
      </div>
    </div>
  </div>
);

const CashboxClosing = ({ onBookingClick, onSearchClick, onCashboxClick, onViewPNR }) => {
  const [activeSubTab, setActiveSubTab] = useState('Cash Sales');
  const [expandedMethod, setExpandedMethod] = useState(null);
  const [selectedMethodDetails, setSelectedMethodDetails] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [fromTime, setFromTime] = useState('00:00');
  const [toTime, setToTime] = useState('23:59');
  const [pnrList, setPnrList] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      const data = await getPnrs();
      setPnrList(data || []);
    };
    fetchData();
    
    // Reset search state when component mounts/becomes visible
    // This prevents search filters from the Search tab from persisting
    setHasSearched(false);
    setFromDate('');
    setToDate('');
    setFromTime('00:00');
    setToTime('23:59');
    setExpandedMethod(null);
    setSelectedMethodDetails(null);
  }, []);

  const processedData = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    const methodsMap = {};
    const transactionRecords = [];
    
    const salesSummary = {
      sales: {
        cashDown: { baseFare: 0, taxes: 0, totalIncTaxes: 0, commission: 0, totalAfterCommission: 0 },
        onAccount: { baseFare: 0, taxes: 0, totalIncTaxes: 0, commission: 0, totalAfterCommission: 0 }
      },
      refund: {
        cashDown: { baseFare: 0, taxes: 0, totalIncTaxes: 0, commission: 0, totalAfterCommission: 0 },
        onAccount: { baseFare: 0, taxes: 0, totalIncTaxes: 0, commission: 0, totalAfterCommission: 0 }
      }
    };

    pnrList.forEach(pnr => {
      const method = pnr.method || 'Cash';
      const currency = pnr.currency || 'BDT';
      const isCash = method.toLowerCase() === 'cash';
      const targetSalesKey = isCash ? 'cashDown' : 'onAccount';

      if (!methodsMap[method]) {
        methodsMap[method] = { name: method, ops: 0, in: 0, out: 0 };
      }

      if (pnr.status === 'ISSUED' || pnr.status === 'TICKETED') {
        let pnrAmount = Number(pnr.totalAmount || 0);
        
        let baseFare = 0;
        let taxes = 0;
        if (pnr.fareBreakdown?.segments) {
          pnr.fareBreakdown.segments.forEach(seg => {
            seg.passengers?.forEach(p => {
              baseFare += Number(p.fare || 0);
              taxes += Number(p.tax || 0);
            });
          });
        } else {
          baseFare = pnrAmount; // fallback
        }

        // Add EMD totals
        if (pnr.emdRecords) {
          pnr.emdRecords.forEach(emd => {
            if (emd.status === 'ISSUED') {
              pnrAmount += Number(emd.amount || 0);
              baseFare += Number(emd.amount || 0); // treating EMD as base fare for simplicity in summary
            }
          });
        }

        totalIn += pnrAmount;
        methodsMap[method].in += pnrAmount;
        methodsMap[method].ops += 1;

        // Populate Sales Summary
        salesSummary.sales[targetSalesKey].baseFare += baseFare;
        salesSummary.sales[targetSalesKey].taxes += taxes;
        salesSummary.sales[targetSalesKey].totalIncTaxes += (baseFare + taxes);
        salesSummary.sales[targetSalesKey].totalAfterCommission += (baseFare + taxes);

        transactionRecords.push({
          pnr: pnr.pnr,
          client: pnr.passengers?.[0] ? `${pnr.passengers[0].firstName} ${pnr.passengers[0].lastName}` : 'Direct Customer',
          amount: pnrAmount,
          currency: currency,
          dateTime: pnr.createdAt ? new Date(pnr.createdAt).toLocaleString() : 'N/A',
          status: 'Validated',
          type: 'in',
          method: method,
          heading: `Cash-in transaction for PNR ${pnr.pnr}`
        });
      } else if (pnr.status === 'REFUNDED1' && pnr.refund) {
        const refundData = pnr.refund;
        const refundAmount = Number(refundData.totalAmount || 0);
        totalOut += refundAmount;
        methodsMap[method].out += refundAmount;
        methodsMap[method].ops += 1;

        // Populate Refund Summary
        salesSummary.refund[targetSalesKey].baseFare += refundAmount; // assuming full ref for base fare if not split
        salesSummary.refund[targetSalesKey].totalIncTaxes += refundAmount;
        salesSummary.refund[targetSalesKey].totalAfterCommission += refundAmount;

        transactionRecords.push({
          pnr: pnr.pnr,
          client: pnr.passengers?.[0] ? `${pnr.passengers[0].firstName} ${pnr.passengers[0].lastName}` : 'Direct Customer',
          amount: refundAmount,
          currency: currency,
          dateTime: refundData.refundDate || 'N/A',
          status: 'Validated',
          type: 'out',
          method: method,
          heading: `Refund transaction for PNR ${pnr.pnr}`
        });
      }
    });

    const currencies = [
      {
        code: 'BDT',
        name: 'Bangladesh Taka',
        ops: transactionRecords.length,
        methods: Object.values(methodsMap).map(m => ({
          ...m,
          in: `${m.in.toLocaleString()} BDT`,
          out: `${m.out.toLocaleString()} BDT`,
          inBdt: m.in.toFixed(2),
          outBdt: m.out.toFixed(2),
          balanceBdt: (m.in - m.out).toFixed(2)
        })),
        subtotalOps: transactionRecords.length,
        subtotalInBdt: totalIn.toLocaleString(),
        subtotalOutBdt: totalOut.toLocaleString(),
        subtotalBalanceBdt: (totalIn - totalOut).toLocaleString()
      }
    ];

    return {
      cashSummary: {
        totalIn: totalIn.toLocaleString(undefined, { minimumFractionDigits: 2 }),
        totalOut: totalOut.toLocaleString(undefined, { minimumFractionDigits: 2 }),
        netTotal: (totalIn - totalOut).toLocaleString(undefined, { minimumFractionDigits: 2 }),
        currencies
      },
      transactions: transactionRecords,
      salesSummary
    };
  }, [pnrList]);

  const cashSummaryData = processedData.cashSummary;
  const transactions = processedData.transactions;
  const salesSummaryData = processedData.salesSummary;

  const formatCurrency = (val) => {
    const num = typeof val === 'string' ? parseFloat(val.replace(/,/g, '')) : Number(val || 0);
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const TransactionDetailModal = ({ method, onClose }) => {
    if (!method) return null;
    
    // Find subtotal for this method
    const methodSummary = processedData.cashSummary.currencies[0].methods.find(m => m.name === method);
    const methodTransactions = transactions.filter(t => t.method === method);

    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
          {/* Modal Header */}
          <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Statement per Method</h2>
              <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">Detailed cash movement for: <span className="text-blue-600">{method}</span></p>
            </div>
            <div className="flex items-center gap-3">
              <button className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-blue-600 hover:border-blue-200 transition-all shadow-sm">
                <Printer size={18} />
              </button>
              <button 
                onClick={onClose}
                className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-rose-600 hover:border-rose-200 transition-all shadow-sm"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-8 space-y-8">
            {/* Report Header Info */}
            <div className="border border-slate-200 rounded-2xl p-6 bg-slate-50/30">
              <div className="grid grid-cols-2 gap-y-4">
                <div className="flex items-baseline gap-4">
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest w-32">Point of sale</span>
                  <span className="text-sm font-bold text-slate-700">DAC-07 Baridhara</span>
                </div>
                <div className="flex items-baseline gap-4">
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest w-32">Seller</span>
                  <span className="text-sm font-bold text-slate-700">Administrator</span>
                </div>
                <div className="flex items-baseline gap-4 col-span-2">
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest w-32">Date of payment</span>
                  <span className="text-sm font-bold text-slate-700">01/01/2026</span>
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest mx-4">to</span>
                  <span className="text-sm font-bold text-slate-700">16/02/2026</span>
                </div>
              </div>
            </div>

            {/* Mini Summary */}
            <div className="space-y-4">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <div className="w-1.5 h-4 bg-blue-600 rounded-full" />
                Cash Summary
              </h3>
              <div className="bg-white border-2 border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-[13px]">
                  <thead className="bg-slate-800 text-white font-bold">
                    <tr>
                      <th className="px-6 py-3 text-left">Method of payment</th>
                      <th className="px-6 py-3 text-center">Nbr of operations</th>
                      <th className="px-6 py-3 text-right">Cashed-in</th>
                      <th className="px-6 py-3 text-right">Cashed-out</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-blue-50/50 font-bold border-b border-blue-100/50">
                      <td className="px-6 py-3">{method}</td>
                      <td className="px-6 py-3 text-center">{methodSummary?.ops}</td>
                      <td className="px-6 py-3 text-right text-emerald-600">{methodSummary?.in}</td>
                      <td className="px-6 py-3 text-right text-rose-500">{methodSummary?.out}</td>
                    </tr>
                    <tr className="bg-slate-700 text-white font-black">
                      <td className="px-6 py-3 text-right uppercase tracking-widest text-[10px]" colSpan="2">Balance :</td>
                      <td className="px-6 py-3 text-right" colSpan="2">৳ {methodSummary?.balanceBdt} BDT</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Detailed Movements */}
            <div className="space-y-4">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                <div className="w-1.5 h-4 bg-emerald-500 rounded-full" />
                Details of cash movements
              </h3>
              <div className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm">
                <table className="w-full text-[12px]">
                  <thead className="bg-slate-50 border-b border-slate-200 font-black text-slate-500 uppercase tracking-widest">
                    <tr>
                      <th className="px-4 py-3 text-left w-24">PNR</th>
                      <th className="px-4 py-3 text-left">Customer</th>
                      <th className="px-4 py-3 text-left w-40">Paid on</th>
                      <th className="px-4 py-3 text-left">Heading</th>
                      <th className="px-4 py-3 text-center">Method</th>
                      <th className="px-4 py-3 text-right text-emerald-600">Cashed-in</th>
                      <th className="px-4 py-3 text-right text-rose-600">Cashed-out</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {methodTransactions.map((tx, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3">
                          <button 
                            onClick={() => onViewPNR ? onViewPNR(tx.pnr) : onBookingClick(tx.pnr)}
                            className="text-blue-600 font-bold hover:underline underline-offset-2"
                          >
                            {tx.pnr}
                          </button>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-700">{tx.client}</td>
                        <td className="px-4 py-3 text-slate-400 font-medium">{tx.dateTime}</td>
                        <td className="px-4 py-3 text-slate-600">{tx.heading}</td>
                        <td className="px-4 py-3 text-center font-medium text-slate-500">{method}</td>
                        <td className="px-4 py-3 text-right font-black text-emerald-600">
                          {tx.type === 'in' ? `${tx.amount.toLocaleString()} ${tx.currency}` : '0.00 BDT'}
                        </td>
                        <td className="px-4 py-3 text-right font-black text-rose-500">
                          {tx.type === 'out' ? `${tx.amount.toLocaleString()} ${tx.currency}` : '0.00 BDT'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          
          {/* Modal Footer */}
          <div className="p-6 bg-slate-50 border-t border-slate-200 flex justify-end">
            <button 
              onClick={onClose}
              className="px-8 py-2.5 bg-slate-800 text-white rounded-xl text-sm font-bold shadow-lg shadow-slate-200 hover:bg-slate-900 transition-all border border-slate-700"
            >
              Close Statement
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <Header onSearchClick={onSearchClick} onBookingClick={onBookingClick} onCashboxClick={onCashboxClick} activeTab="cashbox" />
      
      <main className="container pt-12 pb-12">
        {/* Header Section */}
        <header className="max-w-7xl mx-auto mb-6">
          <h1 className="text-2xl font-bold mb-4 tracking-tight text-slate-800">Cashier Closing</h1>
          <div className="flex gap-6 border-b border-slate-200">
            {['Cash Sales', 'Closing'].map((tab) => (
              <button 
                key={tab}
                onClick={() => {
                  setActiveSubTab(tab);
                  // Reset search state when switching tabs
                  if (tab === 'Closing') {
                    setHasSearched(false);
                    setFromDate('');
                    setToDate('');
                    setFromTime('00:00');
                    setToTime('23:59');
                  }
                }}
                className={`pb-3 px-1 text-sm font-bold transition-all relative ${activeSubTab === tab ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
              >
                {tab}
                {activeSubTab === tab && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-blue-600 rounded-full" />}
              </button>
            ))}
          </div>
        </header>

        {/* Filter Section - Cash Sales */}
        {activeSubTab === 'Cash Sales' && (
        <Card className="max-w-7xl mx-auto p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Point of Sale</label>
              <select className="w-full border border-slate-200 rounded-lg p-2.5 text-sm font-medium bg-slate-50/50 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all">
                <option>DMS - All Branches</option>
                <option>INT Chennai Airport (India)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Agent</label>
              <select className="w-full border border-slate-200 rounded-lg p-2.5 text-sm font-medium bg-slate-50/50 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all">
                <option>Agent 1</option>
                <option>Agent All</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Period From (Date & Time)</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Calendar className="absolute left-3 top-3 text-slate-400" size={14} />
                  <input 
                    type="date" 
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg pl-9 pr-3 py-2.5 text-sm font-medium bg-slate-50/50 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" 
                  />
                </div>
                <input 
                  type="time" 
                  value={fromTime}
                  onChange={(e) => setFromTime(e.target.value)}
                  className="w-20 border border-slate-200 rounded-lg px-2 py-2.5 text-sm font-medium bg-slate-50/50 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" 
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Period To (Date & Time)</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Calendar className="absolute left-3 top-3 text-slate-400" size={14} />
                  <input 
                    type="date" 
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg pl-9 pr-3 py-2.5 text-sm font-medium bg-slate-50/50 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" 
                  />
                </div>
                <input 
                  type="time" 
                  value={toTime}
                  onChange={(e) => setToTime(e.target.value)}
                  className="w-20 border border-slate-200 rounded-lg px-2 py-2.5 text-sm font-medium bg-slate-50/50 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" 
                />
              </div>
            </div>
          </div>
          <div className="mt-6 flex gap-2">
            <button 
              onClick={() => setHasSearched(true)}
              className="bg-blue-600 text-white px-6 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all"
            >
              <Search size={16} /> Search
            </button>
            <button 
              onClick={() => {
                setHasSearched(false);
                setFromDate('');
                setToDate('');
                setFromTime('00:00');
                setToTime('23:59');
              }}
              className="bg-white border border-slate-300 px-6 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 text-slate-600 hover:bg-slate-50 transition-all"
            >
              <RefreshCcw size={16} /> Reset
            </button>
          </div>
        </Card>
        )}

        {/* Filter Section - Closing Tab */}
        {activeSubTab === 'Closing' && <ClosingTabContent />}

        {/* {activeSubTab === 'Cash Sales' && hasSearched && (
        <Card className="max-w-7xl mx-auto mb-8 overflow-hidden">
          <div className="p-5 flex justify-between items-center bg-white border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 rounded-xl text-blue-600 shadow-sm border border-blue-100/50">
                <FileText size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800 tracking-tight">Transaction Records</h2>
                <p className="text-[10px] text-slate-400 font-medium">Manage PNR transactions</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button className="flex items-center gap-2 text-[11px] font-bold border border-slate-200 px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                <Filter size={14}/> Filter
              </button>
              <button className="flex items-center gap-2 text-[11px] font-bold border border-slate-200 px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                <Download size={14}/> Export
              </button>
            </div>
          </div>

          <div className="bg-[#F9FAFB]/50 px-6 py-3 border-b border-slate-100 flex items-center justify-between text-[11px] font-medium text-slate-500">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span>Validated:</span>
                <span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold">
                  {transactions.filter(t => t.status === 'Validated').length}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span>Pending:</span>
                <span className="bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-bold">0</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span>Processing:</span>
                <span className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-bold">0</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span>Rejected:</span>
                <span className="bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-bold">0</span>
              </div>
            </div>
            <div className="font-bold text-slate-400 font-[Inter]">Total: {transactions.length}</div>
          </div>

          <table className="w-full text-left table-fixed">
            <thead className="bg-[#FAFBFC] border-b border-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="w-[48px] px-6 py-4">
                  <input type="checkbox" className="rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                </th>
                <th className="w-[12%] px-4 py-4">PNR</th>
                <th className="w-[38%] px-4 py-4">Client</th>
                <th className="w-[15%] px-4 py-4">Amount</th>
                <th className="w-[15%] px-4 py-4">Date & Time</th>
                <th className="w-[10%] px-4 py-4">Status</th>
                <th className="w-[10%] px-4 py-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {transactions.map((tx, i) => (
                <tr key={i} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <input type="checkbox" className="rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                  </td>
                  <td className="px-4 py-4">
                    <button 
                      onClick={() => onViewPNR ? onViewPNR(tx.pnr) : onBookingClick(tx.pnr)}
                      className="text-blue-600 px-2 py-1 rounded font-bold text-[12px] tabular-nums tracking-tight hover:bg-blue-50 transition-colors"
                    >
                      {tx.pnr}
                    </button>
                  </td>
                  <td className="px-4 py-4">
                    <span className="text-[13px] font-bold text-slate-700 tracking-tight">{tx.client}</span>
                  </td>
                  <td className="px-4 py-4">
                    <span className="text-[13px] font-black text-slate-800 tracking-tight">{tx.amount}</span>
                  </td>
                  <td className="px-4 py-4">
                    <span className="text-[12px] text-slate-400 font-medium tracking-tight font-[Inter]">{tx.dateTime}</span>
                  </td>
                  <td className="px-4 py-4">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                      tx.status === 'Validated' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 
                      tx.status === 'Pending' ? 'bg-orange-50 text-orange-600 border border-orange-100' : 
                      tx.status === 'Rejected' ? 'bg-rose-50 text-rose-600 border border-rose-100' :
                      'bg-blue-50 text-blue-600 border border-blue-100'
                    }`}>
                      {tx.status}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex justify-center gap-1.5 text-slate-400">
                      <button className="p-1.5 hover:bg-slate-100 rounded-lg transition-all hover:text-blue-600 border border-slate-100 shadow-sm"><Edit2 size={13} /></button>
                      <button className="p-1.5 hover:bg-slate-100 rounded-lg transition-all hover:text-blue-600 border border-slate-100 shadow-sm"><Eye size={13} /></button>
                      <button className="p-1.5 hover:bg-slate-100 rounded-lg transition-all hover:text-blue-600 border border-slate-100 shadow-sm"><MoreVertical size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          <div className="px-6 py-3 border-t border-slate-100 bg-white flex justify-between items-center text-[11px]">
            <span className="text-slate-400 font-medium">No selection</span>
            <button className="flex items-center gap-2 bg-emerald-100/50 text-emerald-700 px-6 py-2 rounded-lg font-bold hover:bg-emerald-100 transition-all border border-emerald-200/50 opacity-60 cursor-not-allowed">
              <Check size={14} /> Validate (0)
            </button>
          </div>
        </Card>
        )} */}

        {/* Summary Section */}
        {hasSearched && (
        <Card className="max-w-7xl mx-auto p-0 mb-8 overflow-hidden">
          <div className="p-5 flex justify-between items-center bg-white border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 rounded-xl text-blue-600 shadow-sm border border-blue-100/50">
                <Wallet size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800 tracking-tight">Cash Summary Report</h2>
                <p className="text-[10px] text-slate-400 font-medium">Multi-currency transaction overview with BDT conversion</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button className="flex items-center gap-2 text-[11px] font-bold border border-slate-200 px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                <Filter size={14}/> Filter
              </button>
              <button className="flex items-center gap-2 text-[11px] font-bold border border-slate-200 px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-50 transition-all shadow-sm font-[Inter]">
                <Download size={14}/> Export
              </button>
            </div>
          </div>

          <div className="flex p-4 gap-4 bg-slate-100/50 border-b border-slate-100">
            <div className="flex-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between group hover:border-emerald-200 transition-all">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Total Cashed In</p>
                <h3 className="text-2xl font-black text-emerald-600 tracking-tighter tabular-nums">৳{cashSummaryData.totalIn}</h3>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <ArrowDownRight size={22} strokeWidth={2.5}/>
              </div>
            </div>

            <div className="flex-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between group hover:border-rose-200 transition-all">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Total Cashed Out</p>
                <h3 className="text-2xl font-black text-rose-500 tracking-tighter tabular-nums">৳{cashSummaryData.totalOut}</h3>
              </div>
              <div className="p-3 bg-rose-50 rounded-xl text-rose-500">
                <ArrowUpRight size={22} strokeWidth={2.5}/>
              </div>
            </div>

            <div className="flex-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between group hover:border-blue-200 transition-all">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Net Balance</p>
                <h3 className="text-2xl font-black text-slate-800 tracking-tighter tabular-nums">৳{cashSummaryData.netTotal}</h3>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
                <RefreshCw size={22} strokeWidth={2.5} className="text-blue-600"/>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-8">
            {cashSummaryData.currencies.map((currency) => (
              <div key={currency.code} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <div className="bg-blue-100/50 px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 text-blue-600 font-bold text-sm border border-blue-100/50 shadow-sm">
                      {currency.code === 'BDT' ? '৳' : currency.code === 'MYR' ? 'RM' : '$'}
                    </div>
                    <span className="text-sm font-bold text-blue-600 tracking-tight">{currency.code} - {currency.name}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">{currency.ops} operations</span>
                </div>
                
                <table className="w-full text-left">
                  <thead className="bg-[#FAFBFC] border-b border-slate-50">
                    <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      <th className="px-6 py-4">Transaction Method</th>
                      <th className="px-6 py-4 text-right">Cashed In</th>
                      <th className="px-6 py-4 text-right">Cashed Out</th>
                      <th className="px-6 py-4 text-right">Cashed In (BDT)</th>
                      <th className="px-6 py-4 text-right text-rose-500">Cashed Out (BDT)</th>
                      <th className="px-6 py-4 text-right text-blue-600">Net Balance (BDT)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {currency.methods.map((method, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-6 py-4 min-w-[200px]">
                          <button 
                            onClick={() => setSelectedMethodDetails(method.name)}
                            className="flex items-center gap-3 w-full text-left"
                          >
                            <div className="w-1.5 h-6 bg-slate-200 rounded-full group-hover:bg-blue-500 transition-all duration-300" />
                            <div className="flex flex-col">
                              <span className="text-[13px] font-bold text-blue-600 hover:text-blue-800 tracking-tight leading-none mb-1 text-nowrap underline decoration-blue-200 underline-offset-4">{method.name}</span>
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider text-nowrap">{method.ops} Operations</span>
                            </div>
                          </button>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-[12px] font-medium text-slate-500 tabular-nums">{method.in}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className="text-[12px] font-medium text-slate-500 tabular-nums">{method.out}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex flex-col items-end">
                            <span className="text-[13px] font-black text-emerald-600 tracking-tight tabular-nums items-center flex gap-1">
                              <ArrowDownCircle size={10} className="text-emerald-400" />
                              ৳{method.inBdt}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex flex-col items-end">
                            <span className="text-[13px] font-black text-rose-500 tracking-tight tabular-nums items-center flex gap-1">
                              <ArrowUpCircle size={10} className="text-rose-300" />
                              ৳{method.outBdt}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="bg-blue-50/50 px-3 py-1.5 rounded-lg border border-blue-100/50 inline-block">
                            <span className="text-[13px] font-black text-blue-700 tracking-tight tabular-nums">৳{method.balanceBdt}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#F9FAFB] border-t border-blue-100/50">
                    <tr className="bg-slate-50/50 font-bold border-t-2 border-slate-100">
                      <td className="px-6 py-5">
                        <div className="flex flex-col">
                          <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Currency Subtotal</span>
                          <span className="text-[13px] font-bold text-slate-700 tracking-tight">{currency.subtotalOps} Total Ops</span>
                        </div>
                      </td>
                      <td colSpan="2" className="px-6 py-5" />
                      <td className="px-6 py-5 text-right">
                        <span className="text-[14px] font-black text-emerald-600 tracking-tight tabular-nums">৳{currency.subtotalInBdt}</span>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <span className="text-[14px] font-black text-rose-500 tracking-tight tabular-nums">৳{currency.subtotalOutBdt}</span>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <span className="text-[14px] font-black text-blue-600 tracking-tight tabular-nums">৳{currency.subtotalBalanceBdt}</span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ))}
          </div>

          {/* Grand Total Footer Area for Cash Summary */}
          <div className="bg-[#F9FAFB] border-t border-slate-200 p-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-white border border-slate-200 text-blue-600 shadow-sm">
                <span className="text-xl font-bold font-[Inter]">৳</span>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-800 tracking-tight">Grand Total Balance</h4>
                <p className="text-[10px] text-slate-400 font-medium">All currencies converted to BDT</p>
              </div>
            </div>

            <div className="flex items-center gap-12">
              <div className="text-right">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Cashed In</p>
                <p className="text-lg font-black text-slate-800 tracking-tight tabular-nums">৳{cashSummaryData.totalIn}</p>
              </div>
              <div className="text-right">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Cashed Out</p>
                <p className="text-lg font-black text-slate-800 tracking-tight tabular-nums">৳{cashSummaryData.totalOut}</p>
              </div>
              <div className="bg-blue-50 px-6 py-4 rounded-2xl border border-blue-100/50 text-right">
                <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-1">Net Balance</p>
                <p className="text-2xl font-black text-slate-900 tracking-tighter tabular-nums">৳{cashSummaryData.netTotal}</p>
              </div>
            </div>
          </div>
        </Card>
        )}

        {/* Sales Summary Report Section - Cash Sales Only */}
        {activeSubTab === 'Cash Sales' && hasSearched && 
        <Card className="max-w-7xl mx-auto p-0 mb-16 overflow-hidden">
          <div className="p-5 flex justify-between items-center bg-white border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 rounded-xl text-blue-600 shadow-sm border border-blue-100/50">
                <LayoutGrid size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800 tracking-tight">Sales Summary Report</h2>
                <p className="text-[10px] text-slate-400 font-medium">Detailed breakdown of sales and refunds</p>
              </div>
            </div>
          </div>

          <div className="flex p-4 gap-4 bg-slate-100/50 border-b border-slate-100">
            <div className="flex-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between group hover:border-emerald-200 transition-all">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Net Cash Down Total</p>
                <h3 className="text-2xl font-black text-emerald-600 tracking-tighter tabular-nums">
                  ৳{formatCurrency(salesSummaryData.sales.cashDown.totalAfterCommission - salesSummaryData.refund.cashDown.totalAfterCommission)}
                </h3>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <ArrowDownRight size={22} strokeWidth={2.5}/>
              </div>
            </div>

            <div className="flex-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between group hover:border-blue-200 transition-all">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Net On Account Total</p>
                <h3 className="text-2xl font-black text-blue-600 tracking-tighter tabular-nums">
                  ৳{formatCurrency(salesSummaryData.sales.onAccount.totalAfterCommission - salesSummaryData.refund.onAccount.totalAfterCommission)}
                </h3>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl text-blue-600">
                <RefreshCw size={22} strokeWidth={2.5} className="text-blue-600"/>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-8">
            {/* Sales Table Section */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="bg-blue-100/50 px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 text-blue-600 border border-blue-100/50 shadow-sm">
                    <ArrowUpRight size={16} />
                  </div>
                  <span className="text-sm font-bold text-blue-600 tracking-tight">Sales</span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium tracking-tight">1623 operations</span>
              </div>
              <table className="w-full text-left table-fixed">
                <thead className="bg-[#FAFBFC] border-b border-slate-50">
                  <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="w-[40%] px-8 py-4">Description</th>
                    <th className="w-[30%] px-8 py-4 text-right">Cash Down (BDT)</th>
                    <th className="w-[30%] px-8 py-4 text-right">On Account (BDT)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-[13px]">
                  {[
                    { label: 'Total base fare : ', key: 'baseFare' },
                    { label: 'Total taxes : ', key: 'taxes' },
                    { label: 'Total inc. taxes : ', key: 'totalIncTaxes' },
                    { label: 'Total commission : ', key: 'commission' },
                    { label: 'Total after commission : ', key: 'totalAfterCommission' }
                  ].map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-8 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-1 h-5 bg-slate-200 rounded-full group-hover:bg-blue-400 transition-colors" />
                          <span className="font-bold text-slate-700">{row.label}</span>
                        </div>
                      </td>
                      <td className="px-8 py-4 text-right font-bold text-emerald-600 tracking-tight">৳{formatCurrency(salesSummaryData.sales.cashDown[row.key])}</td>
                      <td className="px-8 py-4 text-right font-bold text-blue-600 tracking-tight">৳{formatCurrency(salesSummaryData.sales.onAccount[row.key])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Refund Table Section */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="bg-blue-100/50 px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-50 text-blue-600 border border-blue-100/50 shadow-sm">
                    <ArrowDownRight size={16} />
                  </div>
                  <span className="text-sm font-bold text-blue-600 tracking-tight">Refund</span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium tracking-tight">1623 operations</span>
              </div>
              <table className="w-full text-left table-fixed">
                <thead className="bg-[#FAFBFC] border-b border-slate-50">
                  <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="w-[40%] px-8 py-4">Description</th>
                    <th className="w-[30%] px-8 py-4 text-right">Cash Down (BDT)</th>
                    <th className="w-[30%] px-8 py-4 text-right">On Account (BDT)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-[13px]">
                  {[
                    { label: 'Total base fare : ', key: 'baseFare' },
                    { label: 'Total taxes : ', key: 'taxes' },
                    { label: 'Total inc. taxes : ', key: 'totalIncTaxes' },
                    { label: 'Total commission : ', key: 'commission' },
                    { label: 'Total after commission : ', key: 'totalAfterCommission' }
                  ].map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-8 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-1 h-5 bg-slate-200 rounded-full group-hover:bg-blue-400 transition-colors" />
                          <span className="font-bold text-slate-700">{row.label}</span>
                        </div>
                      </td>
                      <td className="px-8 py-4 text-right font-bold text-emerald-600 tracking-tight">৳{formatCurrency(salesSummaryData.refund.cashDown[row.key])}</td>
                      <td className="px-8 py-4 text-right font-bold text-blue-600 tracking-tight">৳{formatCurrency(salesSummaryData.refund.onAccount[row.key])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Grand Total Footer Area */}
          <div className="bg-[#F9FAFB] border-t border-slate-200">
            <table className="w-full table-fixed">
              <tbody>
                <tr>
                  <td className="w-[40%] px-8 py-8">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200 text-blue-600 shadow-sm">
                        <span className="text-lg font-bold font-[Inter]">৳</span>
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 tracking-tight">Grand Total Balance</h4>
                        <p className="text-[9px] text-slate-400 font-medium">Net performance across all modules</p>
                      </div>
                    </div>
                  </td>
                  <td className="w-[30%] px-8 py-8 text-right bg-emerald-50/20 border-l border-slate-100">
                    <div className="inline-block px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-100/50">
                      <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Cash Down Balance</p>
                      <p className="text-xl font-black text-slate-900 tracking-tight tabular-nums">
                        ৳{formatCurrency(salesSummaryData.sales.cashDown.totalAfterCommission - salesSummaryData.refund.cashDown.totalAfterCommission)}
                      </p>
                    </div>
                  </td>
                  <td className="w-[30%] px-8 py-8 text-right bg-blue-50/20 border-l border-slate-100">
                    <div className="inline-block px-4 py-2 rounded-xl bg-blue-50 border border-blue-100/50">
                      <p className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-1">On Account Balance</p>
                      <p className="text-xl font-black text-slate-900 tracking-tight tabular-nums">
                        ৳{formatCurrency(salesSummaryData.sales.onAccount.totalAfterCommission - salesSummaryData.refund.onAccount.totalAfterCommission)}
                      </p>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
        }
      </main>

      <TransactionDetailModal 
        method={selectedMethodDetails} 
        onClose={() => setSelectedMethodDetails(null)} 
      />
    </div>
  );
};

export default CashboxClosing;