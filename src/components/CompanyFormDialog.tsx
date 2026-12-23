import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { UnderlineField } from './AuthShell';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import {
  customerCompanyFormSchema,
  type CustomerCompany,
  type CustomerCompanyFormValues,
} from '../lib/types';

interface CompanyFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCompany: CustomerCompany | null;
  saving: boolean;
  onSubmit: (values: CustomerCompanyFormValues) => Promise<void>;
}

export function CompanyFormDialog({
  open,
  onOpenChange,
  editingCompany,
  saving,
  onSubmit,
}: CompanyFormDialogProps) {
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerCompanyFormValues, string>>>({});

  useEffect(() => {
    if (!open) return;
    setCompanyName(editingCompany?.company_name ?? '');
    setContactName(editingCompany?.contact_name ?? '');
    setPhone(editingCompany?.phone ?? '');
    setAddress(editingCompany?.address ?? '');
    setErrors({});
  }, [open, editingCompany]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const parsed = customerCompanyFormSchema.safeParse({
      company_name: companyName,
      contact_name: contactName,
      phone,
      address,
    });

    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof CustomerCompanyFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof CustomerCompanyFormValues;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    await onSubmit(parsed.data);
  };

  const isEditing = editingCompany !== null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
      title={isEditing ? 'Cập nhật khách hàng' : 'Thêm công ty khách hàng'}
      description="Thông tin này hiển thị với toàn bộ nhân viên trong sổ danh bạ."
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <UnderlineField
          id="cf-company-name"
          label="Tên công ty"
          value={companyName}
          onChange={setCompanyName}
          placeholder="Công ty TNHH ABC"
          error={errors.company_name}
          autoFocus
          disabled={saving}
        />

        <UnderlineField
          id="cf-contact-name"
          label="Người liên hệ"
          value={contactName}
          onChange={setContactName}
          placeholder="Nguyễn Văn A"
          error={errors.contact_name}
          disabled={saving}
        />

        <UnderlineField
          id="cf-phone"
          label="Số điện thoại"
          type="tel"
          inputMode="tel"
          mono
          value={phone}
          onChange={setPhone}
          placeholder="090 123 4567"
          error={errors.phone}
          disabled={saving}
        />

        <UnderlineField
          id="cf-address"
          label="Địa chỉ"
          value={address}
          onChange={setAddress}
          placeholder="12 Nguyễn Huệ, Quận 1, TP.HCM"
          error={errors.address}
          disabled={saving}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Huỷ
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving
              ? 'Đang lưu…'
              : isEditing
                ? 'Lưu thay đổi'
                : 'Thêm vào danh bạ'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
