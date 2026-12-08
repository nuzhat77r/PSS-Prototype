import React, { useState, useRef, useEffect } from 'react';
import { Inbox, X, Move, ChevronRight, ChevronLeft, AlertCircle, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getWaitlistEntries } from '../utils/waitlist';

const queueItems = [
  { id: 'q-messages', label: 'Message(s) to handle', count: 71890, path: '#' },
  { id: 'q-ssim', label: 'SSIM Message(s) to handle', count: 0, path: '#' },
  { id: 'q-avs', label: 'AVS Message(s) to handle', count: 0, path: '#' },
  { id: 'q-booking', label: 'Booking(s) waiting', count: 36, path: '#' },
  { id: 'q-reval', label: 'Revalidation to handle', count: 0, path: '#' },
  { id: 'q-option', label: 'Option PNRs', count: 95, path: '#' },
  { id: 'q-group-opt', label: 'Group Option PNRs', count: 30, path: '#' },
  { id: 'q-ssr', label: 'SSR to handle', count: 32, path: '#' },
  { id: 'q-dcs', label: 'DCS Message(s)', count: 1275, path: '#' },
  { id: 'q-duplicate', label: 'Duplicate(s) to handle', count: 123, path: '#' },
  { id: 'q-blacklist', label: 'Blacklist/whitelist alerts', count: 2, path: '#' },
  { id: 'q-agency-pend', label: 'Agencies pending accred', count: 4714, path: '#' },
  { id: 'q-refund', label: 'Refund request', count: 0, path: '#' },
  { id: 'q-schedule', label: 'Schedule Change', count: 14, path: '#' },
];

const QueueWidget = ({ onOpenWaitlist }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [position, setPosition] = useState({ x: window.innerWidth - 80, y: window.innerHeight / 2 - 25 });
  const [isDragging, setIsDragging] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [dummyData, setDummyData] = useState([]);
  const [waitlistCounts, setWaitlistCounts] = useState({ waiting: 0, needsAttention: 0 });

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const initialPosRef = useRef({ x: 0, y: 0 });

  const navigate = useNavigate();

  useEffect(() => {
    const handleResize = () => {
      setPosition(prev => ({
        x: Math.min(prev.x, window.innerWidth - 60),
        y: Math.min(prev.y, window.innerHeight - 60)
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Real waitlist counts — "needs attention" is a promoted-to-PNR entry the queue hasn't
  // seen yet, since that's the case that actually requires someone to go confirm payment.
  useEffect(() => {
    let cancelled = false;
    const loadWaitlistCounts = () => {
      getWaitlistEntries().then((entries) => {
        if (cancelled) return;
        setWaitlistCounts({
          waiting: entries.filter((w) => w.status === 'WAITLISTED').length,
          needsAttention: entries.filter((w) => w.status === 'PNR_CREATED' && !w.notified).length,
        });
      });
    };
    loadWaitlistCounts();
    const interval = setInterval(loadWaitlistCounts, 30000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  const handlePointerDown = (e) => {
    // Prevent drag initiation if clicking on a button or interactive element inside the drag handle
    if (e.target.closest('button')) return;

    isDraggingRef.current = false;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    initialPosRef.current = { x: position.x, y: position.y };

    const handlePointerMove = (moveEvent) => {
      const dx = moveEvent.clientX - dragStartRef.current.x;
      const dy = moveEvent.clientY - dragStartRef.current.y;
      
      // Threshold to distinguish click from drag
      if (!isDraggingRef.current && Math.sqrt(dx * dx + dy * dy) > 3) {
        isDraggingRef.current = true;
        setIsDragging(true);
      }

      if (isDraggingRef.current) {
        const maxX = window.innerWidth - 48; // Width of FAB
        const maxY = window.innerHeight - 48; // Height of FAB
        let newX = Math.max(0, Math.min(initialPosRef.current.x + dx, maxX));
        let newY = Math.max(0, Math.min(initialPosRef.current.y + dy, maxY));
        setPosition({ x: newX, y: newY });
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      
      // Reset drag state after a tiny delay so click events can read it if needed
      setTimeout(() => setIsDragging(false), 0);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const handleFabClick = () => {
    if (isDraggingRef.current) return;
    setIsExpanded(true);
    setSelectedCategory(null);
  };

  const handleCategoryClick = (e, item) => {
    e.stopPropagation();
    if (item.id === 'q-waitlist') {
      setIsExpanded(false);
      setSelectedCategory(null);
      onOpenWaitlist?.();
      return;
    }
    if (item.count === 0) return;

    const count = Math.min(item.count, 20);
    const data = Array.from({ length: count }).map((_, i) => ({
      id: `${item.id}-${i}`,
      ref: `REF-${Math.floor(100000 + Math.random() * 900000)}`,
      date: new Date(Date.now() - Math.random() * 86400000 * 5).toLocaleDateString(),
      status: i % 4 === 0 ? 'Urgent' : 'Pending',
      desc: `Action required for ${item.label.replace('(s)', '').toLowerCase()}`
    }));
    
    setDummyData(data);
    setSelectedCategory(item);
  };

  // Determine expansion direction based on anchor position
  const anchorCenterX = position.x + 24;
  const anchorCenterY = position.y + 24;
  const isRightHalf = anchorCenterX > window.innerWidth / 2;
  const isBottomHalf = anchorCenterY > window.innerHeight / 2;

  return (
    <div
      className="fixed z-[300]"
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
    >
      {/* Collapsed State: Small FAB */}
      {!isExpanded && (
        <div 
          onPointerDown={handlePointerDown}
          onClick={handleFabClick}
          className={`relative group w-14 h-14 rounded-full bg-white/95 backdrop-blur-lg border border-slate-200/60 shadow-[0_8px_30px_rgb(0,0,0,0.12)] flex items-center justify-center transition-all duration-300 ${isDragging ? 'cursor-grabbing scale-105 shadow-[0_15px_40px_rgb(0,0,0,0.2)]' : 'cursor-pointer hover:scale-110 hover:shadow-[0_15px_40px_rgb(0,0,0,0.15)] hover:bg-white'}`}
          style={{ touchAction: 'none' }}
        >
          <Inbox size={24} className="text-indigo-600 drop-shadow-sm" strokeWidth={1.5} />
          <div className="absolute top-0 right-0 w-4 h-4 bg-rose-500 rounded-full border-2 border-white flex items-center justify-center shadow-md">
            <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
          </div>
          <div className="absolute top-full mt-3 bg-white text-slate-700 text-[10px] font-bold px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all pointer-events-none tracking-widest uppercase whitespace-nowrap shadow-xl border border-slate-100 transform translate-y-2 group-hover:translate-y-0">
            Active Queue
          </div>
        </div>
      )}

      {/* Expanded State: Drawer Panel */}
      {isExpanded && (
        <div 
          className="absolute bg-white/95 backdrop-blur-2xl border border-slate-200/80 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.15)] rounded-2xl overflow-hidden flex flex-col transition-all duration-300 animate-in fade-in zoom-in-95 ring-1 ring-black/5"
          style={{ 
            width: '280px',
            height: 'min(480px, 80vh)',
            ...(isRightHalf ? { right: 0 } : { left: 0 }),
            ...(isBottomHalf ? { bottom: 0 } : { top: 0 }),
          }}
        >
          {/* Header (Drag Handle) */}
          <div 
            onPointerDown={handlePointerDown}
            className={`drag-handle relative bg-gradient-to-br from-indigo-50/90 to-white/90 text-slate-800 p-3 flex items-center justify-between border-b border-indigo-100/50 overflow-hidden ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{ touchAction: 'none' }}
          >
            {/* Subtle decorative blob */}
            <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-100/50 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none" />
            
            <div className="relative flex items-center gap-2.5 z-10">
              {selectedCategory ? (
                <button 
                  onClick={(e) => { e.stopPropagation(); setSelectedCategory(null); }}
                  className="p-1 bg-white/60 hover:bg-white rounded-lg transition-all shadow-sm border border-slate-100 hover:border-indigo-200 hover:text-indigo-600"
                >
                  <ChevronLeft size={16} />
                </button>
              ) : (
                <div className="p-1.5 bg-indigo-100/80 rounded-lg pointer-events-none shadow-sm border border-indigo-50">
                  <Inbox size={16} className="text-indigo-600" />
                </div>
              )}
              
              <div className="pointer-events-none">
                <h3 className="text-xs font-black tracking-tight text-indigo-950 truncate max-w-[140px]">
                  {selectedCategory ? selectedCategory.label : 'Active Queue'}
                </h3>
                <p className="text-[9px] text-indigo-400 font-bold uppercase tracking-widest mt-0.5 flex items-center gap-1">
                  {selectedCategory ? (
                    <><div className="w-1 h-1 rounded-full bg-indigo-400" /> {selectedCategory.count} Items</>
                  ) : (
                    'Drag to move'
                  )}
                </p>
              </div>
            </div>
            <div className="relative flex items-center gap-1.5 z-10">
              <Move size={12} className="text-indigo-300 hidden sm:block pointer-events-none" />
              <button 
                onClick={(e) => { e.stopPropagation(); setIsExpanded(false); setSelectedCategory(null); }}
                className="p-1 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-colors text-slate-400"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-2 custom-scrollbar bg-slate-50/30">
            
            {/* Category List View */}
            {!selectedCategory && (
              <div className="space-y-1">
                <button
                  onClick={(e) => handleCategoryClick(e, { id: 'q-waitlist', count: waitlistCounts.waiting + waitlistCounts.needsAttention })}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl transition-all border border-white hover:border-amber-200 hover:bg-amber-50/50 bg-white shadow-sm hover:shadow-md group"
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 shadow-sm ${waitlistCounts.needsAttention > 0 ? 'bg-rose-500 shadow-rose-200 animate-pulse' : 'bg-amber-500 shadow-amber-200'}`} />
                    <span className="text-[11px] truncate font-bold text-slate-700 group-hover:text-amber-900 transition-colors">
                      Waitlist queue
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {waitlistCounts.needsAttention > 0 && (
                      <span className="bg-rose-50 text-rose-700 border border-rose-100 text-[9px] font-black px-2 py-0.5 rounded-md shadow-sm">
                        {waitlistCounts.needsAttention} new booking{waitlistCounts.needsAttention > 1 ? 's' : ''}
                      </span>
                    )}
                    <span className="bg-amber-50 text-amber-700 border border-amber-100 text-[9px] font-black px-2 py-0.5 rounded-md shadow-sm">
                      {waitlistCounts.waiting}
                    </span>
                    <ChevronRight size={12} className="text-amber-300 group-hover:text-amber-500 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
                {queueItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={(e) => handleCategoryClick(e, item)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl transition-all border ${
                      item.count > 0 
                        ? 'border-white hover:border-indigo-200 hover:bg-indigo-50/50 bg-white shadow-sm hover:shadow-md group' 
                        : 'border-transparent hover:bg-white/50 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 shadow-sm ${item.count > 0 ? 'bg-indigo-500 shadow-indigo-200' : 'bg-slate-300'}`} />
                      <span className={`text-[11px] truncate ${item.count > 0 ? 'font-bold text-slate-700 group-hover:text-indigo-900 transition-colors' : 'font-medium text-slate-500'}`}>
                        {item.label}
                      </span>
                    </div>
                    {item.count > 0 && (
                      <div className="flex items-center gap-1.5">
                        <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 text-[9px] font-black px-2 py-0.5 rounded-md shadow-sm">
                          {item.count.toLocaleString()}
                        </span>
                        <ChevronRight size={12} className="text-indigo-300 group-hover:text-indigo-500 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    )}
                    {item.count === 0 && (
                      <span className="text-[9px] font-bold text-slate-400">0</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* Detail View (Dummy Data) */}
            {selectedCategory && (
              <div className="space-y-2 animate-in fade-in slide-in-from-right-4 duration-300">
                <div className="mb-2 px-1 flex items-center justify-between">
                  <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                    <div className="w-1 h-2.5 bg-indigo-400 rounded-full" />
                    Recent Items
                  </span>
                  <span className="text-[9px] text-slate-400 font-medium">Showing top {dummyData.length}</span>
                </div>
                {dummyData.map((data) => (
                  <div key={data.id} className="bg-white border border-slate-100 rounded-xl p-3 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all cursor-pointer group">
                    <div className="flex justify-between items-start mb-1.5">
                      <span className="text-[11px] font-black text-slate-800 tracking-tight">{data.ref}</span>
                      <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wider shadow-sm ${
                        data.status === 'Urgent' ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      }`}>
                        {data.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mb-2 leading-relaxed">{data.desc}</p>
                    <div className="flex items-center gap-3 text-[9px] text-slate-400 font-medium pt-1.5 border-t border-slate-50">
                      <div className="flex items-center gap-1">
                        <Clock size={10} className="text-slate-300" />
                        {data.date}
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all text-indigo-600 ml-auto font-bold transform translate-x-1 group-hover:translate-x-0">
                        View Details <ChevronRight size={10} />
                      </div>
                    </div>
                  </div>
                ))}
                {selectedCategory.count > dummyData.length && (
                  <button className="w-full py-2.5 mt-1.5 text-[10px] font-black text-indigo-600 bg-white border border-indigo-100 hover:bg-indigo-50 hover:border-indigo-200 shadow-sm rounded-lg transition-all">
                    Load More ({selectedCategory.count - dummyData.length})
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-2 bg-white border-t border-slate-100 flex justify-center shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.02)]">
            <button 
              onClick={(e) => { e.stopPropagation(); setIsExpanded(false); setSelectedCategory(null); }}
              className="text-[9px] font-bold text-slate-400 hover:text-indigo-600 transition-colors uppercase tracking-widest flex items-center gap-1 py-1"
            >
              <ChevronLeft size={10} className="rotate-90" />
              Collapse Drawer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default QueueWidget;
