/**
 * Booking History Tracker
 * Utility functions to track and manage booking history events
 */

export const createHistoryEntry = (action, description, user, details = {}) => {
    return {
        type: action,
        action: formatActionName(action),
        description,
        timestamp: new Date().toISOString(),
        performedBy: user?.name || user?.username || 'Unknown User',
        role: user?.role || 'UNKNOWN',
        details: details || {},
        userId: user?.id || null
    };
};

const formatActionName = (action) => {
    const actionNames = {
        PNR_CREATED: 'PNR Created',
        ANCILLARY_ADDED: 'Ancillary Added',
        ANCILLARY_REMOVED: 'Ancillary Removed',
        REFUND: 'Refund Processed',
        SPLIT: 'Booking Split',
        EDIT: 'Booking Edited',
        STATUS_CHANGE: 'Status Changed',
        TICKET_ISSUED: 'Ticket Issued',
        PAYMENT_RECEIVED: 'Payment Received',
        REMARKS_ADDED: 'Remarks Added',
        SSR_ADDED: 'SSR Added',
        SSR_REMOVED: 'SSR Removed',
        EMD_ISSUED: 'EMD Issued',
        PASSENGER_MODIFIED: 'Passenger Modified',
        FARE_CHANGED: 'Fare Changed',
        SEAT_ASSIGNED: 'Seat Assigned',
        TIME_LIMIT_SET: 'Time Limit Set',
        CONTACT_UPDATED: 'Contact Updated'
    };
    return actionNames[action] || action;
};

export const trackAncillaryAddition = (user, ancillary, passenger, segment) => {
    const details = {
        'Ancillary Type': ancillary.type,
        'Quantity': ancillary.quantity,
        'Unit Price': `${ancillary.unitPrice}`,
        'Total Amount': `${ancillary.amount}`,
        'Passenger': passenger,
        'Segment': segment,
        'Remarks': ancillary.remarks || '-'
    };
    return createHistoryEntry('ANCILLARY_ADDED', `${ancillary.type} added for ${passenger}`, user, details);
};

export const trackAncillaryRemoval = (user, ancillary, passenger, reason = '') => {
    const details = {
        'Ancillary Type': ancillary.type,
        'Removed Amount': `${ancillary.amount}`,
        'Passenger': passenger,
        'Reason': reason || '-'
    };
    return createHistoryEntry('ANCILLARY_REMOVED', `${ancillary.type} removed for ${passenger}`, user, details);
};

export const trackRefund = (user, amount, reason, refundType = 'FULL') => {
    const details = {
        'Refund Type': refundType,
        'Amount': `${amount}`,
        'Reason': reason,
        'Processed At': new Date().toLocaleString()
    };
    return createHistoryEntry('REFUND', `Refund of ${amount} processed`, user, details);
};

export const trackSplit = (user, pnrA, pnrB, passengers, reason = '') => {
    const details = {
        'Original PNR': pnrA,
        'New PNR': pnrB,
        'Passengers Moved': passengers.join(', '),
        'Reason': reason || '-'
    };
    return createHistoryEntry('SPLIT', `Booking split into ${pnrB}`, user, details);
};

export const trackTicketIssuance = (user, ticketNumber, passengers, amount) => {
    const details = {
        'Ticket Number': ticketNumber,
        'Passengers': passengers.join(', '),
        'Amount': `${amount}`,
        'Issued At': new Date().toLocaleString()
    };
    return createHistoryEntry('TICKET_ISSUED', `Ticket issued: ${ticketNumber}`, user, details);
};

export const trackPnrCreation = (user, pnr, passengers, route) => {
    const details = {
        'PNR Reference': pnr,
        'Route': route,
        'Passengers': passengers.join(', '),
        'Created At': new Date().toLocaleString()
    };
    return createHistoryEntry('PNR_CREATED', `New PNR created: ${pnr}`, user, details);
};

export const trackPaymentReceived = (user, amount, paymentMethod, transactionId = '') => {
    const details = {
        'Amount': `${amount}`,
        'Payment Method': paymentMethod,
        'Transaction ID': transactionId || 'N/A',
        'Received At': new Date().toLocaleString()
    };
    return createHistoryEntry('PAYMENT_RECEIVED', `Payment of ${amount} received via ${paymentMethod}`, user, details);
};

export const trackStatusChange = (user, oldStatus, newStatus, reason = '') => {
    const details = {
        'Old Status': oldStatus,
        'New Status': newStatus,
        'Reason': reason || '-',
        'Changed At': new Date().toLocaleString()
    };
    return createHistoryEntry('STATUS_CHANGE', `Status changed from ${oldStatus} to ${newStatus}`, user, details);
};

export const trackRemarksAdded = (user, remarks, type = 'GENERAL') => {
    const details = {
        'Remark Type': type,
        'Remark Text': remarks,
        'Added At': new Date().toLocaleString()
    };
    return createHistoryEntry('REMARKS_ADDED', `Remarks added: ${remarks.substring(0, 50)}...`, user, details);
};

export const trackSSRAddition = (user, ssrCode, passenger, segment, remarks = '') => {
    const details = {
        'SSR Code': ssrCode,
        'Passenger': passenger,
        'Segment': segment,
        'Remarks': remarks || '-'
    };
    return createHistoryEntry('SSR_ADDED', `SSR ${ssrCode} added for ${passenger}`, user, details);
};

export const trackSSRRemoval = (user, ssrCode, passenger, reason = '') => {
    const details = {
        'SSR Code': ssrCode,
        'Passenger': passenger,
        'Reason': reason || '-'
    };
    return createHistoryEntry('SSR_REMOVED', `SSR ${ssrCode} removed for ${passenger}`, user, details);
};

export const trackEMDIssuance = (user, emdCode, passenger, amount) => {
    const details = {
        'EMD Code': emdCode,
        'Passenger': passenger,
        'Amount': `${amount}`,
        'Issued At': new Date().toLocaleString()
    };
    return createHistoryEntry('EMD_ISSUED', `EMD issued: ${emdCode}`, user, details);
};

export const formatHistoryForDisplay = (history) => {
    if (!Array.isArray(history)) return [];
    return history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
};
