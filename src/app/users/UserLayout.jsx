import UserSidebar from "../../components/UserSidebar";
import { Outlet } from "react-router-dom";
import "../admin/AdminLayout.css";

export default function UserLayout() {
  return (
    <div className="admin-layout">
      <div className="sidebar-wrapper open">
        <UserSidebar />
      </div>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
