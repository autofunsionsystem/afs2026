import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, MapPin, Pencil, Phone, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import type { CustomerCompany } from '../lib/types';
import { getCompanyInitials, getGoogleMapsUrl, sanitizeTelHref } from '../lib/utils';

interface CompanyCardProps {
  company: CustomerCompany;
  onEdit: (company: CustomerCompany) => void;
  onDelete: (company: CustomerCompany) => void;
}

export function CompanyCard({ company, onEdit, onDelete }: CompanyCardProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopyPhone = async () => {
    const cleanPhone = company.phone.trim();
    if (!cleanPhone) return;
    try {
      await navigator.clipboard.writeText(cleanPhone);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Không thể sao chép số điện thoại.');
    }
  };

  const initials = getCompanyInitials(company.company_name);
  const hasContact = company.contact_name.trim().length > 0;
  const hasPhone = company.phone.trim().length > 0;
  const hasAddress = company.address.trim().length > 0;

  return (
    <article className="group relative rounded-[4px] border border-border bg-card p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/50 focus-within:border-primary/50">
      {/* Hover/focus action buttons */}
      <div className="absolute top-3.5 right-3.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150">
        <button
          type="button"
          onClick={() => onEdit(company)}
          aria-label={`Chỉnh sửa ${company.company_name}`}
          className="h-7 w-7 rounded-[4px] inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(company)}
          aria-label={`Xoá ${company.company_name}`}
          className="h-7 w-7 rounded-[4px] inline-flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Header */}
      <div className="flex items-start gap-3.5 pr-16">
        <div className="w-10 h-10 rounded-[4px] bg-secondary border border-border flex items-center justify-center shrink-0">
          <span className="font-mono text-xs font-semibold text-primary tracking-wider">
            {initials}
          </span>
        </div>
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-foreground leading-snug break-words">
            {company.company_name}
          </h3>
          <p className="mono-label mt-1">Khách hàng doanh nghiệp</p>
        </div>
      </div>

      <div className="h-px bg-border my-4" />

      {/* Contact lines */}
      <div className="space-y-3 text-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <User className="w-4 h-4 text-muted-foreground shrink-0" />
          <span
            className={
              hasContact ? 'text-foreground truncate' : 'text-muted-foreground/70 italic'
            }
          >
            {hasContact ? company.contact_name : 'Chưa cập nhật'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Phone className="w-4 h-4 text-muted-foreground shrink-0" />
            {hasPhone ? (
              <a
                href={sanitizeTelHref(company.phone)}
                className="font-mono tabular-nums text-primary hover:underline truncate"
              >
                {company.phone}
              </a>
            ) : (
              <span className="text-muted-foreground/70 italic">Chưa cập nhật</span>
            )}
          </div>
          {hasPhone && (
            <button
              type="button"
              onClick={handleCopyPhone}
              aria-label={`Sao chép số điện thoại ${company.phone}`}
              title={copied ? 'Đã sao chép' : 'Sao chép số điện thoại'}
              className="h-7 w-7 rounded-[4px] inline-flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-secondary transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        <div className="flex items-start gap-2.5 min-w-0">
          <MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
          {hasAddress ? (
            <a
              href={getGoogleMapsUrl(company.address)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-start gap-1.5 text-muted-foreground hover:text-foreground transition-colors leading-relaxed min-w-0 group/link"
            >
              <span className="break-words">{company.address}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-1 text-primary/80 group-hover/link:text-primary" />
            </a>
          ) : (
            <span className="text-muted-foreground/70 italic">Chưa cập nhật</span>
          )}
        </div>
      </div>
    </article>
  );
}

export function CompanyCardSkeleton() {
  return (
    <div className="rounded-[4px] border border-border bg-card p-5 cf-skeleton">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-[4px] bg-secondary shrink-0" />
        <div className="flex-1 space-y-2 pt-0.5">
          <div className="h-4 w-3/4 rounded-[2px] bg-secondary" />
          <div className="h-2.5 w-1/2 rounded-[2px] bg-secondary" />
        </div>
      </div>
      <div className="h-px bg-border my-4" />
      <div className="space-y-3">
        <div className="h-3.5 w-2/3 rounded-[2px] bg-secondary" />
        <div className="h-3.5 w-1/2 rounded-[2px] bg-secondary" />
        <div className="h-3.5 w-5/6 rounded-[2px] bg-secondary" />
      </div>
    </div>
  );
}
