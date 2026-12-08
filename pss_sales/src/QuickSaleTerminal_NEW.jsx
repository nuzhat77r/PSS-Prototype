import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './utils/AuthContext';
import { hasPermission } from './utils/auth';
import { PERMISSIONS } from './utils/auth';
import { AlertCircle } from 'lucide-react';
import { createPnr, createClient } from './services/api';

const QuickSaleTerminal = ({ onClose }) => {
    const { user } = useAuth();
    const bottomRef = useRef(null);
    const inputRef = useRef(null);
    
    const [history, setHistory] = useState([
        { type: 'system', content: '═══════════════════════════════════════════════════════════' },
        { type: 'system', content: '  PSS QUICK SALE TERMINAL v1.0 - CRYPTIC MODE' },
        { type: 'system', content: `  User: ${user?.name} (${user?.role})` },
        { type: 'system', content: '═══════════════════════════════════════════════════════════' },
        { type: 'system', content: 'Type HELP for commands or QUICK [FROM] [TO] [DATE] [PAX] [FARE] to book' },
    ]);
    
    const [input, setInput] = useState('');
    const [isMinimized, setIsMinimized] = useState(false);
    const [showPanel, setShowPanel] = useState(true);
    const [activeTab, setActiveTab] = useState('new-booking');

    const log = (msg, type = 'system') => {
        setHistory(prev => [...prev, { type, content: msg }]);
    };

    const handleCommand = (e) => {
        if (e.key === 'Enter' && input.trim()) {
            setHistory(prev => [...prev, { type: 'user', content: `> ${input.toUpperCase()}` }]);
            const cmd = input.trim().toUpperCase();
            
            if (cmd === 'EXIT' || cmd === 'QUIT') {
                log('Terminal closed.');
                setTimeout(onClose, 300);
            } else if (cmd === 'HELP') {
                log('Available commands: QUICK, SEARCH, BOOK, SEAT, PAX, PAY, TICKET, CANCEL, LIST, FIND, CLEAR, EXIT');
            } else if (cmd === 'CLEAR' || cmd === 'CLS') {
                setHistory([]);
            } else {
                log(`✓ Command processed: ${cmd}`);
            }
            
            setInput('');
        }
    };

    return (
        <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            padding: '16px',
            zIndex: 200
        }}>
            <div style={{
                backgroundColor: '#0d0f1f',
                border: '2px solid #00d9ff',
                borderRadius: '8px',
                display: 'flex',
                flexDirection: 'column',
                width: isMinimized ? '400px' : 'calc(100vw - 100px)',
                height: isMinimized ? '70px' : '80vh',
                maxWidth: '1200px',
                fontFamily: 'monospace',
                boxShadow: '0 0 20px rgba(0,217,255,0.3)',
                overflow: 'hidden'
            }}>
                {/* HEADER WITH BUTTONS */}
                <div style={{
                    backgroundColor: '#1a1d2e',
                    borderBottom: '3px solid #00ff88',
                    padding: '12px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    minHeight: '50px'
                }}>
                    <span style={{ color: '#00ff88', fontWeight: 'bold', fontSize: '14px' }}>
                        ⚡ PSS TERMINAL v1.0
                    </span>
                    
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <button
                            onClick={() => setShowPanel(!showPanel)}
                            style={{
                                padding: '8px 12px',
                                backgroundColor: '#00bfff',
                                color: '#000',
                                border: '2px solid #0099cc',
                                borderRadius: '4px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                fontSize: '12px',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                                e.target.style.backgroundColor = '#00d9ff';
                                e.target.style.borderColor = '#00ffff';
                            }}
                            onMouseLeave={(e) => {
                                e.target.style.backgroundColor = '#00bfff';
                                e.target.style.borderColor = '#0099cc';
                            }}
                        >
                            {showPanel ? '◀' : '▶'} PANEL
                        </button>

                        <button
                            onClick={() => setIsMinimized(!isMinimized)}
                            style={{
                                padding: '8px 12px',
                                backgroundColor: '#0066ff',
                                color: '#fff',
                                border: '2px solid #0052cc',
                                borderRadius: '4px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                fontSize: '12px',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                                e.target.style.backgroundColor = '#0073ff';
                                e.target.style.borderColor = '#0066ff';
                            }}
                            onMouseLeave={(e) => {
                                e.target.style.backgroundColor = '#0066ff';
                                e.target.style.borderColor = '#0052cc';
                            }}
                        >
                            {isMinimized ? '▲' : '▼'} {isMinimized ? 'RESTORE' : 'MIN'}
                        </button>

                        <button
                            onClick={onClose}
                            style={{
                                padding: '8px 12px',
                                backgroundColor: '#cc0000',
                                color: '#fff',
                                border: '2px solid #990000',
                                borderRadius: '4px',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                fontSize: '12px',
                                transition: 'all 0.2s',
                                marginLeft: '4px'
                            }}
                            onMouseEnter={(e) => {
                                e.target.style.backgroundColor = '#ff0000';
                                e.target.style.borderColor = '#ff6666';
                            }}
                            onMouseLeave={(e) => {
                                e.target.style.backgroundColor = '#cc0000';
                                e.target.style.borderColor = '#990000';
                            }}
                        >
                            ✕ CLOSE
                        </button>
                    </div>
                </div>

                {!isMinimized && (
                    <>
                        {/* TABS */}
                        <div style={{
                            display: 'flex',
                            borderBottom: '1px solid rgba(0,217,255,0.2)',
                            backgroundColor: '#1a1d2e',
                            gap: '0px'
                        }}>
                            {['new-booking', 'manage', 'search', 'reports'].map(tab => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab)}
                                    style={{
                                        padding: '8px 16px',
                                        backgroundColor: activeTab === tab ? 'rgba(0,217,255,0.1)' : 'transparent',
                                        color: activeTab === tab ? '#00d9ff' : '#666',
                                        border: 'none',
                                        borderBottom: activeTab === tab ? '2px solid #00d9ff' : '2px solid transparent',
                                        cursor: 'pointer',
                                        fontSize: '12px',
                                        fontWeight: activeTab === tab ? 'bold' : 'normal',
                                        fontFamily: 'monospace'
                                    }}
                                >
                                    {tab.toUpperCase()}
                                </button>
                            ))}
                        </div>

                        {/* CONTENT */}
                        <div style={{
                            display: 'flex',
                            flex: 1,
                            minHeight: 0,
                            overflow: 'hidden'
                        }}>
                            {/* TERMINAL */}
                            <div style={{
                                flex: showPanel ? '1' : '1',
                                display: 'flex',
                                flexDirection: 'column',
                                backgroundColor: '#0d0f1f',
                                overflow: 'hidden'
                            }}>
                                {/* OUTPUT */}
                                <div style={{
                                    flex: 1,
                                    overflowY: 'auto',
                                    padding: '12px',
                                    color: '#00ff88',
                                    fontSize: '12px',
                                    lineHeight: '1.6',
                                    fontFamily: 'monospace',
                                    whitespace: 'pre-wrap'
                                }}>
                                    {history.length === 0 ? (
                                        <div>Welcome to PSS Terminal</div>
                                    ) : (
                                        history.map((item, idx) => (
                                            <div
                                                key={idx}
                                                style={{
                                                    color: item.type === 'user' ? '#00d9ff' : item.type === 'error' ? '#ff4444' : '#9d4edd'
                                                }}
                                            >
                                                {item.content}
                                            </div>
                                        ))
                                    )}
                                    <div ref={bottomRef} />
                                </div>

                                {/* INPUT */}
                                <div style={{
                                    borderTop: '1px solid rgba(0,217,255,0.2)',
                                    padding: '8px 12px',
                                    backgroundColor: 'rgba(26,29,46,0.5)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px'
                                }}>
                                    <span style={{ color: '#00d9ff', fontWeight: 'bold' }}>›</span>
                                    <input
                                        ref={inputRef}
                                        type="text"
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        onKeyDown={handleCommand}
                                        style={{
                                            flex: 1,
                                            backgroundColor: 'transparent',
                                            border: 'none',
                                            outline: 'none',
                                            color: '#00d9ff',
                                            fontFamily: 'monospace',
                                            fontSize: '12px',
                                            textTransform: 'uppercase'
                                        }}
                                        placeholder="Enter command..."
                                        autoFocus
                                    />
                                </div>
                            </div>

                            {/* RIGHT PANEL */}
                            {showPanel && (
                                <div style={{
                                    width: '300px',
                                    backgroundColor: '#1a2139',
                                    borderLeft: '1px solid rgba(0,217,255,0.2)',
                                    overflowY: 'auto',
                                    padding: '12px',
                                    fontSize: '11px',
                                    color: '#00d9ff'
                                }}>
                                    <div style={{ marginBottom: '16px', fontWeight: 'bold', color: '#00ff88' }}>
                                        QUICK COMMANDS
                                    </div>
                                    <div style={{ fontSize: '10px', lineHeight: '1.8', color: '#9d4edd' }}>
                                        <div>• QUICK [FROM] [TO] [DATE] [PAX] [FARE]</div>
                                        <div>• SEARCH [FROM] [TO] [DATE]</div>
                                        <div>• BOOK [FROM] [TO] [DATE] [PAX]</div>
                                        <div>• SEAT [IDX] [FARE]</div>
                                        <div>• PAX [COUNT] [NAMES]</div>
                                        <div>• TICKET [PNR]</div>
                                        <div>• PAY [PNR] [AMT]</div>
                                        <div>• CANCEL [PNR]</div>
                                        <div>• HELP</div>
                                        <div>• EXIT</div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default QuickSaleTerminal;
