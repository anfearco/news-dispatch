export const sortOrders = ['relevancy', 'publishedAt', 'popularity'] as const
export type SortOrder = (typeof sortOrders)[number]
export const maxQueryLength = 500
export const pageSize = 20
