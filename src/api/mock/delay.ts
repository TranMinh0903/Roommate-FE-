/** Giả lập thời gian chờ mạng để thấy được trạng thái đang tải */
export function delay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}
