/**
 * Critical checkout tests.
 * Risk: user buys a lower tier (downgrade), buys the same tier twice, bypasses the
 * tier guard on a DB<->Stripe desync, a second Stripe customer gets created when a
 * lookup fails (dup-sub hole), or a past_due user re-buys instead of recovering.
 */

import { NextRequest } from 'next/server'

// Mutable DB profile the supabase mock returns (read at call-time).
// Candidate roster on the mocked profile (category slots decide journey keys).
let mockRoster: any[] = []
let mockTier = 'free'
let mockStatus = 'inactive'
const mockIlike = jest.fn()

jest.mock('@/lib/api/authGuards', () => ({
  getAuthenticatedUser: jest.fn().mockResolvedValue({ id: 'user-123', email: 'test@test.com' }),
}))

// The route authenticates through the session guard (it needs a request scope for cookies).
jest.mock('@/lib/security/session-guard', () => ({
  requireActiveSessionForRequest: jest.fn().mockResolvedValue({
    ok: true,
    context: { user: { id: 'user-123', email: 'test@test.com' } },
  }),
}))

// Deterministic lock (its own unit tests cover token/ownership behavior).
jest.mock('@/lib/stripe/checkoutLock', () => ({
  acquireCheckoutLock: jest.fn().mockResolvedValue({ ok: true, token: 'tok' }),
  releaseCheckoutLock: jest.fn().mockResolvedValue(undefined),
}))

jest.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      admin: {
        getUserById: () =>
          Promise.resolve({ data: { user: { id: 'user-123', email: 'test@test.com' } }, error: null }),
      },
    },
    from: () => ({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      // Recorded so tests can assert WHICH journey row the tier guard reads.
      ilike: function (this: any, ...a: any[]) { mockIlike(...a); return this },
      // Per-journey lookup (journeys row for the selected visa category): the tier
      // guard compares against THIS journey's plan, not the account summary.
      maybeSingle: () =>
        Promise.resolve({
          data:
            mockTier === 'free'
              ? null
              : { subscription_tier: mockTier, stripe_subscription_id: null, status: 'in_progress' },
          error: null,
        }),
      single: () =>
        Promise.resolve({
          data: {
            subscription_tier: mockTier,
            subscription_status: mockStatus,
            profile_details: {
              stripe_subscription_id: null,
              purchased_addons: [],
              candidates: mockRoster,
            },
            stripe_customer_id: null,
          },
          error: null,
        }),
      update: jest.fn(() => ({ eq: jest.fn().mockResolvedValue({ error: null }) })),
      insert: jest.fn().mockResolvedValue({ data: {}, error: null }),
    }),
  }),
}))

// Async-iterable helper for stripe.subscriptions.list (auto-pagination).
function asyncSubs(subs: any[]) {
  return {
    async *[Symbol.asyncIterator]() {
      for (const s of subs) yield s
    },
  }
}

const mockCustomersSearch = jest.fn().mockResolvedValue({ data: [] })
const mockCustomersList = jest.fn().mockResolvedValue({ data: [] })
const mockSubsList = jest.fn(() => asyncSubs([]))

jest.mock('@/lib/stripe/config', () => ({
  stripe: {
    customers: {
      search: (...a: any[]) => mockCustomersSearch(...a),
      list: (...a: any[]) => mockCustomersList(...a),
      create: jest.fn().mockResolvedValue({ id: 'cus_new' }),
    },
    subscriptions: {
      list: (...a: any[]) => mockSubsList(...a),
      cancel: jest.fn().mockResolvedValue({}),
    },
    checkout: {
      sessions: { create: jest.fn().mockResolvedValue({ id: 'cs_1', url: 'https://checkout.stripe.com/x' }) },
    },
  },
  STRIPE_PRICES: {
    BASIC: 'price_basic', PREMIUM: 'price_premium', EXECUTIVE: 'price_exec',
    BASIC_MONTHLY: 'price_basic_m', PREMIUM_MONTHLY: 'price_premium_m', EXECUTIVE_MONTHLY: 'price_exec_m',
  },
  PRODUCTS: {
    BASIC:     { name: 'Basic', price: 349, monthlyPrice: 29.08, priceId: 'price_basic', recurringPriceId: 'price_basic_m', features: [] },
    PREMIUM:   { name: 'Premium', price: 699, monthlyPrice: 58.25, priceId: 'price_premium', recurringPriceId: 'price_premium_m', features: [] },
    EXECUTIVE: { name: 'Executive', price: 1099, monthlyPrice: 91.58, priceId: 'price_exec', recurringPriceId: 'price_exec_m', features: [] },
    ADDONS: {
      sponsor: { name: 'Sponsorship Calculator', price: 15, priceId: '' },
      'interview-prep': { name: 'Interview Prep', price: 200, priceId: '' },
    },
  },
}))

jest.mock('@/lib/plan/reconcile', () => ({
  reconcileUserPlan: jest.fn().mockResolvedValue({ tier: 'free', reconciled: false }),
}))

let mockCustomerId: string | null = null
jest.mock('@/lib/services/paymentService', () => ({
  paymentService: {
    getUserSubscription: jest.fn(() =>
      Promise.resolve(mockCustomerId ? { stripe_customer_id: mockCustomerId } : null)
    ),
    createPayment: jest.fn().mockResolvedValue({ id: 'pay_123' }),
    updatePayment: jest.fn().mockResolvedValue({}),
  },
}))

jest.mock('@/app/(main)/pricing/data/pricing', () => ({
  VISA_CATEGORIES: [],
  ADDONS: [],
  findVisaCategoryPricing: () => undefined,
}))

import { POST } from '@/app/api/stripe/checkout/route'

function makeRequest(body: object) {
  return new NextRequest('http://localhost/api/stripe/checkout', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

function resetAll() {
  mockIlike.mockClear()
  mockRoster = []
  mockTier = 'free'
  mockStatus = 'inactive'
  mockCustomerId = null
  mockCustomersSearch.mockResolvedValue({ data: [] })
  mockCustomersList.mockResolvedValue({ data: [] })
  mockSubsList.mockImplementation(() => asyncSubs([]))
}

// --- Downgrade / duplicate guards (DB-driven) ---

describe('Checkout — downgrade guard', () => {
  beforeEach(resetAll)

  it('rejects downgrade: premium -> basic', async () => {
    mockTier = 'premium'; mockStatus = 'active'
    const res = await POST(makeRequest({ productTier: 'basic' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/downgrade/i)
  })

  it('rejects downgrade: executive -> premium', async () => {
    mockTier = 'executive'; mockStatus = 'active'
    expect((await POST(makeRequest({ productTier: 'premium' }))).status).toBe(400)
  })
})

describe('Checkout — duplicate purchase guard', () => {
  beforeEach(resetAll)

  it('rejects same tier: premium -> premium (alreadyOwned)', async () => {
    mockTier = 'premium'; mockStatus = 'active'
    const res = await POST(makeRequest({ productTier: 'premium' }))
    expect(res.status).toBe(400)
    expect((await res.json()).alreadyOwned).toBe(true)
  })
})

// --- Allowed purchases ---

describe('Checkout — allowed purchases', () => {
  beforeEach(resetAll)

  it('allows upgrade: basic -> premium', async () => {
    mockTier = 'basic'; mockStatus = 'active'
    expect((await POST(makeRequest({ productTier: 'premium' }))).status).toBe(200)
  })

  it('allows first purchase: free -> basic', async () => {
    expect((await POST(makeRequest({ productTier: 'basic' }))).status).toBe(200)
  })
})

// --- Stripe-aware guard: DB desync (the ordering fix) ---

describe('Checkout — Stripe is the source of truth on DB desync', () => {
  beforeEach(resetAll)

  it('blocks a duplicate when DB says free but Stripe has a live premium sub', async () => {
    // DB profile is stale (free/inactive) and has NO customer id...
    mockTier = 'free'; mockStatus = 'inactive'; mockCustomerId = null
    // ...but the existing customer is found via Stripe search...
    mockCustomersSearch.mockResolvedValue({ data: [{ id: 'cus_existing' }] })
    // ...and that customer already holds a live premium subscription.
    mockSubsList.mockImplementation(() =>
      asyncSubs([{ id: 'sub_live', status: 'active', metadata: { tier: 'premium', visa_category: 'IR-1 / CR-1' }, items: { data: [] } }])
    )
    const res = await POST(makeRequest({ productTier: 'premium' }))
    expect(res.status).toBe(400) // dup guard fired off Stripe, not the stale DB
    expect((await res.json()).alreadyOwned).toBe(true)
  })

  it('still allows an upgrade when Stripe shows a lower live tier', async () => {
    mockCustomerId = 'cus_existing'
    mockSubsList.mockImplementation(() =>
      asyncSubs([{ id: 'sub_live', status: 'active', metadata: { tier: 'basic', visa_category: 'IR-1 / CR-1' }, items: { data: [] } }])
    )
    expect((await POST(makeRequest({ productTier: 'premium' }))).status).toBe(200)
  })
})

// --- Per-journey / per-candidate plans ---

describe('Checkout — plans for other journeys or candidates do not block an upgrade', () => {
  beforeEach(resetAll)

  it('IR-5 basic -> premium upgrade is allowed while candidate 2 holds an executive plan', async () => {
    mockTier = 'basic'; mockStatus = 'active'; mockCustomerId = 'cus_1'
    mockSubsList.mockImplementation(() =>
      asyncSubs([
        { id: 'sub_cand2', status: 'active', metadata: { tier: 'executive', visa_category: 'IR-5', is_add_candidate: 'true' }, items: { data: [] } },
      ])
    )
    const res = await POST(makeRequest({ productTier: 'premium', visaCategory: 'IR-5', action: 'upgrade' }))
    expect(res.status).toBe(200)
  })

  it('an IR-5 premium plan does not block buying IR-1 basic', async () => {
    mockCustomerId = 'cus_1'
    mockSubsList.mockImplementation(() =>
      asyncSubs([
        { id: 'sub_ir5', status: 'active', metadata: { tier: 'premium', visa_category: 'IR-5' }, items: { data: [] } },
      ])
    )
    const res = await POST(makeRequest({ productTier: 'basic', visaCategory: 'IR-1 / CR-1' }))
    expect(res.status).toBe(200)
  })
})

// --- Fail-closed customer resolution ---

describe('Checkout — fail closed when Stripe lookups error', () => {
  beforeEach(resetAll)

  it('returns 503 (not a new customer) when customer search throws on a subscription', async () => {
    mockCustomerId = null
    mockCustomersSearch.mockRejectedValue(new Error('stripe down'))
    const res = await POST(makeRequest({ productTier: 'basic' }))
    expect(res.status).toBe(503)
  })

  it('returns 503 when subscription listing throws for an existing customer', async () => {
    mockCustomerId = 'cus_existing'
    mockSubsList.mockImplementation(() => { throw new Error('list down') })
    const res = await POST(makeRequest({ productTier: 'basic' }))
    expect(res.status).toBe(503)
  })
})

// --- past_due recovery ---

describe('Checkout — past_due recovers instead of re-buying', () => {
  beforeEach(resetAll)

  it('returns 409 with portal:true for a same-tier past_due sub', async () => {
    mockCustomerId = 'cus_existing'
    mockSubsList.mockImplementation(() =>
      asyncSubs([{ id: 'sub_pd', status: 'past_due', metadata: { tier: 'premium', visa_category: 'IR-1 / CR-1' }, items: { data: [] } }])
    )
    const res = await POST(makeRequest({ productTier: 'premium' }))
    expect(res.status).toBe(409)
    const body = await res.json()
    expect(body.portal).toBe(true)
    expect(body.recover).toBe(true)
  })
})

// --- Wallet top-up ($1 = 1 credit) ---

describe('Checkout — wallet top-up', () => {
  beforeEach(resetAll)

  const sessionsCreate = () =>
    require('@/lib/stripe/config').stripe.checkout.sessions.create as jest.Mock
  const createPayment = () =>
    require('@/lib/services/paymentService').paymentService.createPayment as jest.Mock

  it('creates a one-time session charging exactly the requested credits', async () => {
    sessionsCreate().mockClear()
    const res = await POST(
      makeRequest({ productType: 'wallet_topup', amount: 25, returnUrl: '/resources?tab=tools' })
    )
    expect(res.status).toBe(200)
    const params = sessionsCreate().mock.calls[0][0]
    expect(params.mode).toBe('payment')
    expect(params.line_items).toHaveLength(1)
    expect(params.line_items[0].price_data.unit_amount).toBe(2500)
    expect(params.metadata.product_type).toBe('wallet_topup')
    expect(params.metadata.credits).toBe('25')
    expect(params.metadata.user_id).toBe('user-123')
    expect(params.metadata.return_to).toBe('/resources?tab=tools')
    expect(params.cancel_url).toContain('/resources?tab=tools&topup_canceled=1')
  })

  it('records the payment as consultation, never journey_plan (reconcile reads journey_plan)', async () => {
    createPayment().mockClear()
    await POST(makeRequest({ productType: 'wallet_topup', amount: 10 }))
    const row = createPayment().mock.calls[0][0]
    expect(row.product_type).toBe('consultation')
    expect(row.product_id).toBe('wallet_topup')
    expect(row.metadata.original_product_type).toBe('wallet_topup')
  })

  it('lifts an exact deficit below the minimum to the minimum', async () => {
    sessionsCreate().mockClear()
    await POST(makeRequest({ productType: 'wallet_topup', amount: 3, resourceId: 'guide-cnic' }))
    const params = sessionsCreate().mock.calls[0][0]
    expect(params.line_items[0].price_data.unit_amount).toBe(500)
    expect(params.metadata.topup_reason).toBe('exact_deficit')
  })

  it.each([[0], [-10], [12.5], ['abc'], [5000], [null]])('rejects invalid amount %p', async (amount) => {
    const res = await POST(makeRequest({ productType: 'wallet_topup', amount }))
    expect(res.status).toBe(400)
  })

  it('rejects mixing a top-up with a plan purchase', async () => {
    const res = await POST(
      makeRequest({ productType: 'wallet_topup', amount: 25, productTier: 'basic' })
    )
    expect(res.status).toBe(400)
  })

  it('falls back to /resources for an off-site return URL', async () => {
    sessionsCreate().mockClear()
    await POST(makeRequest({ productType: 'wallet_topup', amount: 10, returnUrl: '//evil.com' }))
    const params = sessionsCreate().mock.calls[0][0]
    expect(params.metadata.return_to).toBe('/resources')
  })
})

// --- Add-ons are no longer sold for dollars ---

describe('Checkout - add-ons', () => {
  beforeEach(resetAll)

  const sessionsCreate = () =>
    require('@/lib/stripe/config').stripe.checkout.sessions.create as jest.Mock

  // Standalone tools and guides unlock with wallet credits and services are paid
  // per booking, so a dollar add-on would be a second, unmetered way to buy them.
  it.each([[['sponsor']], [['interview-prep:ir-1']], [['does-not-exist']]])(
    'refuses add-on %p without starting a Stripe session',
    async (addons) => {
      sessionsCreate().mockClear()
      const res = await POST(makeRequest({ addons }))
      expect(res.status).toBe(400)
      expect((await res.json()).code).toBe('ADDONS_DISCONTINUED')
      expect(sessionsCreate()).not.toHaveBeenCalled()
    }
  )

  it('refuses add-ons riding along with a plan purchase', async () => {
    sessionsCreate().mockClear()
    const res = await POST(makeRequest({ productTier: 'premium', addons: ['smart'] }))
    expect(res.status).toBe(400)
    expect(sessionsCreate()).not.toHaveBeenCalled()
  })

  it('an empty add-on list is just a plan purchase', async () => {
    const res = await POST(makeRequest({ productTier: 'premium', addons: [] }))
    expect(res.status).not.toBe(400)
  })
})

// --- IR-2 is its own journey (docs/ir2-implementation-plan.md, blocker B1) ---
// Risk: "IR-2 / CR-2" was mapped to IR1, so an IR-1 plan counted as the IR-2 plan (blocking
// or mis-pricing an IR-2 purchase) and an IR-2 plan counted as the IR-1 plan.

describe('Checkout - IR-2 plans are scoped to the IR-2 journey', () => {
  beforeEach(resetAll)

  it('reads the IR-2 journey row, not the IR-1 row, for the tier guard', async () => {
    mockCustomerId = 'cus_1'
    await POST(makeRequest({ productTier: 'basic', visaCategory: 'IR-2 / CR-2' }))
    expect(mockIlike).toHaveBeenCalledWith('journey_type', 'IR2')
    expect(mockIlike).not.toHaveBeenCalledWith('journey_type', 'IR1')
  })

  it('reads the child candidate row when a candidate is targeted', async () => {
    mockCustomerId = 'cus_1'
    mockRoster = [
      { id: 'candidate-1', visaCategory: 'IR-2', relation: 'Child' },
      { id: 'candidate-2', visaCategory: 'IR-2', relation: 'Child' },
    ]
    await POST(makeRequest({ productTier: 'basic', visaCategory: 'IR-2 / CR-2', candidateId: 'candidate-2' }))
    expect(mockIlike).toHaveBeenCalledWith('journey_type', 'ir2_candidate2')
  })

  it("keys the child's row by its IR-2 slot, not its account-wide id", async () => {
    mockCustomerId = 'cus_1'
    mockRoster = [
      { id: 'candidate-1', visaCategory: 'IR-5', relation: 'Mother' },
      { id: 'candidate-2', visaCategory: 'IR-5', relation: 'Father' },
      { id: 'candidate-3', visaCategory: 'IR-2', relation: 'Child', categorySlot: 1 },
    ]
    await POST(makeRequest({ productTier: 'basic', visaCategory: 'IR-2 / CR-2', candidateId: 'candidate-3' }))
    expect(mockIlike).toHaveBeenCalledWith('journey_type', 'ir2')
    expect(mockIlike).not.toHaveBeenCalledWith('journey_type', 'ir2_candidate3')
  })

  it('an IR-5 parent id sent with an IR-2 purchase reads the IR-2 base row', async () => {
    mockCustomerId = 'cus_1'
    mockRoster = [
      { id: 'candidate-1', visaCategory: 'IR-5', relation: 'Mother' },
      { id: 'candidate-2', visaCategory: 'IR-5', relation: 'Father' },
    ]
    await POST(makeRequest({ productTier: 'basic', visaCategory: 'IR-2 / CR-2', candidateId: 'candidate-2' }))
    expect(mockIlike).toHaveBeenCalledWith('journey_type', 'ir2')
  })

  it('an IR-2 basic -> premium upgrade is not blocked by an IR-1 executive plan', async () => {
    mockTier = 'basic'; mockStatus = 'active'; mockCustomerId = 'cus_1'
    mockSubsList.mockImplementation(() =>
      asyncSubs([
        { id: 'sub_ir1', status: 'active', metadata: { tier: 'executive', visa_category: 'IR-1 / CR-1' }, items: { data: [] } },
      ])
    )
    const res = await POST(makeRequest({ productTier: 'premium', visaCategory: 'IR-2 / CR-2', action: 'upgrade' }))
    expect(res.status).toBe(200)
  })

  it('an IR-2 premium plan does not block buying IR-1 basic', async () => {
    mockCustomerId = 'cus_1'
    mockSubsList.mockImplementation(() =>
      asyncSubs([
        { id: 'sub_ir2', status: 'active', metadata: { tier: 'premium', visa_category: 'IR-2 / CR-2' }, items: { data: [] } },
      ])
    )
    const res = await POST(makeRequest({ productTier: 'basic', visaCategory: 'IR-1 / CR-1' }))
    expect(res.status).toBe(200)
  })

  it('still blocks a same-tier duplicate inside IR-2', async () => {
    mockTier = 'premium'; mockStatus = 'active'; mockCustomerId = 'cus_1'
    mockSubsList.mockImplementation(() =>
      asyncSubs([
        { id: 'sub_ir2', status: 'active', metadata: { tier: 'premium', visa_category: 'IR-2 / CR-2' }, items: { data: [] } },
      ])
    )
    const res = await POST(makeRequest({ productTier: 'premium', visaCategory: 'IR-2 / CR-2', action: 'upgrade' }))
    expect(res.status).toBeGreaterThanOrEqual(400)
  })

  it('refuses an IR-2 plan purchase while IR-2 is switched off', async () => {
    const prev = process.env.NEXT_PUBLIC_ENABLE_IR2
    process.env.NEXT_PUBLIC_ENABLE_IR2 = 'false'
    try {
      let isolatedPOST: typeof POST = POST
      jest.isolateModules(() => {
        isolatedPOST = require('@/app/api/stripe/checkout/route').POST
      })
      const res = await isolatedPOST(makeRequest({ productTier: 'basic', visaCategory: 'IR-2 / CR-2' }))
      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.code).toBe('CATEGORY_NOT_AVAILABLE')
      // IR-1 is unaffected by the IR-2 switch.
      const ir1 = await isolatedPOST(makeRequest({ productTier: 'basic', visaCategory: 'IR-1 / CR-1' }))
      expect(ir1.status).toBe(200)
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_ENABLE_IR2
      else process.env.NEXT_PUBLIC_ENABLE_IR2 = prev
    }
  })
})

// --- F-4 is its own journey (docs/f4-implementation-tasks.md section 7) ---
// Risk: "F-4" was mapped to IR1, so buying F-4 could be blocked by (or retire) an IR-1 plan.

describe('Checkout - F-4 plans are scoped to the F-4 journey', () => {
  beforeEach(resetAll)

  it('reads the F-4 journey row, not the IR-1 row, for the tier guard', async () => {
    mockCustomerId = 'cus_1'
    await POST(makeRequest({ productTier: 'basic', visaCategory: 'F-4' }))
    expect(mockIlike).toHaveBeenCalledWith('journey_type', 'F4')
    expect(mockIlike).not.toHaveBeenCalledWith('journey_type', 'IR1')
  })

  it("reads a sibling's own row by its F-4 slot", async () => {
    mockCustomerId = 'cus_1'
    mockRoster = [
      { id: 'candidate-1', visaCategory: 'IR-1', relation: 'Spouse' },
      { id: 'candidate-2', visaCategory: 'F-4', relation: 'Sibling', categorySlot: 1 },
      { id: 'candidate-3', visaCategory: 'F-4', relation: 'Sibling', categorySlot: 2 },
    ]
    await POST(makeRequest({ productTier: 'basic', visaCategory: 'F-4', candidateId: 'candidate-3' }))
    expect(mockIlike).toHaveBeenCalledWith('journey_type', 'f4_candidate2')
  })

  it('an IR-1 executive plan does not block buying F-4 basic', async () => {
    mockCustomerId = 'cus_1'
    mockSubsList.mockImplementation(() =>
      asyncSubs([
        { id: 'sub_ir1', status: 'active', metadata: { tier: 'executive', visa_category: 'IR-1 / CR-1' }, items: { data: [] } },
      ])
    )
    const res = await POST(makeRequest({ productTier: 'basic', visaCategory: 'F-4' }))
    expect(res.status).toBe(200)
  })

  it('refuses an F-4 plan purchase while F-4 sales are switched off', async () => {
    const prev = process.env.NEXT_PUBLIC_ENABLE_F4_SALES
    process.env.NEXT_PUBLIC_ENABLE_F4_SALES = 'false'
    try {
      let isolatedPOST: typeof POST = POST
      jest.isolateModules(() => {
        isolatedPOST = require('@/app/api/stripe/checkout/route').POST
      })
      const res = await isolatedPOST(makeRequest({ productTier: 'basic', visaCategory: 'F-4' }))
      expect(res.status).toBe(400)
      expect((await res.json()).code).toBe('CATEGORY_NOT_AVAILABLE')
      const ir1 = await isolatedPOST(makeRequest({ productTier: 'basic', visaCategory: 'IR-1 / CR-1' }))
      expect(ir1.status).toBe(200)
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_ENABLE_F4_SALES
      else process.env.NEXT_PUBLIC_ENABLE_F4_SALES = prev
    }
  })
})
