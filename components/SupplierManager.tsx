
import React from 'react';
import { User, Supplier } from '../types';
import { dbService, safeUUID } from '../services/db';
import { Truck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { SimpleResourceModal } from './common/SimpleResourceModal';

interface SupplierManagerProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
}

export const SupplierManager: React.FC<SupplierManagerProps> = ({ isOpen, onClose, currentUser }) => {
  const { t } = useLanguage();

  return (
    <SimpleResourceModal<Supplier>
        isOpen={isOpen}
        onClose={onClose}
        title={t('modal.supplierDB')}
        subtitle={t('modal.supplierDBSub')}
        icon={<Truck className="w-5 h-5 text-orange-600" />}
        currentUser={currentUser}
        permission="manage_master_data"
        fetcher={() => dbService.getAllSuppliers()}
        saver={(item) => dbService.saveSupplier(item)}
        deleter={(id) => dbService.deleteSupplier(id)}
        beforeSave={(data) => ({ id: safeUUID(), name: data.name })}
        fields={[
            { key: 'name', label: t('form.supplierName'), required: true, placeholder: 'e.g. Baosteel' }
        ]}
        columns={[
            { header: t('form.supplierName'), render: (s) => <span className="font-medium text-slate-800">{s.name}</span> }
        ]}
    />
  );
};
