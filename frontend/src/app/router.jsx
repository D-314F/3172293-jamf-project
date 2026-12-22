/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

import { AuthLayout, DashboardLayout } from "@/shared";
import HomePage from "@/features/home/pages/HomePage";
import LoginForm from "@/features/auth/components/LoginForm";

// Code-splitting por módulo para acelerar la carga inicial (Lighthouse Performance)
const UserListPage = lazy(() => import("@/features/users/pages/UserListPage"));
const UserRegisterForm = lazy(() => import("@/features/users/components/UserRegisterForm"));
const PublicRegisterForm = lazy(() => import("@/features/users/components/PublicRegisterForm"));
const UserDetailPage = lazy(() => import("@/features/users/pages/userDetailPage"));
const UserEditPage = lazy(() => import("@/features/users/pages/UserEditPage"));

const DishForm = lazy(() => import("@/features/dishes/components/dishForm"));
const DishListPage = lazy(() => import("@/features/dishes/pages/DishListPage"));
const DishViewPage = lazy(() => import("@/features/dishes/pages/DishViewPage"));
const DishEditPage = lazy(() => import("@/features/dishes/pages/DishEditPage"));

const ProviderCreateForm = lazy(() => import("@/features/providers/components/ProviderCreateForm"));
const ProviderListPage = lazy(() => import("@/features/providers/pages/ProviderListPage"));
const ProviderDetailPage = lazy(() => import("@/features/providers/pages/ProviderDetailPage"));
const ProviderEditPage = lazy(() => import("@/features/providers/pages/ProviderEditPage"));

const InventoryForm = lazy(() => import("@/features/inventory/components/InventoryForm"));
const InventoryListPage = lazy(() => import("@/features/inventory/pages/InventoryListPage"));
const InventoryDetailsForm = lazy(() => import("@/features/inventory/components/InventoryDetailsForm"));
const EditInventoryPage = lazy(() => import("@/features/inventory/pages/EditInventoryPage"));
const ViewInventoryPage = lazy(() => import("@/features/inventory/pages/ViewInventoryPage"));

const OrderForm = lazy(() => import("@/features/orders/components/OrderForm"));
const OrderListPage = lazy(() => import("@/features/orders/pages/OrderListPage"));
const EditOrderPage = lazy(() => import("@/features/orders/pages/EditOrderPage"));
const ViewOrderPage = lazy(() => import("@/features/orders/pages/ViewOrderPage"));
const KitchenDisplayPage = lazy(() => import("@/features/orders/pages/KitchenDisplayPage"));
const CashRegisterPage = lazy(() => import("@/features/orders/pages/CashRegisterPage"));
const TablesManagementPage = lazy(() => import("@/features/orders/pages/TablesManagementPage"));

const PermissionPage = lazy(() => import("@/features/permissions/pages/PermissionPage"));
const ViewMenuPage = lazy(() => import("@/features/menu/pages/ViewMenuPage"));
const RestaurantSettingsPage = lazy(() => import("@/features/settings/pages/RestaurantSettingsPage"));

const ForgotPasswordPage = lazy(() => import("@/features/auth/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/features/auth/pages/ResetPasswordPage"));
const VerifyCodePage = lazy(() => import("@/features/auth/pages/VerifyCodePage"));

const RouteFallback = (
  <div className="w-full max-w-6xl mx-auto px-4 py-16 text-center text-[var(--color-text-muted)] text-small">
    Cargando módulo...
  </div>
);

function withSuspense(element) {
  return <Suspense fallback={RouteFallback}>{element}</Suspense>;
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/dashboard/home" replace />,
  },
  {
    path: "/login",
    element: <LoginForm />,
  },
  {
    path: "/register",
    element: withSuspense(<PublicRegisterForm />),
  },
  {
    path: "/forgot-password",
    element: withSuspense(<ForgotPasswordPage />),
  },
  {
    path: "/verify-code",
    element: withSuspense(<VerifyCodePage />),
  },
  {
    path: "/reset-password",
    element: withSuspense(<ResetPasswordPage />),
  },
  {
    path: "/auth",
    element: <AuthLayout />,
    children: [
      {
        index: true,
      },
    ],
  },
  {
    path: "/dashboard",
    element: <DashboardLayout />,
    children: [
      { index: true },
      { path: "home", element: <HomePage /> },
      { path: "menu", element: withSuspense(<ViewMenuPage />) },
      { path: "menu/view/:id", element: withSuspense(<ViewMenuPage />) },

      { path: "userList", element: withSuspense(<UserListPage />) },
      { path: "userCreate", element: withSuspense(<UserRegisterForm />) },
      { path: "userview/:id", element: withSuspense(<UserDetailPage />) },
      { path: "userEdit/:id", element: withSuspense(<UserEditPage />) },

      { path: "providerList", element: withSuspense(<ProviderListPage />) },
      { path: "providerCreate", element: withSuspense(<ProviderCreateForm />) },
      { path: "providerView/:id", element: withSuspense(<ProviderDetailPage />) },
      { path: "providerEdit/:id", element: withSuspense(<ProviderEditPage />) },

      { path: "dishCreate", element: withSuspense(<DishForm />) },
      { path: "dishList", element: withSuspense(<DishListPage />) },
      { path: "dishes/:id/view", element: withSuspense(<DishViewPage />) },
      { path: "dishes/:id/edit", element: withSuspense(<DishEditPage />) },

      { path: "createInventory", element: withSuspense(<InventoryForm />) },
      { path: "inventoryDetails", element: withSuspense(<InventoryDetailsForm />) },
      { path: "inventoryList", element: withSuspense(<InventoryListPage />) },
      { path: "inventory/:id/edit", element: withSuspense(<EditInventoryPage />) },
      { path: "inventory/:id/view", element: withSuspense(<ViewInventoryPage />) },

      { path: "permissions", element: withSuspense(<PermissionPage />) },
      { path: "settings", element: withSuspense(<RestaurantSettingsPage />) },

      { path: "orderList", element: withSuspense(<OrderListPage />) },
      { path: "orders/create", element: withSuspense(<OrderForm />) },
      { path: "orders/edit/:id", element: withSuspense(<EditOrderPage />) },
      { path: "orders/detail/:id", element: withSuspense(<ViewOrderPage />) },
      { path: "OrderForm", element: withSuspense(<OrderForm />) },
      { path: "kitchen", element: withSuspense(<KitchenDisplayPage />) },
      { path: "cash-register", element: withSuspense(<CashRegisterPage />) },
      { path: "tables", element: withSuspense(<TablesManagementPage />) },
    ],
  },
]);

export default router;
