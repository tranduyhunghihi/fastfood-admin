import { useState, useEffect } from 'react';
import { StatCard, PageHeader, Table, Badge, fmtPrice, fmtDateTime } from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Dashboard.module.css';

const STATUS_LABEL = {
    pending: 'Chờ xác nhận',
    confirmed: 'Xác nhận',
    preparing: 'Đang làm',
    delivering: 'Đang giao',
    delivered: 'Đã giao',
    cancelled: 'Đã huỷ',
};

export default function Dashboard() {
    const [stats, setStats] = useState(null);
    const [recentOrders, setRecentOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            axiosInstance.get('/orders?limit=5'),
            axiosInstance.get('/admin/products?limit=1'),
            axiosInstance.get('/admin/combos?limit=1'),
        ])
            .then(([ordersRes, productsRes, combosRes]) => {
                const orders = ordersRes.data.data || [];
                setRecentOrders(orders.slice(0, 5));

                const totalRevenue = orders
                    .filter((o) => o.status !== 'cancelled')
                    .reduce((s, o) => s + (o.total || 0), 0);

                setStats({
                    totalOrders: ordersRes.data.count || orders.length,
                    totalRevenue,
                    totalProducts: productsRes.data.total || 0,
                    totalCombos: combosRes.data.total || 0,
                    pendingOrders: orders.filter((o) => o.status === 'pending').length,
                    deliveringOrders: orders.filter((o) => o.status === 'delivering').length,
                });
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const orderCols = [
        { key: 'orderNumber', label: 'Mã đơn', width: 160 },
        { key: 'customerInfo', label: 'Khách hàng', render: (v) => v?.name || '—' },
        { key: 'total', label: 'Tổng tiền', render: (v) => fmtPrice(v) },
        { key: 'status', label: 'Trạng thái', render: (v) => <Badge value={v} label={STATUS_LABEL[v]} /> },
        { key: 'createdAt', label: 'Thời gian', render: (v) => fmtDateTime(v) },
    ];

    return (
        <div>
            <PageHeader title="Dashboard" />

            {/* Stat cards */}
            <div className={styles.statsGrid}>
                <StatCard icon="📋" label="Tổng đơn hàng" value={stats?.totalOrders ?? '—'} color="info" />
                <StatCard
                    icon="💰"
                    label="Doanh thu"
                    value={stats ? fmtPrice(stats.totalRevenue) : '—'}
                    color="success"
                />
                <StatCard icon="🍕" label="Sản phẩm" value={stats?.totalProducts ?? '—'} color="primary" />
                <StatCard
                    icon="⏳"
                    label="Đơn chờ xử lý"
                    value={stats?.pendingOrders ?? '—'}
                    sub="Cần xác nhận"
                    color="warning"
                />
            </div>

            {/* Recent orders */}
            <div className={styles.section}>
                <h2 className={styles.sectionTitle}>Đơn hàng gần đây</h2>
                <Table columns={orderCols} data={recentOrders} loading={loading} />
            </div>
        </div>
    );
}
