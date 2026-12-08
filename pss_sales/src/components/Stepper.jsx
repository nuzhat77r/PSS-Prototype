import React from 'react';
import { Search, Plane, User, Users, CheckSquare } from 'lucide-react';

const Stepper = ({ currentStep = 0 }) => {
    const steps = [
        { label: 'Flight Search', icon: Search },
        { label: 'Flight Selection', icon: Plane },
        { label: 'Customer', icon: User },
        { label: 'Passenger', icon: Users },
        { label: 'Book', icon: CheckSquare },
    ];

    return (
        <div className="card p-3 flex items-center justify-between relative overflow-hidden">
            {/* Connecting Line background */}
            <div className="absolute top-[35%] left-12 right-12 h-[2px] bg-gray-200 -z-0"></div>

            {steps.map((step, index) => {
                const Icon = step.icon;
                const active = index === currentStep;
                const completed = index < currentStep;

                return (
                    <div key={index} className="flex flex-col items-center gap-1.5 relative z-10 bg-[var(--bg-card)] px-2">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors
                            ${active || completed
                                ? 'bg-[var(--primary)] border-[var(--primary)] text-white shadow-lg shadow-blue-200'
                                : 'bg-gray-100 border-gray-200 text-gray-400'
                            }`}
                        >
                            <Icon size={20} />
                        </div>
                        <span className={`text-xs font-medium ${active || completed ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`}>
                            {step.label}
                        </span>
                    </div>
                );
            })}
        </div>
    );
};

export default Stepper;
