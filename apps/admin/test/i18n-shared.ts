/**
 * Test-only fixture for the shared translation keys the Remote's components
 * assert. Production Remote bundles must not include Host translations; the
 * Host registers these slices at runtime. This mirrors a subset of the Host's
 * `en`/`vi` dictionaries so the moved tests keep asserting the same English
 * and Vietnamese copy without importing Host source.
 */
export const sharedEn = {
  common: {
    loading: "Loading…",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    clear: "Clear",
    done: "Done",
    filters: "Filters",
  },
  combobox: {
    noResults: "No results found.",
    removeChip: "Remove {{value}}",
  },
  datePicker: {
    time: "Time",
    typedLabel: "Date and time",
    typedHint: "Format: {format}",
    typedError: "Enter a valid date and time.",
  },
  dateRange: {
    mode: "Filter mode",
    modes: {
      between: "Between",
      from: "From",
      until: "Until",
    },
    presets: {
      today: "Today",
      last7Days: "Last 7 days",
      thisMonth: "This month",
    },
  },
  table: {
    pagination: {
      label: "Pagination",
      rowsPerPage: "Rows per page",
      prev: "Previous page",
      next: "Next page",
      pageLabel: "Page {page}",
    },
  },
  validation: {
    required: "This field is required.",
    email: "Enter a valid email address.",
    passwordMin: "Password must be at least {{min}} characters.",
  },
  error: {
    title: "Something went wrong",
    body: "An unexpected error occurred. Please try again.",
    retry: "Try again",
  },
}

export const sharedVi = {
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
  validation: {
    required: "Trường này là bắt buộc.",
    email: "Vui lòng nhập địa chỉ email hợp lệ.",
    passwordMin: "Mật khẩu phải có ít nhất {{min}} ký tự.",
  },
  error: {
    title: "Đã xảy ra lỗi",
    body: "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.",
    retry: "Thử lại",
  },
}
