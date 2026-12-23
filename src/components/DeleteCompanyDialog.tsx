import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import type { CustomerCompany } from '../lib/types';

interface DeleteCompanyDialogProps {
  company: CustomerCompany | null;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteCompanyDialog({
  company,
  deleting,
  onClose,
  onConfirm,
}: DeleteCompanyDialogProps) {
  return (
    <Dialog
      open={company !== null}
      onOpenChange={(open) => {
        if (!open && !deleting) onClose();
      }}
      title="Xoá công ty khỏi danh bạ"
      description="Thao tác này không thể hoàn tác. Thông tin liên hệ và vị trí trên bản đồ của công ty sẽ bị xoá vĩnh viễn."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        <div className="rounded-[4px] border border-destructive/30 bg-destructive/10 p-3.5 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
          <p className="text-sm text-foreground leading-relaxed">
            Bạn có chắc chắn muốn xoá{' '}
            <span className="font-semibold">{company?.company_name}</span>?
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <Button type="button" variant="ghost" onClick={onClose} disabled={deleting}>
            Huỷ
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            disabled={deleting}
          >
            {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
            {deleting ? 'Đang xoá…' : 'Xoá'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
