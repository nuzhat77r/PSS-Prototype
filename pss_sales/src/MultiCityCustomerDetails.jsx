import React, { useState } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, User, ChevronRight } from 'lucide-react';

// Reusing logic from OneWay/RoundTrip but keeping file separate for cleanly separated flows as per user request pattern.
const MultiCityCustomerDetails = ({ onBack, onContinue, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {

    return (
        <div className="min-h-screen pb-10 bg-[var(--bg-page)]">
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />

            <main className="container mt-8">
                <div className="mb-6">
                    <h1 className="text-xl font-bold text-gray-900">Customer Details (Multi-City)</h1>
                    <p className="text-secondary text-sm">Select or create a customer profile</p>
                </div>

                <div className="mb-8">
                    <Stepper currentStep={2} />
                </div>

                <div className="grid grid-cols-12 gap-8">
                    {/* Simplified for demo - reusing the main structure */}
                    <div className="col-span-12 lg:col-span-8">
                        <div className="card p-6">
                            <h3 className="font-bold text-gray-800 mb-4">New Client Information</h3>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-1">
                                    <label className="text-xs font-bold text-gray-500 mb-1 block">First Name *</label>
                                    <input type="text" className="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none" placeholder="Enter first name" />
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs font-bold text-gray-500 mb-1 block">Last Name *</label>
                                    <input type="text" className="w-full border rounded p-2 text-sm focus:border-blue-500 outline-none" placeholder="Enter last name" />
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs font-bold text-gray-500 mb-1 block">Mobile Number *</label>
                                    <div className="flex">
                                        <span className="bg-gray-100 border border-r-0 rounded-l px-2 flex items-center text-xs font-bold text-gray-500">+880</span>
                                        <input type="text" className="w-full border rounded-r p-2 text-sm focus:border-blue-500 outline-none" placeholder="1700000000" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-4 space-y-4">
                        <button
                            onClick={onBack}
                            className="w-full py-2.5 border border-gray-300 rounded text-sm font-medium text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                        >
                            <ArrowLeft size={16} /> Back
                        </button>

                        <button
                            onClick={onContinue}
                            className="w-full py-3 bg-blue-800 text-white rounded font-medium shadow-lg hover:bg-blue-900 transition-colors flex items-center justify-center gap-2"
                        >
                            Continue to Passenger <ChevronRight size={16} />
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default MultiCityCustomerDetails;
