export const sortOrders = ['relevancy', 'publishedAt', 'popularity'] as const
export type SortOrder = (typeof sortOrders)[number]
export const dateRanges = ['any', '3d', '7d'] as const
export type DateRange = (typeof dateRanges)[number]
export const dateRangeLabels: Record<DateRange, string> = {
  any: 'Any time',
  '3d': 'Past 3 days',
  '7d': 'Past 7 days',
}
export const maxQueryLength = 500
export const pageSize = 20
