import React from 'react';
import { X, Mail, MessageSquare, Phone, Calendar, User, Plane, FileText } from 'lucide-react';

const MessageContentModal = ({ isOpen, onClose, event }) => {
  if (!isOpen || !event) return null;

  const getChannelIcon = (channel) => {
    switch(channel) {
      case 'Email': return <Mail size={20} className="text-blue-500" />;
      case 'SMS': return <MessageSquare size={20} className="text-green-500" />;
      case 'WhatsApp': return <Phone size={20} className="text-emerald-500" />;
      default: return <MessageSquare size={20} />;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3">
              {getChannelIcon(event.channel)}
              <div>
                <h2 className="text-xl font-bold">{event.eventType}</h2>
                <p className="text-blue-100 text-sm mt-1">Message Details</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0">
          {/* Event Info Grid */}
          <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex items-center gap-2">
              <User size={16} className="text-slate-400" />
              <div>
                <div className="text-xs text-slate-500 font-semibold">Contact</div>
                <div className="text-sm font-bold text-slate-700">{event.contactName}</div>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Mail size={16} className="text-slate-400" />
              <div>
                <div className="text-xs text-slate-500 font-semibold">Email</div>
                <div className="text-sm font-medium text-slate-700">{event.email}</div>
              </div>
            </div>

            {event.pnr !== 'N/A' && (
              <div className="flex items-center gap-2">
                <FileText size={16} className="text-slate-400" />
                <div>
                  <div className="text-xs text-slate-500 font-semibold">PNR</div>
                  <div className="text-sm font-mono font-bold text-slate-700">{event.pnr}</div>
                </div>
              </div>
            )}

            {event.flight !== 'N/A' && (
              <div className="flex items-center gap-2">
                <Plane size={16} className="text-slate-400" />
                <div>
                  <div className="text-xs text-slate-500 font-semibold">Flight</div>
                  <div className="text-sm font-bold text-slate-700">{event.flight}</div>
                </div>
              </div>
            )}

            {event.departureDate !== 'N/A' && (
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-slate-400" />
                <div>
                  <div className="text-xs text-slate-500 font-semibold">Departure</div>
                  <div className="text-sm font-medium text-slate-700">
                    {event.departureAirport} - {event.departureDate}
                  </div>
                </div>
              </div>
            )}

            {event.arrivalDate !== 'N/A' && (
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-slate-400" />
                <div>
                  <div className="text-xs text-slate-500 font-semibold">Arrival</div>
                  <div className="text-sm font-medium text-slate-700">
                    {event.arrivalAirport} - {event.arrivalDate}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Message Content */}
          <div className="mb-6">
            <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
              <MessageSquare size={16} className="text-blue-500" />
              Message Content
            </h3>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-slate-700 leading-relaxed">{event.contentSummary}</p>
            </div>
          </div>

          {/* Delivery Info */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
              <div className="text-xs text-blue-600 font-semibold mb-1">Status</div>
              <div className={`text-sm font-bold ${
                event.messageStatus === 'Sent' ? 'text-emerald-600' :
                event.messageStatus === 'Pending' ? 'text-amber-600' :
                'text-red-600'
              }`}>
                {event.messageStatus}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-xs text-slate-500 font-semibold mb-1">Attempts</div>
              <div className="text-sm font-bold text-slate-700">{event.attempts}</div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="text-xs text-slate-500 font-semibold mb-1">Channel</div>
              <div className="text-sm font-bold text-slate-700">{event.channel}</div>
            </div>
          </div>

          {/* Timestamps */}
          <div className="mt-4 pt-4 border-t border-slate-200">
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-500 font-semibold">Created:</span>
                <span className="ml-2 text-slate-700">{event.creationDate}</span>
              </div>
              <div>
                <span className="text-slate-500 font-semibold">Sent:</span>
                <span className="ml-2 text-slate-700">{event.sentDate || 'Not sent'}</span>
              </div>
              <div>
                <span className="text-slate-500 font-semibold">Expires:</span>
                <span className="ml-2 text-slate-700">{event.expirationDate}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-slate-600 text-white rounded-lg font-bold text-sm hover:bg-slate-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default MessageContentModal;
