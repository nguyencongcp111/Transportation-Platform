// Runs the Sprint 1 demo on a local stack, through the gateway: a new provider is reviewed, builds its catalog,
// opens a trip, a customer finds it, and an administrator locks the account. Needs Node 20+, no packages.
//
//   node scripts/sprint1-smoke.mjs
//
// Every run registers a new provider and one new stop and leaves them behind, with the trip closed for sale. Local stacks only.

const BASE = process.env.SMOKE_BASE_URL ?? 'http://localhost:8080'
if (!['localhost', '127.0.0.1'].includes(new URL(BASE).hostname)) {
  console.error(`Refusing to run against ${new URL(BASE).hostname}: this script writes test data.`)
  process.exit(2)
}

// Accounts of the local seed (README).
const DEMO_PASSWORD = 'Demo@12345'
const MY_DINH = '00000000-0000-0000-0000-00000000b001'
const NIEM_NGHIA = '00000000-0000-0000-0000-00000000b004'

const digits = (count) => Array.from({ length: count }, () => Math.floor(Math.random() * 10)).join('')
const run = `${Date.now()}`
const email = `smoke-${run}@demo.local`
const password = `Smoke-${crypto.randomUUID()}`
const tripDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
  Date.now() + 2 * 86_400_000,
)

let failures = 0

async function step(name, action) {
  try {
    await action()
    console.log(`PASS  ${name}`)
  } catch (error) {
    failures += 1
    console.log(`FAIL  ${name}\n      ${error.message}`)
  }
}

function check(condition, message) {
  if (!condition) throw new Error(message)
}

/** Sends one request and checks its status (and stable error code); returns the JSON body. */
async function call(method, path, { token, body, cookie, expect = 200, code } = {}) {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const text = await response.text()
  const json = text ? JSON.parse(text) : null
  check(
    response.status === expect && (code === undefined || json?.code === code),
    `${method} ${path}: expected ${expect} ${code ?? ''}, got ${response.status} ${json?.code ?? ''}`,
  )
  const refresh = response.headers.getSetCookie().find((c) => c.startsWith('tp_refresh='))
  return { json, cookie: refresh?.split(';')[0] }
}

const post = (path, token, body, options = {}) => call('POST', path, { token, body, ...options })

async function signIn(address, secret = DEMO_PASSWORD) {
  const { json, cookie } = await post('/auth/login', undefined, { email: address, password: secret })
  return { token: json.accessToken, user: json.user, cookie }
}

const search = async (extra = '') =>
  (
    await call(
      'GET',
      `/trips/search?originStopId=${MY_DINH}&destinationStopId=${NIEM_NGHIA}&date=${tripDate}&size=100${extra}`,
    )
  ).json

let me // the new provider's session
let admin
let application
let trip
let tripBody

const applicationBody = {
  name: `Nhà xe Smoke ${run.slice(-6)}`,
  taxCode: `9${digits(9)}`,
  address: 'Số 1 Giải Phóng, Hà Nội',
  phone: `09${digits(8)}`,
  email,
}

await step('đăng ký và nộp hồ sơ nhà xe', async () => {
  const { json } = await post(
    '/auth/register',
    undefined,
    { email, password, fullName: 'Chủ nhà xe Smoke' },
    { expect: 201 },
  )
  me = { token: json.accessToken, user: json.user }
  application = (
    await call('PUT', '/providers/me/application', { token: me.token, body: applicationBody, expect: 201 })
  ).json
  check(application.status === 'PENDING', `trạng thái hồ sơ là ${application.status}`)
})

await step('chưa được duyệt thì không mở bán được', () =>
  post(`/trips/${crypto.randomUUID()}/opening`, me.token, undefined, { expect: 403 }),
)

await step('quản trị viên từ chối kèm lý do, nhà xe nộp lại, quản trị viên duyệt', async () => {
  admin = await signIn('admin@demo.local')
  const review = `/providers/${application.providerId}`
  const rejected = await post(`${review}/reject`, admin.token, {
    reason: 'Thiếu giấy phép',
    expectedVersion: application.version,
  })
  check(rejected.json.rejectionReason === 'Thiếu giấy phép', 'thiếu lý do từ chối')
  const again = await call('PUT', '/providers/me/application', { token: me.token, body: applicationBody })
  const approved = await post(`${review}/approve`, admin.token, { expectedVersion: again.json.version })
  check(approved.json.status === 'APPROVED', `trạng thái hồ sơ là ${approved.json.status}`)
  me = await signIn(email, password)
  check(me.user.roles.includes('provider'), `vai trò là ${me.user.roles}`)
})

await step('tạo hạng ghế, loại xe limousine, sơ đồ, xe và tuyến', async () => {
  const create = async (path, body) => (await post(path, me.token, body, { expect: 201 })).json
  const seatClass = await create('/providers/me/seat-classes', {
    name: 'Ghế limousine',
    amenities: ['Wifi', 'Sạc USB'],
  })
  const type = await create('/providers/me/vehicle-types', { name: 'Limousine 9 chỗ', category: 'LIMOUSINE' })
  const layout = await create('/providers/me/seat-layouts', {
    name: 'Limousine 9',
    templateCode: 'LIMOUSINE_9',
    defaultSeatClassId: seatClass.seatClassId,
  })
  const vehicle = await create('/vehicles', {
    plate: `29F-${digits(3)}.${digits(2)}`,
    vehicleTypeId: type.vehicleTypeId,
    layoutId: layout.layoutId,
  })
  const route = await create('/routes', {
    name: 'Mỹ Đình - Niệm Nghĩa (smoke)',
    stops: [
      { stopId: MY_DINH, offsetMin: 0, pickup: true, dropoff: false },
      { stopId: NIEM_NGHIA, offsetMin: 120, pickup: false, dropoff: true },
    ],
  })
  tripBody = {
    routeId: route.routeId,
    vehicleId: vehicle.vehicleId,
    departureDate: tripDate,
    departureTime: '09:00',
    fares: [{ seatClassId: seatClass.seatClassId, price: 320_000 }],
  }
})

await step('tự tạo sơ đồ ghế, đổi tên ghế, điểm dừng có phường/xã, số liệu tổng quan', async () => {
  const [{ seatClassId }] = (await call('GET', '/providers/me/seat-classes', { token: me.token })).json
  const custom = {
    name: 'Sơ đồ tự tạo',
    rows: 2,
    cols: 2,
    seatCount: 3,
    defaultSeatClassId: seatClassId,
    seats: [
      { seatCode: 'A01', row: 1, col: 1 },
      { seatCode: 'A02', row: 1, col: 2 },
      { seatCode: 'A03', row: 2, col: 1 },
    ],
  }
  const layouts = '/providers/me/seat-layouts'
  await post(`${layouts}/custom`, me.token, { ...custom, seatCount: 5 }, {
    expect: 422,
    code: 'SEAT_COUNT_EXCEEDS_GRID',
  })
  const layout = (await post(`${layouts}/custom`, me.token, custom, { expect: 201 })).json
  check(layout.seatCount === 3, `sơ đồ có ${layout.seatCount} ghế, cần 3`)
  const renamed = await call('PUT', `${layouts}/${layout.layoutId}/seat-name`, {
    token: me.token,
    body: { seatCode: 'A02', newSeatCode: 'VIP 02' },
  })
  const names = renamed.json.seats.map((s) => s.seatCode).join(', ')
  check(names === 'A01, VIP 02, A03', `tên ghế là ${names}`)
  const stop = await post(
    '/stops',
    me.token,
    { name: `Điểm dừng Smoke ${run}`, ward: 'P. Phủ Lý', province: 'Hà Nam' },
    { expect: 201 },
  )
  check(stop.json.ward === 'P. Phủ Lý', `phường/xã là ${stop.json.ward}`)
  const overview = (await call('GET', '/providers/me/overview', { token: me.token })).json
  check(overview.name === applicationBody.name, `tổng quan của nhà xe ${overview.name}`)
  check(overview.vehicles.active === 1 && overview.routes.total === 1, 'tổng quan sai số tuyến hoặc xe')
})

await step('tạo chuyến, chuyến chồng giờ bị chặn, mở bán', async () => {
  trip = (await post('/providers/me/trips', me.token, tripBody, { expect: 201 })).json
  await post('/providers/me/trips', me.token, { ...tripBody, departureTime: '10:00' }, {
    expect: 409,
    code: 'VEHICLE_SCHEDULE_CONFLICT',
  })
  const opened = await post(`/trips/${trip.tripId}/opening`, me.token)
  check(opened.json.status === 'ON_SALE', `trạng thái chuyến là ${opened.json.status}`)
})

await step('khách ẩn danh tìm, lọc và sắp xếp', async () => {
  const mine = `&providerId=${application.providerId}`
  const own = await search(mine)
  check(own.totalElements === 1, `lọc theo nhà xe mới ra ${own.totalElements} chuyến`)
  check(own.content[0].tripId === trip.tripId, 'lọc theo nhà xe ra chuyến khác')
  check(own.content[0].availableSeats === 9, `còn ${own.content[0].availableSeats} ghế, cần 9`)
  check(own.content[0].seatClasses[0].amenities.includes('Sạc USB'), 'thiếu tiện ích của hạng ghế')
  check((await search(`${mine}&category=COACH`)).totalElements === 0, 'lọc xe khách vẫn ra limousine')
  const prices = (await search('&sort=PRICE_ASC')).content.map((t) => t.priceFrom)
  check(prices.every((p, i) => i === 0 || prices[i - 1] <= p), `giá không tăng dần: ${prices}`)
})

await step('nhà xe khác không đọc được chuyến', async () => {
  const other = await signIn('provider@demo.local')
  await call('GET', `/providers/me/trips/${trip.tripId}`, {
    token: other.token,
    expect: 404,
    code: 'TRIP_NOT_FOUND',
  })
})

await step('chức năng tuần Base: gợi ý, chi tiết chuyến, hồ sơ, làm mới phiên, tài xế', async () => {
  const stops = (await call('GET', '/stops/suggestions?query=my%20dinh')).json
  const myDinh = stops.find((s) => s.stopId === MY_DINH)
  check(myDinh, 'gợi ý không có Mỹ Đình')
  check(myDinh.ward === 'P. Từ Liêm', `phường/xã của Mỹ Đình là ${myDinh.ward}`)
  const detail = await call(
    'GET',
    `/trips/${trip.tripId}?originStopId=${MY_DINH}&destinationStopId=${NIEM_NGHIA}`,
  )
  check(detail.json.seatClasses[0].price === 320_000, 'chi tiết chuyến sai giá')
  check((await call('GET', '/users/me', { token: me.token })).json.email === email, 'hồ sơ sai email')
  const refreshed = await call('POST', '/auth/refresh', { cookie: me.cookie })
  check(refreshed.json.user.email === email, 'làm mới phiên ra người khác')
  const driver = await signIn('driver@demo.local')
  await call('GET', '/drivers/me', { token: driver.token })
})

await step('quản trị viên khoá rồi mở khoá tài khoản', async () => {
  const account = `/users/${me.user.id}`
  await post(`${account}/lock`, admin.token, { reason: 'Kiểm tra smoke' })
  await post('/auth/login', undefined, { email, password }, { expect: 403, code: 'ACCOUNT_LOCKED' })
  const log = (await call('GET', `${account}/audit-log`, { token: admin.token })).json
  check(log.totalElements === 1 && log.content[0].action === 'LOCK', 'nhật ký không có đúng một dòng LOCK')
  await post(`${account}/unlock`, admin.token)
  me = await signIn(email, password)
})

if (trip) {
  await step('đóng bán chuyến thử', async () => {
    await post(`/trips/${trip.tripId}/sale-state`, me.token, { status: 'SALE_CLOSED' })
    check((await search(`&providerId=${application.providerId}`)).totalElements === 0, 'khách vẫn thấy chuyến')
  })
}

console.log(failures ? `\n${failures} bước lỗi.` : '\nMọi bước đều PASS.')
process.exitCode = failures ? 1 : 0
