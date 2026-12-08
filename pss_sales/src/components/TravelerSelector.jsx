import React, { useState, useRef, useEffect } from 'react';
import { User, Smile, Baby, Plus, Minus, PlusCircle, UserCog, Armchair, Briefcase, Bed, X, Trash2 } from 'lucide-react';

const TravelerType = ({ icon: Icon, label, subLabel, count, onIncrement, onDecrement, onRemove }) => {
    const isZero = count === 0;

    return (
        <div className="flex items-center justify-between mb-3 last:mb-0">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-500">
                    <Icon size={16} />
                </div>
                <div>
                    <div className="text-xs font-medium text-[var(--text-main)]">{label}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{subLabel}</div>
                </div>
            </div>
            <div className="flex items-center gap-2">
                <button
                    onClick={isZero && onRemove ? onRemove : onDecrement}
                    className={`w-7 h-7 flex items-center justify-center border border-gray-200 rounded transition-colors ${isZero && onRemove
                        ? 'text-red-500 bg-red-50 border-red-100 hover:bg-red-100'
                        : 'hover:bg-gray-50 disabled:opacity-50'
                        }`}
                    disabled={!isZero && count <= 0}
                >
                    {isZero && onRemove ? <Trash2 size={14} /> : <Minus size={14} />}
                </button>
                <span className="w-4 text-center text-sm font-medium">{count}</span>
                <button
                    onClick={onIncrement}
                    className="w-7 h-7 flex items-center justify-center border border-gray-200 rounded hover:bg-gray-50 bg-gray-50 transition-colors"
                >
                    <Plus size={14} />
                </button>
            </div>
        </div>
    );
};

const SpecialHandlingOption = ({ icon: Icon, label, code, onClick }) => (
    <button
        onClick={onClick}
        className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 text-left transition-colors border-b border-gray-100 last:border-0"
    >
        <div className="text-gray-400">
            <Icon size={18} />
        </div>
        <div>
            <div className="text-sm font-medium text-[var(--text-main)]">{label}</div>
            <div className="text-xs text-[var(--text-secondary)]">{code}</div>
        </div>
    </button>
);

const TravelerSelector = ({ counts, onUpdate, isGroup, onToggleGroup, isAgency = false }) => {
    const [showSpecialMenu, setShowSpecialMenu] = useState(false);
    const [specialPassengers, setSpecialPassengers] = useState([]);
    const menuRef = useRef(null);

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowSpecialMenu(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const specialOptions = [
        { icon: Baby, label: 'Infant(s) (Seat)', code: 'Under 2y' },
        { icon: Armchair, label: 'Passenger occupying two seats', code: 'EXST' },
        { icon: UserCog, label: 'HAJJ Passenger', code: 'Pilgrimage' },
        { icon: User, label: 'Maldivian National - Adult(s)', code: '12+ years' },
        { icon: Smile, label: 'Maldivian National - Child(ren)', code: '2-11 years' },
        { icon: Baby, label: 'Maldivian National - Infant(s)', code: 'Under 2y' },
        { icon: Bed, label: 'Stretcher - Passenger', code: 'STCR' },
    ];

    const addSpecial = (option) => {
        if (specialPassengers.some(p => p.code === option.code)) {
            setShowSpecialMenu(false);
            return;
        }
        setSpecialPassengers(prev => [...prev, { ...option, count: 0 }]);
        setShowSpecialMenu(false);
    };

    const updateSpecialCount = (index, delta) => {
        setSpecialPassengers(prev => prev.map((p, i) => {
            if (i === index) {
                // If not group PNR, check limit before incrementing
                const currentTotal = specialPassengers.reduce((sum, sp) => sum + sp.count, 0) + (counts.adults || 0) + (counts.children || 0) + (counts.infants || 0);
                if (!isGroup && delta > 0 && currentTotal >= 9) return p;

                return { ...p, count: Math.max(0, p.count + delta) };
            }
            return p;
        }));
    };

    const removeSpecial = (index) => {
        setSpecialPassengers(prev => prev.filter((_, i) => i !== index));
    };

    const specialCount = specialPassengers.reduce((sum, p) => sum + p.count, 0);
    const totalPax = (counts.adults || 0) + (counts.children || 0) + (counts.infants || 0) + specialCount;

    // Wrapper for parent updates to respect limit
    const handleUpdate = (type, delta) => {
        if (!isGroup && delta > 0 && totalPax >= 9) return;
        onUpdate(type, delta);
    };

    return (
        <div>
            <div className="card p-3 relative">
                <TravelerType
                    icon={User} label="Adults" subLabel="12+ years"
                    count={counts.adults}
                    onIncrement={() => handleUpdate('adults', 1)}
                    onDecrement={() => handleUpdate('adults', -1)}
                />
                <TravelerType
                    icon={Smile} label="Children" subLabel="2-11 years"
                    count={counts.children}
                    onIncrement={() => handleUpdate('children', 1)}
                    onDecrement={() => handleUpdate('children', -1)}
                />
                <TravelerType
                    icon={Baby} label="Infant (Lap)" subLabel="Under 2y"
                    count={counts.infants}
                    onIncrement={() => handleUpdate('infants', 1)}
                    onDecrement={() => handleUpdate('infants', -1)}
                />

                {/* Special Passengers List */}
                {specialPassengers.length > 0 && (
                    <>
                        {specialPassengers.map((p, i) => (
                            <TravelerType
                                key={p.code}
                                icon={p.icon}
                                label={p.label}
                                subLabel={p.code}
                                count={p.count}
                                onIncrement={() => updateSpecialCount(i, 1)}
                                onDecrement={() => updateSpecialCount(i, -1)}
                                onRemove={() => removeSpecial(i)}
                            />
                        ))}
                    </>
                )}

                <div className="mt-4 pt-3 border-t border-[var(--border)] border-dashed relative">
                    <button
                        onClick={() => setShowSpecialMenu(!showSpecialMenu)}
                        className="w-full flex items-center justify-center gap-2 text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wide hover:text-[var(--primary)] transition-colors"
                    >
                        <PlusCircle size={16} /> Add Other type of passenger
                    </button>

                    {/* Dropdown Menu */}
                    {showSpecialMenu && (
                        <div ref={menuRef} className="absolute bottom-full left-0 right-0 mb-2 bg-white rounded-lg shadow-xl border border-gray-100 z-50 max-h-[300px] overflow-y-auto">
                            {specialOptions.map((opt, idx) => (
                                <SpecialHandlingOption key={idx} icon={opt.icon} label={opt.label} code={opt.code} onClick={() => addSpecial(opt)} />
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="mt-5 flex items-center gap-2 bg-blue-50 p-2 rounded-lg border border-blue-100">
                <input
                    type="checkbox"
                    id="groupPnr"
                    checked={isGroup}
                    onChange={(e) => onToggleGroup?.(e.target.checked)}
                    className="w-4 h-4 accent-[var(--primary)] cursor-pointer"
                />
                <label htmlFor="groupPnr" className="cursor-pointer flex-1">
                    <span className="block text-sm font-bold text-[var(--primary)]">Activate Group PNR Selection</span>
                    <span className="block text-xs text-blue-600">Enables adding more than 9 passengers</span>
                </label>
            </div>

        </div>
    );
};

export default TravelerSelector;
