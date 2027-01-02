import { ConfirmDialog } from '../../components/common';
import { formatUiText } from '../../i18n/uiText';
import type { PendingAccountDelete, PendingDelete, PortfolioPageText } from './portfolioPageUtils';
import type React from 'react';

export interface PortfolioPageDialogsProps {
  accountDeleteLoading: boolean;
  Boolean: BooleanConstructor;
  deleteLoading: boolean;
  handleConfirmAccountDelete: () => Promise<void>;
  handleConfirmDelete: () => Promise<void>;
  pendingAccountDelete: PendingAccountDelete | null;
  pendingDelete: PendingDelete | null;
  setPendingAccountDelete: React.Dispatch<React.SetStateAction<PendingAccountDelete | null>>;
  setPendingDelete: React.Dispatch<React.SetStateAction<PendingDelete | null>>;
  text: PortfolioPageText;
}

export const PortfolioPageDialogs: React.FC<PortfolioPageDialogsProps> = ({
  accountDeleteLoading,
  Boolean,
  deleteLoading,
  handleConfirmAccountDelete,
  handleConfirmDelete,
  pendingAccountDelete,
  pendingDelete,
  setPendingAccountDelete,
  setPendingDelete,
  text,
}) => (
  <>
  <ConfirmDialog
    isOpen={Boolean(pendingDelete)}
    title="删除错误流水"
    message={pendingDelete?.message || '确认删除这条流水吗？'}
    confirmText={deleteLoading ? '删除中...' : '确认删除'}
    cancelText="取消"
    isDanger
    onConfirm={() => void handleConfirmDelete()}
    onCancel={() => {
      if (!deleteLoading) {
        setPendingDelete(null);
      }
    }}
  />
  <ConfirmDialog
    isOpen={Boolean(pendingAccountDelete)}
    title={text.deleteAccountTitle}
    message={
      pendingAccountDelete
        ? formatUiText(text.deleteAccountMessage, {
          name: pendingAccountDelete.accountName,
          id: pendingAccountDelete.accountId,
        })
        : ''
    }
    confirmText={accountDeleteLoading ? text.deletingAccount : text.deleteAccountConfirm}
    isDanger
    onConfirm={() => void handleConfirmAccountDelete()}
    onCancel={() => {
      if (!accountDeleteLoading) {
        setPendingAccountDelete(null);
      }
    }}
  />
  </>
);
