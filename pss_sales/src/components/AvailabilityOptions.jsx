import React from 'react';
import { Info } from 'lucide-react';

const AvailabilityOptions = ({ options, onChange, isAgency = false }) => {
    // Default values handled by parent if not provided, but good protect
    const {
        promoCode = '',
        fareType = 'Public Fares',
        currency = 'BDT',
        displayRealAvailability = false,
        showClosedRbd = true,
        nonStopOnly = isAgency ? true : false,
        activateWaitlist = false,
    } = options || {};

    const handleChange = (field, value) => {
        if (onChange) {
            onChange({ ...options, [field]: value });
        }
    };

    return (
        <div className="mt-5">
            {/* Hide promo code, fare type, and currency for agency users */}
            {!isAgency && (
                <div className="flex gap-3 mb-3">
                    <div className="flex-1">
                        <label className="block text-[11px] text-[var(--text-secondary)] mb-1 uppercase">Promo</label>
                        <input
                            type="text"
                            placeholder="Code"
                            value={promoCode}
                            onChange={(e) => handleChange('promoCode', e.target.value)}
                            className="w-full h-8 px-2.5 rounded border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--primary)]"
                        />
                    </div>
                    <div className="flex-1">
                        <label className="block text-[11px] text-[var(--text-secondary)] mb-1 uppercase">Fare Type</label>
                        <select
                            value={fareType}
                            onChange={(e) => handleChange('fareType', e.target.value)}
                            className="w-full h-8 px-2.5 rounded border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--primary)] bg-white"
                        >
                            <option>Public Fares</option>
                            <option>Private Fares</option>
                        </select>
                    </div>
                    <div className="flex-1">
                        <label className="block text-[11px] text-[var(--text-secondary)] mb-1 uppercase">Currency</label>
                        <select
                            value={currency}
                            onChange={(e) => handleChange('currency', e.target.value)}
                            className="w-full h-8 px-2.5 rounded border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--primary)] bg-white"
                        >
                            <option value="BDT">BDT</option>
                            <option value="USD">USD</option>
                            <option value="EUR">EUR</option>
                            <option value="GBP">GBP</option>
                        </select>
                    </div>
                </div>
            )}

            <div className="flex items-center gap-4">
                {!isAgency && (
                    <label className="flex items-center gap-1.5 text-xs text-[var(--text-main)] cursor-pointer">
                        <input
                            type="checkbox"
                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                            checked={displayRealAvailability}
                            onChange={(e) => handleChange('displayRealAvailability', e.target.checked)}
                        />
                        Display real availability
                        <Info size={13} className="text-[var(--text-secondary)]" />
                    </label>
                )}
                
                {!isAgency && (
                    <label className="flex items-center gap-1.5 text-xs text-[var(--text-main)] cursor-pointer">
                        <input 
                            type="checkbox" 
                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500" 
                            checked={showClosedRbd}
                            onChange={(e) => handleChange('showClosedRbd', e.target.checked)}
                        />
                        Show Closed RBDs
                        <Info size={13} className="text-[var(--text-secondary)]" />
                    </label>
                )}
                
                {!isAgency && (
                    <label className="flex items-center gap-1.5 text-xs text-[var(--text-main)] cursor-pointer">
                        <input 
                            type="checkbox" 
                            className="w-4 h-4 rounded text-gray-300 focus:ring-blue-500 border-gray-300"
                            checked={nonStopOnly}
                            onChange={(e) => handleChange('nonStopOnly', e.target.checked)}
                        />
                        Non Stop Flight Only
                        <Info size={13} className="text-[var(--text-secondary)]" />
                    </label>
                )}

                <label className="flex items-center gap-1.5 text-xs text-[var(--text-main)] cursor-pointer">
                    <input
                        type="checkbox"
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                        checked={activateWaitlist}
                        onChange={(e) => handleChange('activateWaitlist', e.target.checked)}
                    />
                    Activate Waitlist
                    <Info size={13} className="text-[var(--text-secondary)]" title="If the flight has no seats left, passengers can be placed on a priority waitlist instead of being blocked from booking." />
                </label>
            </div>
        </div>
    );
};

export default AvailabilityOptions;
