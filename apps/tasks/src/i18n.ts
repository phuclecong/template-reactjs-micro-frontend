import i18n from "i18next"

/**
 * Registers the tasks Remote's translation slice into the Host-owned i18next
 * instance. The Host initializes i18next; a Remote never calls `init`. Because
 * `i18next` is a shared singleton, this module mutates the same instance the
 * Host's `react-i18next` provider reads.
 */
const en = {
  title: "Module Federation harness",
  subtitle: "Rendered from the tasks Remote inside the Host providers.",
  liveStatus: "Live status",
  identity: "Signed-in user",
  tasks: "Tasks",
  taskCount: "{{count}} tasks returned by useList",
  createTask: "Create harness task",
  createdTitle: "MF harness task",
  createSuccess: "Harness task created",
  counter: "Local state counter",
  increment: "Increment",
  language: "Current language",
  goToTasks: "Open the Host's Tasks route",
  goToDashboard: "Go to Dashboard",
  queryClient: "Shared QueryClient",
  queryClientMatch: "QueryClient is the Host's instance",
  queryClientMismatch: "QueryClient is NOT the Host's instance",
  utilityProof: "Remote-only Tailwind utility",
  tokenProof: "Host-owned tokens",
} as const

const vi = {
  title: "Bộ khung Module Federation",
  subtitle: "Được hiển thị từ Remote tasks bên trong các provider của Host.",
  liveStatus: "Trạng thái trực tiếp",
  identity: "Người dùng đã đăng nhập",
  tasks: "Công việc",
  taskCount: "{{count}} công việc từ useList",
  createTask: "Tạo công việc thử nghiệm",
  createdTitle: "Công việc thử nghiệm MF",
  createSuccess: "Đã tạo công việc thử nghiệm",
  counter: "Bộ đếm state cục bộ",
  increment: "Tăng",
  language: "Ngôn ngữ hiện tại",
  goToTasks: "Mở trang Công việc của Host",
  goToDashboard: "Đi tới Dashboard",
  queryClient: "QueryClient dùng chung",
  queryClientMatch: "QueryClient chính là instance của Host",
  queryClientMismatch: "QueryClient KHÔNG phải instance của Host",
  utilityProof: "Utility Tailwind chỉ có ở Remote",
  tokenProof: "Token do Host sở hữu",
} as const

i18n.addResourceBundle("en", "translation", { harness: en }, true, true)
i18n.addResourceBundle("vi", "translation", { harness: vi }, true, true)

export {}
