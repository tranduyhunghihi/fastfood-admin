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
import styles from './Customers.module.css';

const GENDER_LABEL = { male: 'Nam', female: 'Nữ', other: 'Khác', '': '—' };
const EMPTY_FORM = { name: '', phone: '', gender: '', dateOfBirth: '', role: 'user' };

export default function Customers() {
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [detail, setDetail] = useState(null);
    const [orders, setOrders] = useState([]);
    const [ordersLoading, setOrdersLoading] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const { toast, showToast } = useToast();

    const fetchCustomers = async () => {
        setLoading(true);
        try {
            const res = await axiosInstance.get('/users');
            setCustomers(res.data.data || []);
        } catch {
            showToast('Lỗi tải danh sách khách hàng', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCustomers();
    }, []);

    const fetchOrders = async (userId) => {
        setOrdersLoading(true);
        try {
            const res = await axiosInstance.get('/orders', { params: { limit: 500 } });
            const all = res.data.data || [];
            setOrders(all.filter((o) => o.user === userId || o.user?._id === userId));
        } catch {
            setOrders([]);
        } finally {
            setOrdersLoading(false);
        }
    };

    const openEdit = (c) => {
        setEditing(c);
        setForm({
            name: c.name || '',
            phone: c.phone || '',
            gender: c.gender || '',
            dateOfBirth: c.dateOfBirth ? c.dateOfBirth.slice(0, 10) : '',
            role: c.role || 'user',
        });
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!form.name.trim()) return showToast('Vui lòng nhập tên', 'error');
        setSaving(true);
        try {
            await axiosInstance.put(`/users/${editing._id}`, form);
            showToast('Cập nhật thành công!');
            setModalOpen(false);
            fetchCustomers();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi cập nhật', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await axiosInstance.delete(`/users/${confirmDelete._id}`);
            showToast(`Đã xóa tài khoản "${confirmDelete.name}"`);
            setConfirmDelete(null);
            fetchCustomers();
        } catch (err) {
            showToast(err.response?.data?.message || 'Lỗi xóa tài khoản', 'error');
        } finally {
            setDeleting(false);
        }
    };

    const handleViewDetail = (c) => {
        setDetail(c);
        setOrders([]);
        fetchOrders(c._id);
    };

    const filtered = customers.filter((c) => {
        const q = search.toLowerCase();
        return c.name?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q) || c.phone?.includes(q);
    });

    const totalSpent = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + (o.total || 0), 0);

    const columns = [
        {
            key: 'name',
            label: 'Khách hàng',
            render: (v, row) => (
                <div className={styles.customerCell}>
                    <div className={styles.avatar}>{v?.charAt(0).toUpperCase()}</div>
                    <div>
                        <p className={styles.custName}>{v}</p>
                        <p className={styles.custEmail}>{row.email}</p>
                    </div>
                </div>
            ),
        },
        { key: 'phone', label: 'Số điện thoại', render: (v) => v || '—' },
        { key: 'gender', label: 'Giới tính', render: (v) => GENDER_LABEL[v || ''] },
        { key: 'dateOfBirth', label: 'Ngày sinh', render: (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : '—') },
        {
            key: 'role',
            label: 'Vai trò',
            render: (v) => (
                <Badge value={v === 'admin' ? 'active' : 'inactive'} label={v === 'admin' ? 'Admin' : 'User'} />
            ),
        },
        { key: 'createdAt', label: 'Ngày đăng ký', render: (v) => fmtDateTime(v) },
        {
            key: '_id',
            label: 'Hành động',
            width: 180,
            render: (id, row) => (
                <div className={styles.actions}>
                    <Button size="sm" variant="outline" onClick={() => handleViewDetail(row)}>
                        Chi tiết
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEdit(row)}>
                        Sửa
                    </Button>
                    <Button
                        size="sm"
                        variant="danger"
                        disabled={row.role === 'admin'}
                        onClick={() => setConfirmDelete(row)}
                    >
                        Xóa
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <div>
            <PageHeader
                title="Quản lý khách hàng"
                action={
                    <p className={styles.total}>
                        Tổng: <strong>{filtered.length}</strong> / {customers.length} khách hàng
                    </p>
                }
            />

            <div className={styles.toolbar}>
                <input
                    className={styles.search}
                    placeholder="Tìm theo tên, email, số điện thoại..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            <Table columns={columns} data={filtered} loading={loading} />

            {/* Modal sửa */}
            <Modal title={`Sửa: ${editing?.name}`} open={modalOpen} onClose={() => setModalOpen(false)} width={480}>
                <Field label="Họ và tên" required>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </Field>
                <Field label="Email">
                    <Input value={editing?.email || ''} disabled />
                </Field>
                <Field label="Số điện thoại">
                    <Input
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="0901234567"
                    />
                </Field>
                <Field label="Giới tính">
                    <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                        <option value="">Chưa cập nhật</option>
                        <option value="male">Nam</option>
                        <option value="female">Nữ</option>
                        <option value="other">Khác</option>
                    </Select>
                </Field>
                <Field label="Ngày sinh">
                    <Input
                        type="date"
                        value={form.dateOfBirth}
                        max={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                    />
                </Field>
                <Field label="Vai trò">
                    <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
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

            {/* Modal chi tiết */}
            <Modal title="Chi tiết khách hàng" open={!!detail} onClose={() => setDetail(null)} width={560}>
                {detail && (
                    <>
                        <div className={styles.detailHeader}>
                            <div className={styles.detailAvatar}>{detail.name?.charAt(0).toUpperCase()}</div>
                            <div>
                                <p className={styles.detailName}>{detail.name}</p>
                                <p className={styles.detailEmail}>{detail.email}</p>
                            </div>
                        </div>
                        <div className={styles.infoGrid}>
                            <div className={styles.infoItem}>
                                <span className={styles.infoLabel}>Số điện thoại</span>
                                <span>{detail.phone || '—'}</span>
                            </div>
                            <div className={styles.infoItem}>
                                <span className={styles.infoLabel}>Giới tính</span>
                                <span>{GENDER_LABEL[detail.gender || '']}</span>
                            </div>
                            <div className={styles.infoItem}>
                                <span className={styles.infoLabel}>Ngày sinh</span>
                                <span>
                                    {detail.dateOfBirth
                                        ? new Date(detail.dateOfBirth).toLocaleDateString('vi-VN')
                                        : '—'}
                                </span>
                            </div>
                            <div className={styles.infoItem}>
                                <span className={styles.infoLabel}>Vai trò</span>
                                <Badge
                                    value={detail.role === 'admin' ? 'active' : 'inactive'}
                                    label={detail.role === 'admin' ? 'Admin' : 'User'}
                                />
                            </div>
                            <div className={styles.infoItem}>
                                <span className={styles.infoLabel}>Ngày đăng ký</span>
                                <span>{fmtDateTime(detail.createdAt)}</span>
                            </div>
                        </div>
                        <div className={styles.statsRow}>
                            <div className={styles.statBox}>
                                <p className={styles.statVal}>{ordersLoading ? '...' : orders.length}</p>
                                <p className={styles.statLbl}>Tổng đơn</p>
                            </div>
                            <div className={styles.statBox}>
                                <p className={styles.statVal}>
                                    {ordersLoading ? '...' : orders.filter((o) => o.status === 'delivered').length}
                                </p>
                                <p className={styles.statLbl}>Đã giao</p>
                            </div>
                            <div className={styles.statBox}>
                                <p className={styles.statVal}>{ordersLoading ? '...' : fmtPrice(totalSpent)}</p>
                                <p className={styles.statLbl}>Tổng chi tiêu</p>
                            </div>
                        </div>
                        <div className={styles.orderSection}>
                            <p className={styles.orderSectionTitle}>Lịch sử đơn hàng</p>
                            {ordersLoading ? (
                                <p className={styles.empty}>Đang tải...</p>
                            ) : orders.length === 0 ? (
                                <p className={styles.empty}>Chưa có đơn hàng nào.</p>
                            ) : (
                                <div className={styles.orderList}>
                                    {orders.slice(0, 10).map((o) => (
                                        <div key={o._id} className={styles.orderRow}>
                                            <span className={styles.orderNum}>#{o.orderNumber}</span>
                                            <span className={styles.orderDate}>{fmtDateTime(o.createdAt)}</span>
                                            <Badge value={o.status} label={o.status} />
                                            <span className={styles.orderTotal}>{fmtPrice(o.total)}</span>
                                        </div>
                                    ))}
                                    {orders.length > 10 && (
                                        <p className={styles.moreOrders}>... và {orders.length - 10} đơn khác</p>
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </Modal>

            <ConfirmDialog
                open={!!confirmDelete}
                message={`Xóa tài khoản "${confirmDelete?.name}"? Hành động này không thể hoàn tác.`}
                onConfirm={handleDelete}
                onCancel={() => setConfirmDelete(null)}
                loading={deleting}
            />

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
