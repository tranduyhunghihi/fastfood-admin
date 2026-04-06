import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import styles from './Login.module.css';

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(''); setLoading(true);
        try {
            await login(form.email, form.password);
            navigate('/');
        } catch (err) {
            setError(err.message || err.response?.data?.message || 'Đăng nhập thất bại.');
        } finally { setLoading(false); }
    };

    return (
        <div className={styles.page}>
            <form className={styles.card} onSubmit={handleSubmit}>
                <div className={styles.logo}>🍕</div>
                <h1 className={styles.title}>FastFoot Admin</h1>
                <p className={styles.sub}>Đăng nhập để quản lý hệ thống</p>

                <div className={styles.field}>
                    <label>Email</label>
                    <input
                        type="email" required autoFocus
                        placeholder="admin@email.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                </div>
                <div className={styles.field}>
                    <label>Mật khẩu</label>
                    <input
                        type="password" required
                        placeholder="••••••••"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                </div>
                {error && <p className={styles.error}>{error}</p>}
                <button type="submit" className={styles.btn} disabled={loading}>
                    {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
                </button>
            </form>
        </div>
    );
}
