export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  return node
}

export function button(label: string, click: () => void) {
  const node = element('button', label)
  node.type = 'button'
  node.onclick = click
  return node
}

export function field(label: string, input: HTMLElement) {
  const row = element('label', label)
  row.append(input)
  return row
}

export function checkbox(value: boolean, change: (v: boolean) => void) {
  const input = element('input')
  input.type = 'checkbox'
  input.checked = value
  input.onchange = () => change(input.checked)
  return input
}

export function number(value: number, min: number, max: number, change: (v: number) => void, step = 0.05) {
  const input = element('input')
  input.type = 'number'
  input.value = String(value)
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.onchange = () => {
    const n = input.valueAsNumber
    if (Number.isFinite(n) && n >= min && n <= max && !input.validity.stepMismatch) {
      input.value = String(n)
      change(n)
      value = input.valueAsNumber
      return
    }
    input.value = String(value)
  }
  return input
}

export function select(value: string, choices: string[][], change: (v: string) => void) {
  const input = element('select')
  for (const [key, label] of choices) input.add(new Option(label, key))
  input.value = value
  input.onchange = () => change(input.value)
  return input
}

export function row(...items: HTMLElement[]) {
  const node = element('div')
  node.className = 'form-row'
  node.append(...items)
  return node
}
