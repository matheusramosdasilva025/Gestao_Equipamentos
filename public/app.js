import { initialisePortal, portalFetch } from './portal-ui.js'

await initialisePortal(user => initialiseInventory(user.role !== 'Aluno')).catch(error => {
  document.getElementById('portal-loading').textContent = error.message || 'O portal não está disponível.'
})

function initialiseInventory(canEdit) {
  const byId = id => document.getElementById(id)
  const search = byId('search')
  const filter = byId('filter')
  const dialog = byId('editor')
  const form = byId('form')
  const submit = form.querySelector('[type=submit]')
  byId('add').hidden = !canEdit
  if (!canEdit) document.querySelector('th:last-child').hidden = true
  const endpoint = '/api/equipamentos'
  const labels = new Map([['Operacional', 'green'], ['Em reparação', 'amber'], ['Avariado', 'red'], ['Abatido', 'gray']])
  const normalise = value => value.toLocaleLowerCase('pt-PT').normalize('NFD').replace(/\p{M}/gu, '')
  let records = []
  let editing
  let loaded = false

  function render() {
    const query = normalise(search.value.trim())
    const visible = records.filter(record =>
      normalise(record.name).includes(query) && (!filter.value || record.status === filter.value))
    byId('total').textContent = records.length
    byId('operational').textContent = records.filter(record => record.status === 'Operacional').length
    byId('broken').textContent = records.filter(record => record.status === 'Avariado').length
    byId('rows').replaceChildren(...visible.map(record => {
      const row = document.createElement('tr')
      for (const value of [record.name, record.quantity, record.location]) row.insertCell().textContent = value
      const status = document.createElement('span')
      status.className = 'status ' + labels.get(record.status)
      status.textContent = record.status
      row.insertCell().append(status)
      if (canEdit) {
        const button = document.createElement('button')
        button.textContent = 'Editar'
        button.setAttribute('aria-label', 'Editar ' + record.name)
        button.addEventListener('click', () => openEditor(record))
        row.insertCell().append(button)
      }
      return row
    }))
    byId('results').textContent = visible.length
      ? visible.length + (visible.length === 1 ? ' registo' : ' registos')
      : 'Nenhum equipamento encontrado.'
  }

  async function refresh() {
    const response = await portalFetch(endpoint)
    if (!response.ok) throw new Error('Falha ao carregar o inventário.')
    records = await response.json()
    loaded = true
    render()
  }

  function clearErrors() {
    byId('form-error').textContent = ''
    for (const field of form.querySelectorAll('[name]')) {
      field.removeAttribute('aria-invalid')
      byId(field.name + '-error').textContent = ''
    }
  }

  function openEditor(record) {
    editing = record?.id
    form.reset()
    clearErrors()
    byId('editor-title').textContent = editing ? 'Editar equipamento' : 'Adicionar equipamento'
    if (record) {
      for (const field of form.querySelectorAll('[name]')) field.value = record[field.name]
    }
    dialog.showModal()
    form.elements.name.focus()
  }

  form.addEventListener('submit', async event => {
    event.preventDefault()
    clearErrors()
    const data = Object.fromEntries(new FormData(form))
    data.quantity = form.elements.quantity.valueAsNumber
    submit.disabled = true
    try {
      const response = await portalFetch(editing ? endpoint + '/' + editing : endpoint, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const result = await response.json()
      if (result.errors) {
        for (const [field, message] of Object.entries(result.errors)) {
          byId(field + '-error').textContent = message
          form.elements[field].setAttribute('aria-invalid', 'true')
        }
        form.querySelector('[aria-invalid]').focus()
        return
      }
      if (!response.ok) throw new Error(result.message)
      dialog.close()
      byId('notice').textContent = editing ? 'Equipamento atualizado.' : 'Equipamento adicionado.'
      try {
        await refresh()
      } catch {
        byId('notice').textContent += ' Atualiza a página para ver os dados mais recentes.'
      }
    } catch (error) {
      byId('form-error').textContent = error.message || 'Não foi possível guardar.'
    } finally {
      submit.disabled = false
    }
  })

  search.addEventListener('input', () => { if (loaded) render() })
  filter.addEventListener('change', () => { if (loaded) render() })
  byId('add').addEventListener('click', () => openEditor())
  byId('cancel').addEventListener('click', () => { if (!submit.disabled) dialog.close() })
  dialog.addEventListener('cancel', event => { if (submit.disabled) event.preventDefault() })
  refresh().catch(() => { byId('notice').textContent = 'Não foi possível carregar o inventário. Atualiza a página para tentar novamente.' })
}
