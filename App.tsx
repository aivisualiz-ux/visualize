import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './components/Auth';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ConfirmationModalProvider } from './contexts/ConfirmationModalContext';
import { NotificationContainer } from './components/Notification';
import Login from './components/Login';
import { Dashboard } from './components/Dashboard';
import FunnelView from './components/FunnelView';
import PublicProfilePage from './components/PublicProfilePage';
import PrivacyPolicy from './components/PrivacyPolicy';
import HomePage from './components/HomePage';
import SalesFunnelView from './components/SalesFunnelView';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const auth = useAuth();
    const { t } = useLanguage();
    const [isTakingLong, setIsTakingLong] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (auth.loading) {
                setIsTakingLong(true);
            }
        }, 5000); // Show help message after 5 seconds

        return () => clearTimeout(timer);
    }, [auth.loading]);

    if (auth.loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 gap-4">
                <p className="animate-pulse text-lg">{t('loadingSession')}</p>
                {isTakingLong && (
                    <div className="text-center animate-fade-in-up">
                        <p className="text-gray-500 mb-3 text-sm">يبدو أن الاتصال بطيء...</p>
                        <button 
                            onClick={() => {
                                auth.logout().then(() => window.location.reload());
                            }}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 shadow-sm text-sm"
                        >
                            تحديث الجلسة (إعادة تحميل)
                        </button>
                    </div>
                )}
            </div>
        );
    }
    return auth.user ? <>{children}</> : <Navigate to="/login" />;
};

const AppRoutes: React.FC = () => {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route 
                path="/dashboard" 
                element={
                    <ProtectedRoute>
                        <Dashboard />
                    </ProtectedRoute>
                } 
            />
            <Route path="/p/:username/:funnelSlug" element={<FunnelView />} />
            <Route path="/s/:username/:funnelSlug" element={<SalesFunnelView />} />
            <Route path="/p/:username" element={<PublicProfilePage />} />
            <Route path="/" element={<HomePage />} />
        </Routes>
    );
};

function App() {
    return (
        <NotificationProvider>
            <LanguageProvider>
                <ConfirmationModalProvider>
                    <AuthProvider>
                        <HashRouter>
                            <AppRoutes />
                        </HashRouter>
                        <NotificationContainer />
                    </AuthProvider>
                </ConfirmationModalProvider>
            </LanguageProvider>
        </NotificationProvider>
    );
}

export default App;