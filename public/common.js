export const vehicles = ['Седан', 'Кроссовер', 'Внедорожник', 'Минивэн']
export const accents = ['#1765f5', '#7045db', '#087f72', '#c34522', '#b62961', '#334155']
export const icons = ['wash', 'vacuum', 'Sparkles', 'wheel', 'ShieldCheck', 'Droplets', 'SprayCan', 'Wind', 'Armchair', 'CarFront']
export const step = 15
export const horizon = 30
export const pad = x => String(x).padStart(2, '0')
export const clock = minutes => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
export const money = n => new Intl.NumberFormat('ru-RU').format(n).replaceAll(/\s/g, ' ') + ' ₽'
export const duration = n => [n >= 60 ? Math.floor(n / 60) + ' ч' : '', n % 60 ? n % 60 + ' мин' : ''].filter(Boolean).join(' ')
export const shift = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0,10)
export const dateLabel = (date, options = {day:'numeric', month:'long'}) =>
  new Intl.DateTimeFormat('ru-RU', {...options, timeZone:'UTC'}).format(Date.parse(date + 'T00:00:00Z'))
export function localTime(offset, now = Date.now()) {
  const d = new Date(now + offset * 3600000)
  return {today:d.toISOString().slice(0,10), minute:d.getUTCHours() * 60 + d.getUTCMinutes()}
}
// In the local demo also hide starts that have passed on the host computer.
// Existing tickets, calendar exports and reminders always use the shop's zone.
export function bookingTime(offset, demo, now = Date.now()) {
  const localOffset = -new Date(now).getTimezoneOffset() / 60
  return localTime(demo ? Math.max(offset,localOffset) : offset, now)
}
export const epoch = (date, minutes, offset) => Date.parse(date + 'T00:00:00Z') + (minutes - offset * 60) * 60000
export function totals(items) {
  return items.reduce((all, i) => ({price: all.price + i.price, minutes: all.minutes + i.minutes}), {price: 0, minutes: 0})
}
export function cart(services, ids, car) {
  return services.filter(s => ids.includes(s.id)).map(s => ({id:s.id, name:s.name, minutes:s.minutes, price:s.prices[car]}))
}
export function validDate(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && shift(day, 0) === day
}
export function phoneNumber(value) {
  let digits = String(value).replace(/\D/g,'')
  if (digits.length === 10 && !String(value).trimStart().startsWith('+')) digits = '7' + digits
  return /^[78]\d{10}$/.test(digits) ? '+7' + digits.slice(1) : ''
}
export function printPhone(value='') {
  let d=String(value).replace(/^\+7/,'').replace(/\D/g,'')
  if (d.length===11 && /^[78]/.test(d)) d=d.slice(1)
  let result='+7'
  if (d.length) result+=' ('+d.slice(0,3)
  if (d.length>=3) result+=')'+d.slice(3,6)
  if (d.length>6) result+='-'+d.slice(6,8)
  if (d.length>8) result+='-'+d.slice(8,10)
  return result
}

