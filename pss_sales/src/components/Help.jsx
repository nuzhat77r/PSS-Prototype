import React, { useState } from 'react';
import { HelpCircle, X, ExternalLink, Search, Plane, Users, LayoutGrid, Info, CheckCircle2, BookOpen, ChevronRight } from 'lucide-react';

const pageHelpContent = {
  search: {
    title: 'Flight Search Guides',
    icon: Search,
    description: 'Select a specific topic to view detailed documentation for Flight Search.',
    topics: [
      { id: 'route-date', label: 'Route & Date Input', path: '/#/support?guide=srs-sal-11-flight-search---route--date-input' },
      { id: 'pax-count', label: 'Passenger Count Selection', path: '/#/support?guide=srs-sal-12-flight-search---passenger-count-selection' },
      { id: 'term-av', label: 'Terminal AV Command', path: '/#/support?guide=srs-sal-15-flight-search---terminal-av-command' }
    ]
  },
  selection: {
    title: 'Flight Selection Guides',
    icon: Plane,
    description: 'Select a specific topic to view detailed documentation for Flight Selection and Fare Families.',
    topics: [
      { id: 'route-date', label: 'Route & Date Input', path: '/#/support?guide=srs-sal-11-flight-search---route--date-input' },
    ]
  },
  management: {
    title: 'Booking Management Guides',
    icon: LayoutGrid,
    description: 'Select a specific topic to view detailed documentation for Booking Management.',
    topics: [
      { id: 'pnr-gen', label: 'PNR Generation & Ticketing', path: '/#/support?guide=srs-sal-81-booking-confirmation---pnr-generation' },
    ]
  },
  customerProfiles: {
    title: 'Customer Profile Guides',
    icon: Users,
    description: 'Select a specific topic to view detailed documentation for Customer Management.',
    topics: [
      { id: 'create', label: 'How to Create a Customer', path: '/#/support?guide=srs-sal-32-customer-selection---create-new-customer' },
      { id: 'search', label: 'Search Existing Customer', path: '/#/support?guide=srs-sal-31-customer-selection---search-existing-customer' },
      { id: 'pax-info', label: 'Adding Passenger Information', path: '/#/support?guide=srs-sal-41-passenger-information---add-passenger' },
      { id: 'crm', label: 'CRM Tracking & Event Log', path: '/#/support?guide=srs-sal-141-crm---communication-event-log' }
    ]
  },
  cashbox: {
    title: 'Cashbox Guides',
    icon: LayoutGrid,
    description: 'Select a specific topic to view detailed documentation for Cashbox Management.',
    topics: [
      { id: 'open-close', label: 'Open/Close Cashbox', path: '/#/support?guide=srs-sal-121-cashbox---openclose' },
      { id: 'cash-in-out', label: 'Cash In/Out Operations', path: '/#/support?guide=srs-sal-122-cashbox---cash-inout' }
    ]
  },
  agencyDashboard: {
    title: 'Agency Management Guides',
    icon: Users,
    description: 'Select a specific topic to view detailed documentation for Agency operations.',
    topics: [
      { id: 'agency-mgmt', label: 'Agency Management (CRUD)', path: '/#/support?guide=srs-sal-131-agency---createreadupdatedelete' },
      { id: 'commission', label: 'Commission Configuration', path: '/#/support?guide=srs-sal-132-agency---commission-configuration' }
    ]
  },
  dashboard: {
    title: 'System Support',
    icon: Info,
    description: 'Welcome to the Dashboard. Please visit the Support Center for comprehensive guides.',
    topics: [
      { id: 'general', label: 'Go to Support Center', path: '/#/support' }
    ]
  }
};

const defaultHelp = {
  title: 'System Help',
  icon: Info,
  description: 'Welcome to the USBA PSS Portal. Browse the support center for more details.',
  topics: [
    { id: 'general', label: 'Go to Support Center', path: '/#/support' }
  ]
};

const Help = ({ currentPage }) => {
  const [isOpen, setIsOpen] = useState(false);
  
  let contentKey = currentPage;
  if (['customer', 'passenger'].includes(currentPage)) contentKey = 'selection';
  if (['adminDashboard'].includes(currentPage)) contentKey = 'dashboard';
  if (['agenciesList', 'commissionConfig', 'agencyDocManagement', 'allAgenciesDocs'].includes(currentPage)) contentKey = 'agencyDashboard';
  
  const content = pageHelpContent[contentKey] || defaultHelp;
  const Icon = content.icon;

  return (
    <>
      <div className="fixed bottom-[74px] right-6 z-[200] no-print">
        <button
          onClick={() => setIsOpen(true)}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 shadow-xl border-2 hover:scale-110 ${isOpen ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-white/90 border-slate-200 text-indigo-600 backdrop-blur-sm'}`}
          title="Page Help & Guide"
        >
          <HelpCircle size={20} strokeWidth={2.5} />
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-[250] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200" onClick={() => setIsOpen(false)}>
          <div 
            className="bg-white rounded-3xl shadow-2xl w-full max-w-sm flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shadow-inner">
                  <Icon size={16} strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-800 tracking-tight">{content.title}</h2>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-4 overflow-y-auto custom-scrollbar">
              <p className="text-[13px] text-slate-500 mb-4 px-1">{content.description}</p>
              
              <div className="space-y-1.5">
                {content.topics.map((topic) => (
                  <button
                    key={topic.id}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 transition-all group"
                    onClick={() => {
                      setIsOpen(false);
                      window.open(topic.path, '_blank');
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded-md bg-slate-100 text-slate-500 group-hover:bg-indigo-200 group-hover:text-indigo-700 flex items-center justify-center transition-colors">
                        <BookOpen size={13} />
                      </div>
                      <span className="text-sm font-bold text-slate-700 group-hover:text-indigo-800 transition-colors text-left">{topic.label}</span>
                    </div>
                    <ChevronRight size={16} className="text-slate-400 group-hover:text-indigo-500 transition-colors" />
                  </button>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 text-center">
              <button 
                onClick={() => {
                  setIsOpen(false);
                  window.open('/#/support', '_blank');
                }}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors hover:underline underline-offset-2"
              >
                Browse Full Documentation
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Help;
