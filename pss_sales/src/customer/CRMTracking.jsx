import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import MessageContentModal from './MessageContentModal';

import { getMessages } from '../services/api';
import { 
  Search, Filter, ChevronDown, ChevronUp, Mail, Phone, MessageSquare, 
  Plane, Calendar, User, FileText, Clock, Send, AlertCircle, Eye 
} from 'lucide-react';

const CRMTracking = ({ onBookingClick, onSearchClick, onCashboxClick, onViewPNR }) => {
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [filters, setFilters] = useState({
    eventType: '',
    messageStatus: '',
    channel: '',
    flight: '',
    departureAirport: '',
    arrivalAirport: '',
    departureDateFrom: '',
    departureDateTo: '',
    contactName: '',
    pnr: '',
    creationDateFrom: '',
    creationDateTo: '',
    sentDateFrom: '',
    sentDateTo: ''
  });

  useEffect(() => {
    fetchMessages();
  }, []);

  const fetchMessages = async () => {
    setIsLoading(true);
    try {
      const data = await getMessages();
      setEvents(data);
    } catch (error) {
      console.error("Failed to fetch CRM messages", error);
    } finally {
      setIsLoading(false);
    }
  };


  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const resetFilters = () => {
    setFilters({
      eventType: '',
      messageStatus: '',
      channel: '',
      flight: '',
      departureAirport: '',
      arrivalAirport: '',
      departureDateFrom: '',
      departureDateTo: '',
      contactName: '',
      pnr: '',
      creationDateFrom: '',
      creationDateTo: '',
      sentDateFrom: '',
      sentDateTo: ''
    });
  };

  // Filter events based on search and filters
  const accessiblePnrs = events.map(e => e.pnr);

  const filteredEvents = events.filter(event => {
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || 
      event.contactName.toLowerCase().includes(searchLower) ||
      event.pnr.toLowerCase().includes(searchLower) ||
      event.email.toLowerCase().includes(searchLower) ||
      event.eventType.toLowerCase().includes(searchLower);

    const matchesFilters = 
      (!filters.eventType || event.eventType.includes(filters.eventType)) &&
      (!filters.messageStatus || event.messageStatus === filters.messageStatus) &&
      (!filters.channel || event.channel === filters.channel) &&
      (!filters.flight || event.flight.includes(filters.flight)) &&
      (!filters.departureAirport || event.departureAirport === filters.departureAirport) &&
      (!filters.arrivalAirport || event.arrivalAirport === filters.arrivalAirport) &&
      (!filters.contactName || event.contactName.toLowerCase().includes(filters.contactName.toLowerCase())) &&
      (!filters.pnr || event.pnr.toLowerCase().includes(filters.pnr.toLowerCase())) &&
      (!filters.departureDateFrom || (event.departureDate && new Date(event.departureDate) >= new Date(filters.departureDateFrom))) &&
      (!filters.departureDateTo || (event.departureDate && new Date(event.departureDate) <= new Date(filters.departureDateTo))) &&
      (!filters.creationDateFrom || (event.creationDate && new Date(event.creationDate) >= new Date(filters.creationDateFrom))) &&
      (!filters.creationDateTo || (event.creationDate && new Date(event.creationDate) <= new Date(filters.creationDateTo))) &&
      (!filters.sentDateFrom || (event.sentDate && new Date(event.sentDate) >= new Date(filters.sentDateFrom))) &&
      (!filters.sentDateTo || (event.sentDate && new Date(event.sentDate) <= new Date(filters.sentDateTo)));

    return matchesSearch && matchesFilters;
  });

  const getStatusBadge = (status) => {
    const styles = {
      'Sent': 'bg-emerald-50 text-emerald-700 border-emerald-200',
      'Pending': 'bg-amber-50 text-amber-700 border-amber-200',
      'Failed': 'bg-red-50 text-red-700 border-red-200'
    };
    return styles[status] || 'bg-slate-50 text-slate-700 border-slate-200';
  };

  const getChannelIcon = (channel) => {
    switch(channel) {
      case 'Email': return <Mail size={14} />;
      case 'SMS': return <MessageSquare size={14} />;
      case 'WhatsApp': return <Phone size={14} />;
      default: return <MessageSquare size={14} />;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] theme-container relative overflow-hidden">
      <div className="theme-ambient"><span /><span /><span /></div>
      <Header 
        activeTab="customers" 
        onBookingClick={onBookingClick} 
        onSearchClick={onSearchClick}
        onCashboxClick={onCashboxClick}
      />
      
      <main className="container py-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">CRM Tracking</h1>
          <p className="text-slate-500 text-sm">Monitor customer communication events and message delivery status</p>
        </div>

        {/* Search Bar */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-4">
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 size-5" />
              <input 
                type="text" 
                placeholder="Search by contact name, PNR, email, or event type..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none w-full transition-all"
              />
            </div>
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={`flex items-center gap-2 px-4 py-3 rounded-lg font-bold text-sm transition-all ${
                isFilterOpen 
                  ? 'bg-blue-600 text-white shadow-lg' 
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Filter size={16} />
              Filters
              {isFilterOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>
        </div>

        {/* Expandable Filters */}
        {isFilterOpen && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 mb-4 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800">Advanced Filters</h3>
              <button 
                onClick={resetFilters}
                className="text-xs font-bold text-slate-400 hover:text-slate-800 transition-colors"
              >
                Reset All
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {/* Event Type */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Event Type</label>
                <select
                  name="eventType"
                  value={filters.eventType}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Types</option>
                  <option value="Ticket Issued">Ticket Issued</option>
                  <option value="Ticket Reissued">Ticket Reissued/Exchanged</option>
                  <option value="Ticket Cancellation">Ticket Cancellation</option>
                </select>
              </div>

              {/* Message Status */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Message Status</label>
                <select
                  name="messageStatus"
                  value={filters.messageStatus}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Statuses</option>
                  <option value="Sent">Sent</option>
                  <option value="Pending">Pending</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>

              {/* Channel */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Channel</label>
                <select
                  name="channel"
                  value={filters.channel}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Channels</option>
                  <option value="Email">Email</option>
                  <option value="SMS">SMS</option>
                  <option value="WhatsApp">WhatsApp</option>
                </select>
              </div>

              {/* Flight */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Flight</label>
                <input
                  type="text"
                  name="flight"
                  value={filters.flight}
                  onChange={handleFilterChange}
                  placeholder="e.g., BS101"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Departure Airport */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Departure Airport</label>
                <input
                  type="text"
                  name="departureAirport"
                  value={filters.departureAirport}
                  onChange={handleFilterChange}
                  placeholder="e.g., DAC"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Arrival Airport */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Arrival Airport</label>
                <input
                  type="text"
                  name="arrivalAirport"
                  value={filters.arrivalAirport}
                  onChange={handleFilterChange}
                  placeholder="e.g., DXB"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Contact Name */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Contact Name</label>
                <input
                  type="text"
                  name="contactName"
                  value={filters.contactName}
                  onChange={handleFilterChange}
                  placeholder="e.g., Abdullah"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* PNR */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">PNR</label>
                <input
                  type="text"
                  name="pnr"
                  value={filters.pnr}
                  onChange={handleFilterChange}
                  placeholder="e.g., ZMQUY5"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Message Creation Date Range */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Created From</label>
                <input
                  type="date"
                  name="creationDateFrom"
                  value={filters.creationDateFrom}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Created To</label>
                <input
                  type="date"
                  name="creationDateTo"
                  value={filters.creationDateTo}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Message Sent Date Range */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Sent From</label>
                <input
                  type="date"
                  name="sentDateFrom"
                  value={filters.sentDateFrom}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Sent To</label>
                <input
                  type="date"
                  name="sentDateTo"
                  value={filters.sentDateTo}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Flight Date Range (LT) */}
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Flights From (LT)</label>
                <input
                  type="date"
                  name="departureDateFrom"
                  value={filters.departureDateFrom}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Flights To (LT)</label>
                <input
                  type="date"
                  name="departureDateTo"
                  value={filters.departureDateTo}
                  onChange={handleFilterChange}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Results Count */}
        <div className="mb-4 text-sm text-slate-600">
          Showing <span className="font-bold text-slate-900">{filteredEvents.length}</span> of <span className="font-bold">{events.length}</span> events
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-32">Type of Event</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-24">Status</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-20">Channel</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-20">Flight</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-24">Route</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-24">Dep. Date</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-24">Arr. Date</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-32">Contact Name</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-20">PNR</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center w-16">Attempts</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-24">Exp. Date</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-32">Creation Date</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider w-32">Sent Date</th>
                  <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center w-20">Content</th>
                  {/* <th className="p-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-center w-16">Email</th> */}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="p-12 text-center text-slate-400">
                      <AlertCircle className="size-8 mx-auto mb-2 opacity-20" />
                      No events found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredEvents.map((event) => (
                    <tr key={event.id} className="hover:bg-blue-50/50 transition-colors">
                      <td className="p-2">
                        <span className="font-medium text-slate-700 text-[11px]">{event.eventType}</span>
                      </td>
                      <td className="p-2">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border whitespace-nowrap ${getStatusBadge(event.messageStatus)}`}>
                          {event.messageStatus}
                        </span>
                      </td>
                      <td className="p-2">
                        <div className="flex items-center gap-1 text-slate-600">
                          {getChannelIcon(event.channel)}
                          <span className="text-[11px]">{event.channel}</span>
                        </div>
                      </td>
                      <td className="p-2">
                        <span className="font-mono font-bold text-slate-700 text-[11px]">{event.flight}</span>
                      </td>
                      <td className="p-2">
                        <div className="text-slate-600 font-medium text-[11px]">
                          {event.departureAirport} → {event.arrivalAirport}
                        </div>
                      </td>
                      <td className="p-2 text-slate-600 text-[11px]">{event.departureDate}</td>
                      <td className="p-2 text-slate-600 text-[11px]">{event.arrivalDate}</td>
                      <td className="p-2">
                        <div className="flex items-center gap-1.5">
                          <User size={11} className="text-slate-400 shrink-0" />
                          <span className="font-medium text-slate-700 text-[11px]">{event.contactName}</span>
                        </div>
                      </td>
                      <td className="p-2">
                        <button 
                          onClick={() => onViewPNR({ pnr: event.pnr })}
                          className="font-mono text-[10px] bg-slate-100 hover:bg-blue-100 px-1.5 py-0.5 rounded border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-700 font-bold transition-all cursor-pointer"
                        >
                          {event.pnr}
                        </button>
                      </td>
                      <td className="p-2 text-center">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px]">
                          {event.attempts}
                        </span>
                      </td>
                      <td className="p-2 text-slate-600 text-[11px]">{event.expirationDate}</td>
                      <td className="p-2">
                        <div className="flex items-center gap-1 text-slate-600 text-[10px]">
                          <Clock size={10} className="text-slate-400 shrink-0" />
                          <span>{event.creationDate}</span>
                        </div>
                      </td>
                      <td className="p-2">
                        <div className="flex items-center gap-1 text-slate-600 text-[10px]">
                          {event.sentDate ? (
                            <>
                              <Send size={10} className="text-green-500 shrink-0" />
                              <span>{event.sentDate}</span>
                            </>
                          ) : (
                            <span className="text-slate-400 italic text-[10px]">Not sent</span>
                          )}
                        </div>
                      </td>
                      <td className="p-2 text-center">
                        <button
                          onClick={() => setSelectedEvent(event)}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded text-[10px] font-bold transition-colors border border-blue-200"
                        >
                          <Eye size={11} />
                          View
                        </button>
                      </td>
                      {/* <td className="p-2 text-center">
                        <div className="relative group inline-block">
                          <Mail size={14} className="text-blue-500 cursor-pointer" />
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-slate-900 text-white text-[10px] rounded whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10">
                            {event.email}
                            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900"></div>
                          </div>
                        </div>
                      </td> */}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal */}
        <MessageContentModal 
          isOpen={selectedEvent !== null}
          onClose={() => setSelectedEvent(null)}
          event={selectedEvent}
        />
      </main>
    </div>
  );
};

export default CRMTracking;
