import React from 'react';
import { Plane, Shuffle } from 'lucide-react';

// How a journey flies, the same way on every screen:
//  - Direct: one flight, non-stop, or with a transit stop where it lands and continues (no change of plane).
//  - Connecting: two flights with a change of plane at the hub.
// Uses the Sales API's `journeyType` and `transits` / `connection`, falling back to the segments.

export const journeyTypeOf = (flight) => flight?.journeyType || ((flight?.segments?.length || 1) > 1 ? 'CONNECTING' : 'DIRECT');

const transitsOf = (flight) => flight?.transits || (flight?.segments || []).flatMap((s) => s.via || []);

export const journeyLabel = (flight) => {
    if (journeyTypeOf(flight) === 'CONNECTING') {
        const at = flight.connectionAt || flight.stopover;
        return `Connecting${at?.via || at?.airport ? ` via ${at.via || at.airport}` : ''}`;
    }
    const transits = transitsOf(flight);
    return transits.length ? `Direct · transit ${transits.map((t) => t.airport).join(', ')}` : 'Direct';
};

const JourneyBadge = ({ flight, className = '' }) => {
    const connecting = journeyTypeOf(flight) === 'CONNECTING';
    const transits = transitsOf(flight);
    const at = flight?.connectionAt || flight?.stopover;
    return (
        <span className={`inline-flex items-center gap-1.5 flex-wrap justify-center ${className}`}>
            <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${connecting ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}`}
                title={connecting ? 'Two flights with a change of plane' : transits.length ? 'One flight: lands and continues, no change of plane' : 'Non-stop flight'}
            >
                {connecting ? <Shuffle size={10} /> : <Plane size={10} />}
                {connecting ? 'Connecting' : 'Direct'}
            </span>
            {connecting && (at?.via || at?.airport) && (
                <span className="text-[10px] font-semibold text-amber-700">via {at.via || at.airport}{at.duration ? ` · ${at.duration}` : ''}</span>
            )}
            {!connecting && transits.length > 0 && (
                <span className="text-[10px] font-semibold text-emerald-700">
                    Transit {transits.map((t) => `${t.airport}${t.groundTime ? ` · ${t.groundTime}` : ''}`).join(', ')}
                </span>
            )}
        </span>
    );
};

export default JourneyBadge;
