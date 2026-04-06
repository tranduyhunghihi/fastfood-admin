import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import styles from './Sidebar.module.css';

const NAV = [
    { to: '/',            icon: '▣',  label: 'Dashboard'    },
    { to: '/products',    icon: '🍕', label: 'Sản phẩm'     },
    { to: '/combos',      icon: '📦', label: 'Combo'         },
    { to: '/orders',      icon: '📋', label: 'Đơn hàng'     },
    { to: '/categories',  icon: '🗂',  label: 'Danh mục'     },
    { to: '/revenue',     icon: '📊', label: 'Doanh thu'    },
    { to: '/customers',   icon: '👥', label: 'Khách hàng'   },
    { to: '/reviews',     icon: '⭐', label: 'Đánh giá'     },
    { to: '/coupons',     icon: '🎟', label: 'Mã giảm giá'  },
    { to: '/news',        icon: '📰', label: 'Tin tức'       },
    { to: '/chat',        icon: '💬', label: 'Hỗ trợ KH'    },
    { to: '/ingredients', icon: '🥩', label: 'Nguyên liệu'  },
    { to: '/recipes',     icon: '📋', label: 'Công thức'    },
    { to: '/stock-import',icon: '📦', label: 'Nhập kho'     },
];

export default function Sidebar() {
    const { user, logout } = useAuth();

    return (
        <aside className={styles.sidebar}>
            <div className={styles.logo}>
                <span className={styles.logoIcon}>🍕</span>
                <span className={styles.logoText}>FastFoot Admin</span>
            </div>

            <nav className={styles.nav}>
                {NAV.map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                            `${styles.navItem} ${isActive ? styles.active : ''}`
                        }
                    >
                        <span className={styles.navIcon}>{item.icon}</span>
                        <span>{item.label}</span>
                    </NavLink>
                ))}
            </nav>

            <div className={styles.userBox}>
                <div className={styles.avatar}>{user?.name?.charAt(0).toUpperCase()}</div>
                <div className={styles.userInfo}>
                    <p className={styles.userName}>{user?.name}</p>
                    <p className={styles.userRole}>Admin</p>
                </div>
                <button className={styles.logoutBtn} onClick={logout} title="Đăng xuất">⏻</button>
            </div>
        </aside>
    );
}
