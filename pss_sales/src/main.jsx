import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './utils/AuthContext'
import { TopUpProvider } from './contexts/TopUpContext'
import { CartProvider } from './contexts/CartContext'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <AuthProvider>
            <TopUpProvider>
                <CartProvider>
                    <HashRouter>
                        <App />
                    </HashRouter>
                </CartProvider>
            </TopUpProvider>
        </AuthProvider>
    </React.StrictMode>,
)
