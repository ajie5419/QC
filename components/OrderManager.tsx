
import React, { useState } from 'react';
import { Order, User } from '../types';
import { dbService } from '../services/db';
import { Plus, Trash2, Edit, Save, RotateCcw, Package, AlertCircle, Eye } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { Modal } from './common/Modal';
import { FormInput } from './common/FormFields';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td, TableEmpty } from './common/Table';
import { useStandardCRUD } from '../hooks/useStandardCRUD';
import { usePermission } from '../hooks/usePermission';
import { PERMISSIONS } from '../constants/permissions';

interface OrderManagerProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onView360?: (orderNumber: string) => void;
}

export const OrderManager: React.FC<OrderManagerProps> = ({ isOpen, onClose, currentUser, onView360 }) => {
  const { t } = useLanguage();
  
  const [formData, setFormData] = useState<Partial<Order>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const canManage = usePermission(PERMISSIONS.MASTER_DATA);

  // Use Standard CRUD Hook - handles loading, error, refetching
  const { data: orders = [], save, remove, isDeleting } = useStandardCRUD<Order>({
      queryKey: ['orders'],
      fetcher: () => dbService.getAllOrders(),
      saver: dbService.saveOrder.bind(dbService),
      deleter: dbService.deleteOrder.bind(dbService),
      onSuccess: () => {
          resetForm();
      }
  });

  const resetForm = () => {
    setFormData({});
    setIsEditing(false);
    setLocalError(null);
  };

  const handleEditClick = (order: Order) => {
      if (!canManage) return;
      setFormData(order);
      setIsEditing(true);
      setLocalError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setLocalError(null);

    if (!formData.orderNumber) {
        setLocalError(t('msg.fillRequired'));
        return;
    }

    if (!isEditing) {
        const exists = orders.some(o => o.orderNumber === formData.orderNumber);
        if (exists) {
            setLocalError(`${t('msg.orderExists')} ${formData.orderNumber}`);
            return;
        }
    }

    save(formData as Order);
  };

  if (!isOpen) return null;

  return (
    <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={t('modal.orderDB')}
        subTitle={t('modal.orderDBSub')}
        icon={<Package className="w-5 h-5 text-indigo-600" />}
        maxWidth="max-w-5xl"
    >
        {!canManage && (
            <div className="mb-4 p-3 bg-amber-50 border border-amber-100 rounded-lg flex items-center gap-2 text-amber-700 text-sm">
                <AlertCircle className="w-4 h-4"/> {t('modal.readOnly')}
            </div>
        )}

        {canManage && (
            <div className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex justify-between items-center mb-3">
                    <h3 className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                        {isEditing ? <Edit className="w-3 h-3"/> : <Plus className="w-3 h-3"/>}
                        {isEditing ? t('action.edit') : t('action.add')}
                    </h3>
                    {isEditing && (
                        <button onClick={resetForm} className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                            <RotateCcw className="w-3 h-3" /> {t('action.cancel')}
                        </button>
                    )}
                </div>
                
                <form onSubmit={handleSave} className="flex flex-wrap gap-4 items-start">
                    <div className="flex-1 min-w-[150px]">
                        <FormInput 
                            label={t('form.orderNo')} 
                            value={formData.orderNumber || ''} 
                            onChange={e => setFormData({...formData, orderNumber: e.target.value})}
                            placeholder="e.g. 25-KG-001"
                            disabled={isEditing}
                            required
                            error={localError || undefined}
                        />
                    </div>
                    <div className="flex-1 min-w-[150px]">
                        <FormInput 
                            label={t('form.customer')}
                            value={formData.customerName || ''} 
                            onChange={e => setFormData({...formData, customerName: e.target.value})}
                        />
                    </div>
                    <div className="flex-1 min-w-[150px]">
                        <FormInput 
                            label={t('form.product')}
                            value={formData.productName || ''} 
                            onChange={e => setFormData({...formData, productName: e.target.value})}
                        />
                    </div>
                    <div className="w-24">
                        <FormInput 
                            label={t('form.qty')}
                            type="number"
                            value={formData.quantity || ''} 
                            onChange={e => setFormData({...formData, quantity: parseInt(e.target.value)})}
                        />
                    </div>
                    <div className="w-32">
                        <FormInput 
                            label={t('form.delivery')}
                            type="date"
                            value={formData.deliveryDate || ''} 
                            onChange={e => setFormData({...formData, deliveryDate: e.target.value})}
                        />
                    </div>
                    <button type="submit" className="mt-6 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-bold shadow-sm transition h-[38px] flex items-center gap-2">
                        <Save className="w-4 h-4" /> {isEditing ? t('action.update') : t('action.add')}
                    </button>
                </form>
            </div>
        )}

        <div className="h-[400px]">
            <TableContainer>
                <Table>
                    <Thead>
                        <tr>
                            <Th>{t('form.orderNo')}</Th>
                            <Th>{t('form.customer')}</Th>
                            <Th>{t('form.product')}</Th>
                            <Th>{t('form.qty')}</Th>
                            <Th>{t('form.delivery')}</Th>
                            <Th className="text-right">{t('common.actions')}</Th>
                        </tr>
                    </Thead>
                    <Tbody>
                        {orders.length === 0 ? (
                            <TableEmpty colSpan={6} message={t('common.noData')} />
                        ) : (
                            orders.map(order => (
                                <Tr key={order.orderNumber} className={isEditing && formData.orderNumber === order.orderNumber ? 'bg-blue-50' : ''}>
                                    <Td className="font-mono font-medium flex items-center gap-2">
                                        {order.orderNumber}
                                        {onView360 && (
                                            <button 
                                                onClick={() => onView360(order.orderNumber)}
                                                className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                                                title={t('order360.title')}
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </Td>
                                    <Td>{order.customerName}</Td>
                                    <Td>{order.productName}</Td>
                                    <Td>{order.quantity}</Td>
                                    <Td>{order.deliveryDate}</Td>
                                    <Td className="text-right">
                                        {canManage && (
                                            <div className="flex justify-end gap-2">
                                                <button onClick={() => handleEditClick(order)} className="p-1.5 text-blue-500 hover:bg-blue-50 rounded"><Edit className="w-4 h-4"/></button>
                                                <button onClick={() => remove(order.orderNumber)} disabled={isDeleting} className="p-1.5 text-red-500 hover:bg-red-50 rounded"><Trash2 className="w-4 h-4"/></button>
                                            </div>
                                        )}
                                    </Td>
                                </Tr>
                            ))
                        )}
                    </Tbody>
                </Table>
            </TableContainer>
        </div>
    </Modal>
  );
};
