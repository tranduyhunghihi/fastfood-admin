import { useState, useEffect } from 'react';
import { PageHeader, Table, Button, Badge, Modal, Select, Pagination, useToast, Toast, fmtPrice, fmtDateTime, Field } from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Orders.module.css';

const STATUS_OPTIONS = [
    { value: '', label: 'Tất cả' },
    { value: 'pending',    label: 'Chờ xác nhận' },
    { value: 'confirmed',  label: 'Đã xác nhận' },
    { value: 'preparing',  label: 'Đang chuẩn bị' },
    { value: 'delivering', label: 'Đang giao' },
    { value: 'delivered',  label: 'Đã giao' },
    { value: 'cancelled',  label: 'Đã huỷ' },
];
const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.slice(1).map((s) => [s.value, s.label]));
const NEXT_STATUS = {
    pending: 'confirmed', confirmed: 'preparing',
    preparing: 'delivering', delivering: 'delivered',
};

export default function Orders() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [filterStatus, setFilterStatus] = useState('');
    const [filterPhone, setFilterPhone] = useState('');
    const [detailOrder, setDetailOrder] = useState(null);
    const [updatingId, setUpdatingId] = useState(null);
    const { toast, showToast } = useToast();

    const fetchOrders = async (p = page, status = filterStatus, phone = filterPhone) => {
        setLoading(true);
        try {
            const res = await axiosInstance.get('/orders', {
                params: { page: p, limit: 12, status: status || undefined, phone: phone || undefined },
            });
            setOrders(res.data.data || []);
            setTotalPages(res.data.totalPages || 1);
        } catch { showToast('Lỗi tải đơn hàng', 'error'); }
        finally { setLoading(false); }
    };

    useEffect(() => { fetchOrders(); }, []);

    const handleUpdateStatus = async (order, newStatus) => {
        setUpdatingId(order._id);
        try {
            await axiosInstance.patch(`/orders/${order._id}/status`, { status: newStatus });
            showToast('Cập nhật trạng thái thành công!');
            fetchOrders();
            if (detailOrder?._id === order._id) setDetailOrder({ ...detailOrder, status: newStatus });
        } catch { showToast('Lỗi cập nhật', 'error'); }
        finally { setUpdatingId(null); }
    };

    const columns = [
        { key: 'orderNumber', label: 'Mã đơn', width: 150 },
        { key: 'customerInfo', label: 'Khách hàng', render: (v) => (
            <div>
                <p className={styles.custName}>{v?.name}</p>
                <p className={styles.custPhone}>{v?.phone}</p>
            </div>
        )},
        { key: 'total', label: 'Tổng tiền', render: (v) => <span className={styles.total}>{fmtPrice(v)}</span> },
        { key: 'status', label: 'Trạng thái', render: (v) => <Badge value={v} label={STATUS_LABEL[v] || v} /> },
        { key: 'paymentMethod', label: 'Thanh toán', render: (v) => v },
        { key: 'createdAt', label: 'Thời gian', render: (v) => fmtDateTime(v) },
        { key: '_id', label: 'Hành động', width: 230, render: (id, row) => (
            <div className={styles.actions}>
                <Button size="sm" variant="outline" onClick={() => setDetailOrder(row)}>Chi tiết</Button>
                {NEXT_STATUS[row.status] && (
                    <Button size="sm" variant="success"
                        disabled={updatingId === id}
                        style={{ minWidth: 90, opacity: updatingId === id ? 0.6 : 1 }}
                        onClick={() => handleUpdateStatus(row, NEXT_STATUS[row.status])}>
                        {`→ ${STATUS_LABEL[NEXT_STATUS[row.status]]}`}
                    </Button>
                )}
                {row.status !== 'cancelled' && row.status !== 'delivered' && (
                    <Button size="sm" variant="danger"
                        disabled={updatingId === id}
                        style={{ minWidth: 50, opacity: updatingId === id ? 0.6 : 1 }}
                        onClick={() => handleUpdateStatus(row, 'cancelled')}>Huỷ</Button>
                )}
            </div>
        )},
    ];

    return (
        <div>
            <PageHeader title="Quản lý đơn hàng" />

            {/* Filters */}
            <div className={styles.toolbar}>
                <select className={styles.filterSelect} value={filterStatus}
                    onChange={(e) => { setFilterStatus(e.target.value); setPage(1); fetchOrders(1, e.target.value, filterPhone); }}>
                    {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <input className={styles.search} placeholder="Tìm theo SĐT..."
                    value={filterPhone}
                    onChange={(e) => setFilterPhone(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); fetchOrders(1, filterStatus, filterPhone); } }}
                />
                <Button variant="ghost" onClick={() => { setPage(1); fetchOrders(1, filterStatus, filterPhone); }}>Tìm</Button>
            </div>

            <Table columns={columns} data={orders} loading={loading} />
            <Pagination page={page} totalPages={totalPages} onChange={(p) => { setPage(p); fetchOrders(p); }} />

            {/* Order detail modal */}
            <Modal title={`Chi tiết đơn #${detailOrder?.orderNumber}`} open={!!detailOrder} onClose={() => setDetailOrder(null)} width={560}>
                {detailOrder && (
                    <>
                        <div className={styles.detailGrid}>
                            <div><span className={styles.detailLabel}>Khách hàng</span><p>{detailOrder.customerInfo?.name}</p></div>
                            <div><span className={styles.detailLabel}>SĐT</span><p>{detailOrder.customerInfo?.phone}</p></div>
                            <div><span className={styles.detailLabel}>Email</span><p>{detailOrder.customerInfo?.email || '—'}</p></div>
                            <div><span className={styles.detailLabel}>Hình thức</span><p>{detailOrder.orderType}</p></div>
                            <div><span className={styles.detailLabel}>Thanh toán</span><p>{detailOrder.paymentMethod}</p></div>
                            <div><span className={styles.detailLabel}>Trạng thái</span><p><Badge value={detailOrder.status} label={STATUS_LABEL[detailOrder.status]} /></p></div>
                        </div>
                        {detailOrder.customerInfo?.address?.street && (
                            <p className={styles.address}>📍 {detailOrder.customerInfo.address.street}{detailOrder.customerInfo.address.city ? `, ${detailOrder.customerInfo.address.city}` : ''}</p>
                        )}

                        <div className={styles.itemsList}>
                            {detailOrder.items?.map((item, i) => (
                                <div key={i} className={styles.itemRow}>
                                    <span className={styles.itemName}>{item.name}{item.productDetails?.size ? ` (${item.productDetails.size})` : ''}</span>
                                    <span className={styles.itemQty}>x{item.quantity}</span>
                                    <span className={styles.itemPrice}>{fmtPrice(item.subtotal)}</span>
                                </div>
                            ))}
                        </div>

                        <div className={styles.priceSummary}>
                            <div className={styles.priceRow}><span>Tạm tính</span><span>{fmtPrice(detailOrder.subtotal)}</span></div>
                            {detailOrder.tax > 0 && <div className={styles.priceRow}><span>Thuế</span><span>{fmtPrice(detailOrder.tax)}</span></div>}
                            {detailOrder.deliveryFee > 0 && <div className={styles.priceRow}><span>Phí giao</span><span>{fmtPrice(detailOrder.deliveryFee)}</span></div>}
                            <div className={`${styles.priceRow} ${styles.priceTotal}`}><span>Tổng cộng</span><span>{fmtPrice(detailOrder.total)}</span></div>
                        </div>

                        {detailOrder.notes && <p className={styles.notes}>📝 {detailOrder.notes}</p>}

                        {/* Update status */}
                        <Field label="Cập nhật trạng thái">
                            <Select value={detailOrder.status}
                                onChange={(e) => handleUpdateStatus(detailOrder, e.target.value)}>
                                {STATUS_OPTIONS.slice(1).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                            </Select>
                        </Field>
                    </>
                )}
            </Modal>

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => {}} />}
        </div>
    );
}
