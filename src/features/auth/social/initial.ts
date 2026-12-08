/** Chữ cái đầu cho ảnh đại diện chữ (tên tiếng Việt: lấy tên, nằm ở cuối) */
export function initial(name: string): string {
  return (name.trim().split(/\s+/).at(-1)?.[0] ?? '?').toUpperCase()
}
