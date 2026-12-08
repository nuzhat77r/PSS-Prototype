import React, { createContext, useContext, useState, useEffect } from 'react';

const TopUpContext = createContext();

export const useTopUp = () => {
    return useContext(TopUpContext);
};

export const TopUpProvider = ({ children }) => {
    // Shared Top-Up Requests State with LocalStorage Persistence
    const [topUpRequests, setTopUpRequests] = useState(() => {
        const saved = localStorage.getItem('topUpRequests');
        if (saved) {
            const parsed = JSON.parse(saved);
            // Ignore empty arrays to prevent cache wiping manually
            if (parsed.length > 0) return parsed;
        }
        return [
            { sl: 1, agentCode: 'FT01686', agentName: 'Tahsin Turag', createdOn: '03-02-2026 01:25:25 PM', depositRef: 'TNX0639080547255461153', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '500.00', charge: '7.50', topUpAmount: '492.50', depositName: 'BKash', depositType: 'BKash', requestedBy: 'tahsinturag12@gmail.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 2, agentCode: 'FT01686', agentName: 'Tahsin Turag', createdOn: '03-02-2026 01:23:15 PM', depositRef: 'TNX0639080545955221174', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '50,000.00', charge: '50.00', topUpAmount: '49,950.00', depositName: 'The City Bank Limited', depositType: 'Bank Deposit', requestedBy: 'tahsinturag12@gmail.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 3, agentCode: 'FT01688', agentName: 'Global Travels', createdOn: '03-02-2026 12:45:10 PM', depositRef: 'TNX0639080545955221188', ledgerTnx: 'L-10293', agentTnx: 'A-20394', status: 'Approved', reqAmount: '25,000.00', charge: '25.00', topUpAmount: '24,975.00', depositName: 'Dutch Bangla Bank', depositType: 'Bank Deposit', requestedBy: 'admin@globaltravels.com', zone: 'Chittagong', manager: 'Anisur Rahman' },
            { sl: 4, agentCode: 'FT01690', agentName: 'Sky High Agency', createdOn: '03-01-2026 10:15:00 AM', depositRef: 'TNX0639080545955221190', ledgerTnx: 'L-10295', agentTnx: 'A-20400', status: 'Rejected', reqAmount: '10,000.00', charge: '15.00', topUpAmount: '9,985.00', depositName: 'Nagad', depositType: 'Instant', requestedBy: 'support@skyhigh.com', zone: 'Sylhet', manager: 'Rahat Kabir' },
            { sl: 5, agentCode: 'FT02105', agentName: 'Blue Sky Travel', createdOn: '03-03-2026 10:15:22 AM', depositRef: 'TNX0639080547255461200', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '15,000.00', charge: '20.00', topUpAmount: '14,980.00', depositName: 'Nagad', depositType: 'Mobile Money', requestedBy: 'bluesky@gmail.com', zone: 'Chittagong', manager: 'Anisur Rahman' },
            { sl: 6, agentCode: 'FT01850', agentName: 'Everest Holidays', createdOn: '03-03-2026 11:45:10 AM', depositRef: 'TNX0639080547255461305', ledgerTnx: 'L-10350', agentTnx: 'A-20410', status: 'Approved', reqAmount: '100,000.00', charge: '150.00', topUpAmount: '99,850.00', depositName: 'Standard Chartered', depositType: 'Bank Transfer', requestedBy: 'ops@everest.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 7, agentCode: 'FT01695', agentName: 'Galaxy Travel', createdOn: '02-28-2026 04:40:20 PM', depositRef: 'TNX0639080545955221195', ledgerTnx: 'L-10301', agentTnx: 'A-20350', status: 'Approved', reqAmount: '75,000.00', charge: '100.00', topUpAmount: '74,900.00', depositName: 'Bank Deposit', depositType: 'Manual', requestedBy: 'ops@galaxy.com', zone: 'Dhaka', manager: 'Anisur Rahman' },
            { sl: 8, agentCode: 'FT01700', agentName: 'Oceanic Tours', createdOn: '02-28-2026 02:10:10 PM', depositRef: 'TNX0639080545955221200', ledgerTnx: 'L-10305', agentTnx: 'A-20355', status: 'Approved', reqAmount: '5,000.00', charge: '0.00', topUpAmount: '5,000.00', depositName: 'Cash', depositType: 'Manual', requestedBy: 'finance@oceanic.com', zone: 'Khulna', manager: 'Rahat Kabir' },
            { sl: 9, agentCode: 'FT01705', agentName: 'Royal Aviation', createdOn: '02-27-2026 11:55:30 AM', depositRef: 'TNX0639080545955221205', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Rejected', reqAmount: '12,000.00', charge: '0.00', topUpAmount: '12,000.00', depositName: 'Nagad', depositType: 'Instant', requestedBy: 'admin@royal.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 10, agentCode: 'FT01710', agentName: 'Blue Bird Travels', createdOn: '02-27-2026 08:20:15 AM', depositRef: 'TNX0639080545955221210', ledgerTnx: 'L-10310', agentTnx: 'A-20360', status: 'Approved', reqAmount: '30,000.00', charge: '45.00', topUpAmount: '29,955.00', depositName: 'Bank Transfer', depositType: 'Manual', requestedBy: 'info@bluebird.com', zone: 'Chittagong', manager: 'Anisur Rahman' },
            { sl: 11, agentCode: 'FT01715', agentName: 'Sunrise Travel', createdOn: '02-26-2026 03:05:40 PM', depositRef: 'TNX0639080545955221215', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '2,000.00', charge: '30.00', topUpAmount: '1,970.00', depositName: 'BKash', depositType: 'Instant', requestedBy: 'sunrise@gmail.com', zone: 'Sylhet', manager: 'Sabbir Ahmed' },
            { sl: 12, agentCode: 'FT01720', agentName: 'Desert Rose', createdOn: '02-26-2026 12:40:00 PM', depositRef: 'TNX0639080545955221220', ledgerTnx: 'L-10320', agentTnx: 'A-20370', status: 'Approved', reqAmount: '100,000.00', charge: '150.00', topUpAmount: '99,850.00', depositName: 'Bank Deposit', depositType: 'Manual', requestedBy: 'desertrose@gmail.com', zone: 'Dhaka', manager: 'Rahat Kabir' },
            { sl: 13, agentCode: 'FT02500', agentName: 'Swift Go Travel', createdOn: '03-04-2026 09:30:15 AM', depositRef: 'TNX0639080547255461999', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '45,500.00', charge: '68.25', topUpAmount: '45,431.75', depositName: 'BRAC Bank', depositType: 'Bank Deposit', requestedBy: 'swiftgo@yahoo.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 14, agentCode: 'FT01822', agentName: 'Dream Tours', createdOn: '03-04-2026 10:05:40 AM', depositRef: 'TNX0640080547255462000', ledgerTnx: 'L-10455', agentTnx: 'A-30110', status: 'Approved', reqAmount: '8,000.00', charge: '0.00', topUpAmount: '8,000.00', depositName: 'Cash', depositType: 'Manual', requestedBy: 'dreamtours@gmail.com', zone: 'Rajshahi', manager: 'Anisur Rahman' },
            { sl: 15, agentCode: 'FT02233', agentName: 'North Star Agency', createdOn: '03-04-2026 11:20:10 AM', depositRef: 'TNX0640080547255462111', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '2,500.00', charge: '37.50', topUpAmount: '2,462.50', depositName: 'Rocket', depositType: 'Mobile Money', requestedBy: 'northstar@gmail.com', zone: 'Sylhet', manager: 'Rahat Kabir' },
            { sl: 16, agentCode: 'FT01686', agentName: 'Tahsin Turag', createdOn: '03-04-2026 01:45:30 PM', depositRef: 'TNX0640080547255462222', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '12,000.00', charge: '180.00', topUpAmount: '11,820.00', depositName: 'BKash', depositType: 'BKash', requestedBy: 'tahsinturag12@gmail.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 17, agentCode: 'FT03000', agentName: 'Zenith Travel', createdOn: '03-05-2026 10:00:00 AM', depositRef: 'TNX0641080547255463000', ledgerTnx: 'L-10500', agentTnx: 'A-40000', status: 'Approved', reqAmount: '500,000.00', charge: '500.00', topUpAmount: '499,500.00', depositName: 'EBL Bank', depositType: 'Bank Deposit', requestedBy: 'zenith@zenith.com', zone: 'Dhaka', manager: 'Anisur Rahman' },
            { sl: 18, agentCode: 'FT03100', agentName: 'Mercury Express', createdOn: '03-05-2026 11:15:22 AM', depositRef: 'TNX0641080547255463100', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Rejected', reqAmount: '3,000.00', charge: '0.00', topUpAmount: '3,000.00', depositName: 'Nagad', depositType: 'Mobile Money', requestedBy: 'mercury@express.com', zone: 'Chittagong', manager: 'Rahat Kabir' },
            { sl: 19, agentCode: 'FT01686', agentName: 'Tahsin Turag', createdOn: '03-05-2026 01:30:45 PM', depositRef: 'TNX0641080547255463200', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '1,500.00', charge: '22.50', topUpAmount: '1,477.50', depositName: 'BKash', depositType: 'BKash', requestedBy: 'tahsinturag12@gmail.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 20, agentCode: 'FT04000', agentName: 'Atlas Travels', createdOn: '03-06-2026 09:10:00 AM', depositRef: 'TNX0642080547255464000', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '60,000.00', charge: '90.00', topUpAmount: '59,910.00', depositName: 'Bank Asia', depositType: 'Bank Deposit', requestedBy: 'atlas@travels.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 21, agentCode: 'FT04100', agentName: 'Vanguard Agency', createdOn: '03-06-2026 10:30:15 AM', depositRef: 'TNX0642080547255464100', ledgerTnx: 'L-10600', agentTnx: 'A-41000', status: 'Approved', reqAmount: '20,000.00', charge: '30.00', topUpAmount: '19,970.00', depositName: 'Mutual Trust Bank', depositType: 'Bank Deposit', requestedBy: 'vanguard@agency.com', zone: 'Sylhet', manager: 'Anisur Rahman' },
            { sl: 22, agentCode: 'FT01686', agentName: 'Tahsin Turag', createdOn: '03-06-2026 02:00:25 PM', depositRef: 'TNX0642080547255464200', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '200.00', charge: '3.00', topUpAmount: '197.00', depositName: 'BKash', depositType: 'BKash', requestedBy: 'tahsinturag12@gmail.com', zone: 'Dhaka', manager: 'Sabbir Ahmed' },
            { sl: 23, agentCode: 'FT05000', agentName: 'Summit Travels', createdOn: '03-07-2026 09:45:00 AM', depositRef: 'TNX0643080547255465000', ledgerTnx: 'L-10700', agentTnx: 'A-50000', status: 'Approved', reqAmount: '150,000.00', charge: '225.00', topUpAmount: '149,775.00', depositName: 'HSBC Bank', depositType: 'Bank Deposit', requestedBy: 'summit@travels.com', zone: 'Dhaka', manager: 'Rahat Kabir' },
            { sl: 24, agentCode: 'FT05100', agentName: 'Phoenix Flights', createdOn: '03-07-2026 11:00:10 AM', depositRef: 'TNX0643080547255465100', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Rejected', reqAmount: '5,500.00', charge: '0.00', topUpAmount: '5,500.00', depositName: 'Nagad', depositType: 'Mobile Money', requestedBy: 'phoenix@flights.com', zone: 'Chittagong', manager: 'Sabbir Ahmed' },
            { sl: 25, agentCode: 'FT01686', agentName: 'Tahsin Turag', createdOn: '03-07-2026 01:15:30 PM', depositRef: 'TNX0643080547255465200', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '3,000.00', charge: '45.00', topUpAmount: '2,955.00', depositName: 'BKash', depositType: 'BKash', requestedBy: 'tahsinturag12@gmail.com', zone: 'Dhaka', manager: 'Anisur Rahman' },
            { sl: 26, agentCode: 'FT06000', agentName: 'Nimbus Travel', createdOn: '03-08-2026 09:20:00 AM', depositRef: 'TNX0644080547255466000', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '18,500.00', charge: '27.75', topUpAmount: '18,472.25', depositName: 'Jamuna Bank', depositType: 'Bank Deposit', requestedBy: 'nimbus@travel.com', zone: 'Dhaka', manager: 'Rahat Kabir' },
            { sl: 27, agentCode: 'FT06100', agentName: 'Astra Agency', createdOn: '03-08-2026 10:45:15 AM', depositRef: 'TNX0644080547255466100', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '9,000.00', charge: '135.00', topUpAmount: '8,865.00', depositName: 'Rocket', depositType: 'Mobile Money', requestedBy: 'astra@agency.com', zone: 'Sylhet', manager: 'Sabbir Ahmed' },
            { sl: 28, agentCode: 'FT01686', agentName: 'Tahsin Turag', createdOn: '03-08-2026 12:30:45 PM', depositRef: 'TNX0644080547255466200', ledgerTnx: 'N/A', agentTnx: 'N/A', status: 'Requested', reqAmount: '4,500.00', charge: '67.50', topUpAmount: '4,432.50', depositName: 'BKash', depositType: 'BKash', requestedBy: 'tahsinturag12@gmail.com', zone: 'Dhaka', manager: 'Anisur Rahman' }
        ];
    });

    useEffect(() => {
        localStorage.setItem('topUpRequests', JSON.stringify(topUpRequests));
    }, [topUpRequests]);

    const handleAddTopUpRequest = (newReq) => {
        // Ensure unique SL by finding max current SL
        const maxSl = topUpRequests.length > 0 ? Math.max(...topUpRequests.map(r => r.sl)) : 0;
        const reqWithUniqueSl = { ...newReq, sl: maxSl + 1 };
        setTopUpRequests(prev => [reqWithUniqueSl, ...prev]);
        console.log('Top-Up Request added:', reqWithUniqueSl);
    };

    const handleUpdateTopUpStatus = (sl, newStatus) => {
        setTopUpRequests(prev => prev.map(req => 
            req.sl === sl ? { ...req, status: newStatus } : req
        ));
    };

    const value = {
        topUpRequests,
        handleAddTopUpRequest,
        handleUpdateTopUpStatus
    };

    return (
        <TopUpContext.Provider value={value}>
            {children}
        </TopUpContext.Provider>
    );
};
