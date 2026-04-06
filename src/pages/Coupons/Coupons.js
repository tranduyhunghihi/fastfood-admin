import { useState, useEffect } from 'react';
import {
    PageHeader,
    Table,
    Button,
    Badge,
    Modal,
    Field,
    Input,
    Select,
    ConfirmDialog,
    useToast,
    Toast,
    fmtPrice,
    fmtDateTime,
} from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Coupons.module.css';

const EMPTY_FORM = {
    code: '',
    description: '',
    type: 'percent',
    value: '',
    maxDiscount: '',
    minOrder: '',
    maxUsage: '',
    validFrom: '',
    validTo: '',
    isActive: true,
};

export default function Coupons() {
    const [coupons, setCoupons] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const { toast, showToast } = useToast();

    const fetchCoupons = async () => {
        setLoading(true);
        try {
            const res = await axiosInstance.get('/coupons');
            setCoupons(res.data.data || []);
        } catch {
            showToast('Lỗi tải mã giảm giá', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCoupons();
    }, []);

    const openCreate = () => {
        setEditing(null);
        setForm(EMPTY_FORM);
        setModalOpen(true);
    };

    const openEdit = (c) => {
        setEditing(c);
        setForm({
            code: c.code,
            description: c.description || '',
            type: c.type,
            value: c.value,
            maxDiscount: c.maxDiscount || '',
            minOrder: c.minOrder || '',
            maxUsage: c.maxUsage || '',
            validFrom: c.validFrom ? c.validFrom.slice(0, 10) : '',
            validTo: c.validTo ? c.validTo.slice(0, 10) : '',
            isActive: c.isActive,
        });
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!form.code.trim()) return showToast('Vui lòng nhập mã', 'error');
        if (!form.value) return showToast('Vui lòng nhập giá trị giảm', 'error');

        setSaving(true);
        try {
            const payload = {
                ...form,
                value: Number(form.value),
                maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
                minOrder: form.minOrder ? Number(form.minOrder) : 0,
                maxUsage: form.maxUsage ? Number(form.maxUsage) : null,
                validFrom: form.validFrom || undefined,
                validTo: form.validTo || null,
            };

            if (editing) {
                await axiosInstance.put(`/coupons/${editing._id}`, payload);
                showToast('Cập nhật thành công!');
            } else {
                await axiosInstance.post('/coupons', payload);
                showToast('Tạo mã giảm giá thành công!');
            }
            setModalOpen(false);
            fetchCoupons();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi lưu', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await axiosInstance.delete(`/coupons/${confirmDelete._id}`);
            showToast('Đã xóa mã giảm giá');
            setConfirmDelete(null);
            fetchCoupons();
        } catch {
            showToast('Lỗi xóa', 'error');
        } finally {
            setDeleting(false);
        }
    };

    const handleToggle = async (coupon) => {
        try {
            await axiosInstance.put(`/coupons/${coupon._id}`, { isActive: !coupon.isActive });
            showToast(coupon.isActive ? 'Đã tắt mã' : 'Đã bật mã');
            fetchCoupons();
        } catch {
            showToast('Lỗi cập nhật', 'error');
        }
    };

    const columns = [
        {
            key: 'code',
            label: 'Mã',
            render: (v) => <span className={styles.codeTag}>{v}</span>,
        },
        { key: 'description', label: 'Mô tả', render: (v) => v || '—' },
        {
            key: 'value',
            label: 'Giá trị',
            render: (v, row) => (
                <span className={styles.valueTag}>
                    {row.type === 'percent'
                        ? `${v}%${row.maxDiscount ? ` (tối đa ${fmtPrice(row.maxDiscount)})` : ''}`
                        : fmtPrice(v)}
                </span>
            ),
        },
        {
            key: 'minOrder',
            label: 'Đơn tối thiểu',
            render: (v) => (v > 0 ? fmtPrice(v) : '—'),
        },
        {
            key: 'usageCount',
            label: 'Đã dùng',
            render: (v, row) => (
                <span>
                    {v}
                    {row.maxUsage ? `/${row.maxUsage}` : ''}
                </span>
            ),
        },
        {
            key: 'validTo',
            label: 'Hết hạn',
            render: (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : 'Không giới hạn'),
        },
        {
            key: 'isActive',
            label: 'Trạng thái',
            render: (v) => <Badge value={v ? 'active' : 'inactive'} label={v ? 'Đang bật' : 'Đã tắt'} />,
        },
        {
            key: '_id',
            label: 'Hành động',
            width: 200,
            render: (id, row) => (
                <div className={styles.actions}>
                    <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
                        Sửa
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleToggle(row)}>
                        {row.isActive ? 'Tắt' : 'Bật'}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => setConfirmDelete(row)}>
                        Xóa
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <div>
            <PageHeader title="Quản lý mã giảm giá" action={<Button onClick={openCreate}>+ Tạo mã mới</Button>} />

            <Table columns={columns} data={coupons} loading={loading} />

            {/* Modal thêm / sửa */}
            <Modal
                title={editing ? `Sửa mã: ${editing.code}` : 'Tạo mã giảm giá'}
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                width={500}
            >
                <Field label="Mã giảm giá" required>
                    <Input
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                        placeholder="VD: SUMMER20"
                        disabled={!!editing}
                        style={{ textTransform: 'uppercase', letterSpacing: 2 }}
                    />
                </Field>

                <Field label="Mô tả">
                    <Input
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="VD: Giảm 20% cho đơn từ 200k"
                    />
                </Field>

                <Field label="Loại giảm giá" required>
                    <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                        <option value="percent">Phần trăm (%)</option>
                        <option value="fixed">Số tiền cố định (đ)</option>
                    </Select>
                </Field>

                <Field label={form.type === 'percent' ? 'Phần trăm giảm (1-100)' : 'Số tiền giảm (đ)'} required>
                    <Input
                        type="number"
                        value={form.value}
                        onChange={(e) => setForm({ ...form, value: e.target.value })}
                        placeholder={form.type === 'percent' ? '20' : '50000'}
                    />
                </Field>

                {form.type === 'percent' && (
                    <Field label="Giảm tối đa (đ) — để trống = không giới hạn">
                        <Input
                            type="number"
                            value={form.maxDiscount}
                            onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
                            placeholder="100000"
                        />
                    </Field>
                )}

                <Field label="Đơn hàng tối thiểu (đ)">
                    <Input
                        type="number"
                        value={form.minOrder}
                        onChange={(e) => setForm({ ...form, minOrder: e.target.value })}
                        placeholder="0"
                    />
                </Field>

                <Field label="Số lần dùng tối đa — để trống = không giới hạn">
                    <Input
                        type="number"
                        value={form.maxUsage}
                        onChange={(e) => setForm({ ...form, maxUsage: e.target.value })}
                        placeholder="100"
                    />
                </Field>

                <div className={styles.dateRow}>
                    <Field label="Hiệu lực từ">
                        <Input
                            type="date"
                            value={form.validFrom}
                            onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                        />
                    </Field>
                    <Field label="Hết hạn — để trống = không giới hạn">
                        <Input
                            type="date"
                            value={form.validTo}
                            onChange={(e) => setForm({ ...form, validTo: e.target.value })}
                        />
                    </Field>
                </div>

                <Field label="Trạng thái">
                    <Select
                        value={form.isActive}
                        onChange={(e) => setForm({ ...form, isActive: e.target.value === 'true' })}
                    >
                        <option value="true">Đang bật</option>
                        <option value="false">Tắt</option>
                    </Select>
                </Field>

                <div className={styles.modalFooter}>
                    <Button variant="ghost" onClick={() => setModalOpen(false)}>
                        Huỷ
                    </Button>
                    <Button onClick={handleSave} disabled={saving}>
                        {saving ? 'Đang lưu...' : 'Lưu'}
                    </Button>
                </div>
            </Modal>

            <ConfirmDialog
                open={!!confirmDelete}
                message={`Xóa mã "${confirmDelete?.code}"? Hành động không thể hoàn tác.`}
                onConfirm={handleDelete}
                onCancel={() => setConfirmDelete(null)}
                loading={deleting}
            />

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
