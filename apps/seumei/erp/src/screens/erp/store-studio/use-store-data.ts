'use client'

import { useMemo } from 'react'
import { type StoreCatalog, catalogFromErp } from '@/domain/store/catalog'
import type { StoreExperienceConfig } from '@/domain/store/experience'
import { STORE_THEME_LIBRARY } from '@/domain/store/presets'
import { SAMPLE_CATALOGS, type SampleId } from '@/domain/store/samples'
import type { FulfillmentKind, OrderHandoff, PaymentChoice } from '@/domain/store/whatsapp'
import { useErp, useErpActions } from '@/mocks/store'
import type { Order, PaymentMethod } from '@/mocks/types'
import { useExperience } from '@/screens/erp/shell/experience'
import type { ErpOrderBridge, StoreInfo } from './storefront/context'

export type CatalogSource = 'erp' | SampleId

/** Reads (never duplicates) the ERP operational settings and catalog for the storefront. */
export function useStoreData(config: StoreExperienceConfig, source: CatalogSource) {
  const state = useErp()
  const actions = useErpActions()
  const { snapshot } = useExperience()
  const store = snapshot.store

  const erpCatalog = useMemo(
    () => catalogFromErp({ categories: state.categories, products: state.products, services: state.services, includeServices: config.commerce.flow === 'booking', combos: state.combos }),
    [state.categories, state.products, state.services, config.commerce.flow, state.combos],
  )
  const catalog: StoreCatalog = source === 'erp' ? erpCatalog : SAMPLE_CATALOGS[source]

  const pickup = state.store.addresses.find((a) => a.primary && a.pickup) ?? state.store.addresses.find((a) => a.pickup)
  const zone = state.deliveryZones.find((z) => z.active)
  const info: StoreInfo = {
    name: store.displayName ?? snapshot.company.name,
    description: store.draftDescription ?? store.description,
    whatsapp: state.store.whatsapp,
    heroImage: store.draftHeroImageUrl ?? STORE_THEME_LIBRARY[config.themeId].hero,
    hours: state.store.hours,
    acceptingOrders: state.store.acceptingOrders,
    pickupEnabled: state.store.pickupEnabled,
    pickupInstructions: state.store.pickupInstructions,
    pickupAddress: pickup ? pickup.line || pickup.label : null,
    deliveryEnabled: state.store.deliveryEnabled,
    prepTimeMinutes: state.store.prepTimeMinutes,
    deliveryFeeCents: zone?.feeCents ?? 700,
    professionals: state.professionals.filter((p) => p.status === 'active').map((p) => ({ id: p.id, name: p.name })),
  }

  const erp: ErpOrderBridge = {
    create: (h: OrderHandoff) => {
      const items = h.lines.flatMap((l) =>
        l.erpProductId && l.variantId
          ? [{ productId: l.erpProductId, variantId: l.variantId, quantity: l.quantity, unitPriceCents: l.unitPriceCents, notes: [...l.details.map((d) => `${d.label}: ${d.value}`), l.notes].filter(Boolean).join(' · ') || undefined }]
          : [],
      )
      if (!items.length) return null
      const fulfillment: Order['fulfillment'] = (h.fulfillment.kind as FulfillmentKind) === 'delivery' ? 'delivery' : 'pickup'
      const method: Record<PaymentChoice, PaymentMethod> = { pix: 'pix', cash: 'cash', card_on_delivery: 'card', online_demo: 'pix' }
      const order = actions.createOrder({
        items,
        channel: 'online',
        fulfillment,
        method: method[h.payment],
        paid: false,
        customerId: null,
        customerName: h.customer.name,
        discountCents: h.totals.discountCents,
        notes: [`Ref. ${h.reference} (loja · WhatsApp)`, h.fulfillment.address && `Entrega: ${h.fulfillment.address}`, h.fulfillment.when && `Para: ${h.fulfillment.when}`, h.notes].filter(Boolean).join(' · '),
        simulated: true,
        origin: 'store_demo',
      })
      return order.number
    },
  }

  return { catalog, erpCatalog, info, erp: source === 'erp' ? erp : null }
}
