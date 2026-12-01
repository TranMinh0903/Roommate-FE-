// Câu báo lỗi tiếng Việt theo `error.code` của backend RoomMate.
// Backend chỉ trả câu tiếng Anh nên FE dịch ở đây. Gặp mã mới thì thêm một dòng.
// Màn nào cần câu riêng (ví dụ hiện ngay dưới ô nhập) thì tự rẽ nhánh theo ApiError.code.

const MESSAGES: Record<string, string> = {
  // ---- Chung ----
  VALIDATION_FAILED: 'Có thông tin chưa hợp lệ, bạn xem lại các ô được đánh dấu.',
  UNAUTHORIZED: 'Bạn cần đăng nhập để làm việc này.',
  FORBIDDEN: 'Tài khoản của bạn không có quyền làm việc này.',
  CONCURRENT_REQUEST: 'Có một thao tác khác vừa chạy cùng lúc. Bạn thử lại nhé.',
  DUPLICATE_RECORD: 'Thông tin này đã có người dùng (email, số điện thoại hoặc mã bị trùng).',
  INTERNAL_ERROR: 'Máy chủ gặp lỗi. Bạn thử lại sau ít phút.',
  SERVICE_UNAVAILABLE: 'Hệ thống đang bận. Bạn thử lại sau ít phút.',
  EMAIL_SEND_FAILED: 'Chưa gửi được email. Bạn thử lại sau ít phút.',

  // ---- Đăng ký, đăng nhập, OTP ----
  EMAIL_ALREADY_REGISTERED: 'Email này đã có tài khoản. Bạn đăng nhập hoặc dùng Quên mật khẩu.',
  PHONE_ALREADY_REGISTERED: 'Số điện thoại này đã có tài khoản.',
  EMAIL_ALREADY_VERIFIED: 'Email này đã xác minh rồi, bạn đăng nhập luôn được.',
  ACCOUNT_RECENTLY_DELETED: 'Tài khoản dùng email này vừa bị xóa, chưa đăng ký lại được.',
  REGISTRATION_NOT_FOUND: 'Không tìm thấy lượt đăng ký này, có thể đã quá 12 giờ. Bạn đăng ký lại nhé.',
  OTP_INCORRECT: 'Mã chưa đúng. Bạn kiểm tra lại email.',
  OTP_EXPIRED: 'Mã đã hết hạn. Bấm Gửi lại để nhận mã mới.',
  OTP_INVALID: 'Mã này không còn dùng được. Bấm Gửi lại để nhận mã mới.',
  OTP_ATTEMPTS_EXCEEDED: 'Nhập sai quá 5 lần. Bấm Gửi lại để nhận mã mới.',
  OTP_RESEND_TOO_SOON: 'Bạn chờ một chút rồi mới gửi lại mã được.',
  OTP_IP_LIMIT_REACHED: 'Máy này đã gửi mã quá nhiều lần hôm nay. Bạn thử lại vào ngày mai.',
  EMAIL_LOCKED: 'Email này tạm bị khóa nhận mã 24 giờ do gửi quá nhiều lần.',
  INVALID_CREDENTIALS: 'Tài khoản hoặc mật khẩu chưa đúng.',
  LOGIN_LOCKED: 'Sai mật khẩu 5 lần nên tài khoản tạm khóa 15 phút.',
  ACCOUNT_LOCKED: 'Tài khoản đang bị khóa.',
  ACCOUNT_NOT_VERIFIED: 'Tài khoản chưa xác minh email.',
  ACCOUNT_NOT_FOUND: 'Không tìm thấy tài khoản.',
  INVALID_REFRESH_TOKEN: 'Phiên đăng nhập đã hết. Bạn đăng nhập lại nhé.',
  SESSION_EXPIRED: 'Phiên đăng nhập đã hết. Bạn đăng nhập lại nhé.',
  SESSION_REVOKED: 'Phiên đăng nhập đã bị đăng xuất. Bạn đăng nhập lại nhé.',
  SESSION_NOT_FOUND: 'Phiên đăng nhập không còn. Bạn đăng nhập lại nhé.',
  PASSWORD_INCORRECT: 'Mật khẩu chưa đúng.',
  CURRENT_PASSWORD_INCORRECT: 'Mật khẩu hiện tại chưa đúng.',
  PASSWORD_UNCHANGED: 'Mật khẩu mới phải khác mật khẩu cũ.',
  EMAIL_UNCHANGED: 'Email mới đang trùng email hiện tại.',
  REGISTRATION_REQUIRED: 'Bạn chọn vai trò và đồng ý điều khoản để tạo tài khoản.',
  INVALID_EXTERNAL_TOKEN: 'Đăng nhập Google hoặc Facebook không thành công. Bạn thử lại nhé.',
  EXTERNAL_EMAIL_REQUIRED: 'Facebook chưa chia sẻ email nên chưa tạo được tài khoản.',
  EXTERNAL_EMAIL_NOT_VERIFIED: 'Email của tài khoản Google hoặc Facebook chưa được xác minh.',
  EXTERNAL_ACCOUNT_CONFLICT: 'Email này đã gắn với một tài khoản Google hoặc Facebook khác.',
  EXTERNAL_LOGIN_NOT_CONFIGURED: 'Đăng nhập bằng Google hoặc Facebook chưa được bật.',
  EXTERNAL_PROVIDER_UNAVAILABLE: 'Google hoặc Facebook đang không phản hồi. Bạn thử lại sau.',
  PROFILE_INCOMPLETE: 'Bạn cần điền họ tên và số điện thoại trong hồ sơ trước.',
  ADMIN_CANNOT_BE_DELETED: 'Không xóa được tài khoản Admin.',
  USER_NOT_FOUND: 'Không tìm thấy người dùng.',
  USER_DELETED: 'Tài khoản này đã bị xóa.',
  USER_PROTECTED: 'Không khóa được tài khoản này.',
  USER_ALREADY_LOCKED: 'Tài khoản này đang bị khóa rồi.',
  USER_NOT_LOCKED: 'Tài khoản này không bị khóa.',

  // ---- Phòng, dãy trọ, tìm kiếm ----
  ROOM_NOT_FOUND: 'Phòng này không còn hoặc đã bị ẩn.',
  PROPERTY_NOT_FOUND: 'Không tìm thấy dãy trọ.',
  CAMPUS_NOT_FOUND: 'Không tìm thấy cơ sở trường này.',
  AMENITY_NOT_FOUND: 'Không tìm thấy tiện ích.',
  WARD_NOT_FOUND: 'Không tìm thấy xã/phường.',
  SAVED_LIMIT_REACHED: 'Bạn đã lưu đủ 200 tin. Bỏ bớt tin cũ rồi lưu tiếp nhé.',
  ROOM_NOT_APPROVED: 'Tin này chưa được duyệt.',
  ROOM_NOT_PENDING: 'Tin này không ở trạng thái chờ duyệt.',
  ROOM_NOT_SUSPENDED: 'Tin này không bị tạm ẩn.',
  ROOM_CHANGED: 'Chủ trọ vừa sửa tin. Tải lại để xem bản mới nhất.',
  ROOM_HAS_TENANCY: 'Phòng đang có người thuê.',
  ROOM_FULL: 'Phòng đã đủ người.',
  ACTIVE_TENANCY: 'Đang có lượt thuê hoạt động nên chưa làm được việc này.',

  // ---- Lịch xem phòng, đánh giá ----
  APPOINTMENT_NOT_FOUND: 'Không tìm thấy lịch hẹn.',
  APPOINTMENT_EXISTS: 'Bạn đã có một lịch hẹn đang chờ hoặc đã xác nhận cho phòng này.',
  TOO_MANY_PENDING_APPOINTMENTS: 'Bạn đang có 5 lịch chờ xác nhận. Chờ chủ trọ trả lời bớt rồi đặt tiếp nhé.',
  APPOINTMENT_EXPIRED: 'Lịch hẹn đã quá giờ.',
  APPOINTMENT_STARTED: 'Đã tới giờ hẹn nên không đổi được nữa.',
  APPOINTMENT_STATUS_INVALID: 'Lịch hẹn đã đổi trạng thái. Tải lại để xem.',
  REVIEW_NOT_FOUND: 'Không tìm thấy đánh giá.',
  REVIEW_NOT_ALLOWED: 'Bạn chỉ đánh giá được phòng đã đi xem hoặc đã ở.',
  REVIEW_EXISTS: 'Bạn đã đánh giá phòng này rồi.',
  REVIEW_EDIT_EXPIRED: 'Đánh giá chỉ sửa được trong 7 ngày sau khi đăng.',
  REVIEW_ALREADY_REPLIED: 'Bạn đã trả lời đánh giá này rồi.',

  // ---- Chat, báo cáo ----
  CONVERSATION_NOT_FOUND: 'Không tìm thấy cuộc trò chuyện.',
  BLOCKED_BY_USER: 'Người này đã chặn tin nhắn từ bạn.',
  REPORT_EXISTS: 'Bạn đã báo cáo nội dung này, nhóm hỗ trợ đang xem.',
  REPORT_TARGET_NOT_FOUND: 'Không tìm thấy nội dung cần báo cáo.',
  NO_OPEN_REPORTS: 'Không còn báo cáo nào đang mở.',
  NOTIFICATION_NOT_FOUND: 'Không tìm thấy thông báo.',

  // ---- Lượt thuê, hóa đơn ----
  NO_ACTIVE_TENANCY: 'Bạn chưa ở phòng nào.',
  TENANCY_NOT_FOUND: 'Không tìm thấy lượt thuê.',
  TENANCY_ENDED: 'Lượt thuê này đã kết thúc.',
  ALREADY_IN_TENANCY: 'Bạn đang ở một phòng khác rồi.',
  ALREADY_MEMBER: 'Người này đã ở trong phòng.',
  INVITATION_EXISTS: 'Đã có lời mời đang chờ người này.',
  INVITATION_NOT_FOUND: 'Lời mời không còn.',
  INVITE_CODE_INVALID: 'Mã mời không đúng hoặc đã hết hạn.',
  MEMBER_NOT_FOUND: 'Không tìm thấy thành viên.',
  MEMBER_CANNOT_REPRESENT: 'Người này chưa làm người đại diện được.',
  NOT_TENANCY_MANAGER: 'Chỉ chủ trọ hoặc người đại diện mới làm được việc này.',
  TRANSFER_REPRESENTATIVE_FIRST: 'Bạn chuyển quyền đại diện cho người khác trước khi rời phòng.',
  END_TENANCY_INSTEAD: 'Bạn là người cuối cùng, hãy kết thúc lượt thuê thay vì rời phòng.',
  SELF_MANAGED_ROOM: 'Phòng tự quản không làm được việc này.',
  OUTSTANDING_BALANCE: 'Còn khoản chia tiền chưa trả xong.',
  READING_NOT_FOUND: 'Không tìm thấy chỉ số điện nước.',
  READING_REQUIRED: 'Cần chỉ số điện nước kỳ này trước khi lập hóa đơn.',
  READING_CONFIRMED: 'Chỉ số này đã được xác nhận.',
  INITIAL_READING_MISSING: 'Thiếu chỉ số đầu kỳ của lượt thuê.',
  HIGH_USAGE_CONFIRMATION_REQUIRED: 'Số dùng kỳ này cao hơn 3 lần bình thường. Bạn kiểm tra lại rồi xác nhận.',
  INVOICE_NOT_FOUND: 'Không tìm thấy hóa đơn.',
  INVOICE_EXISTS: 'Kỳ này đã có hóa đơn.',
  INVOICE_EMPTY: 'Hóa đơn chưa có dòng nào.',
  INVOICE_TOTAL_NEGATIVE: 'Tổng hóa đơn không được âm.',
  INVOICE_NOT_DRAFT: 'Hóa đơn đã gửi nên không sửa được.',
  INVOICE_NOT_PAYABLE: 'Hóa đơn này không cần thanh toán nữa.',
  INVOICE_CANNOT_CANCEL: 'Hóa đơn đã có khoản thanh toán được xác nhận nên không hủy được.',
  PAYMENT_NOT_FOUND: 'Không tìm thấy khoản thanh toán.',
  PAYMENT_NOT_PENDING: 'Khoản thanh toán này đã được xử lý.',
  PAYOUT_ACCOUNT_REQUIRED: 'Bạn cần thêm tài khoản nhận tiền trước khi gửi hóa đơn.',

  // ---- Admin ----
  WARD_SYNC_REJECTED: 'Dữ liệu xã/phường mới không qua được bước kiểm tra, danh mục cũ được giữ nguyên.',
  WARD_SOURCE_UNAVAILABLE: 'Chưa tải được danh mục xã/phường. Thử lại sau.',

  // ---- Lỗi phía FE (không do backend trả) ----
  NETWORK: 'Không kết nối được máy chủ. Kiểm tra mạng hoặc xem backend đã chạy chưa.',
  BAD_RESPONSE: 'Máy chủ trả dữ liệu lạ. Kiểm tra lại địa chỉ backend trong .env.local.',
}

const BY_STATUS: Record<number, string> = {
  400: 'Yêu cầu chưa hợp lệ.',
  401: MESSAGES.UNAUTHORIZED,
  403: MESSAGES.FORBIDDEN,
  404: 'Không tìm thấy dữ liệu.',
  409: 'Dữ liệu vừa thay đổi. Tải lại rồi thử lại nhé.',
  429: 'Bạn thao tác hơi nhanh. Chờ một chút rồi thử lại.',
}

/** Câu tiếng Việt cho một mã lỗi; mã chưa có bản dịch thì dựa vào mã HTTP. */
export function errorText(code: string, status: number): string {
  return MESSAGES[code] ?? BY_STATUS[status] ?? (status >= 500 ? MESSAGES.INTERNAL_ERROR : `Có lỗi xảy ra (${code}).`)
}
