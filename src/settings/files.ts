// Browser implementations of the app's text file pickers. Keep the original
// UTF-8 contents for interoperable theme and configuration exports.
export function openTextFile(extension: string, title: string): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.' + extension
    input.setAttribute('aria-label', title)
    input.oncancel = () => resolve(null)
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return resolve(null)
      file.text().then(resolve, reject)
    }
    input.click()
  })
}

export function downloadText(contents: string, fileName: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([contents], { type }))
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export async function saveTextFile(contents: string, fileName: string, _title: string) {
  downloadText(contents, fileName, 'application/json')
  return true
}
