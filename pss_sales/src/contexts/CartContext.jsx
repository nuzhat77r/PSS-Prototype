import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { generateBookingId } from '../utils/cartHelpers';

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
    const [cartItems, setCartItems] = useState(() => {
        try {
            const saved = localStorage.getItem('pss_cart');
            return saved ? JSON.parse(saved) : [];
        } catch (err) {
            console.error('Failed to parse saved cart:', err);
            return [];
        }
    });
    const [activePnrCode, setActivePnrCode] = useState(null);
    // The Booking ID a checkout will actually use, assigned as soon as the cart has anything in
    // it (not just at the moment of payment) so it can be shown up front — persisted so it
    // survives a reload, and cleared once the cart empties (checkout completed, or everything
    // removed) so the next shopping session gets a fresh one.
    const [pendingBookingId, setPendingBookingId] = useState(() => {
        try { return localStorage.getItem('pss_cart_booking_id') || null; } catch { return null; }
    });

    useEffect(() => {
        localStorage.setItem('pss_cart', JSON.stringify(cartItems));
    }, [cartItems]);

    useEffect(() => {
        if (cartItems.length > 0 && !pendingBookingId) {
            setPendingBookingId(generateBookingId());
        } else if (cartItems.length === 0 && pendingBookingId) {
            setPendingBookingId(null);
        }
    }, [cartItems.length, pendingBookingId]);

    useEffect(() => {
        try {
            if (pendingBookingId) localStorage.setItem('pss_cart_booking_id', pendingBookingId);
            else localStorage.removeItem('pss_cart_booking_id');
        } catch { /* ignore */ }
    }, [pendingBookingId]);

    // Upsert: replaces an existing item with the same id (e.g. keeps a PNR's fare line synced
    // as its total changes) instead of silently ignoring the update.
    const addToCart = useCallback((item) => {
        setCartItems((prev) => {
            const idx = prev.findIndex((i) => i.id === item.id);
            if (idx === -1) return [...prev, item];
            if (JSON.stringify(prev[idx]) === JSON.stringify(item)) return prev;
            const next = [...prev];
            next[idx] = item;
            return next;
        });
    }, []);

    const removeFromCart = useCallback((id) => {
        setCartItems((prev) => prev.filter((i) => i.id !== id));
    }, []);

    const clearCartForPnr = useCallback((pnrCode) => {
        setCartItems((prev) => prev.filter((i) => i.pnrCode !== pnrCode));
    }, []);

    // Called after a PARTIAL checkout (some cart items paid and removed, others left behind) —
    // the pending Booking ID just got "spent" as that batch's Order ID, so whatever's left in
    // the cart needs a genuinely new one rather than reusing an ID that now belongs to a
    // completed order. A full checkout needs no such call: the cart empties and the existing
    // effect below clears `pendingBookingId` on its own, ready to mint a fresh one next time.
    const refreshPendingBookingId = useCallback(() => {
        setPendingBookingId(generateBookingId());
    }, []);

    const cartTotal = cartItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

    return (
        <CartContext.Provider value={{
            cartItems,
            activePnrCode,
            addToCart,
            removeFromCart,
            clearCartForPnr,
            setActivePnrCode,
            cartTotal,
            pendingBookingId,
            refreshPendingBookingId,
        }}>
            {children}
        </CartContext.Provider>
    );
};

export const useCart = () => {
    const context = useContext(CartContext);
    if (!context) {
        throw new Error('useCart must be used within CartProvider');
    }
    return context;
};
