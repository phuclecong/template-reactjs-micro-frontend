import type { Translation } from "./en"

/** Vietnamese translations, typed against the English key structure. */
export const vi: Translation = {
  common: {
    loading: "Đang tải…",
    save: "Lưu",
    cancel: "Hủy",
    delete: "Xóa",
    clear: "Xóa",
    done: "Xong",
    filters: "Bộ lọc",
  },
  combobox: {
    noResults: "Không tìm thấy kết quả.",
    removeChip: "Xóa {{value}}",
  },
  datePicker: {
    time: "Thời gian",
    typedLabel: "Ngày và giờ",
    typedHint: "Định dạng: {format}",
    typedError: "Vui lòng nhập ngày và giờ hợp lệ.",
  },
  shell: {
    title: "Bảng điều khiển",
    signOut: "Đăng xuất",
    toggleSidebar: "Chuyển đổi thanh bên",
    nav: {
      tasks: "Công việc",
      users: "Người dùng",
      roles: "Vai trò",
      settings: "Cài đặt",
      profile: "Hồ sơ",
    },
    section: {
      manage: "Quản lý",
      preferences: "Tùy chọn",
    },
  },
  login: {
    title: "Đăng nhập",
    email: "Email",
    password: "Mật khẩu",
    submit: "Đăng nhập",
    noAccount: "Chưa có tài khoản?",
    register: "Đăng ký",
    forgotPassword: "Quên mật khẩu?",
    passwordResetSuccess:
      "Mật khẩu của bạn đã được đặt lại. Hãy đăng nhập bằng mật khẩu mới.",
    failed: "Đăng nhập thất bại.",
  },
  google: {
    continue: "Tiếp tục với Google",
    continueDemo: "Tiếp tục với Google (bản demo)",
    failed: "Đăng nhập bằng Google thất bại. Vui lòng thử lại.",
    loadFailed:
      "Không thể tải đăng nhập bằng Google. Bạn vẫn có thể đăng nhập bằng mật khẩu.",
    emailTaken:
      "Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu thay thế.",
    or: "hoặc",
  },
  forgotPassword: {
    title: "Quên mật khẩu?",
    description:
      "Nhập địa chỉ email của bạn và chúng tôi sẽ gửi liên kết để đặt lại mật khẩu.",
    email: "Email",
    submit: "Gửi liên kết đặt lại",
    backToSignIn: "Quay lại đăng nhập",
    failed: "Không thể gửi liên kết đặt lại. Vui lòng thử lại.",
    confirmation: {
      title: "Kiểm tra hộp thư",
      body: "Nếu tồn tại tài khoản với địa chỉ email đó, bạn sẽ sớm nhận được liên kết đặt lại mật khẩu.",
    },
    mockResetLink: "Mở liên kết đặt lại (bản demo)",
  },
  resetPassword: {
    title: "Đặt lại mật khẩu",
    description: "Chọn mật khẩu mới cho tài khoản của bạn.",
    newPassword: "Mật khẩu mới",
    submit: "Đặt lại mật khẩu",
    invalidToken:
      "Liên kết đặt lại này không hợp lệ hoặc đã hết hạn. Hãy yêu cầu liên kết mới để tiếp tục.",
    requestNew: "Yêu cầu liên kết đặt lại mới",
  },
  register: {
    title: "Đăng ký",
    name: "Tên",
    email: "Email",
    password: "Mật khẩu",
    submit: "Đăng ký",
    haveAccount: "Đã có tài khoản?",
    signIn: "Đăng nhập",
    failed: "Đăng ký thất bại.",
  },
  dateRange: {
    mode: "Chế độ lọc",
    modes: {
      between: "Trong khoảng",
      from: "Từ",
      until: "Đến",
    },
    presets: {
      today: "Hôm nay",
      last7Days: "7 ngày qua",
      thisMonth: "Tháng này",
    },
  },
  table: {
    pagination: {
      label: "Phân trang",
      rowsPerPage: "Số dòng mỗi trang",
      prev: "Trang trước",
      next: "Trang sau",
      pageLabel: "Trang {page}",
    },
  },
  profile: {
    editProfile: "Chỉnh sửa hồ sơ",
    title: "Chỉnh sửa hồ sơ",
    details: "Hồ sơ",
    name: "Tên",
    email: "Email",
    roles: "Vai trò",
    loading: "Đang tải hồ sơ…",
    error: "Không thể tải hồ sơ của bạn.",
    retry: "Thử lại",
    save: "Lưu thay đổi",
    saveSuccess: "Đã cập nhật hồ sơ",
    saveFailed: "Không thể cập nhật hồ sơ",
    nameMax: "Tên tối đa 100 ký tự.",
    googleOnly: {
      title: "Bạn đăng nhập bằng Google",
      body: "Tài khoản này không có mật khẩu. Hãy dùng Quên mật khẩu để đặt mật khẩu; sau đó bạn có thể đăng nhập bằng Google hoặc bằng mật khẩu.",
    },
    password: {
      title: "Đổi mật khẩu",
      current: "Mật khẩu hiện tại",
      new: "Mật khẩu mới",
      submit: "Cập nhật mật khẩu",
      success: "Đã cập nhật mật khẩu",
      failed: "Không thể cập nhật mật khẩu",
    },
  },
  settings: {
    title: "Cài đặt",
    theme: {
      title: "Giao diện",
      light: "Sáng",
      dark: "Tối",
      system: "Hệ thống",
    },
    locale: {
      title: "Ngôn ngữ",
      en: "English",
      vi: "Tiếng Việt",
    },
    currency: {
      title: "Tiền tệ",
      sampleLabel: "Số tiền mẫu",
    },
  },
  error: {
    title: "Đã xảy ra lỗi",
    body: "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.",
    retry: "Thử lại",
  },
  validation: {
    required: "Trường này là bắt buộc.",
    email: "Vui lòng nhập địa chỉ email hợp lệ.",
    passwordMin: "Mật khẩu phải có ít nhất {{min}} ký tự.",
  },
}
