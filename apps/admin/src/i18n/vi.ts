import type { AdminTranslation } from "./en"

/** Vietnamese translations for the admin Remote, typed against `en`. */
export const vi: AdminTranslation = {
  users: {
    title: "Người dùng",
    searchLabel: "Tìm người dùng",
    searchPlaceholder: "Tìm người dùng…",
    loading: "Đang tải người dùng…",
    empty: "Chưa có người dùng nào.",
    emptyNoMatch: "Không có người dùng nào khớp với tìm kiếm hoặc bộ lọc.",
    error: "Không thể tải người dùng.",
    retry: "Thử lại",
    total: "{{total}} người dùng",
    filters: {
      label: "Bộ lọc người dùng",
      role: "Vai trò",
    },
    columns: {
      name: "Tên",
      email: "Email",
      roles: "Vai trò",
      actions: "Hành động",
    },
    delete: "Xóa",
    deleteTitle: "Xóa người dùng?",
    deleteBody: "Xóa {{name}}? Không thể hoàn tác.",
    rolesUpdated: "Đã cập nhật vai trò",
    failedRolesUpdate: "Không thể cập nhật vai trò",
    lastAdministrator: "Phải còn ít nhất một Quản trị viên.",
    deleted: "Đã xóa người dùng",
    failedDelete: "Không thể xóa người dùng",
    rolesLabel: "Vai trò của {{name}}",
  },
}
