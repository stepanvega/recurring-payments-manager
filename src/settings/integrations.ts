export const SETTINGS_INTEGRATIONS = [
  {
    slug: 'fakturoid',
    nameKey: 'settingsIntegrations.fakturoid.name',
    descriptionKey: 'settingsIntegrations.fakturoid.description',
    iconName: 'receipt_long',
  },
] as const

export type IntegrationSlug = (typeof SETTINGS_INTEGRATIONS)[number]['slug']

export function findIntegration(slug: string | undefined) {
  return SETTINGS_INTEGRATIONS.find((item) => item.slug === slug) ?? null
}

export function integrationSettingKey(slug: IntegrationSlug) {
  return `integration.${slug}` as const
}
