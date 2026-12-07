const shortDate = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' })
const shortWallDate = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fullWallDate = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const shortTime = new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export function formatDashboardDate(date, withTime = false) {
  if (!date) return 'Fecha por definir'
  const day = shortDate.format(date)
  return withTime ? `${day} · ${shortTime.format(date)}` : day
}

export function readDashboardDate(value, currentYear) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(value)
  if (!match) {
    const order = Date.parse(value)
    return { label: value, order: Number.isFinite(order) ? order : Infinity }
  }

  const [, day, month, year, hour, minute] = match
  // El panel recibe la hora ya presentada por el servidor, sin zona horaria.
  const order = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute))
  const date = new Date(order)
  if (date.getUTCDate() !== Number(day) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCHours() !== Number(hour) || date.getUTCMinutes() !== Number(minute)) {
    return { label: value, order: Infinity }
  }

  const formatter = Number(year) === currentYear ? shortWallDate : fullWallDate
  return { label: `${formatter.format(date)} · ${hour}:${minute}`, order }
}
