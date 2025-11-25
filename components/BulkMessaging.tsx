import React, { useState, useMemo } from 'react';
import { useAuth, useDb } from './Auth';
import { useLanguage } from '../i18n/LanguageContext';
import { Lead } from '../types';
import { WhatsAppIcon, CheckCircleIcon, TrashIcon, PlusIcon } from './Icons';
import { useNotification } from '../contexts/NotificationContext';
import { supabase } from '../services/supabaseClient';

type DataSource = 'system' | 'file';
type Contact = { id: string; name: string; phone: string };

const BulkMessaging: React.FC = () => {
    const { user } = useAuth();
    const { funnels, updateCurrentUser } = useDb();
    const { t } = useLanguage();
    const { showNotification } = useNotification();

    // Step 1: Filters & Message
    const [dataSource, setDataSource] = useState<DataSource>('system');
    const [selectedFunnels, setSelectedFunnels] = useState<string[]>([]);
    const [leadStatus, setLeadStatus] = useState<'all' | 'completed' | 'in-progress'>('all');
    const [fileContacts, setFileContacts] = useState<Contact[]>([]);
    const [fileInfo, setFileInfo] = useState('');
    const [fileError, setFileError] = useState('');

    // Step 2: Sender & Message
    const [message, setMessage] = useState('');
    const [newSenderNumber, setNewSenderNumber] = useState('');
    const [selectedSenderId, setSelectedSenderId] = useState<string | null>(null);

    // Step 3: Sending Process
    const [targetedContacts, setTargetedContacts] = useState<Contact[]>([]);
    const [sentStatus, setSentStatus] = useState<Record<string, boolean>>({});
    
    // New states for campaign flow
    const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
    const [currentContactIndex, setCurrentContactIndex] = useState(0);
    const [isLoadingContacts, setIsLoadingContacts] = useState(false);


    const myFunnels = useMemo(() => {
        if (!user) return [];
        return funnels.filter(f => f.ownerId === user.id);
    }, [funnels, user]);

    const handleFunnelToggle = (funnelId: string) => {
        setSelectedFunnels(prev => 
            prev.includes(funnelId) 
                ? prev.filter(id => id !== funnelId)
                : [...prev, funnelId]
        );
    };
    
    const handleFileParse = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setFileError('');
        setFileInfo('');
        setFileContacts([]);

        const reader = new FileReader();
        const fileExtension = file.name.split('.').pop()?.toLowerCase();

        if (fileExtension === 'xlsx' || fileExtension === 'xls') {
            reader.onload = (event) => {
                try {
                    const data = event.target?.result;
                    const workbook = window.XLSX.read(data, { type: 'binary' });
                    const sheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[sheetName];
                    const json = window.XLSX.utils.sheet_to_json(worksheet, { header: 1 });
                    parseJsonData(json as any[][]);
                } catch (err) {
                    setFileError(t('errorInvalidFileFormat'));
                }
            };
            reader.readAsBinaryString(file);
        } else if (fileExtension === 'csv') {
             reader.onload = (event) => {
                try {
                    const text = event.target?.result as string;
                    const rows = text.split('\n').map(row => row.split(',').map(cell => cell.trim()));
                    parseJsonData(rows);
                } catch (err) {
                    setFileError(t('errorInvalidFileFormat'));
                }
            };
            reader.readAsText(file);
        } else {
            setFileError(t('errorInvalidFileFormat'));
        }
    };
    
    const parseJsonData = (data: any[][]) => {
        if (data.length < 2) {
            setFileError(t('errorMissingColumns'));
            return;
        }
        const headers = data[0].map(h => String(h).toLowerCase());
        const nameHeaderVariations = ['name', 'الاسم', 'ناو'];
        const phoneHeaderVariations = ['phone', 'الهاتف', 'رقم الهاتف', 'ژمارەی تەلەفۆن'];

        const nameIndex = headers.findIndex(h => nameHeaderVariations.includes(h));
        const phoneIndex = headers.findIndex(h => phoneHeaderVariations.includes(h));

        if (nameIndex === -1 || phoneIndex === -1) {
            setFileError(t('errorMissingColumns'));
            return;
        }
        
        const contacts: Contact[] = data.slice(1).map((row, index) => ({
            id: `file_${index}`,
            name: String(row[nameIndex] || ''),
            phone: String(row[phoneIndex] || '')
        })).filter(c => c.name && c.phone);

        setFileContacts(contacts);
        setFileInfo(t('fileContainsContacts', {count: contacts.length.toString()}));
    };

    const handleAddSender = async () => {
        if (!newSenderNumber.trim() || !user) return;
        const newSender = { id: `sender_${Date.now()}`, number: newSenderNumber.trim() };
        const updatedSenders = [...(user.whatsappSenders || []), newSender];
        
        try {
            await updateCurrentUser({ whatsappSenders: updatedSenders });
            setNewSenderNumber('');
            showNotification(t('saveSuccess'), 'success');
        } catch (e: any) {
            showNotification(t('saveFailed', { error: e.message }), 'error');
        }
    };

    const handleDeleteSender = async (id: string) => {
        if (!user) return;
        const updatedSenders = (user.whatsappSenders || []).filter(s => s.id !== id);

        try {
            await updateCurrentUser({ whatsappSenders: updatedSenders });
            if(selectedSenderId === id) setSelectedSenderId(null);
            showNotification(t('removeSuccess'), 'success');
        } catch (e: any) {
            showNotification(t('removeFailed', { error: e.message }), 'error');
        }
    };

    const handlePrepareAndStartCampaign = async () => {
        let finalContacts: Contact[] = [];
        setIsLoadingContacts(true);

        if (dataSource === 'system') {
            const myFunnelIds = myFunnels.map(f => f.id);
            const funnelFilter = selectedFunnels.length > 0 ? selectedFunnels : myFunnelIds;

            if (funnelFilter.length === 0) {
                setIsLoadingContacts(false);
                showNotification(t('noFunnelsAvailable'), 'error');
                return;
            }

            try {
                // Fetch leads directly from DB to get full list, not just the truncated list in context
                const { data, error } = await supabase
                    .from('leads')
                    .select('id, name, phone, funnel_id, progress')
                    .in('funnel_id', funnelFilter);

                if (error) throw error;

                finalContacts = (data || []).filter((l: any) => {
                    // Manual filtering for status since 'progress' is JSONB and simplified
                    if (leadStatus === 'completed' && !l.progress?.completed) return false;
                    if (leadStatus === 'in-progress' && l.progress?.completed) return false;
                    return true;
                }).map((l: any) => ({ id: l.id, name: l.name, phone: l.phone }));

            } catch (err: any) {
                console.error("Error fetching leads for campaign:", err);
                showNotification(t('errorFetchingLeads'), 'error');
                setIsLoadingContacts(false);
                return;
            }
        } else {
            finalContacts = fileContacts;
        }
        
        setIsLoadingContacts(false);

        if (finalContacts.length === 0) {
            showNotification(t('noLeadsFound'), 'error');
            return;
        }

        setTargetedContacts(finalContacts);
        setSentStatus({});
        setCurrentContactIndex(0);
        setIsCampaignModalOpen(true);
    };
    
    const handleSendAndNext = () => {
        if (currentContactIndex >= targetedContacts.length) return;

        const contact = targetedContacts[currentContactIndex];
        const personalizedMessage = message.replace('{name}', contact.name.trim() || t('dear'));
        const encodedMessage = encodeURIComponent(personalizedMessage);
        const cleanedPhone = String(contact.phone).replace(/[^0-9+]/g, '');
        const url = `https://wa.me/${cleanedPhone}?text=${encodedMessage}`;
        window.open(url, '_blank');
        
        setSentStatus(prev => ({ ...prev, [contact.id]: true }));
        setCurrentContactIndex(prev => prev + 1);
    };
    
    const closeCampaign = () => {
        setIsCampaignModalOpen(false);
        setTargetedContacts([]);
        setCurrentContactIndex(0);
    };
    
    const selectedSender = useMemo(() => {
        return user?.whatsappSenders?.find(s => s.id === selectedSenderId);
    }, [user, selectedSenderId]);
    
    const currentCampaignContact = isCampaignModalOpen && targetedContacts[currentContactIndex];
    const isCampaignFinished = currentContactIndex >= targetedContacts.length;

    const inputClasses = "w-full p-2 border border-gray-300 rounded bg-gray-50 text-black shadow-sm focus:ring-indigo-500 focus:border-indigo-500";
    const labelClasses = "block text-sm font-medium text-black mb-1";

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-3xl font-bold text-black">{t('bulkMessagingTitle')}</h2>
                <p className="mt-2 text-gray-600">{t('bulkMessagingDescription')}</p>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-md border space-y-8">
                {/* Step 1 & 2 in a single column layout */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Filters */}
                    <div>
                        <h3 className="text-xl font-semibold text-black mb-4 border-b pb-2">{t('step1Filters')}</h3>
                        <div className="space-y-4">
                             <div>
                                <label className={labelClasses}>{t('dataSource')}</label>
                                <div className="flex gap-4">
                                    <label className="flex items-center gap-2"><input type="radio" value="system" checked={dataSource === 'system'} onChange={e => setDataSource(e.target.value as DataSource)} /> {t('fromSystemLeads')}</label>
                                    <label className="flex items-center gap-2"><input type="radio" value="file" checked={dataSource === 'file'} onChange={e => setDataSource(e.target.value as DataSource)} /> {t('fromFileUpload')}</label>
                                </div>
                            </div>
                            {dataSource === 'system' ? (
                                <>
                                    <div>
                                        <label className={labelClasses}>{t('selectFunnels')}</label>
                                        <div className="max-h-40 overflow-y-auto space-y-2 p-2 border rounded-md bg-gray-50">
                                            {myFunnels.map(funnel => (
                                                <label key={funnel.id} className="flex items-center space-x-2 rtl:space-x-reverse cursor-pointer">
                                                    <input type="checkbox" checked={selectedFunnels.includes(funnel.id)} onChange={() => handleFunnelToggle(funnel.id)} className="h-4 w-4 rounded border-gray-300"/>
                                                    <span className="text-sm text-black">{funnel.name}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <label className={labelClasses}>{t('selectLeadStatus')}</label>
                                        <select value={leadStatus} onChange={e => setLeadStatus(e.target.value as any)} className={inputClasses}>
                                            <option value="all">{t('allLeads')}</option>
                                            <option value="completed">{t('completedLeads')}</option>
                                            <option value="in-progress">{t('bulkInProgressLeads')}</option>
                                        </select>
                                    </div>
                                </>
                            ) : (
                                <div>
                                    <label className={labelClasses}>{t('uploadFile')}</label>
                                    <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileParse} className={inputClasses} />
                                    <p className="text-xs text-gray-500 mt-1">{t('uploadFileInstructions')}</p>
                                    {fileInfo && <p className="text-sm text-green-600 mt-2">{fileInfo}</p>}
                                    {fileError && <p className="text-sm text-red-600 mt-2">{fileError}</p>}
                                </div>
                            )}
                        </div>
                    </div>
                    {/* Sender & Message */}
                    <div>
                        <h3 className="text-xl font-semibold text-black mb-4 border-b pb-2">{t('step2Sender')}</h3>
                        <div className="space-y-4">
                             <div>
                                <label className={labelClasses}>{t('mySenderNumbers')}</label>
                                {(user?.whatsappSenders || []).length > 0 ? (
                                    <div className="space-y-2 max-h-40 overflow-y-auto">
                                        {(user?.whatsappSenders || []).map(sender => (
                                            <div key={sender.id} className="flex items-center justify-between p-2 border rounded-md bg-white">
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input type="radio" name="sender" value={sender.id} checked={selectedSenderId === sender.id} onChange={e => setSelectedSenderId(e.target.value)} className="h-4 w-4"/>
                                                    <span className="text-black">{sender.number}</span>
                                                </label>
                                                <button onClick={() => handleDeleteSender(sender.id)} className="text-red-500 hover:text-red-600 p-1"><TrashIcon className="h-4 w-4" /></button>
                                            </div>
                                        ))}
                                    </div>
                                ) : <p className="text-sm text-gray-500">{t('noSenderNumbers')}</p>}
                                <div className="flex items-center gap-2 mt-2">
                                    <input type="text" value={newSenderNumber} onChange={e => setNewSenderNumber(e.target.value)} placeholder={t('newNumberPlaceholder')} className={inputClasses} />
                                    <button onClick={handleAddSender} className="p-2 bg-gray-200 rounded-md hover:bg-gray-300"><PlusIcon className="h-5 w-5"/></button>
                                </div>
                            </div>
                            <div>
                                <label className={labelClasses}>{t('composeMessage')}</label>
                                <textarea value={message} onChange={e => setMessage(e.target.value)} rows={5} placeholder={t('messagePlaceholder')} className={inputClasses}></textarea>
                                <p className="text-xs text-gray-500 mt-1">{t('personalizationHint')}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Action Button */}
                <div className="pt-6 border-t">
                    <button
                        onClick={handlePrepareAndStartCampaign}
                        disabled={!message.trim() || !selectedSenderId || (dataSource === 'file' && fileContacts.length === 0) || isLoadingContacts}
                        className="w-full md:w-1/2 mx-auto flex items-center justify-center gap-3 bg-gray-800 text-white py-3 rounded-md font-semibold hover:bg-gray-900 disabled:bg-gray-400 text-lg disabled:cursor-not-allowed"
                    >
                        {isLoadingContacts ? (
                            <>
                                <span className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></span>
                                {t('loading')}
                            </>
                        ) : (
                            <>
                                <WhatsAppIcon className="h-6 w-6" />
                                {t('startSendingCampaign')}
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Campaign Modal */}
            {isCampaignModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg w-full max-w-lg shadow-xl text-center p-8">
                        <h3 className="text-2xl font-bold text-black mb-2">{t('campaignInProgress')}</h3>
                        {selectedSender && (
                            <div className="p-3 mb-4 bg-yellow-100 border border-yellow-300 text-yellow-800 text-sm rounded-md">
                                <p>{t('senderWarningText', { selectedNumber: selectedSender.number })}</p>
                            </div>
                        )}

                        <div className="w-full bg-gray-200 rounded-full h-4 mb-4 overflow-hidden">
                            <div 
                                className="bg-green-600 h-4 rounded-full text-xs text-white flex items-center justify-center transition-all duration-300" 
                                style={{ width: `${(currentContactIndex / targetedContacts.length) * 100}%` }}
                            >
                                {currentContactIndex > 0 && `${Math.round((currentContactIndex / targetedContacts.length) * 100)}%`}
                            </div>
                        </div>
                        <p className="font-semibold mb-6">{t('sentXofY', { current: currentContactIndex.toString(), total: targetedContacts.length.toString() })}</p>
                        
                        {isCampaignFinished ? (
                            <div className="p-6 bg-green-50 rounded-md">
                                <CheckCircleIcon className="h-12 w-12 text-green-500 mx-auto mb-4" />
                                <h4 className="text-xl font-bold text-green-800">{t('campaignComplete')}</h4>
                                <p className="text-green-700">{t('campaignCompleteMessage')}</p>
                            </div>
                        ) : (
                            currentCampaignContact && (
                                <div className="p-6 bg-gray-50 rounded-md border">
                                    <p className="text-sm text-gray-500">{t('nextContact')}</p>
                                    <p className="text-2xl font-bold text-black">{currentCampaignContact.name}</p>
                                    <p className="text-lg text-gray-700 font-mono">{currentCampaignContact.phone}</p>
                                    <button 
                                        onClick={handleSendAndNext}
                                        className="mt-6 w-full flex items-center justify-center gap-2 bg-green-600 text-white py-3 rounded-md font-semibold text-lg hover:bg-green-700"
                                    >
                                        <WhatsAppIcon className="h-6 w-6" />
                                        {t('sendToAndNext', { name: currentCampaignContact.name.split(' ')[0] })}
                                    </button>
                                </div>
                            )
                        )}

                        <button 
                            onClick={closeCampaign}
                            className="mt-8 w-full bg-gray-200 text-gray-800 py-2 rounded-md hover:bg-gray-300"
                        >
                            {isCampaignFinished ? t('close') : t('endCampaign')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BulkMessaging;