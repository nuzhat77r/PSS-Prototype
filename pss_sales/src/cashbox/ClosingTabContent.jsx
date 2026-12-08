import React, { useState } from 'react';
import { FileText, Calendar, Clock, Eye } from 'lucide-react';

const Card = ({ className, children }) => (
  <div className={className}>{children}</div>
);

const ClosingTabContent = () => {
  const today = new Date().toISOString().split('T')[0];
  
  const [closingFromDate, setClosingFromDate] = useState(today);
  const [closingToDate, setClosingToDate] = useState('');
  const [closingFromTime, setClosingFromTime] = useState('00:00');
  const [closingToTime, setClosingToTime] = useState('');
  const [closingHasSearched, setClosingHasSearched] = useState(false);
  const [closingRecords, setClosingRecords] = useState([
    {
      id: 'closing-sample-1',
      pointOfSale: 'BO-1 Central Reservation',
      closingStartDate: `${today} 00:00:00`,
      closingEndDate: '',
      salesman: 'Hasnat Abu',
      closingType: 'By point of sale',
      closingCode: '',
    }
  ]);

  const handleCloseCashbox = () => {
    const now = new Date();
    const todayDate = now.toISOString().split('T')[0];
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const timeStr = `${hours}:${minutes}:${seconds}`;
    
    setClosingRecords(prev => {
      if (prev.length > 0) {
        const updated = [...prev];
        updated[0] = {
          ...updated[0],
          closingEndDate: `${todayDate} ${timeStr}`
        };
        return updated;
      }
      return prev;
    });
  };

  const handleSearch = () => {
    setClosingHasSearched(true);
  };

  const handleReset = () => {
    setClosingFromDate(today);
    setClosingToDate('');
    setClosingFromTime('00:00');
    setClosingToTime('');
    setClosingHasSearched(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-0">
      {/* Closing Tab Filter Section */}
      <Card className="max-w-7xl mx-auto p-6 mb-8 bg-white border border-slate-200 rounded-2xl shadow-lg">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 bg-blue-50 rounded-xl text-blue-600 shadow-sm border border-blue-100/50">
            <FileText size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 tracking-tight">Closing Search Filter</h3>
            <p className="text-[10px] text-slate-400 font-medium">Filter closing records</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          {/* Point of Sale */}
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Point of Sale</label>
            <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option>BO-1 Central Reservation</option>
              <option>BO-2 Banani</option>
              <option>BO-3 Uttara</option>
            </select>
          </div>

          {/* Agent */}
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Agent</label>
            <select className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option>All Agents</option>
              <option>Hasnat Abu</option>
              <option>Rahman Ali</option>
            </select>
          </div>

          {/* Period From */}
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Period From</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={closingFromDate}
                onChange={(e) => setClosingFromDate(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="time"
                value={closingFromTime}
                onChange={(e) => setClosingFromTime(e.target.value)}
                className="w-24 px-3 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Period To */}
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Period To</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={closingToDate}
                onChange={(e) => setClosingToDate(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="time"
                value={closingToTime}
                onChange={(e) => setClosingToTime(e.target.value)}
                className="w-24 px-3 py-2 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end">
          <button
            onClick={handleReset}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all uppercase tracking-wider"
          >
            Reset
          </button>
          <button
            onClick={handleSearch}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-200 transition-all uppercase tracking-wider"
          >
            Search
          </button>
        </div>
      </Card>

      {/* Closing Records Table */}
      {closingHasSearched && (
        <Card className="max-w-7xl mx-auto mb-8 overflow-hidden bg-white border border-slate-200 rounded-2xl shadow-lg">
          <div className="p-5 flex justify-between items-center bg-white border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 rounded-xl text-blue-600 shadow-sm border border-blue-100/50">
                <FileText size={20} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-800 tracking-tight">Closing Records</h2>
                <p className="text-[10px] text-slate-400 font-medium">Manage cashbox closing</p>
              </div>
            </div>
          </div>

          <table className="w-full text-left table-fixed">
            <thead className="bg-[#FAFBFC] border-b border-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="w-[10%] px-6 py-4">Action</th>
                <th className="w-[20%] px-6 py-4">Point of Sale</th>
                <th className="w-[20%] px-6 py-4">Closing Start Date</th>
                <th className="w-[20%] px-6 py-4">Closing End Date</th>
                <th className="w-[10%] px-6 py-4">Salesman</th>
                <th className="w-[12%] px-6 py-4">Closing Type</th>
                <th className="w-[8%] px-6 py-4">Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {closingRecords.map((record) => (
                <tr key={record.id} className="hover:bg-blue-50/30 transition-colors">
                  <td className="px-6 py-4">
                    <button className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="View file">
                      <Eye size={16} />
                    </button>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-semibold text-slate-800">{record.pointOfSale}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Calendar size={14} className="text-slate-400" />
                      <span className="text-xs font-semibold text-slate-800">{record.closingStartDate}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Clock size={14} className="text-slate-400" />
                      <span className="text-xs font-semibold text-slate-800">{record.closingEndDate || '—'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-semibold text-slate-800">{record.salesman}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-semibold text-slate-800">{record.closingType}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-semibold text-slate-400">{record.closingCode || '—'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end">
            <button
              onClick={handleCloseCashbox}
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-200 transition-all uppercase tracking-wider active:scale-95"
            >
              Close Cashbox & Export
            </button>
          </div>
        </Card>
      )}
    </div>
  );
};

export default ClosingTabContent;
