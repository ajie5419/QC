
import React, { useState } from 'react';
import { dbService } from '../services/db';
import { User } from '../types';
import { Modal } from './common/Modal';
import { FormInput } from './common/FormFields';
import { Lock, Save, AlertCircle } from 'lucide-react';
import { useToast } from './Toast';
import { useLanguage } from '../contexts/LanguageContext';

interface ChangePasswordModalProps { isOpen: boolean; onClose: () => void; currentUser: User | null; }

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ isOpen, onClose, currentUser }) => {
  const toast = useToast();
  const { t } = useLanguage();
  const [passwords, setPasswords] = useState({ old: '', new: '', confirm: '' });
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (passwords.new !== passwords.confirm) return setError(t('msg.passMismatch'));
    if (!currentUser) return;

    try {
        const user = await dbService.loginUser(currentUser.username, passwords.old);
        await dbService.updateUser({ ...user, password: passwords.new });
        toast.success(t('msg.passwordChanged')); onClose(); setPasswords({ old: '', new: '', confirm: '' });
    } catch { setError(t('msg.incorrectPassword')); }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('modal.changePw')} icon={<Lock className="w-5 h-5 text-blue-600"/>} maxWidth="max-w-sm">
        {error && <div className="mb-4 p-2 bg-red-50 text-red-600 text-xs rounded flex gap-2"><AlertCircle className="w-4 h-4"/> {error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
            <FormInput label={t('form.oldPassword')} type="password" value={passwords.old} onChange={e => setPasswords({...passwords, old: e.target.value})} autoFocus />
            <FormInput label={t('form.newPassword')} type="password" value={passwords.new} onChange={e => setPasswords({...passwords, new: e.target.value})} />
            <FormInput label={t('form.confirmPassword')} type="password" value={passwords.confirm} onChange={e => setPasswords({...passwords, confirm: e.target.value})} />
            <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700 shadow-md flex justify-center items-center gap-2 mt-4">
                <Save className="w-4 h-4"/> {t('action.update')}
            </button>
        </form>
    </Modal>
  );
};
