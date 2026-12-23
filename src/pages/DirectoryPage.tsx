import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Loader2, MapPin, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { CompanyCard, CompanyCardSkeleton } from '../components/CompanyCard';
import { CompanyFormDialog } from '../components/CompanyFormDialog';
import { DeleteCompanyDialog } from '../components/DeleteCompanyDialog';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import {
  createCompany,
  deleteCompany,
  fetchCompanies,
  geocodeCompany,
  geocodePendingCompanies,
  updateCompany,
} from '../lib/companiesApi';
import type { CustomerCompany, CustomerCompanyFormValues } from '../lib/types';
import { escapeRegExp } from '../lib/utils';

// Lazy load Leaflet map purely on the client
const LazyCompanyMap = React.lazy(() => import('../components/CompanyMap'));

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function DirectoryPage() {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 250);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CustomerCompany | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingTarget, setDeletingTarget] = useState<CustomerCompany | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [geocodingPending, setGeocodingPending] = useState(false);
  const [geocodingSingle, setGeocodingSingle] = useState(false);
  const batchRanRef = useRef(false);

  const queryKey = ['customerCompanies', user?.uid ?? '', isAdmin];

  const { data: allCompanies = [], isLoading, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchCompanies(isAdmin),
    enabled: Boolean(user?.uid),
    staleTime: 30_000,
  });

  // Automatically geocode pending companies once per page mount
  useEffect(() => {
    if (isLoading || batchRanRef.current || allCompanies.length === 0) return;
    const hasPending = allCompanies.some(
      (c) => c.address.trim().length > 0 && (c.latitude === null || c.longitude === null)
    );
    if (!hasPending) return;

    batchRanRef.current = true;
    setGeocodingPending(true);

    geocodePendingCompanies(allCompanies)
      .then(async (res) => {
        if (res.updatedCount > 0) {
          await queryClient.invalidateQueries({ queryKey });
        }
      })
      .finally(() => {
        setGeocodingPending(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, allCompanies.length]);

  // Case-insensitive regex search across company_name, contact_name, phone, address
  const filteredCompanies = useMemo(() => {
    const term = debouncedSearch.trim();
    if (!term) return allCompanies;
    const pattern = new RegExp(escapeRegExp(term), 'i');
    return allCompanies.filter(
      (c) =>
        pattern.test(c.company_name) ||
        pattern.test(c.contact_name) ||
        pattern.test(c.phone) ||
        pattern.test(c.address)
    );
  }, [allCompanies, debouncedSearch]);

  const mappedCompanies = useMemo(
    () =>
      filteredCompanies.filter(
        (c) =>
          typeof c.latitude === 'number' &&
          typeof c.longitude === 'number' &&
          Number.isFinite(c.latitude) &&
          Number.isFinite(c.longitude)
      ),
    [filteredCompanies]
  );

  const isGeocoding = geocodingPending || geocodingSingle;
  const isSearching = debouncedSearch.trim().length > 0;

  const openAddDialog = () => {
    setEditingCompany(null);
    setDialogOpen(true);
  };

  const openEditDialog = (company: CustomerCompany) => {
    setEditingCompany(company);
    setDialogOpen(true);
  };

  const handleSaveCompany = async (values: CustomerCompanyFormValues) => {
    setSaving(true);
    try {
      if (editingCompany) {
        const { company, addressChanged } = await updateCompany(editingCompany, values);
        toast.success('Đã cập nhật thông tin công ty.');
        setDialogOpen(false);
        setEditingCompany(null);
        await queryClient.invalidateQueries({ queryKey });

        if (addressChanged && company.address.trim()) {
          setGeocodingSingle(true);
          try {
            const coords = await geocodeCompany(company.id, company.address);
            if (coords.latitude !== null && coords.longitude !== null) {
              await queryClient.invalidateQueries({ queryKey });
            }
          } finally {
            setGeocodingSingle(false);
          }
        }
      } else {
        const created = await createCompany(values);
        toast.success('Đã thêm công ty vào danh bạ.');
        setDialogOpen(false);
        await queryClient.invalidateQueries({ queryKey });

        if (created.address.trim()) {
          setGeocodingSingle(true);
          try {
            const coords = await geocodeCompany(created.id, created.address);
            if (coords.latitude !== null && coords.longitude !== null) {
              await queryClient.invalidateQueries({ queryKey });
            }
          } finally {
            setGeocodingSingle(false);
          }
        }
      }
    } catch {
      toast.error('Không lưu được thông tin, vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleting(true);
    try {
      await deleteCompany(deletingTarget.id);
      toast.success('Đã xoá công ty khỏi danh bạ.');
      setDeletingTarget(null);
      await queryClient.invalidateQueries({ queryKey });
    } catch {
      toast.error('Không xoá được công ty này.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Title Block */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <p className="mono-label text-primary">Command Center</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground text-balance">
            Danh bạ công ty khách hàng
          </h1>
          <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
            Tra cứu người liên hệ và số điện thoại của khách hàng doanh nghiệp trong một giây.
          </p>
        </div>

        <Button variant="primary" onClick={openAddDialog} className="self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          Thêm công ty
        </Button>
      </section>

      {/* Large Search Bar */}
      <section className="space-y-2.5">
        <div className="relative">
          <Search className="w-5 h-5 text-muted-foreground absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên công ty, người liên hệ, số điện thoại hoặc địa chỉ…"
            aria-label="Tìm kiếm công ty khách hàng"
            className="w-full h-13 pl-12 pr-4 rounded-[4px] border border-border bg-card text-sm sm:text-base text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
          />
        </div>
        <p className="text-xs text-muted-foreground font-mono tabular-nums">
          {isLoading
            ? 'Đang tải dữ liệu'
            : `${filteredCompanies.length} công ty trong danh bạ`}
        </p>
      </section>

      {/* Company Map Section */}
      <section className="rounded-[4px] border border-border bg-card overflow-hidden">
        <div className="px-4 sm:px-5 h-12 border-b border-border flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-primary shrink-0" />
            <h2 className="font-display text-sm font-semibold text-foreground truncate">
              Bản đồ công ty khách hàng
            </h2>
          </div>

          <span className="mono-label whitespace-nowrap shrink-0 flex items-center gap-1.5">
            {isGeocoding && <Loader2 className="w-3 h-3 animate-spin text-primary" />}
            {isGeocoding
              ? 'Đang xác định vị trí'
              : `${mappedCompanies.length} công ty trên bản đồ`}
          </span>
        </div>

        {mappedCompanies.length > 0 ? (
          <Suspense
            fallback={
              <div className="h-[420px] flex items-center justify-center bg-background text-sm text-muted-foreground gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                Đang tải bản đồ…
              </div>
            }
          >
            <LazyCompanyMap companies={mappedCompanies} />
          </Suspense>
        ) : (
          <div className="h-[220px] sm:h-[260px] flex flex-col items-center justify-center gap-2 px-6 text-center bg-background/40">
            {isGeocoding ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">
                  Đang xác định vị trí các công ty…
                </p>
              </>
            ) : (
              <>
                <MapPin className="w-5 h-5 text-muted-foreground/60" />
                <p className="text-sm text-muted-foreground">
                  Chưa có công ty nào có địa chỉ để hiển thị trên bản đồ.
                </p>
              </>
            )}
          </div>
        )}
      </section>

      {/* Error State */}
      {isError && (
        <div
          role="alert"
          className="rounded-[4px] border border-destructive/40 bg-destructive/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <p className="text-sm text-destructive">
            Không thể tải danh sách công ty khách hàng. Vui lòng thử lại.
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Thử lại
          </Button>
        </div>
      )}

      {/* Company Card Grid */}
      <section>
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <CompanyCardSkeleton key={idx} />
            ))}
          </div>
        ) : filteredCompanies.length === 0 ? (
          <div className="rounded-[4px] border border-dashed border-border bg-card/40 px-6 py-14 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-11 h-11 rounded-[4px] bg-secondary border border-border flex items-center justify-center text-muted-foreground">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-semibold text-foreground">
              {isSearching ? 'Không tìm thấy công ty phù hợp' : 'Sổ danh bạ đang trống'}
            </h3>
            <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
              {isSearching
                ? 'Hãy thử từ khoá khác hoặc xoá bộ lọc tìm kiếm để xem toàn bộ danh bạ.'
                : 'Bắt đầu thêm công ty khách hàng đầu tiên để lưu thông tin liên hệ và hiển thị trên bản đồ.'}
            </p>
            {!isSearching && (
              <Button variant="primary" onClick={openAddDialog} className="mt-2">
                <Plus className="w-4 h-4" />
                Thêm công ty
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCompanies.map((company) => (
              <CompanyCard
                key={company.id}
                company={company}
                onEdit={openEditDialog}
                onDelete={setDeletingTarget}
              />
            ))}
          </div>
        )}
      </section>

      {/* Dialogs */}
      <CompanyFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingCompany={editingCompany}
        saving={saving}
        onSubmit={handleSaveCompany}
      />

      <DeleteCompanyDialog
        company={deletingTarget}
        deleting={deleting}
        onClose={() => setDeletingTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
