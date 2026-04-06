import styles from './Shared.module.css';

/* ── Stat card for dashboard ─────── */
export function StatCard({ icon, label, value, sub, color = 'primary' }) {
    return (
        <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ background: `var(--${color})` }}>{icon}</div>
            <div className={styles.statBody}>
                <p className={styles.statLabel}>{label}</p>
                <p className={styles.statValue}>{value}</p>
                {sub && <p className={styles.statSub}>{sub}</p>}
            </div>
        </div>
    );
}

/* ── Page header ─────────────────── */
export function PageHeader({ title, action }) {
    return (
        <div className={styles.pageHeader}>
            <h1 className={styles.pageTitle}>{title}</h1>
            {action && <div>{action}</div>}
        </div>
    );
}

/* ── Button ──────────────────────── */
export function Button({ children, variant = 'primary', size = 'md', onClick, disabled, type = 'button', ...rest }) {
    return (
        <button
            type={type}
            className={`${styles.btn} ${styles[`btn-${variant}`]} ${styles[`btn-${size}`]}`}
            onClick={onClick}
            disabled={disabled}
            {...rest}
        >
            {children}
        </button>
    );
}

/* ── Badge ───────────────────────── */
const BADGE_MAP = {
    pending:    'warning',  confirmed:  'info',
    preparing:  'info',     delivering: 'info',
    delivered:  'success',  cancelled:  'danger',
    true:       'success',  false:      'danger',
    active:     'success',  inactive:   'danger',
    meal:       'primary',  family:     'warning',
    deal:       'success',  custom:     'info',
};
export function Badge({ value, label }) {
    const color = BADGE_MAP[String(value)] || 'default';
    return <span className={`${styles.badge} ${styles[`badge-${color}`]}`}>{label ?? String(value)}</span>;
}

/* ── Table ───────────────────────── */
export function Table({ columns, data, loading, emptyMsg = 'Không có dữ liệu' }) {
    return (
        <div className={styles.tableWrap}>
            <table className={styles.table}>
                <thead>
                    <tr>
                        {columns.map((col) => (
                            <th key={col.key} style={{ width: col.width }}>{col.label}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {loading ? (
                        Array.from({ length: 5 }).map((_, i) => (
                            <tr key={i}>
                                {columns.map((col) => (
                                    <td key={col.key}><div className={styles.skeleton} /></td>
                                ))}
                            </tr>
                        ))
                    ) : data.length === 0 ? (
                        <tr><td colSpan={columns.length} className={styles.emptyCell}>{emptyMsg}</td></tr>
                    ) : (
                        data.map((row, i) => (
                            <tr key={row._id || i}>
                                {columns.map((col) => (
                                    <td key={col.key}>
                                        {col.render ? col.render(row[col.key], row) : row[col.key]}
                                    </td>
                                ))}
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
}

/* ── Pagination ──────────────────── */
export function Pagination({ page, totalPages, onChange }) {
    if (totalPages <= 1) return null;
    return (
        <div className={styles.pagination}>
            <button onClick={() => onChange(page - 1)} disabled={page <= 1} className={styles.pageBtn}>‹</button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                    key={p}
                    onClick={() => onChange(p)}
                    className={`${styles.pageBtn} ${p === page ? styles.pageBtnActive : ''}`}
                >
                    {p}
                </button>
            ))}
            <button onClick={() => onChange(page + 1)} disabled={page >= totalPages} className={styles.pageBtn}>›</button>
        </div>
    );
}

/* ── Modal ───────────────────────── */
export function Modal({ title, open, onClose, children, width = 520 }) {
    if (!open) return null;
    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} style={{ maxWidth: width }} onClick={(e) => e.stopPropagation()}>
                <div className={styles.modalHeader}>
                    <h3 className={styles.modalTitle}>{title}</h3>
                    <button className={styles.modalClose} onClick={onClose}>✕</button>
                </div>
                <div className={styles.modalBody}>{children}</div>
            </div>
        </div>
    );
}

/* ── Form field ──────────────────── */
export function Field({ label, required, error, children }) {
    return (
        <div className={styles.field}>
            {label && <label className={styles.label}>{label}{required && <span className={styles.required}> *</span>}</label>}
            {children}
            {error && <p className={styles.fieldError}>{error}</p>}
        </div>
    );
}

export function Input({ ...props }) {
    return <input className={styles.input} {...props} />;
}

export function Select({ children, ...props }) {
    return <select className={styles.input} {...props}>{children}</select>;
}

export function Textarea({ ...props }) {
    return <textarea className={`${styles.input} ${styles.textarea}`} {...props} />;
}

/* ── Confirm dialog ──────────────── */
export function ConfirmDialog({ open, message, onConfirm, onCancel, loading }) {
    if (!open) return null;
    return (
        <div className={styles.overlay} onClick={onCancel}>
            <div className={styles.confirm} onClick={(e) => e.stopPropagation()}>
                <p className={styles.confirmMsg}>{message}</p>
                <div className={styles.confirmActions}>
                    <Button variant="ghost" onClick={onCancel}>Huỷ</Button>
                    <Button variant="danger" onClick={onConfirm} disabled={loading}>
                        {loading ? 'Đang xử lý...' : 'Xác nhận'}
                    </Button>
                </div>
            </div>
        </div>
    );
}

/* ── Toast notification ──────────── */
export function Toast({ message, type = 'success', onClose }) {
    return (
        <div className={`${styles.toast} ${styles[`toast-${type}`]}`}>
            <span>{message}</span>
            <button onClick={onClose}>✕</button>
        </div>
    );
}

/* ── useToast hook ───────────────── */
import { useState, useCallback } from 'react';
export function useToast() {
    const [toast, setToast] = useState(null);
    const showToast = useCallback((message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    }, []);
    return { toast, showToast };
}

/* ── formatPrice helper ──────────── */
export const fmtPrice = (p) => new Intl.NumberFormat('vi-VN').format(p ?? 0) + ' đ';
export const fmtDate  = (d) => d ? new Date(d).toLocaleDateString('vi-VN') : '—';
export const fmtDateTime = (d) => d ? new Date(d).toLocaleString('vi-VN', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '—';
