import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Layout from './components/Layout/Layout';
import Login from './pages/Login/Login';
import Dashboard from './pages/Dashboard/Dashboard';
import Products from './pages/Products/Products';
import Combos from './pages/Combos/Combos';
import Orders from './pages/Orders/Orders';
import Categories from './pages/Categories/Categories';
import Revenue from './pages/Revenue/Revenue';
import Customers from './pages/Customers/Customers';
import Reviews from './pages/Reviews/Reviews';
import Coupons from './pages/Coupons/Coupons';
import AdminNews from './pages/AdminNews/AdminNews';
import Chat from './pages/Chat/Chat';
import Ingredients from './pages/Ingredients/Ingredients';
import Recipes from './pages/Recipes/Recipes';
import StockImport from './pages/StockImport/StockImport';

function PrivateRoute({ children }) {
    const { isLoggedIn, loading } = useAuth();
    if (loading) return null;
    return isLoggedIn ? children : <Navigate to="/login" replace />;
}

function AdminRoutes() {
    return (
        <Layout>
            <Routes>
                <Route path="/"             element={<Dashboard />} />
                <Route path="/products"     element={<Products />} />
                <Route path="/combos"       element={<Combos />} />
                <Route path="/orders"       element={<Orders />} />
                <Route path="/categories"   element={<Categories />} />
                <Route path="/revenue"      element={<Revenue />} />
                <Route path="/customers"    element={<Customers />} />
                <Route path="/reviews"      element={<Reviews />} />
                <Route path="/coupons"      element={<Coupons />} />
                <Route path="/news"         element={<AdminNews />} />
                <Route path="/chat"         element={<Chat />} />
                <Route path="/ingredients"  element={<Ingredients />} />
                <Route path="/recipes"      element={<Recipes />} />
                <Route path="/stock-import" element={<StockImport />} />
                <Route path="*"             element={<Navigate to="/" replace />} />
            </Routes>
        </Layout>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/*" element={
                        <PrivateRoute><AdminRoutes /></PrivateRoute>
                    } />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}
