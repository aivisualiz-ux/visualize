
import React, { useState, useEffect, useRef } from 'react';
import { useAuth, useDb } from './Auth';
import { UserRole } from '../types';
import { useLanguage } from '../i18n/LanguageContext';
import { useNotification } from '../contexts/NotificationContext';

const Settings: React.FC = () => {
    const { user } = useAuth();
    const { generalSettings, saveDoc, loading: dbLoading } = useDb();
    const { t } = useLanguage();
    const { showNotification } = useNotification();

    const [tempSettings, setTempSettings] = useState(generalSettings);
    const [isSavingGeneral, setIsSavingGeneral] = useState(false);
    const isInitialized = useRef(false);

    useEffect(() => {
        if (!dbLoading && !isInitialized.current) {
             setTempSettings(generalSettings);
             isInitialized.current = true;
        }
    }, [generalSettings, dbLoading]);

    // Backup ID sync for General Settings (Singleton)
    useEffect(() => {
        if (generalSettings?.id && !tempSettings.id) {
             // Only sync ID if missing to avoid overwriting user edits
             setTempSettings(prev => ({ ...prev, id: generalSettings.id }));
        }
    }, [generalSettings, tempSettings.id]);

    const handleGeneralSave = async () => {
        if (!window.confirm(t('confirmSave'))) return;
        setIsSavingGeneral(true);
        try {
            // saveDoc now returns the saved object including the new ID
            const savedData = await saveDoc('generalSettings', tempSettings);
            if (savedData) {
                setTempSettings(savedData);
            }
            showNotification(t('settingsSaved'), 'success');
        } catch (e: any) {
            const errorMsg = e.message || String(e);
            showNotification(t('settingsSaveFailed', { error: errorMsg }), 'error');
        } finally {
            setIsSavingGeneral(false);
        }
    };

    const calculateRemainingDays = () => {
        if (!user || !user.subscriptionEndDate) return null;
        const endDate = new Date(user.subscriptionEndDate);
        const today = new Date();
        const diffTime = endDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays;
    };

    const remainingDays = calculateRemainingDays();
    
    return (
        <div>
            <h2 className="text-3xl font-bold mb-6 text-black">{t('settings')}</h2>

            {user && user.role !== UserRole.SUPER_ADMIN && (
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-lg shadow-md">
                        <h3 className="text-xl font-semibold mb-4 text-black border-b pb-2">{t('subscriptionStatus')}</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                            <div>
                                <p className="text-sm text-gray-500">{t('subscriptionStartDate')}</p>
                                <p className="font-bold text-lg text-black">{user.subscriptionStartDate ? new Date(user.subscriptionStartDate).toLocaleDateString('ar-EG') : t('notSet')}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500">{t('subscriptionEndDate')}</p>
                                <p className="font-bold text-lg text-black">{user.subscriptionEndDate ? new Date(user.subscriptionEndDate).toLocaleDateString('ar-EG') : t('notSet')}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500">{t('remainingDays')}</p>
                                <p className={`font-bold text-2xl ${remainingDays !== null && remainingDays < 10 ? 'text-red-500' : 'text-green-600'}`}>
                                    {remainingDays !== null && remainingDays > 0 ? `${remainingDays} ${t('days')}` : t('expiredStatus')}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {user && user.role === UserRole.SUPER_ADMIN && (
              <>
                <div className="bg-white p-6 rounded-lg shadow-md mb-6">
                    <h3 className="text-xl font-semibold mb-4 text-black border-b pb-2">{t('generalSettingsTitle')}</h3>
                    <div className="space-y-6 mt-6">
                        <div>
                            <label htmlFor="fbAppId" className="block text-sm font-medium text-black">{t('fbAppIdLabel')}</label>
                            <input
                                id="fbAppId"
                                type="text"
                                value={tempSettings.facebookAppId || ''}
                                onChange={e => setTempSettings(s => ({ ...s, facebookAppId: e.target.value }))}
                                placeholder={t('fbAppIdPlaceholder')}
                                className="mt-1 w-full p-2 border border-gray-300 rounded bg-gray-50 text-black"
                            />
                            <p className="mt-1 text-xs text-gray-500">
                                {t('fbAppIdHint')}
                                <a href="https://developers.facebook.com/apps/" target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline font-semibold mr-1">
                                    {t('metaDevPlatform')}
                                </a>.
                            </p>
                        </div>
                    </div>
                    <div className="mt-6 flex justify-end">
                        <button onClick={handleGeneralSave} disabled={isSavingGeneral} className="px-6 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 disabled:bg-gray-400 flex items-center">
                            {isSavingGeneral ? <span className="animate-pulse">{t('saving')}</span> : t('saveSettings')}
                        </button>
                    </div>
                </div>
              </>
            )}
        </div>
    );
};

export default Settings;
