import { useState, useEffect, useRef } from 'react';
import { PageHeader, StatCard, fmtPrice } from '../../components/Shared/Shared';
import axiosInstance from '../../axios/axiosInstance';
import styles from './Revenue.module.css';

const PERIODS = [
    { value: '7',  label: '7 ngày' },
    { value: '30', label: '30 ngày' },
    { value: '90', label: '90 ngày' },
];

// Tính các ngày trong N ngày gần nhất
function getDateRange(days) {
    const result = [];
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        result.push(d.toISOString().slice(0, 10));
    }
    return result;
}

// Group orders theo ngày
function groupByDate(orders) {
    return orders.reduce((acc, order) => {
        const date = order.createdAt?.slice(0, 10);
        if (!date) return acc;
        if (!acc[date]) acc[date] = { revenue: 0, count: 0 };
        if (order.status !== 'cancelled') acc[date].revenue += order.total || 0;
        acc[date].count += 1;
        return acc;
    }, {});
}

function RevenueChart({ labels, data, label, color }) {
    const canvasRef = useRef(null);
    const chartRef = useRef(null);

    useEffect(() => {
        if (!canvasRef.current || !labels.length) return;

        // Destroy ngay lập tức trước khi async
        if (chartRef.current) {
            chartRef.current.destroy();
            chartRef.current = null;
        }

        let destroyed = false;

        const loadChart = async () => {
            const { Chart, registerables } = await import('chart.js');
            Chart.register(...registerables);

            if (destroyed || !canvasRef.current) return;

            chartRef.current = new Chart(canvasRef.current, {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label,
                        data,
                        borderColor: color,
                        backgroundColor: color + '18',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4,
                        pointRadius: 3,
                        pointHoverRadius: 6,
                    }],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => label === 'Doanh thu'
                                    ? fmtPrice(ctx.raw)
                                    : `${ctx.raw} đơn`,
                            },
                        },
                    },
                    scales: {
                        x: { grid: { display: false }, ticks: { font: { size: 11 } } },
                        y: {
                            ticks: {
                                font: { size: 11 },
                                callback: (v) => label === 'Doanh thu'
                                    ? (v >= 1000000 ? `${(v/1000000).toFixed(1)}M` : `${(v/1000).toFixed(0)}K`)
                                    : v,
                            },
                        },
                    },
                },
            });
        };

        loadChart();

        return () => {
            destroyed = true;
            if (chartRef.current) {
                chartRef.current.destroy();
                chartRef.current = null;
            }
        };
    }, [labels, data, label, color]);

    return <canvas ref={canvasRef} />;
}

function DonutChart({ data, labels, colors }) {
    const canvasRef = useRef(null);
    const chartRef = useRef(null);

    useEffect(() => {
        if (!canvasRef.current || !data.length) return;

        // Destroy ngay lập tức trước khi async
        if (chartRef.current) {
            chartRef.current.destroy();
            chartRef.current = null;
        }

        let destroyed = false;

        const load = async () => {
            const { Chart, registerables } = await import('chart.js');
            Chart.register(...registerables);

            if (destroyed || !canvasRef.current) return;

            chartRef.current = new Chart(canvasRef.current, {
                type: 'doughnut',
                data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }] },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'right', labels: { font: { size: 12 }, padding: 16 } } },
                    cutout: '65%',
                },
            });
        };

        load();

        return () => {
            destroyed = true;
            if (chartRef.current) {
                chartRef.current.destroy();
                chartRef.current = null;
            }
        };
    }, [data, labels, colors]);

    return <canvas ref={canvasRef} />;
}

export default function Revenue() {
    const [period, setPeriod] = useState('30');
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [importCost, setImportCost] = useState(0);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                const [ordersRes, costRes] = await Promise.all([
                    axiosInstance.get('/orders', { params: { limit: 500 } }),
                    axiosInstance.get('/inventory/stock-imports/cost').catch(() => ({ data: { totalCost: 0 } })),
                ]);
                setOrders(ordersRes.data.data || []);
                setImportCost(costRes.data.totalCost || 0);
            } catch (err) { console.error(err); }
            finally { setLoading(false); }
        };
        fetchData();
    }, []);

    // Tính dữ liệu từ orders
    const days = Number(period);
    const dateRange = getDateRange(days);
    const grouped = groupByDate(orders);

    const revenueData  = dateRange.map((d) => grouped[d]?.revenue || 0);
    const orderData    = dateRange.map((d) => grouped[d]?.count || 0);
    const shortLabels  = dateRange.map((d) => d.slice(5)); // MM-DD

    const totalRevenue = revenueData.reduce((s, v) => s + v, 0);
    const totalOrders  = orderData.reduce((s, v) => s + v, 0);
    const avgOrder     = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const profit       = totalRevenue - importCost;
    const profitMargin = totalRevenue > 0 ? Math.round((profit / totalRevenue) * 100) : 0;

    // Thống kê theo trạng thái
    const statusCount = orders.reduce((acc, o) => {
        acc[o.status] = (acc[o.status] || 0) + 1;
        return acc;
    }, {});
    const statusLabels = ['delivered', 'delivering', 'preparing', 'confirmed', 'pending', 'cancelled'];
    const statusNames  = { delivered:'Đã giao', delivering:'Đang giao', preparing:'Đang làm', confirmed:'Xác nhận', pending:'Chờ', cancelled:'Huỷ' };
    const statusColors = ['#10b981','#3b82f6','#f59e0b','#8b5cf6','#6b7280','#ef4444'];
    const donutData    = statusLabels.map((s) => statusCount[s] || 0);
    const donutLabels  = statusLabels.map((s) => statusNames[s]);

    // Top sản phẩm
    const productCount = {};
    orders.forEach((o) => {
        o.items?.forEach((item) => {
            const name = item.name || 'Unknown';
            productCount[name] = (productCount[name] || 0) + item.quantity;
        });
    });
    const topProducts = Object.entries(productCount)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5);

    return (
        <div>
            <PageHeader
                title="Thống kê doanh thu"
                action={
                    <div className={styles.periodTabs}>
                        {PERIODS.map((p) => (
                            <button key={p.value}
                                className={`${styles.periodBtn} ${period === p.value ? styles.periodActive : ''}`}
                                onClick={() => setPeriod(p.value)}>
                                {p.label}
                            </button>
                        ))}
                    </div>
                }
            />

            {/* Stat cards */}
            <div className={styles.statsGrid}>
                <StatCard icon="💰" label={`Doanh thu ${PERIODS.find(p=>p.value===period)?.label}`} value={loading ? '...' : fmtPrice(totalRevenue)} color="success" />
                <StatCard icon="📋" label="Tổng đơn hàng" value={loading ? '...' : totalOrders} color="info" />
                <StatCard icon="📦" label="Chi phí nhập kho" value={loading ? '...' : fmtPrice(importCost)} color="primary" />
                <StatCard icon="📈" label={`Lợi nhuận (${profitMargin}%)`} value={loading ? '...' : fmtPrice(profit)} color={profit >= 0 ? 'success' : 'danger'} />
                <StatCard icon="📊" label="Trung bình / đơn" value={loading ? '...' : fmtPrice(avgOrder)} color="primary" />
                <StatCard icon="✅" label="Đã giao thành công" value={loading ? '...' : (statusCount['delivered'] || 0)} color="success" />
            </div>

            {/* Charts row */}
            <div className={styles.chartsRow}>
                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Doanh thu theo ngày</h3>
                    <div className={styles.chartArea}>
                        {!loading && <RevenueChart labels={shortLabels} data={revenueData} label="Doanh thu" color="#c8102e" />}
                    </div>
                </div>
                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Số đơn theo ngày</h3>
                    <div className={styles.chartArea}>
                        {!loading && <RevenueChart labels={shortLabels} data={orderData} label="Đơn hàng" color="#3b82f6" />}
                    </div>
                </div>
            </div>

            {/* Bottom row */}
            <div className={styles.bottomRow}>
                {/* Donut chart */}
                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Tỉ lệ trạng thái đơn</h3>
                    <div className={styles.donutArea}>
                        {!loading && donutData.some(v => v > 0) && (
                            <DonutChart data={donutData} labels={donutLabels} colors={statusColors} />
                        )}
                    </div>
                </div>

                {/* Top products */}
                <div className={styles.chartCard}>
                    <h3 className={styles.chartTitle}>Top 5 món bán chạy</h3>
                    <div className={styles.topList}>
                        {topProducts.length === 0 && !loading && <p className={styles.empty}>Chưa có dữ liệu</p>}
                        {topProducts.map(([name, qty], i) => {
                            const max = topProducts[0]?.[1] || 1;
                            const pct = Math.round((qty / max) * 100);
                            return (
                                <div key={name} className={styles.topItem}>
                                    <span className={styles.topRank}>{i + 1}</span>
                                    <div className={styles.topInfo}>
                                        <div className={styles.topNameRow}>
                                            <span className={styles.topName}>{name}</span>
                                            <span className={styles.topQty}>{qty} món</span>
                                        </div>
                                        <div className={styles.topBar}>
                                            <div className={styles.topBarFill} style={{ width: `${pct}%` }} />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
