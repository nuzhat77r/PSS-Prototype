import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import { CheckSquare, DollarSign, Plus, XCircle, Lock, RefreshCw, AlertCircle } from 'lucide-react';
import {
    getCashboxes,
    createCashbox,
    updateCashbox,
    getCashboxTransactions,
    createCashboxTransaction,
} from './services/api';
import { useAuth } from './utils/AuthContext';
import { hasPermission, PERMISSIONS } from './utils/auth';

const CashboxManagement = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    const { user } = useAuth();
    const [cashboxes, setCashboxes] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [activeCashboxId, setActiveCashboxId] = useState('');
    const [isOpening, setIsOpening] = useState(false);
    const [isAddingTxn, setIsAddingTxn] = useState(false);

    const [openForm, setOpenForm] = useState({
        operator: 'Cashier 01',
        currency: 'BDT',
        openingBalance: '',
        notes: '',
    });

    const [txnForm, setTxnForm] = useState({
        type: 'SALE',
        amount: '',
        method: 'Cash',
        reference: '',
        note: '',
        pnr: '',
    });

    useEffect(() => {
        const load = async () => {
            const boxes = await getCashboxes();
            setCashboxes(boxes);
            const openBox = boxes.find((b) => b.status === 'OPEN');
            if (openBox) {
                setActiveCashboxId(openBox.id);
                const txns = await getCashboxTransactions(openBox.id);
                setTransactions(txns);
            } else if (boxes.length > 0) {
                setActiveCashboxId(boxes[0].id);
                const txns = await getCashboxTransactions(boxes[0].id);
                setTransactions(txns);
            }
        };
        load();
    }, []);

    const activeCashbox = useMemo(
        () => cashboxes.find((b) => b.id === activeCashboxId),
        [cashboxes, activeCashboxId]
    );

    const cashboxTxns = useMemo(() => {
        if (!activeCashboxId) return [];
        return transactions.filter((t) => t.cashboxId === activeCashboxId);
    }, [transactions, activeCashboxId]);

    const totals = useMemo(() => {
        const sums = {
            sales: 0,
            refunds: 0,
            cashIn: 0,
            cashOut: 0,
            ancillaries: 0,
            emd: 0,
            net: 0,
        };
        cashboxTxns.forEach((t) => {
            const amount = Number(t.amount || 0);
            switch (t.type) {
                case 'SALE':
                    sums.sales += amount;
                    sums.net += amount;
                    break;
                case 'REFUND':
                    sums.refunds += amount;
                    sums.net -= amount;
                    break;
                case 'CASH_IN':
                    sums.cashIn += amount;
                    sums.net += amount;
                    break;
                case 'CASH_OUT':
                    sums.cashOut += amount;
                    sums.net -= amount;
                    break;
                case 'ANCILLARY':
                    sums.ancillaries += amount;
                    sums.net += amount;
                    break;
                case 'EMD':
                    sums.emd += amount;
                    sums.net += amount;
                    break;
                default:
                    sums.net += amount;
                    break;
            }
        });
        return sums;
    }, [cashboxTxns]);

    const handleOpenCashbox = async () => {
        if (!openForm.openingBalance) return;
        const newBox = {
            code: `CB-${String(Date.now()).slice(-6)}`,
            status: 'OPEN',
            openedAt: new Date().toISOString(),
            closedAt: null,
            openingBalance: Number(openForm.openingBalance),
            closingBalance: null,
            operator: openForm.operator,
            currency: openForm.currency,
            notes: openForm.notes,
        };
        const created = await createCashbox(newBox);
        setCashboxes((prev) => [created, ...prev]);
        setActiveCashboxId(created.id);
        setTransactions([]);
        setIsOpening(false);
        setOpenForm({ operator: 'Cashier 01', currency: 'BDT', openingBalance: '', notes: '' });
    };

    const handleCloseCashbox = async () => {
        if (!activeCashbox) return;
        const closingBalance = (activeCashbox.openingBalance || 0) + totals.net;
        const updated = {
            ...activeCashbox,
            status: 'CLOSED',
            closedAt: new Date().toISOString(),
            closingBalance,
        };
        const saved = await updateCashbox(activeCashbox.id, updated);
        setCashboxes((prev) => prev.map((b) => (b.id === saved.id ? saved : b)));
        setActiveCashboxId(saved.id);
    };

    const handleAddTransaction = async () => {
        if (!activeCashboxId || !txnForm.amount) return;
        const txn = {
            cashboxId: activeCashboxId,
            type: txnForm.type,
            amount: Number(txnForm.amount),
            method: txnForm.method,
            reference: txnForm.reference,
            note: txnForm.note,
            pnr: txnForm.pnr,
            createdAt: new Date().toISOString(),
        };
        const created = await createCashboxTransaction(txn);
        setTransactions((prev) => [created, ...prev]);
        setTxnForm({ type: 'SALE', amount: '', method: 'Cash', reference: '', note: '', pnr: '' });
        setIsAddingTxn(false);
    };

    const handleReload = async () => {
        const boxes = await getCashboxes();
        setCashboxes(boxes);
        if (activeCashboxId) {
            const txns = await getCashboxTransactions(activeCashboxId);
            setTransactions(txns);
        }
    };

    return (
        <div className="min-h-screen bg-[var(--bg-page)] theme-container relative overflow-hidden">
            <div className="theme-ambient"><span /><span /><span /></div>
            <Header activeTab="cashbox" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />

            <main className="container mt-8 pb-10">
                {!hasPermission(user, PERMISSIONS.MANAGE_CASHBOX) && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
                        <AlertCircle size={20} className="text-red-600 flex-shrink-0 mt-0.5" />
                        <div>
                            <p className="font-semibold text-red-800">Access Restricted</p>
                            <p className="text-sm text-red-700 mt-1">You don't have permission to access cashbox management. This feature is only available for ADMIN and SALES staff.</p>
                        </div>
                    </div>
                )}

                {hasPermission(user, PERMISSIONS.MANAGE_CASHBOX) ? (
                    <>
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h1 className="text-xl font-bold text-gray-900">Cashbox Management</h1>
                                <p className="text-secondary text-sm">Open, reconcile, and track daily cash movements.</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={handleReload}
                                    className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-2 hover:bg-slate-200"
                                >
                                    <RefreshCw size={14} /> Refresh
                                </button>
                        {activeCashbox?.status === 'OPEN' && (
                            <button
                                onClick={() => setIsAddingTxn(true)}
                                className="px-3 py-2 rounded-xl bg-[#147a8c] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#0f6a79]"
                            >
                                <Plus size={14} /> New Transaction
                            </button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-6">
                    <div className="card p-4">
                        <div className="text-xs uppercase text-slate-400 font-bold">Open Balance</div>
                        <div className="text-2xl font-black text-slate-900 mt-1">
                            {activeCashbox?.openingBalance ?? 0}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">{activeCashbox?.currency || 'BDT'}</div>
                    </div>
                    <div className="card p-4">
                        <div className="text-xs uppercase text-slate-400 font-bold">Sales + Ancillaries</div>
                        <div className="text-2xl font-black text-emerald-600 mt-1">
                            {totals.sales + totals.ancillaries + totals.emd}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">{activeCashbox?.currency || 'BDT'}</div>
                    </div>
                    <div className="card p-4">
                        <div className="text-xs uppercase text-slate-400 font-bold">Refunds + Cash Out</div>
                        <div className="text-2xl font-black text-rose-600 mt-1">
                            {totals.refunds + totals.cashOut}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">{activeCashbox?.currency || 'BDT'}</div>
                    </div>
                    <div className="card p-4">
                        <div className="text-xs uppercase text-slate-400 font-bold">Net Movement</div>
                        <div className="text-2xl font-black text-slate-900 mt-1">
                            {totals.net}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">{activeCashbox?.currency || 'BDT'}</div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="card p-4 lg:col-span-1">
                        <div className="flex items-center justify-between mb-3">
                            <div className="text-xs uppercase text-slate-500 font-semibold">Cashbox</div>
                            {activeCashbox?.status === 'OPEN' ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">OPEN</span>
                            ) : (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">CLOSED</span>
                            )}
                        </div>
                        <div className="space-y-2 text-sm text-slate-600">
                            <div className="flex justify-between">
                                <span>Code</span>
                                <span className="font-semibold text-slate-900">{activeCashbox?.code || '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Operator</span>
                                <span className="font-semibold text-slate-900">{activeCashbox?.operator || '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Opened</span>
                                <span className="font-semibold text-slate-900">{activeCashbox?.openedAt ? new Date(activeCashbox.openedAt).toLocaleString() : '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Closed</span>
                                <span className="font-semibold text-slate-900">{activeCashbox?.closedAt ? new Date(activeCashbox.closedAt).toLocaleString() : '-'}</span>
                            </div>
                        </div>
                        <div className="mt-4 flex items-center gap-2">
                            {!activeCashbox && (
                                <button
                                    onClick={() => setIsOpening(true)}
                                    className="px-3 py-2 rounded-xl bg-[#147a8c] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#0f6a79]"
                                >
                                    <DollarSign size={14} /> Open Cashbox
                                </button>
                            )}
                            {activeCashbox?.status === 'OPEN' && (
                                <button
                                    onClick={handleCloseCashbox}
                                    className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold flex items-center gap-2 hover:bg-rose-700"
                                >
                                    <Lock size={14} /> Close Cashbox
                                </button>
                            )}
                        </div>

                        {isOpening && (
                            <div className="mt-4 border-t border-slate-200 pt-4 space-y-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Operator</label>
                                    <input
                                        type="text"
                                        value={openForm.operator}
                                        onChange={(e) => setOpenForm((prev) => ({ ...prev, operator: e.target.value }))}
                                        className="w-full h-10 border rounded px-3 text-sm bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Currency</label>
                                    <select
                                        value={openForm.currency}
                                        onChange={(e) => setOpenForm((prev) => ({ ...prev, currency: e.target.value }))}
                                        className="w-full h-10 border rounded px-3 text-sm bg-white"
                                    >
                                        <option>BDT</option>
                                        <option>USD</option>
                                        <option>EUR</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Opening Balance</label>
                                    <input
                                        type="number"
                                        value={openForm.openingBalance}
                                        onChange={(e) => setOpenForm((prev) => ({ ...prev, openingBalance: e.target.value }))}
                                        className="w-full h-10 border rounded px-3 text-sm bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 mb-1 block">Notes</label>
                                    <textarea
                                        value={openForm.notes}
                                        onChange={(e) => setOpenForm((prev) => ({ ...prev, notes: e.target.value }))}
                                        className="w-full border rounded px-3 text-sm bg-white h-20"
                                    />
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={handleOpenCashbox}
                                        className="px-3 py-2 rounded-xl bg-[#147a8c] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#0f6a79]"
                                    >
                                        <CheckSquare size={14} /> Confirm Open
                                    </button>
                                    <button
                                        onClick={() => setIsOpening(false)}
                                        className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-2 hover:bg-slate-200"
                                    >
                                        <XCircle size={14} /> Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="card p-4 lg:col-span-2">
                        <div className="flex items-center justify-between mb-3">
                            <div className="text-xs uppercase text-slate-500 font-semibold">Transactions</div>
                            {activeCashbox && (
                                <select
                                    value={activeCashboxId}
                                    onChange={async (e) => {
                                        const id = e.target.value;
                                        setActiveCashboxId(id);
                                        const txns = await getCashboxTransactions(id);
                                        setTransactions(txns);
                                    }}
                                    className="h-8 border rounded px-2 text-xs bg-white"
                                >
                                    {cashboxes.map((b) => (
                                        <option key={b.id} value={b.id}>{b.code} ({b.status})</option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {isAddingTxn && (
                            <div className="rounded-xl border border-slate-200 p-3 mb-4 bg-slate-50">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Type</label>
                                        <select
                                            value={txnForm.type}
                                            onChange={(e) => setTxnForm((prev) => ({ ...prev, type: e.target.value }))}
                                            className="w-full h-10 border rounded px-3 text-sm bg-white"
                                        >
                                            <option value="SALE">Ticket Sale</option>
                                            <option value="REFUND">Refund</option>
                                            <option value="CASH_IN">Cash In</option>
                                            <option value="CASH_OUT">Cash Out</option>
                                            <option value="ANCILLARY">Ancillary</option>
                                            <option value="EMD">EMD</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Amount</label>
                                        <input
                                            type="number"
                                            value={txnForm.amount}
                                            onChange={(e) => setTxnForm((prev) => ({ ...prev, amount: e.target.value }))}
                                            className="w-full h-10 border rounded px-3 text-sm bg-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Method</label>
                                        <select
                                            value={txnForm.method}
                                            onChange={(e) => setTxnForm((prev) => ({ ...prev, method: e.target.value }))}
                                            className="w-full h-10 border rounded px-3 text-sm bg-white"
                                        >
                                            <option>Cash</option>
                                            <option>Card</option>
                                            <option>Online</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">PNR</label>
                                        <input
                                            type="text"
                                            value={txnForm.pnr}
                                            onChange={(e) => setTxnForm((prev) => ({ ...prev, pnr: e.target.value }))}
                                            className="w-full h-10 border rounded px-3 text-sm bg-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Reference</label>
                                        <input
                                            type="text"
                                            value={txnForm.reference}
                                            onChange={(e) => setTxnForm((prev) => ({ ...prev, reference: e.target.value }))}
                                            className="w-full h-10 border rounded px-3 text-sm bg-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-600 mb-1 block">Note</label>
                                        <input
                                            type="text"
                                            value={txnForm.note}
                                            onChange={(e) => setTxnForm((prev) => ({ ...prev, note: e.target.value }))}
                                            className="w-full h-10 border rounded px-3 text-sm bg-white"
                                        />
                                    </div>
                                </div>
                                <div className="mt-3 flex items-center gap-2">
                                    <button
                                        onClick={handleAddTransaction}
                                        className="px-3 py-2 rounded-xl bg-[#147a8c] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#0f6a79]"
                                    >
                                        <CheckSquare size={14} /> Save
                                    </button>
                                    <button
                                        onClick={() => setIsAddingTxn(false)}
                                        className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-2 hover:bg-slate-200"
                                    >
                                        <XCircle size={14} /> Cancel
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="border rounded overflow-hidden">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50 text-slate-500 font-medium text-xs uppercase border-b">
                                    <tr>
                                        <th className="px-3 py-2">Type</th>
                                        <th className="px-3 py-2">Amount</th>
                                        <th className="px-3 py-2">Method</th>
                                        <th className="px-3 py-2">PNR</th>
                                        <th className="px-3 py-2">Reference</th>
                                        <th className="px-3 py-2">Created</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {cashboxTxns.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="px-3 py-6 text-center text-slate-400">No transactions.</td>
                                        </tr>
                                    ) : (
                                        cashboxTxns.map((t) => (
                                            <tr key={t.id}>
                                                <td className="px-3 py-2 text-slate-700 font-semibold">{t.type}</td>
                                                <td className="px-3 py-2 text-slate-600">{t.amount}</td>
                                                <td className="px-3 py-2 text-slate-600">{t.method}</td>
                                                <td className="px-3 py-2 text-slate-600">{t.pnr || '-'}</td>
                                                <td className="px-3 py-2 text-slate-600">{t.reference || '-'}</td>
                                                <td className="px-3 py-2 text-slate-600">{new Date(t.createdAt).toLocaleString()}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
                    </>
                ) : (
                    <div className="card p-8 text-center">
                        <AlertCircle size={48} className="mx-auto text-red-400 mb-3" />
                        <h3 className="text-lg font-bold text-gray-900 mb-2">Cashbox Management - Access Denied</h3>
                        <p className="text-gray-600 max-w-md mx-auto">This feature is restricted to ADMIN and SALES staff only. Please contact your administrator if you believe this is an error.</p>
                    </div>
                )}
            </main>
        </div>
    );
};

export default CashboxManagement;
